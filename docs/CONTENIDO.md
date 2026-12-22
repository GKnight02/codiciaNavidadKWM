# Contenido de los 10 días — Las 10 codicias bajo el árbol

Dec 17, 2026 · GKnight

Cada bloque JSON de un día es una fila de la tabla `dias`. **Este archivo es la fuente**: la migración se genera desde aquí.

## Cómo cambiar el contenido

1. Edita el bloque JSON del día (premio, preguntas, frases, mensaje, lo que sea).
2. Genera la migración:
   - Antes de publicar: `npm run contenido` (reescribe `migrations/0004_dias.sql`).
     Luego borra `.wrangler/state` y corre `npm run db:local` otra vez, porque una migración
     ya aplicada no se vuelve a aplicar.
   - Ya publicado: `npm run contenido -- migrations/0005_cambios.sql` (archivo nuevo) y
     `npm run db:remoto`. Son `UPSERT`: no se pierde el progreso ni los vales.
3. El script revisa que cada `config` tenga los campos de su tipo y avisa de los `TODO`.

## Reglas generales

- Los días 6 al 10 son **difíciles**; los días 1 al 5 llevan `"dificultad": "facil"` o `"medio"` en su config. La primera pista aparece recién tras **5 partidas perdidas**; la siguiente, 3 derrotas después.
  No hay botón de "pedir ayuda".
- Cada juego empieza pidiéndole una **partida** al servidor:
  - `penales`, `michi`, `esquiva`, `makis`, `shooter`, `escudo`, `nieve`, `caja`, `trineo`, `galletas`, `cascabeles` (habilidad): el servidor solo acepta el puntaje si pasó el tiempo real del juego
    y cada partida sirve una sola vez. `puntaje_min` es la meta.
  - `trivia`, `engano` (rondas): el servidor manda una pregunta a la vez, con reloj, y guarda la respuesta.
    `respuestas` es la lista privada de preguntas o frases; nunca llega al navegador.
- `correcta` en trivia es el **índice** de la opción buena (0 = la primera). El servidor baraja las opciones.

| Día | Fecha | Tipo | Dificultad | Juego | Codicia |
|---|---|---|---|---|---|
| 1 | 16 dic | nieve | fácil | Guerra de nieve (18 puntos, 30 s) | 3 dulces (Halls, Trident, etc.) |
| 2 | 17 dic | caja | fácil | La caja fuerte (4 de 6 símbolos, 9 intentos) | 3 galletas rellenitas |
| 3 | 18 dic | trineo | media | La carrera del trineo (45 s, 3 vidas) | 3 gaseosas |
| 4 | 19 dic | galletas | media | El horno de galletas (7 de 9, 2 fallos) | Un chifle para cada una |
| 5 | 20 dic | cascabeles | media | Ritmo de cascabeles (40 de 56 notas) | 3 helados de menos de 5 soles |
| 6 | 21 dic | penales | difícil | Penales contra el arquero oscuro (5 de 5) | 3 anticuchos |
| 7 | 22 dic | michi | difícil | La michi no se queda en la esquina (70 s) | Papas rellenas |
| 8 | 23 dic | escudo | difícil | El escudo del héroe (40 s, 3 vidas) | 6 alitas |
| 9 | 24 dic | esquiva | difícil | Ni una Mike's: esquiva las latas (45 s, 3 tragos) | Una pizza |
| 10 | 25 dic | makis | difícil | El pedido de makis: 5 etapas con 3 vidas cada una | Un pedido de makis |

## Los 5 regalos fáciles y medios (16 al 20 de dic)

Empiezan antes que los otros 5 y son más amables: **2 fáciles y 3 medios**. Todos son de habilidad
(`respuestas: null`) y llevan `"dificultad"` en la config. Las pistas llegan igual tras 5 derrotas.
Los premios van de lo más barato a lo más caro (de unos S/ 3 a unos S/ 50) y son para Kinm, Miriam y Wendy: los primeros son golosinas y antojos para compartir entre las tres. Los mensajes del caballero ya están escritos (tono tsundere, hablándoles a Kinm, Miriam y Wendy).

### Ideas de premios (para cambiar el que no te guste)

