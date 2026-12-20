# Las 10 codicias bajo el árbol

Para la codicia de la loquita Kinm, Miriam y Wendy. Un árbol de Navidad con 10 regalos que se abren uno por día,
del 16 al 25 de diciembre (hora de Lima). Los 5 primeros son minijuegos fáciles y medios; los 5 de
Navidad, difíciles. Si los gana, el caballero oscuro tiene que cumplir una codicia:

| Día | Juego | Codicia |
|---|---|---|
| 16 dic · fácil | Guerra de nieve: 18 puntos en 30 s, sin darle 3 veces a Kinm | 3 chicles |
| 17 dic · fácil | La caja fuerte: adivinar un código de 4 símbolos entre 6, en 9 intentos | 3 galletas rellenitas |
| 18 dic · media | La carrera del trineo: salta obstáculos 45 s con 3 vidas | Una bolsa de gomitas |
| 19 dic · media | El horno de galletas: 7 de 9 en su punto, 2 fallos | Una bolsa grande de chifles |
| 20 dic · media | Ritmo de cascabeles: 40 de 56 notas | 3 helados de menos de 5 soles |
| 21 dic | Penales contra el arquero oscuro: 5 de 5 | 3 anticuchos |
| 22 dic | La michi no se queda en la esquina: 70 s esquivando perros | Una cosa a elección de la tienda |
| 23 dic | El escudo del héroe: desviar rayos de drones, 40 s con 3 vidas | 6 alitas |
| 24 dic | Ni una Mike's: esquiva las latas que lanza el caballero (45 s, 3 tragos) | Una pizza |
| 25 dic | El pedido de makis: repite de memoria la secuencia (9 rondas, 3 vidas) | Un pedido de makis |

- Entrada: el caballero pregunta «Ni recta ni constante. ¿Qué somos?» (respuesta en el secreto `FRASE_ENTRADA`).
- Pistas: solo después de 5 derrotas, y luego una cada 3. No hay botón de ayuda.
- Las codicias ganadas se cobran por WhatsApp desde «Mis codicias».
- Música: «Jingle Bells» (dominio público) como caja de música suave con cascabeles, sintetizada sin archivos; dentro de los minijuegos baja un poco más (el de ritmo la apaga y toca su propia melodía).

## Probar en local

```bash
npm ci
cp .dev.vars.example .dev.vars   # y cambia FIRMA_COOKIE
npm run db:local   # si ya tenías la base local de antes, borra `.wrangler/state` primero (cambió el contenido)
npm run dev                      # http://localhost:5173
```

`FECHA_SIMULADA` en `.dev.vars` hace de cuenta que hoy es esa fecha (con `2026-12-25` se abren los 10).
En `/admin` puedes jugar cualquier regalo sin que cuente.

```bash
npm run build
npm test
```

## Publicar

Paso a paso en [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md): crear la D1 `codicia-kinm-db`, pegar su id
en `wrangler.jsonc`, aplicar migraciones, cargar los 3 secretos y `npm run deploy`.

## Cambiar contenido

Todo se edita en [docs/CONTENIDO.md](docs/CONTENIDO.md) y luego `npm run contenido` regenera el SQL.
