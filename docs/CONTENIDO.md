# Contenido de los 5 días — Los 5 sacrificios bajo el árbol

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

- Todo es **difícil**. La primera pista aparece recién tras **5 partidas perdidas**; la siguiente, 3 derrotas después.
  No hay botón de "pedir ayuda".
- Cada juego empieza pidiéndole una **partida** al servidor:
  - `penales`, `michi`, `esquiva`, `makis`, `shooter` (habilidad): el servidor solo acepta el puntaje si pasó el tiempo real del juego
    y cada partida sirve una sola vez. `puntaje_min` es la meta.
  - `trivia`, `engano` (rondas): el servidor manda una pregunta a la vez, con reloj, y guarda la respuesta.
    `respuestas` es la lista privada de preguntas o frases; nunca llega al navegador.
- `correcta` en trivia es el **índice** de la opción buena (0 = la primera). El servidor baraja las opciones.

| Día | Fecha | Tipo | Juego | Sacrificio |
|---|---|---|---|---|
| 1 | 21 dic | penales | Penales contra el arquero oscuro (5 de 5) | Un solo favor |
| 2 | 22 dic | michi | La michi no se queda en la esquina (70 s) | Una sola cosa de la bodega |
| 3 | 23 dic | trivia | Trivia del multiverso (10 preguntas, 12 s, 1 error) | Una entrada al cine |
| 4 | 24 dic | esquiva | Ni una Mike's: esquiva las latas (45 s, 3 tragos) | Una sola confesión |
| 5 | 25 dic | makis | El pedido de makis: 5 etapas con 3 vidas cada una | Un pedido de makis |

### Día 1 · penales

```json
{
  "dia": 1,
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
  "premio": "Sacrificio: un solo favor",
  "premio_sprite": "favor",
  "media_premio": null,
  "mensaje": "Tch… lo metiste de pura suerte. Bueno, un favor. UNO. Y no te acostumbres a que esté para ti."
}
```

### Día 2 · michi

```json
{
  "dia": 2,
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
  "premio": "Sacrificio: una sola cosa de la bodega",
  "premio_sprite": "bolsa_bodega",
  "media_premio": null,
  "mensaje": "Ni yo pude dejarte en una esquina, así que los perros tampoco… Una cosa de la bodega. Elige bien, que no soy banco."
}
```

### Día 3 · trivia

```json
{
  "dia": 3,
  "titulo": "Trivia del multiverso",
  "tipo": "trivia",
  "config": {
    "enunciado": "10 preguntas de Marvel, 12 segundos cada una. Solo puedes fallar una.",
    "preguntas": 10,
    "segundos": 12,
    "fallos_max": 1
  },
  "respuestas": [
    { "texto": "¿Cuál fue la primera película del Universo Cinematográfico de Marvel?", "opciones": ["Iron Man", "El increíble Hulk", "Thor", "Capitán América: El primer vengador"], "correcta": 0 },
    { "texto": "¿Qué Gema del Infinito estaba dentro del Teseracto?", "opciones": ["Espacio", "Mente", "Realidad", "Poder"], "correcta": 0 },
    { "texto": "¿Qué Gema del Infinito tenía el cetro de Loki?", "opciones": ["Mente", "Alma", "Tiempo", "Espacio"], "correcta": 0 },
    { "texto": "¿En qué planeta estaba la Gema del Alma?", "opciones": ["Vormir", "Xandar", "Morag", "Titán"], "correcta": 0 },
    { "texto": "¿Cómo se llama el hacha que Thor forja en Nidavellir?", "opciones": ["Stormbreaker", "Gungnir", "Hofund", "Jarnbjorn"], "correcta": 0 },
    { "texto": "¿Cómo se llama la inteligencia artificial del traje que Tony le da a Spider-Man en De regreso a casa?", "opciones": ["Karen", "FRIDAY", "EDITH", "JARVIS"], "correcta": 0 },
    { "texto": "¿Qué inteligencia artificial reemplaza a JARVIS como asistente de Tony Stark?", "opciones": ["FRIDAY", "Karen", "EDITH", "Ultrón"], "correcta": 0 },
    { "texto": "¿Cuál es el planeta natal de Thanos?", "opciones": ["Titán", "Vormir", "Sakaar", "Ego"], "correcta": 0 },
    { "texto": "¿En qué planeta pelea Thor contra Hulk como gladiador?", "opciones": ["Sakaar", "Asgard", "Xandar", "Knowhere"], "correcta": 0 },
    { "texto": "En Endgame, ¿cuántos años pasan desde el chasquido hasta que Scott Lang sale del reino cuántico?", "opciones": ["5", "2", "3", "7"], "correcta": 0 },
    { "texto": "¿Con qué película terminó la Fase 3 de Marvel?", "opciones": ["Spider-Man: Lejos de casa", "Avengers: Endgame", "Capitana Marvel", "Ant-Man y la Avispa"], "correcta": 0 },
    { "texto": "¿Cómo se llama la nave de Peter Quill en la primera Guardianes de la Galaxia?", "opciones": ["Milano", "Benatar", "Sanctuary II", "Quinjet"], "correcta": 0 },
    { "texto": "¿Qué Gema del Infinito guarda el Ojo de Agamotto?", "opciones": ["Tiempo", "Realidad", "Alma", "Mente"], "correcta": 0 },
    { "texto": "¿En qué película aparece por primera vez el Spider-Man de Tom Holland?", "opciones": ["Capitán América: Civil War", "Spider-Man: De regreso a casa", "Avengers: Infinity War", "Iron Man 3"], "correcta": 0 },
    { "texto": "¿Quién mató a los padres de Tony Stark?", "opciones": ["Bucky Barnes", "Red Skull", "Obadiah Stane", "Helmut Zemo"], "correcta": 0 },
    { "texto": "¿En qué año se ambienta Capitana Marvel?", "opciones": ["1995", "1989", "1999", "2003"], "correcta": 0 },
    { "texto": "¿Cómo se llama el \"gato\" de Capitana Marvel?", "opciones": ["Goose", "Maverick", "Iceman", "Chewie"], "correcta": 0 },
    { "texto": "¿Quién crea a Ultrón junto con Tony Stark?", "opciones": ["Bruce Banner", "Hank Pym", "Shuri", "Nick Fury"], "correcta": 0 },
    { "texto": "¿Cómo se llama la hermana de T'Challa?", "opciones": ["Shuri", "Nakia", "Okoye", "Ramonda"], "correcta": 0 },
    { "texto": "¿Cuál es el nombre real de Ojo de Halcón?", "opciones": ["Clint Barton", "Sam Wilson", "James Rhodes", "Scott Lang"], "correcta": 0 },
    { "texto": "¿Cómo se llama la hermana mayor de Thor que aparece en Ragnarok?", "opciones": ["Hela", "Sif", "Frigga", "Valquiria"], "correcta": 0 },
    { "texto": "¿Quién es el villano de la primera película de Iron Man?", "opciones": ["Obadiah Stane", "Whiplash", "El Mandarín", "Justin Hammer"], "correcta": 0 },
    { "texto": "¿Quién dice \"Yo soy inevitable\"?", "opciones": ["Thanos", "Ultrón", "Loki", "Kang"], "correcta": 0 },
    { "texto": "¿En qué país ocurre la batalla final de Era de Ultrón?", "opciones": ["Sokovia", "Wakanda", "Latveria", "Madripoor"], "correcta": 0 },
    { "texto": "¿De qué metal está hecho el escudo del Capitán América?", "opciones": ["Vibranio", "Adamantium", "Uru", "Titanio"], "correcta": 0 }
  ],
  "puntaje_min": null,
  "pistas": [
    "Las seis gemas: Espacio, Mente, Realidad, Poder, Tiempo y Alma.",
    "No te quedes pensando: con 12 segundos, la primera intuición suele ser la buena."
  ],
  "premio": "Sacrificio: una entrada al cine",
  "premio_sprite": "entrada_cine",
  "media_premio": null,
  "mensaje": "Sabes demasiado de esto… Está bien, te llevo al cine. Pero yo elijo el asiento. Y no es porque quiera ir contigo."
}
```