| Idea | Cuánto cuesta (aprox.) | Sprite |
|---|---|---|
| Una bolsa de gomitas | S/ 5–8 | `gomitas` |
| 3 helados de menos de 5 soles | S/ 10–15 | `helado` |
| Una bolsa grande de chifles | S/ 8–12 | `chifles` |
| 4 piezas de alitas | S/ 15–25 | `pollo` |
| Un favor chiquito (el que pida, dentro de lo razonable) | gratis | `favor` |
| Un postre de 10 soles | S/ 10 | `postre` |
| 3 anticuchos | S/ 10–15 | `anticuchos` |
| 3 chicles | S/ 2–4 | `chicles` |
| 6 alitas | S/ 25–35 | `pollo` |
| Ramito de flores o un peluchito | S/ 30–60 | `tulipan`, `osito` |
| Sesión de fotos (con fotógrafo o en un estudio) | S/ 100–250 | `camara` |
| Una pizza (para los tres) | S/ 25–40 | `pizza` |
| 3 galletas rellenitas | S/ 3–6 | `galletas_rellenas` |
| Karaoke con pizza | S/ 80–150 | `microfono` |
| Entradas a un concierto, obra o show | S/ 100–300 | `pelicula` |
| Tarde de spa: masaje, uñas o skincare | S/ 100–250 | `postre` |
| Un perfume o body splash a elección (con tope) | S/ 100–200 | `vale` |
| Una escapada de un día (mapa, almuerzo y paseo) | S/ 150–400 | `mapa` |
| Caja de chocolates finos y una vela | S/ 60–120 | `ferrero` |

### Día 1 · nieve

Guerra de nieve en un parque: el caballero, Kinm, Miriam y Wendy asoman detrás del farol, el árbol, el arbusto, la banca y el basurero.
Se toca donde asoma el caballero para tirarle una bola; a Kinm, Miriam y Wendy (se turnan para asomarse) no se les tira (quita una vida, tienes 3). Todo se acelera con el tiempo. Gana quien junte `puntaje_min` puntos.

```json
{
  "dia": 1,
  "titulo": "Guerra de nieve",
  "tipo": "nieve",
  "config": {
    "enunciado": "El caballero oscuro, Kinm, Miriam y Wendy se esconden por el parque: detrás del farol, del árbol, del arbusto, de la banca y del basurero. Toca al caballero cuando asome para tirarle una bola de nieve. A ellas, no. Haz 18 puntos en 30 segundos.",
    "dificultad": "facil",
    "duracion_seg": 30,
    "vidas": 3
  },
  "respuestas": null,
  "puntaje_min": 18,
  "pistas": [
    "Mira primero quién asoma y toca después: las muñecas de Kinm, Miriam y Wendy llevan chalina; el caballero, yelmo oscuro con pluma roja.",
    "Los muñecos se esconden rápido; no esperes a que se asomen del todo."
  ],
  "premio": "Codicia: 3 dulces",
  "premio_sprite": "gomitas",
  "media_premio": null,
  "mensaje": "Tsk… les dieron a mis muñecos y ni se despeinaron. Tomen: 3 dulces (Halls, Trident, lo que haya), uno para Kinm, uno para Miriam y uno para Wendy. Y no, no los compré pensando en ustedes. Estaban en la caja del súper y ya. Sí, claro."
}
```

### Día 2 · caja

La caja fuerte: el código tiene 4 símbolos distintos elegidos entre 6 (estrella, corazón, campana, bastón, arbolito, bola).
Se prueba una combinación por intento; luz dorada = símbolo en su lugar, luz blanca = está en el código pero en otro lugar.
Se abre en `intentos` intentos o se traba. El código sale de la semilla de la partida.

```json
{
  "dia": 2,
  "titulo": "La caja fuerte",
  "tipo": "caja",
  "config": {
    "enunciado": "El caballero guardó su premio en una caja fuerte. El código tiene 4 símbolos distintos, elegidos entre 6. Ábrela en 9 intentos o se traba para siempre.",
    "dificultad": "facil",
    "intentos": 9,
    "posiciones": 4,
    "minimo_seg": 20
  },
  "respuestas": null,
  "puntaje_min": 1,
  "pistas": [
    "Empieza probando cuatro símbolos distintos y fíjate cuántas luces dan; luego cambia solo uno por intento.",
    "Una luz blanca significa que el símbolo está en el código, solo que en otro hueco: muévelo."
  ],
  "premio": "Codicia: 3 galletas rellenitas",
  "premio_sprite": "galletas_rellenas",
  "media_premio": null,
  "mensaje": "Abrieron la caja fuerte… qué suerte tan sospechosa. Bueno: 3 galletas rellenitas, una para Kinm, una para Miriam y una para Wendy. No peleen por la de crema. Ni que me importara."
}
```

### Día 3 · trineo

Carrera de trineo por la nieve: salta (toca la pantalla, espacio o flecha arriba) las rocas, los muñecos de nieve y los
postes. Cada 5 estrellas recuperas una vida. La velocidad sube. Aguanta `duracion_seg` segundos con 3 vidas.

