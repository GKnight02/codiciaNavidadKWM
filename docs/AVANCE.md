# Avance — Los 5 sacrificios bajo el árbol

Estado al 17 dic 2026. Copia del calendario de detalles, sin tocar el original.

## Hecho
- Servidor: fechas del 21 al 25 (Lima), tabla `partidas` y anti-trampa (tiempo real mínimo, partidas de un uso,
  topes de puntaje, rondas servidas una a una, límite de 15 partidas por minuto). Pistas tras 5 derrotas, sin ayuda.
- Contenido de los 5 días en `docs/CONTENIDO.md` (25 preguntas Marvel, 20 frases de engaño, mensajes tsundere).
- Sprites: árbol con luces por día, caballero oscuro con yelmo cerrado y pose de brazos cruzados, michi con moño
  rosa y gafas, perros, sardina, lata, vasos, pelota, blancos y rehén, y los 5 premios.
- Pantallas: entrada con la pregunta «Ni recta ni constante. ¿Qué somos?», árbol, regalo, Mis sacrificios, admin, muestrario.
- Los juegos: penales, michi, trivia, esquiva (día 4) y makis (día 5). Engaño y shooter siguen en el código, sin usar.
- Música «Jingle Bells» en chiptune que acelera; sonidos nuevos (patada, gol, atajada, ladrido, trago, disparo).
- Configuración: Worker `sacrificio-kinm`, D1 `sacrificio-kinm-db` (falta su id real), `FECHA_INICIO` 2026-12-21.
- `npm run build` y `npm test` (61 tests) sin errores. Probado en el navegador: entrada, árbol y el arranque de los 5 juegos.

## Pendiente
- Crear la D1 remota y pegar su `database_id` en `wrangler.jsonc` (docs/DESPLIEGUE.md).
- Jugar cada juego entero en un celular real para ajustar la dificultad si hace falta.
