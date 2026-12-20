# Las 10 codicias bajo el árbol
Web de 10 regalos (16 al 25 de diciembre) para Kinm, Miriam y Wendy, «la codicia de la loquita Kinm, Miriam y Wendy».
Un árbol con 10 regalos al pie; los 5 primeros son minijuegos fáciles y medios, los 5 de Navidad difíciles, y su premio es una «codicia»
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
- `npm test` corre los tests del Worker (Node + `node:sqlite` como D1 falsa), incluido ganar los 10 regalos.
- `npm run contenido` revisa `docs/CONTENIDO.md` y genera `migrations/0004_dias.sql` (el contenido se cambia ahí, no en SQL).
- `/admin` abre el panel (probar cada juego sin gastar intentos); `/muestrario` muestra sprites y componentes.