```json
{
  "dia": 3,
  "titulo": "La carrera del trineo",
  "tipo": "trineo",
  "config": {
    "enunciado": "El trineo no frena: salta todo lo que se cruce. Cada 5 estrellas recuperas una vida. Aguanta 45 segundos.",
    "dificultad": "medio",
    "duracion_seg": 45,
    "vidas": 3
  },
  "respuestas": null,
  "puntaje_min": 45,
  "pistas": [
    "Mantén apretado el salto para ir más alto y más lejos; suéltalo para caer rápido.",
    "No saltes demasiado pronto: espera a que el obstáculo esté cerca."
  ],
  "premio": "Codicia: 3 gaseosas",
  "premio_sprite": "regalo",
  "media_premio": null,
  "mensaje": "Saltaron todo ese camino sin volcar… ni modo. 3 gaseosas, una para Kinm, una para Miriam y una para Wendy. Kinm, no te tomes la de las otras, codiciosa; Miriam y Wendy, vigílenla. Y no, no las elegí pensando en ustedes. Ni lo sueñen."
}
```

### Día 4 · galletas

El horno de galletas: un marcador va y viene sobre una barra con una franja dorada (el punto exacto). Se toca para sacar la galleta:
antes de la franja sale cruda, después sale quemada. Cada galleta va más rápido y con la franja más angosta y en otro lugar.

```json
{
  "dia": 4,
  "titulo": "El horno de galletas",
  "tipo": "galletas",
  "config": {
    "enunciado": "Las galletas se hornean solas y tú decides cuándo sacarlas: toca justo cuando el marcador pase por la franja dorada. Saca bien 7 de 9 sin pasarte de 2 fallos.",
    "dificultad": "medio",
    "rondas": 9,
    "fallos_max": 2,
    "minimo_seg": 12
  },
  "respuestas": null,
  "puntaje_min": 7,
  "pistas": [
    "No persigas al marcador: espera a que entre a la franja y toca cuando vaya por la mitad.",
    "Cuenta el ritmo de una vuelta completa antes de tocar: cada galleta va igual de rápido que la siguiente."
  ],
  "premio": "Codicia: un chifle para cada una",
  "premio_sprite": "chifles",
  "media_premio": null,
  "mensaje": "Hornear galletas tan bien… qué pesadas. Les toca un chifle para cada una: uno para Kinm, uno para Miriam y uno para Wendy. Parejo, para que no peleen por el último. Y no, no los elegí pensando en ustedes. Para nada."
}
```

### Día 5 · cascabeles

Ritmo con cuatro cascabeles (teclas D F J K, o toca cada carril). Las notas bajan y hay que tocarlas al llegar a la línea.
Hay `notas` notas en total y necesitas `puntaje_min`. Cada acierto suena en la escala y arma la canción.

```json
{
  "dia": 5,
  "titulo": "Ritmo de cascabeles",
  "tipo": "cascabeles",
  "config": {
    "enunciado": "Cuatro cascabeles, 56 notas. Toca cada uno justo cuando llegue a la línea. Necesitas acertar 40.",
    "dificultad": "medio",
    "duracion_seg": 40,
    "notas": 56
  },
  "respuestas": null,
  "puntaje_min": 40,
  "pistas": [
    "No mires las notas de lejos: mira la línea y toca cuando lleguen.",
    "En el celular usa dos dedos, uno para cada mitad de la pantalla."
  ],
  "premio": "Codicia: 3 helados de menos de 5 soles",
  "premio_sprite": "helado",
  "media_premio": null,
  "mensaje": "Siguen el ritmo mejor de lo que pensaba. Tres helados, uno para cada una, de menos de 5 soles, ni un centavo más. Kinm, Miriam, Wendy: elijan el sabor rápido, antes de que se derritan o de que me arrepienta. Y no crean que me importa cuál escojan. Para nada."
}
```

## Los 5 regalos difíciles (21 al 25 de dic)

### Día 6 · penales

```json
{
  "dia": 6,
  "titulo": "Penales contra el arquero oscuro",
  "tipo": "penales",
  "config": {
    "enunciado": "Mete 5 de 5. Si fallas uno, se empieza de cero.",
    "tiros": 5
  },
  "respuestas": null,
  "puntaje_min": 5,
  "pistas": [
    "El arquero se tira hacia donde más pateas: no repitas el mismo lado.",
    "En la barra de fuerza solo vale la franja verde: ni más ni menos."
  ],
  "premio": "Codicia: 3 anticuchos",
  "premio_sprite": "anticuchos",
  "media_premio": null,
  "mensaje": "Tch… cinco de cinco, seguro que de pura suerte. Bueno: 3 anticuchos, uno para Kinm, uno para Miriam y uno para Wendy. Con su ají, y ni se les ocurra pedir un cuarto. Y no se acostumbren."
}
```

