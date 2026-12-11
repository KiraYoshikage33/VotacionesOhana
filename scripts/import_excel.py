"""
Genera el SQL para cargar la edición 2025/26 en Supabase:
  - categorías y nominados (de supabase/seed/edicion-2025-26.json)
  - votantes
  - los votos de tu Excel "Ohana votaciones.xlsx" (fase 1 y fase final)

El SQL con los votos se guarda en supabase/.private/ (fuera de git: los votos son secretos).
Uso:  python scripts/import_excel.py ["ruta del excel"]
"""
import json
import secrets
import sys
import uuid
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parent.parent
SEED = json.loads((ROOT / "supabase/seed/edicion-2025-26.json").read_text(encoding="utf-8"))
XLSX = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "Ohana votaciones.xlsx"
OUT = ROOT / "supabase/.private/import-2025-26.sql"

ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
NS = uuid.UUID("6d0ba5a0-0000-4000-8000-000000000a4a")


def uid(*parts):
    """UUID estable: si se vuelve a importar no se duplica nada."""
    return str(uuid.uuid5(NS, "/".join(str(p) for p in parts)))


def code():
    c = "".join(secrets.choice(ALPHABET) for _ in range(8))
    return f"{c[:4]}-{c[4:]}"


def q(v):
    if v is None:
        return "null"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return str(v)
    return "'" + str(v).replace("'", "''") + "'"


def norm(s):
    import unicodedata

    s = unicodedata.normalize("NFD", str(s or "")).encode("ascii", "ignore").decode()
    return s.strip().lower()


# ------------------------------------------------------------------ estructura
edition_id = uid("edition", SEED["slug"])
sql = [
    "-- Generado por scripts/import_excel.py. NO subir a git (contiene votos).",
    "begin;",
    f"delete from public.editions where id = {q(edition_id)};",
    "insert into public.editions (id, slug, name, phase, is_current, gala_date, trailer_url, theme_color) values "
    f"({q(edition_id)}, {q(SEED['slug'])}, {q(SEED['name'])}, {q(SEED['phase'])}, false, {q(SEED.get('gala_date'))}, {q(SEED.get('trailer_url'))}, '#6d0ba5');",
]

categories = []
for ci, c in enumerate(SEED["categories"]):
    cid = uid("cat", SEED["slug"], ci)
    in_p1 = c.get("in_phase1", True)
    sql.append(
        "insert into public.categories (id, edition_id, position, name, description, color, in_phase1, in_phase2) values "
        f"({q(cid)}, {q(edition_id)}, {ci}, {q(c['name'])}, {q(c.get('description'))}, {q(c['color'])}, {q(in_p1)}, true);"
    )
    noms = []
    for ni, n in enumerate(c["nominees"]):
        label, short = n[0], n[1]
        finalist = bool(n[2]) if len(n) > 2 else False
        mtype = n[3] if len(n) > 3 else "none"
        media = n[4] if len(n) > 4 else None
        thumb = n[5] if len(n) > 5 else (media if mtype == "image" else None)
        nid = uid("nom", SEED["slug"], ci, ni)
        noms.append({"id": nid, "short": short, "label": label, "finalist": finalist})
        sql.append(
            "insert into public.nominees (id, category_id, position, label, short_label, media_type, media_url, thumb_url, in_phase2) values "
            f"({q(nid)}, {q(cid)}, {ni}, {q(label)}, {q(short)}, {q(mtype)}, {q(media)}, {q(thumb if mtype != 'image' else None)}, {q(finalist)});"
        )
    categories.append({"id": cid, "name": c["name"], "in_phase1": in_p1, "nominees": noms})

voters = {}
for vi, name in enumerate(SEED["voters"]):
    vid = uid("voter", SEED["slug"], name)
    voters[norm(name)] = vid
    sql.append(f"insert into public.voters (id, edition_id, name, code, position) values ({q(vid)}, {q(edition_id)}, {q(name)}, {q(code())}, {vi});")

