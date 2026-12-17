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
  - `penales`, `michi`, `shooter` (habilidad): el servidor solo acepta el puntaje si pasó el tiempo real del juego
    y cada partida sirve una sola vez. `puntaje_min` es la meta.
  - `trivia`, `engano` (rondas): el servidor manda una pregunta a la vez, con reloj, y guarda la respuesta.
    `respuestas` es la lista privada de preguntas o frases; nunca llega al navegador.
- `correcta` en trivia es el **índice** de la opción buena (0 = la primera). El servidor baraja las opciones.

| Día | Fecha | Tipo | Juego | Sacrificio |
|---|---|---|---|---|
| 1 | 21 dic | penales | Penales contra el arquero oscuro (5 de 5) | Un solo favor |
| 2 | 22 dic | michi | La michi no se queda en la esquina (70 s) | Una sola cosa de la bodega |
| 3 | 23 dic | trivia | Trivia del multiverso (10 preguntas, 12 s, 1 error) | Una entrada al cine |
| 4 | 24 dic | engano | ¿Te están engañando? (8 aciertos, 4 latas) | Una sola confesión |
| 5 | 25 dic | shooter | Puntería de agente (45 s, 45 puntos, 75 %) | Un pedido de makis |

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

### Día 4 · engano

Las rondas alternan: una **frase** (¿verdad o engaño?) y un **trilero** (seguir la lata de Mike's bajo tres vasos).
Cada error es una lata: la pantalla se marea más, los vasos van más rápido y a la cuarta lata pierde.

```json
{
  "dia": 4,
  "titulo": "¿Te están engañando?",
  "tipo": "engano",
  "config": {
    "enunciado": "Detecta el engaño y sigue la lata. Cada error es una lata de Mike's de mango: a la cuarta, quedas fuera.",
    "meta": 8,
    "latas": 4,
    "segundos": 15
  },
  "respuestas": [
    { "texto": "\"Ya estoy en camino\", dice. Su ubicación en tiempo real no se ha movido en 40 minutos.", "correcta": "engano" },
    { "texto": "\"Te pago mañana\". Al día siguiente, a las 9 a. m., te llega su Yape con captura y todo.", "correcta": "verdad" },
    { "texto": "\"No toqué tu comida\". Tiene salsa en la comisura y tu táper está vacío.", "correcta": "engano" },
    { "texto": "\"La entrada es libre\". En la puerta te piden un consumo mínimo de 50 soles.", "correcta": "engano" },
    { "texto": "\"Fue sin querer\". Lo hizo tres veces seguidas mirándote a los ojos.", "correcta": "engano" },
    { "texto": "\"Estoy a cinco minutos\". El mapa dice que está a cinco minutos y la ves doblar la esquina.", "correcta": "verdad" },
    { "texto": "\"Llevo horas estudiando\". Su historial tiene tres horas seguidas de videos de gatos.", "correcta": "engano" },
    { "texto": "\"Ya casi termino\". La barra de carga está en 99 % desde hace una hora.", "correcta": "engano" },
    { "texto": "\"No me molesta para nada\". Lo dijo con los brazos cruzados y sin mirarte.", "correcta": "engano" },
    { "texto": "\"Esta lata de Mike's es la última\". Detrás de la refri hay un six-pack escondido.", "correcta": "engano" },
    { "texto": "\"Es la última vez que te pido un favor\". Es su duodécima \"última vez\" del mes.", "correcta": "engano" },
    { "texto": "\"Me quedé dormido\". Su última conexión fue hace dos minutos.", "correcta": "engano" },
    { "texto": "\"La torta la hice yo\". La caja de la pastelería sigue en la basura.", "correcta": "engano" },
    { "texto": "\"Te guardé el último maki\". Lo ves en el táper, con tu nombre escrito encima.", "correcta": "verdad" },
    { "texto": "\"Ya pagué la cuenta\". Te enseña el voucher, con la hora de hace un minuto.", "correcta": "verdad" },
    { "texto": "\"Llegué temprano\". Te manda foto del cine cerrado y del horario: abre en 30 minutos.", "correcta": "verdad" },
    { "texto": "\"El caballero oscuro no te extraña\". Él mismo armó cinco juegos para que vuelvas cada día.", "correcta": "engano" },
    { "texto": "\"Está en oferta 2x1\". El 2x1 cuesta lo mismo que dos unidades sueltas.", "correcta": "engano" },
    { "texto": "\"Ya salí de casa\". Te manda una foto suya en el paradero, con el bus llegando.", "correcta": "verdad" },
    { "texto": "\"Hoy no tomo nada\". Lo dice con una lata de Mike's de mango en la mano.", "correcta": "engano" }
  ],
  "puntaje_min": null,
  "pistas": [
    "Busca la contradicción entre lo que dicen y lo que se ve.",
    "En el trilero no mires los tres vasos: sigue solo uno con la mirada."
  ],
  "premio": "Sacrificio: una sola confesión",
  "premio_sprite": "confesion",
  "media_premio": null,
  "mensaje": "Bien, no te dejas engañar… ni con Mike's encima. Una confesión. Pregunta con cuidado, que solo tienes una."
}
```

### Día 5 · shooter

```json
{
  "dia": 5,
  "titulo": "Puntería de agente",
  "tipo": "shooter",
  "config": {
    "enunciado": "45 segundos. Haz 45 puntos con al menos 75 % de precisión. Cabeza vale 2, cuerpo 1 y si le das a un rehén pierdes 3.",
    "duracion_seg": 45,
    "precision_min": 75
  },
  "respuestas": null,
  "puntaje_min": 45,
  "pistas": [
    "Apunta a la cabeza: vale el doble.",
    "No dispares por si acaso: cada tiro al aire te baja la precisión."
  ],
  "premio": "Sacrificio: un pedido de makis",
  "premio_sprite": "makis",
  "media_premio": null,
  "mensaje": "…Ganaste todo. Qué molesta eres. Pide tus makis. Y no, no me alegra que hayas llegado hasta aquí. Para nada."
}
```