### Día 7 · michi

```json
{
  "dia": 7,
  "titulo": "La michi no se queda en la esquina",
  "tipo": "michi",
  "config": {
    "enunciado": "Los perros quieren dejar a la michi en una esquina. Que no la alcancen durante 70 segundos.",
    "duracion_seg": 70
  },
  "respuestas": null,
  "puntaje_min": 70,
  "pistas": [
    "Los perros cortan camino: no corras mucho rato en línea recta.",
    "Las esquinas del mapa son trampas: quédate cerca del centro y usa las sardinas."
  ],
  "premio": "Codicia: papas rellenas",
  "premio_sprite": "chifles",
  "media_premio": null,
  "mensaje": "Ni yo pude dejarlas en una esquina, así que los perros tampoco… Papas rellenas para las tres: Kinm, Miriam y Wendy. Para compartir, sin hacer escándalo. Y no se peleen por la última, rápido."
}
```

### Día 8 · escudo

El escudo del héroe: cuatro drones del villano disparan rayos desde arriba, abajo y los costados de una azotea. Se sube el escudo
hacia donde viene cada rayo (flechas, WASD o tocando ese lado) y se baja solo en menos de un segundo, así que hay que subirlo a tiempo.
Los rayos desviados vuelven y revientan al dron. Gana quien aguanta `duracion_seg` segundos con 1 sola vida.

```json
{
  "dia": 8,
  "titulo": "El escudo del héroe",
  "tipo": "escudo",
  "config": {
    "enunciado": "Los drones del villano disparan desde los cuatro lados de la azotea. Sube el escudo hacia donde viene cada rayo, pero ojo: se baja solo. Aguanta 60 segundos con una sola vida.",
    "duracion_seg": 60,
    "vidas": 1
  },
  "respuestas": null,
  "puntaje_min": 60,
  "pistas": [
    "No subas el escudo apenas dispara el dron: espera a que el rayo esté cerca, porque el escudo dura menos de un segundo.",
    "Cuando vienen dos rayos seguidos, mira de dónde sale el segundo mientras desvías el primero."
  ],
  "premio": "Codicia: 6 alitas",
  "premio_sprite": "pollo",
  "media_premio": null,
  "mensaje": "Desviaron cada rayo… con reflejos así, casi parece que les enseñé yo. Está bien: 6 alitas, dos para Kinm, dos para Miriam y dos para Wendy. Pídanlas con su salsa favorita. Y no, no es porque me importe que coman bien. Para nada."
}
```

### Día 9 · esquiva

La cabeza del caballero lanza latas de Mike's de mango desde arriba y por los lados. Hay que moverse para
no «tomarlas»: cada lata que te pega es un trago. A los 3 tragos quedas fuera. Aguanta `duracion_seg` segundos.

```json
{
  "dia": 9,
  "titulo": "Ni una Mike's",
  "tipo": "esquiva",
  "config": {
    "enunciado": "Llueven latas de Mike's de mango. Esquívalas todas: con tres tragos, quedas fuera. Aguanta 45 segundos.",
    "duracion_seg": 45,
    "tragos": 3
  },
  "respuestas": null,
  "puntaje_min": 45,
  "pistas": [
    "Las latas avisan con una sombra en el piso antes de caer.",
    "Quédate cerca del centro: desde ahí llegas a los dos lados."
  ],
  "premio": "Codicia: una pizza",
  "premio_sprite": "pizza",
  "media_premio": null,
  "mensaje": "Bien, esquivaron cada lata de Mike's… qué fuerza de voluntad. Una pizza entera para Kinm, Miriam y Wendy. Elijan el sabor entre las tres y no discutan. Y no, no lo hago por ustedes. Es por las latas. Solo por las latas."
}
```

### Día 10 · makis

Una sola partida con **5 etapas**, cada una con sus 3 vidas (se reponen en cada etapa). Si pierdes las 3 vidas en
cualquier etapa, la partida se acaba y el siguiente intento vuelve a empezar desde la etapa 1.
A la persona que juega le encantan los makis; al caballero oscuro **no**, y es el saboteador.