# ------------------------------------------------------------------ votos del Excel
wb = openpyxl.load_workbook(XLSX, data_only=False)
ws = wb.worksheets[0]

# Bloques: una celda numérica (nº de categoría) en la columna A (fase 1) / N (final),
# o en AE / AQ para la categoría 13. Debajo: fila de nombres cortos y 10 filas de votantes.
blocks = {1: {}, 2: {}}
for row in ws.iter_rows():
    for cell in row:
        if isinstance(cell.value, int) and cell.column_letter in ("A", "N", "AE", "AQ"):
            phase = 1 if cell.column_letter in ("A", "AE") else 2
            blocks[phase][cell.value] = (cell.row, cell.column)

ballots = {}  # (voter, phase) -> {cat_index: [(rank, nominee_id)]}
warnings = []

for phase in (1, 2):
    for num, (r0, c0) in sorted(blocks[phase].items()):
        cat = categories[num - 1]
        if phase == 1 and not cat["in_phase1"]:
            continue
        eligible = cat["nominees"] if phase == 1 else [n for n in cat["nominees"] if n["finalist"] or not cat["in_phase1"]]
        header_col = c0 + 3  # primera columna de nominados
        width = 8 if phase == 1 else 4
        headers = [ws.cell(r0 + 1, header_col + i).value for i in range(width)]
        col_to_nom = {}
        for i, h in enumerate(headers):
            if h is None:
                continue
            match = next((n for n in eligible if norm(n["short"]) == norm(h)), None)
            if match is None and len(eligible) == len([x for x in headers if x]):
                match = eligible[i]  # columnas genéricas (Nom1, Nom2...) -> por orden
            if match is None:
                warnings.append(f"[{cat['name']} F{phase}] columna '{h}' no coincide con ningún nominado")
                continue
            col_to_nom[header_col + i] = match["id"]

        for vr in range(r0 + 2, r0 + 12):
            name = ws.cell(vr, c0 + 2).value
            if not name:
                continue
            vid = voters.get(norm(name))
            if not vid:
                warnings.append(f"Votante desconocido '{name}'")
                continue
            ranks = []
            for col, nid in col_to_nom.items():
                v = ws.cell(vr, col).value
                if isinstance(v, (int, float)) and 1 <= int(v) <= 4:
                    ranks.append((int(v), nid))
            if ranks:
                ballots.setdefault((vid, phase), {})[num - 1] = sorted(ranks)

# Papeletas: las categorías sin votos de esa persona quedan como abstención
for (vid, phase), cats in sorted(ballots.items()):
    bid = uid("ballot", vid, phase)
    sql.append(f"insert into public.ballots (id, edition_id, voter_id, phase) values ({q(bid)}, {q(edition_id)}, {q(vid)}, {phase});")
    for ci, cat in enumerate(categories):
        if phase == 1 and not cat["in_phase1"]:
            continue
        ranks = cats.get(ci)
        if not ranks:
            sql.append(f"insert into public.ballot_entries (ballot_id, category_id) values ({q(bid)}, {q(cat['id'])});")
            continue
        seen = [r for r, _ in ranks]
        if len(set(seen)) != len(seen):
            warnings.append(f"[{cat['name']} F{phase}] posiciones repetidas de un votante: {seen}")
        for r, nid in ranks:
            sql.append(f"insert into public.ballot_entries (ballot_id, category_id, nominee_id, rank) values ({q(bid)}, {q(cat['id'])}, {q(nid)}, {r});")

sql.append("commit;")
OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text("\n".join(sql) + "\n", encoding="utf-8")

n1 = sum(1 for (_, p) in ballots if p == 1)
n2 = sum(1 for (_, p) in ballots if p == 2)
print(f"OK -> {OUT.relative_to(ROOT)}")
print(f"   {len(categories)} categorías, {sum(len(c['nominees']) for c in categories)} nominados, {len(voters)} votantes")
print(f"   papeletas: {n1} en fase 1, {n2} en la final")
for w in warnings:
    print("   AVISO:", w)
