# Los 5 sacrificios bajo el árbol

Para la codicia de la loquita Kinm. Un árbol de Navidad con 5 regalos que se abren uno por día,
del 21 al 25 de diciembre (hora de Lima). Cada regalo es un minijuego difícil y, si lo gana,
el caballero oscuro tiene que hacer un sacrificio:

| Día | Juego | Sacrificio |
|---|---|---|
| 21 dic | Penales contra el arquero oscuro: 5 de 5 | Un solo favor |
| 22 dic | La michi no se queda en la esquina: 70 s esquivando perros | Una sola cosa de la bodega |
| 23 dic | Trivia Marvel: 10 preguntas, 12 s, un error | Una entrada al cine |
| 24 dic | ¿Te están engañando?: frases y trilero; cada error, una lata de Mike's | Una sola confesión |
| 25 dic | Puntería de agente: 45 s, 45 puntos, 75 % de precisión | Un pedido de makis |

- Entrada: el caballero pregunta «Ni recta ni constante. ¿Qué somos?» (respuesta en el secreto `FRASE_ENTRADA`).
- Pistas: solo después de 5 derrotas, y luego una cada 3. No hay botón de ayuda.
- Los sacrificios ganados se cobran por WhatsApp desde «Mis sacrificios».
- Música: «Jingle Bells» (dominio público) en chiptune, sintetizada sin archivos.

## Probar en local

```bash
npm ci
cp .dev.vars.example .dev.vars   # y cambia FIRMA_COOKIE
npm run db:local
npm run dev                      # http://localhost:5173
```

`FECHA_SIMULADA` en `.dev.vars` hace de cuenta que hoy es esa fecha (con `2026-12-25` se abren los 5).
En `/admin` puedes jugar cualquier regalo sin que cuente.

```bash
npm run build
npm test
```

## Publicar

Paso a paso en [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md): crear la D1 `sacrificio-kinm-db`, pegar su id
en `wrangler.jsonc`, aplicar migraciones, cargar los 3 secretos y `npm run deploy`.

## Cambiar contenido

Todo se edita en [docs/CONTENIDO.md](docs/CONTENIDO.md) y luego `npm run contenido` regenera el SQL.