1. **Memoria**: el caballero canta una secuencia de makis y se repite de memoria (6 secuencias, una más cada vez).
2. **Pedidos al vuelo**: 5 clientes piden makis y se arma cada bandeja antes de que se acabe su paciencia; el caballero hace de mesero.
3. **Armar y enrollar**: 5 makis, cada uno en 3 pasos: extender el arroz (3 toques), poner los rellenos del cartel en orden (1 relleno los dos primeros makis, 2 los demás) y enrollar alternando izquierda y derecha con ritmo (ni muy rápido ni muy lento). Equivocar un relleno o quedarse sin tiempo (18 s por maki) deshace ese maki y quita una vida; el caballero suelta una frase de «asco» con cada maki hecho.
4. **Hora pico**: 3 clientes a la vez, 8 pedidos; el caballero sabotea los pedidos si no lo regañas a tiempo.
5. **Jefe: el caballero**: pelea por turnos con 3 vidas para toda la etapa. El caballero pide una secuencia de makis (3, 4 o 5 platos, más larga cuanto más herido); al completarla recorre la sala con un patrón distinto cada turno (vaivén con pausas, zigzag, embestida, tres puestos) y hay que apuntarle (tocar donde va a estar, o ← → y espacio): el maki tarda en llegar, así que hay que adelantarse. Según la precisión, perfecto le quita 2 de sus 8 vidas, bien 1 y si se pasa o se queda atrás no le hace nada. Cada golpe lo vuelve más rápido; a las 8 cae. Después responde con bolas de fuego en 3 carriles que se frenan con escudos (A, S, D o tocar el carril): cada bola que cae quita una vida, y también cada error en la secuencia.

Frases extra del jefe (opcionales en `config.frases`; si no están, el juego usa unas genéricas que debes reemplazar): `jefe` (al empezar), `pedido`, `golpe`, `falla` y `fuego` (listas). La frase `final` es la de cuando cae.

Los textos del caballero van en `config.frases` (etapas, acierto, fallo, sabotaje, bloqueo, asco y final): cámbialos aquí.

```json
{
  "dia": 10,
  "titulo": "El pedido de makis",
  "tipo": "makis",
  "config": {
    "enunciado": "Cinco turnos en la cocina de makis. Cada turno tiene 3 vidas; si pierdes todas, vuelves al primero. Y el caballero oscuro odia los makis: cuidado con él.",
    "duracion_seg": 80,
    "secuencias": 6,
    "frases": {
      "etapas": [
        "Te canto el pedido. Mango, salmón, pepino… pescado crudo envuelto en alga. ¿Quién come eso?",
        "Ahora yo soy el mesero. Sí, yo, cargando esa cosa que huele a mar. Apúrate.",
        "A enrollar. Y no me mires: no pienso probarlos. Aunque se vean… bien. Digo, mal.",
        "Hora pico. Si toco otro maki, me quedo sin dignidad. Tú atiende, yo solo estorbo.",
        "El último. Dicen que debo probarlo. Prepáralo bien, o me niego… y si sale bueno, también."
      ],
      "acierto": [
        "Bien. No es que me importe.",
        "Tsk. Sigue.",
        "Otro más… qué asco. Digo, qué bien.",
        "Ya, ya. No te emociones."
      ],
      "fallo": [
        "Se cayó. Mejor, así no lo como.",
        "Eso no parece un maki. Ni de lejos.",
        "Cuidado, que me ensucias el yelmo."
      ],
      "sabotaje": [
        "Ups. Mi mano resbaló. Sin querer. Queriendo.",
        "¿Eso es wasabi? Fuera.",
        "Esto no pertenece aquí."
      ],
      "bloqueo": [
        "¡Oye! Solo ordenaba…",
        "Tsk, me descubriste.",
        "Está bien, está bien. Ya lo suelto."
      ],
      "asco": [
        "Puaj…",
        "Ugh… ese olor.",
        "No respires cerca de mí."
      ],
      "final": "…No está mal. Y no lo digo por los makis. Bueno, también por los makis. Tómenlos y váyanse."
    }
  },
  "respuestas": null,
  "puntaje_min": 5,
  "pistas": [
    "Si el caballero levanta la mano, tócalo antes de que se acabe el aviso.",
    "En la barra de enrollar, no esperes la franja: suelta un poquito antes."
  ],
  "premio": "Codicia: un pedido de makis",
  "premio_sprite": "makis",
  "media_premio": null,
  "mensaje": "…Ganaron todo. Qué molestas son. Pidan sus makis, Kinm, Miriam y Wendy, que esto se come entre las tres. Y no, no me alegra que hayan llegado hasta aquí. Para nada."
}
```