### Día 4 · esquiva

La cabeza del caballero lanza latas de Mike's de mango desde arriba y por los lados. Hay que moverse para
no «tomarlas»: cada lata que te pega es un trago. A los 3 tragos quedas fuera. Aguanta `duracion_seg` segundos.

```json
{
  "dia": 4,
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
  "premio": "Sacrificio: una sola confesión",
  "premio_sprite": "confesion",
  "media_premio": null,
  "mensaje": "Bien, esquivaste cada lata de Mike's… qué fuerza de voluntad. Una confesión. Pregunta con cuidado, que solo tienes una."
}
```

### Día 5 · makis

Una sola partida con **5 etapas**, cada una con sus 3 vidas (se reponen en cada etapa). Si pierdes las 3 vidas en
cualquier etapa, la partida se acaba y el siguiente intento vuelve a empezar desde la etapa 1.
A la persona que juega le encantan los makis; al caballero oscuro **no**, y es el saboteador.

1. **Memoria**: el caballero canta una secuencia de makis y se repite de memoria (6 secuencias, una más cada vez).
2. **Pedidos al vuelo**: 5 clientes piden makis y se arma cada bandeja antes de que se acabe su paciencia; el caballero hace de mesero.
3. **Enrollar a tiempo**: 5 makis con una barra de presión; el «asco» del caballero sube con cada maki bien hecho.
4. **Hora pico**: 3 clientes a la vez, 8 pedidos; el caballero sabotea los pedidos si no lo regañas a tiempo.
5. **El maki del caballero**: receta de 10 pasos con reloj y sabotajes, un maki final perfecto y el caballero tiene que probarlo.

Los textos del caballero van en `config.frases` (etapas, acierto, fallo, sabotaje, bloqueo, asco y final): cámbialos aquí.

```json
{
  "dia": 5,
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
      "final": "…No está mal. Y no lo digo por los makis. Bueno, también por los makis. Tómalos y vete."
    }
  },
  "respuestas": null,
  "puntaje_min": 5,
  "pistas": [
    "Si el caballero levanta la mano, tócalo antes de que se acabe el aviso.",
    "En la barra de enrollar, no esperes la franja: suelta un poquito antes."
  ],
  "premio": "Sacrificio: un pedido de makis",
  "premio_sprite": "makis",
  "media_premio": null,
  "mensaje": "…Ganaste todo. Qué molesta eres. Pide tus makis. Y no, no me alegra que hayas llegado hasta aquí. Para nada."
}
```
