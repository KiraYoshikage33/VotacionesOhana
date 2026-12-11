// Exporta los votos a un Excel con el mismo formato que la hoja que se hacía a mano:
// un bloque por categoría (votantes x nominados con la posición), fila de Total con los puntos,
// fase 1 a la izquierda y fase final a la derecha.
import type { AdminData } from './admin';
import { isFinalist, voteMatrix } from './admin';

export async function exportExcel(d: AdminData) {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Premios Ohana';
  const ws = wb.addWorksheet('Votaciones', { views: [{ showGridLines: false }] });

  const brand = d.edition.theme_color.replace('#', 'FF');
  const head = { type: 'pattern', pattern: 'solid', fgColor: { argb: brand } } as const;
  const light = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEAEAEA' } } as const;
  const border = { style: 'thin', color: { argb: 'FFBBBBBB' } } as const;
  const P2_OFFSET = 13; // columna donde empieza la fase final (como en la hoja original)

  let row = 2;
  ws.getColumn(1).width = 5;

  const block = (startCol: number, phase: 1 | 2, catIndex: number) => {
    const c = d.categories[catIndex];
    const noms = d.nominees.filter((n) => n.category_id === c.id && (phase === 1 || isFinalist(c, n)));
    const matrix = voteMatrix(d, phase, c.id);
    const r0 = row;
    ws.getCell(r0, startCol).value = catIndex + 1;
    const title = ws.getCell(r0, startCol + 1);
    title.value = `${c.name.toUpperCase()}${phase === 2 ? ' · FINAL' : ''}`;
    title.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 12 };
    ws.mergeCells(r0, startCol + 1, r0, startCol + 1 + Math.max(noms.length, 1));
    title.fill = head;

    noms.forEach((n, i) => {
      const cell = ws.getCell(r0 + 1, startCol + 2 + i);
      cell.value = n.short_label || n.label;
      cell.font = { bold: true };
      cell.fill = light;
      cell.alignment = { horizontal: 'center', wrapText: true };
      ws.getColumn(startCol + 2 + i).width = Math.max(ws.getColumn(startCol + 2 + i).width ?? 0, 11);
    });

    matrix.forEach((m, vi) => {
      const r = r0 + 2 + vi;
      const nameCell = ws.getCell(r, startCol + 1);
      nameCell.value = m.voter.name;
      nameCell.font = { bold: true };
      noms.forEach((n, i) => {
        const cell = ws.getCell(r, startCol + 2 + i);
        const rank = m.ranks[n.id];
        cell.value = rank ?? null;
        cell.alignment = { horizontal: 'center' };
        cell.border = { top: border, bottom: border, left: border, right: border };
        if (rank === 1) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFA9DCF0' } };
      });
      if (m.status === 'abstained') ws.getCell(r, startCol + 2 + noms.length).value = 'abstención';
      if (m.status === 'pending') ws.getCell(r, startCol + 2 + noms.length).value = 'sin votar';
    });

    const totalRow = r0 + 2 + matrix.length;
    ws.getCell(totalRow, startCol + 1).value = 'Total';
    ws.getCell(totalRow, startCol + 1).font = { bold: true };
    noms.forEach((_, i) => {
      const col = ws.getColumn(startCol + 2 + i).letter;
      const range = `${col}${r0 + 2}:${col}${totalRow - 1}`;
      const cell = ws.getCell(totalRow, startCol + 2 + i);
      cell.value = {
        formula: `COUNTIF(${range},1)*4+COUNTIF(${range},2)*3+COUNTIF(${range},3)*2+COUNTIF(${range},4)*1`,
      };
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = head;
      cell.alignment = { horizontal: 'center' };
    });
    return totalRow;
  };

  ws.getColumn(2).width = 14;
  ws.getColumn(P2_OFFSET + 1).width = 14;
  d.categories.forEach((c, i) => {
    let end = row;
    if (c.in_phase1) end = Math.max(end, block(1, 1, i));
    if (c.in_phase2) end = Math.max(end, block(P2_OFFSET, 2, i));
    row = end + 3;
  });

  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `Ohana votaciones ${d.edition.slug}.xlsx`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
