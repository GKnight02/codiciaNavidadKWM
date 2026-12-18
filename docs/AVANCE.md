# Avance — Las 10 codicias bajo el árbol

Estado al 17 dic 2026. Copia del calendario de detalles, sin tocar el original.

## Hecho
- Servidor: fechas del 21 al 25 (Lima), tabla `partidas` y anti-trampa (tiempo real mínimo, partidas de un uso,
  topes de puntaje, rondas servidas una a una, límite de 15 partidas por minuto). Pistas tras 5 derrotas, sin ayuda.
- Contenido de los 5 días en `docs/CONTENIDO.md` (25 preguntas Marvel, 20 frases de engaño, mensajes tsundere).
- Sprites: árbol con luces por día, caballero oscuro con yelmo cerrado y pose de brazos cruzados, michi con moño
  rosa y gafas, perros, sardina, lata, vasos, pelota, blancos y rehén, y los 5 premios.
- Pantallas: entrada con la pregunta «Ni recta ni constante. ¿Qué somos?», árbol, regalo, Mis codicias, admin, muestrario.
- Los juegos: penales, michi, trivia, esquiva (día 4) y makis (día 5). Engaño y shooter siguen en el código, sin usar.
- Música «Jingle Bells» suave (caja de música, sin acelerar, más baja en los juegos); sonidos nuevos (patada, gol, atajada, ladrido, trago, disparo).
- Configuración: Worker `codicia-kinm`, D1 `codicia-kinm-db` (falta su id real), `FECHA_INICIO` 2026-12-16.
- `npm run build` y `npm test` (61 tests) sin errores. Probado en el navegador: entrada, árbol y el arranque de los 5 juegos.

## 18 dic 2026: regalos del 16 al 20
- 5 regalos nuevos antes de los difíciles (ahora son 10, del 16 al 25): `nieve` y `caja` (fáciles), `trineo`, `galletas` y `cascabeles` (medios).
  Los días 21 al 25 pasaron a ser los regalos 6 a 10.
- Premios nuevos (4 piezas de alitas, un favor chiquito, sesión de fotos, un postre de 10 soles, karaoke con pizza). Sus mensajes (tono tsundere, de amigos) están en `docs/CONTENIDO.md`.
- El árbol muestra los 10 regalos en dos arcos (adelante 16–20, atrás 21–25), con 10 bolas colgantes y 10 luces para la estrella.
- Música por defecto más suave en toda la web y aún más baja dentro de los minijuegos.

## Pendiente
- Crear la D1 remota y pegar su `database_id` en `wrangler.jsonc` (docs/DESPLIEGUE.md).
- Jugar cada juego entero en un celular real para ajustar la dificultad si hace falta.

## 18 dic 2026: segunda pasada de pulido
- Trineo: fondo rehecho por capas estables (montañas, bosque, pueblo con chimeneas y farolas) y más difícil (más veloz, dobles y triples).
- Galletas: más difícil (franja más angosta, marcador más rápido, la franja se desliza desde la 4.ª; 7 de 9 con 2 fallos).
- Penales: nueva pelota. Michi: 6 modelos distintos de casa. Esquiva: pueblo de fondo con iglesia, reloj, panadería y árbol.
- Día 8: «Trivia Marvel» pasó a «El escudo del héroe» (habilidad). La trivia sigue en el servidor, sin usar, y sus tests la reactivan a mano.
