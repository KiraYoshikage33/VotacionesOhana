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

## Puesta en marcha (una sola vez)

1. **Supabase:** crear proyecto → *Authentication › Sign In / Providers*: desactivar "Allow new users to sign up".
2. Ejecutar en orden las migraciones de `supabase/migrations/` (SQL Editor o `npx supabase db push`).
3. Crear tu usuario admin en *Authentication › Users › Add user* y darle permisos:
   ```sql
   insert into admins (user_id) select id from auth.users where email = 'TU_EMAIL';
   ```
4. (Opcional) Importar la edición 2025/26 con `supabase/.private/import-2025-26.sql`.
5. `npm run vapid` → guarda las dos claves.
6. **Cloudflare Pages:** conectar el repo de GitHub. Build command `npm run build`, output `dist`. Variables:
   - `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_VAPID_PUBLIC_KEY` (texto normal)
   - `VAPID_PRIVATE_KEY` (secreto) y opcionalmente `VAPID_SUBJECT` (`mailto:...`)
7. En local, copiar `.env.example` a `.env.local` y rellenarlo.

## Cada año, desde el panel (`/admin`)

1. **Ediciones:** "Nueva edición" copiando categorías y votantes de la anterior, elegir el color del año y marcarla como actual.
2. **Categorías:** crear/borrar/ordenar, marcar las que solo van a la fase final, y arrastrar fotos, vídeos o audios (o pegar una lista de texto) para los nominados.
3. **Votantes:** añadir nombres → cada uno recibe un código. Botón para copiar la invitación de WhatsApp.
4. **Inicio:** abrir fase 1 → cerrar y calcular finalistas (los empates crean un desempate automáticamente) → abrir la final → cerrar.
5. **Resultados:** tablas como el Excel, en directo, y descarga a `.xlsx`.
6. **Notificaciones:** plantillas listas para cada momento (lanzamiento, fases, empates…).

## Privacidad

El repositorio es público. Nunca se suben: el Excel de votos (`*.xlsx`), `supabase/.private/` ni `.env*`. Los votos solo los puede leer un admin.
