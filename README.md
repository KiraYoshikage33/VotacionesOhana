# Premios Ohana

Web de los Premios Ohana: portada, votación en dos fases, desempates, panel privado de administración, app instalable (PWA) y notificaciones push.

- **Front:** Vite + React + TypeScript + Tailwind v4 + Motion.
- **Datos:** Supabase (Postgres con RLS, Auth para el admin, Storage para fotos/vídeos/audios, Realtime para ver los votos en directo).
- **Hosting:** Cloudflare Pages (+ una Pages Function en `functions/api/push.ts` que envía las notificaciones).
- La web antigua está en `legacy/` solo como referencia.

## Probar en local

```bash
npm install
npm run dev
```

Sin `.env.local` la web arranca en **modo demostración** con los datos de 2025/26. Se puede forzar la fase con `?demo=`:
`fase1`, `fase2`, `entre_fases`, `cerrada`, `finalizada` o `desempate` (p. ej. `http://localhost:5173/votar?demo=fase2`).
En demo vale cualquier código de 6 caracteres o más y no se guarda nada.

## Comandos

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor local |
| `npm run build` | Comprueba tipos y genera `dist/` |
| `npm run test:db` | Prueba toda la lógica de la base de datos (votos, fases, empates, permisos) en un Postgres en memoria |
| `npm run test:push` | Comprueba el cifrado de las notificaciones push |
| `npm run vapid` | Genera las claves de las notificaciones |
| `npm run media` | Reoptimiza los archivos de `legacy/Recursos` a `public/media` |
| `node scripts/make-icons.mjs "#color"` | Regenera los iconos de la app con otro color |
| `npm run import:excel` | Convierte el Excel de votos 2025/26 a SQL privado (`supabase/.private/`, no se sube) |

## Dónde está todo

- **Web:** https://premios-ohana.pages.dev (Cloudflare Pages, proyecto `premios-ohana`).
- **Base de datos:** Supabase, cuenta de premiosohana@gmail.com, proyecto «Premios Ohana».
- **Panel:** https://premios-ohana.pages.dev/admin (entra con premiosohana@gmail.com). Si olvidas la contraseña, hay un enlace en la propia pantalla.
- Claves privadas solo en tu PC: `.env.local` y `supabase/.private/` (no se suben).

## Publicar cambios

```bash
npm run deploy          # compila y sube la web a Cloudflare
npx supabase db push    # aplica migraciones nuevas de supabase/migrations
```

La web se publica con `npm run deploy` (no se actualiza sola al hacer push a GitHub).
Las variables de la función de notificaciones están como secretos en Cloudflare
(`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`).

## Cada año, desde el panel (`/admin`)

1. **Ediciones:** "Nueva edición" copiando categorías y votantes de la anterior, elegir el color del año y marcarla como actual.
2. **Categorías:** crear/borrar/ordenar, marcar las que solo van a la fase final, y arrastrar fotos, vídeos o audios (o pegar una lista de texto) para los nominados.
3. **Votantes:** añadir nombres → cada uno recibe un código. Botón para copiar la invitación de WhatsApp.
4. **Inicio:** abrir fase 1 → cerrar y calcular finalistas (los empates crean un desempate automáticamente) → abrir la final → cerrar.
5. **Resultados:** tablas como el Excel, en directo, y descarga a `.xlsx`.
6. **Notificaciones:** plantillas listas para cada momento (lanzamiento, fases, empates…).
7. **Presentación de la gala:** se monta sola con los finalistas, sus fotos, vídeos y audios, y un botón para ver los que se quedaron fuera. «Guardar en el pendrive» crea una carpeta con `Presentación.html` y `media/`: en cualquier ordenador basta con abrirla en Chrome o Edge, sin internet. Los ganadores solo van dentro si se activa la opción.
8. **Diplomas:** uno por categoría con el ganador puesto; se añade la firma (foto o a mano) y se descargan en JPG o se imprimen.

Desde la quinta edición (2026/27) el logo lleva detrás el número romano de la edición en contorno blanco (V, VI…). Sale solo según la edición actual.

## Privacidad

El repositorio es público. Nunca se suben: el Excel de votos (`*.xlsx`), `supabase/.private/` ni `.env*`. Los votos solo los puede leer un admin.
