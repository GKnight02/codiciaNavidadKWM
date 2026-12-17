# Los 5 sacrificios bajo el árbol — Plan

Copia del calendario de detalles, rehecha para 5 días. El original (calendarioVMili) no se toca.

## Resumen
Para la codicia de la loquita Kinm. Un árbol de Navidad con 5 regalos al pie que se abren uno por día,
del 21 al 25 de diciembre a las 00:00 de Lima. Cada regalo es un minijuego muy difícil; si lo gana, el
caballero oscuro (yelmo cerrado, nunca se le ve la cara) entrega un «sacrificio» con un mensaje tsundere.

## Funcionalidades
1. Entrada: el caballero pregunta «Ni recta ni constante. ¿Qué somos?» → frase secreta → cookie firmada (sin localStorage).
2. Árbol: 5 regalos (cerrado / por abrir / ganado). Cada sacrificio prende luces; con los 5 se prende la estrella.
3. Pantalla del regalo: el minijuego. Pistas solo tras 5 derrotas y luego cada 3. Sin botón de ayuda.
4. Sacrificio ganado: vale con el mensaje del caballero.
5. Mis sacrificios: «Cobrar» lo pasa a pedido y abre WhatsApp con el mensaje escrito.
6. Panel `/admin`: progreso, intentos, vales, mensajes y probar cualquier juego sin gastar intentos.
7. Sonido 8 bits y música («Jingle Bells» chiptune que acelera y sube de tono), con botón de silencio.

## Los 5 juegos
| Tipo | Juego | Cómo se gana | Anti-trampa |
|---|---|---|---|
| `penales` | Mira que se mueve + barra de fuerza; el arquero aprende tu lado | 5 de 5 seguidos | partida de un uso, ≥ 12,5 s reales, máx. 5 |
| `michi` | La gata blanca de moño rosa y gafas esquiva perros que la quieren dejar en la esquina | sobrevivir 70 s | partida de un uso, ≥ 70 s reales, máx. segundos transcurridos |
| `trivia` | Marvel, 12 s por pregunta | 10 aciertos, 1 error perdonado | el servidor manda una pregunta a la vez y guarda la respuesta |
| `engano` | Frases (¿verdad o engaño?) y trilero; cada error es una lata de Mike's y marea más | 8 aciertos antes de la 4.ª lata | igual que trivia; el trile lo sortea el servidor |
| `esquiva` | Latas de Mike's de mango caen con sombra de aviso; cada golpe es un trago, 3 y pierdes | aguantar 45 s | partida de un uso, ≥ 45 s reales, máx. segundos transcurridos |
| `makis` | Secuencia de makis que se canta y se repite (1 maki más por ronda), 3 vidas | 9 rondas | partida de un uso, ≥ 40 s reales, rondas acotadas por el tiempo |
| `shooter` | Blancos que se asoman; cabeza 2, cuerpo 1, rehén −3 | 45 puntos con ≥ 75 % de precisión | partida de un uso, ≥ 45 s reales, máx. 3 puntos por segundo |

Además: máximo 15 partidas por minuto por regalo, y ganar exige que el día esté abierto según el servidor.

## Arquitectura
Un solo Worker de Cloudflare sirve la SPA (React + Vite) y la API Hono en `/api/*`, única que toca D1.

- `worker/partidas.ts`: partidas, rondas y validación de puntajes.
- `worker/rutas/dias.ts`: `GET /dias/:n`, `POST /dias/:n/partida`, `POST /dias/:n/partida/:id/responder`, `POST /dias/:n/puntaje`
  (lo mismo bajo `/admin/dias` en modo prueba).
- `src/juegos/<Tipo>/index.tsx`: un componente por juego; `src/juegos/consola.tsx`: portada, marcador, lienzo y reloj comunes.
- `src/componentes/Arbol`: la pantalla principal.
- Contenido: `docs/CONTENIDO.md` → `npm run contenido` → `migrations/0004_dias.sql`.

## Secretos y variables
- Secretos: `FRASE_ENTRADA`, `CLAVE_ADMIN`, `FIRMA_COOKIE`.
- Variables (`wrangler.jsonc`): `FECHA_INICIO = 2026-12-21`, `WHATSAPP`.
- Solo local (`.dev.vars`): `FECHA_SIMULADA`.

## Despliegue
Ver docs/DESPLIEGUE.md.
