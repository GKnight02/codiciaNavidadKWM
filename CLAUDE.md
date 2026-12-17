# Los 5 sacrificios bajo el árbol
Web de 5 regalos (21 al 25 de diciembre) para Kinm, «la codicia de la loquita Kinm».
Un árbol con 5 regalos al pie; cada regalo es un minijuego difícil y su premio es un «sacrificio»
que el caballero oscuro entrega a regañadientes. El plan está en docs/PLAN.md y el contenido en docs/CONTENIDO.md.

## Stack fijo
React + Vite + TypeScript, CSS puro con CSS Modules, Hono en Cloudflare Workers, D1.
No agregues librerías de UI, Tailwind, React Router ni gestores de estado.
Pregunta antes de instalar cualquier dependencia nueva.

## Reglas
- Usa la skill pixel-calendario antes de tocar cualquier cosa visual.
- El servidor decide fecha, desbloqueo y respuestas. Nunca envíes respuestas al navegador.
- Anti-trampa: cada intento es una partida del servidor (tabla `partidas`). Los juegos de habilidad
  solo ganan si pasó el tiempo real del juego; trivia y engaño se juegan ronda a ronda en el servidor.
- No uses localStorage ni sessionStorage para nada.
- Textos personales: deja TODO; los escribo yo.
- Todo en español: nombres de archivos, variables de dominio y textos de interfaz.
- Cada fase termina con `npm run build` y `npm test` sin errores.

## Comandos
- `npm run db:local` aplica migraciones a la D1 local (hazlo una vez antes de `npm run dev`).
- `npm run dev` levanta web + API en http://localhost:5173 (usa `.dev.vars`).
- `npm test` corre los tests del Worker (Node + `node:sqlite` como D1 falsa), incluido ganar los 5 regalos.
- `npm run contenido` revisa `docs/CONTENIDO.md` y genera `migrations/0004_dias.sql` (el contenido se cambia ahí, no en SQL).
- `/admin` abre el panel (probar cada juego sin gastar intentos); `/muestrario` muestra sprites y componentes.
