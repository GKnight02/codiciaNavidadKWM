/**
 * Sprites de "Las 5 codicias": premios, personajes de los juegos y el árbol.
 * Se dibujan con código (rectángulos, círculos y píxeles) para poder retocarlos sin contar puntos.
 * Autocontenido a propósito (sin imports): así se puede revisar con un script suelto.
 */

type Lienzo = {
  px: (x: number, y: number, c: string) => void;
  rect: (x: number, y: number, w: number, h: number, c: string) => void;
  /** Pieza con contorno noche y esquinas mordidas. */
  caja: (x: number, y: number, w: number, h: number, c: string) => void;
  /** Círculo relleno (con contorno si se pasa). */
  circulo: (cx: number, cy: number, r: number, c: string, contorno?: string) => void;
  fin: () => string[];
};

export function lienzo(ancho: number, alto: number): Lienzo {
  const g: string[][] = Array.from({ length: alto }, () => Array<string>(ancho).fill('.'));
  const px = (x: number, y: number, c: string) => {
    if (x >= 0 && x < ancho && y >= 0 && y < alto) g[y][x] = c;
  };
  const rect = (x: number, y: number, w: number, h: number, c: string) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(x + i, y + j, c);
  };
  const caja = (x: number, y: number, w: number, h: number, c: string) => {
    rect(x - 1, y - 1, w + 2, h + 2, 'N');
    px(x - 1, y - 1, '.');
    px(x + w, y - 1, '.');
    px(x - 1, y + h, '.');
    px(x + w, y + h, '.');
    rect(x, y, w, h, c);
  };
  const circulo = (cx: number, cy: number, r: number, c: string, contorno?: string) => {
    for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++)
      for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (d <= r) px(x, y, c);
        else if (contorno && d <= r + 1) px(x, y, contorno);
      }
  };
  return { px, rect, caja, circulo, fin: () => g.map((f) => f.join('')) };
}

/* ---------------- Premios ---------------- */

/** Un solo favor: pergamino con un "1" bien grande. */
function dibujarFavor() {
  const l = lienzo(16, 16);
  l.caja(3, 3, 10, 10, 'E');
  l.caja(1, 2, 2, 12, 'K');
  l.caja(13, 2, 2, 12, 'K');
  l.rect(4, 4, 8, 1, 'W');
  l.rect(8, 5, 2, 6, 'R');
  l.px(7, 6, 'R');
  l.rect(6, 11, 6, 1, 'R');
  return l.fin();
}

/** Una cosa de la bodega: bolsa de papel con pan y una botella asomando. */
function dibujarBolsa() {
  const l = lienzo(16, 16);
  l.caja(10, 1, 2, 6, 'H');
  l.px(10, 2, 'C');
  l.caja(4, 3, 5, 4, 'O');
  l.px(5, 4, 'Y');
  l.px(7, 5, 'Y');
  l.caja(3, 7, 10, 8, 'K');
  l.rect(3, 7, 10, 1, 'O');
  l.rect(4, 9, 1, 5, 'M');
  l.rect(11, 9, 1, 5, 'M');
  l.rect(6, 10, 4, 2, 'E');
  return l.fin();
}

/** Una sola confesión: globo de diálogo con un corazón escondido. */
function dibujarConfesion() {
  const l = lienzo(16, 16);
  l.caja(2, 2, 12, 8, 'W');
  l.rect(4, 11, 2, 1, 'N');
  l.px(4, 12, 'N');
  l.px(4, 11, 'W');
  l.px(5, 10, 'W');
  // corazón
  for (const [x, y] of [[5, 4], [6, 4], [9, 4], [10, 4], [4, 5], [5, 5], [6, 5], [7, 5], [8, 5], [9, 5], [10, 5], [11, 5], [5, 6], [6, 6], [7, 6], [8, 6], [9, 6], [10, 6], [6, 7], [7, 7], [8, 7], [9, 7], [7, 8], [8, 8]])
    l.px(x, y, 'R');
  l.px(5, 4, 'P');
  return l.fin();
}

/** Pedido de makis: tres rollitos de salmón y palta. */
function dibujarMakis() {
  const l = lienzo(16, 16);
  l.rect(1, 13, 14, 2, 'M');
  l.rect(1, 13, 14, 1, 'K');
  for (const [cx, cy] of [[4.5, 10], [11.5, 10], [8, 5]]) {
    l.circulo(cx, cy, 2.6, 'W', 'N');
    l.px(Math.floor(cx) - 1, cy - 1, 'R');
    l.px(Math.floor(cx), cy - 1, 'R');
    l.px(Math.floor(cx) - 1, cy, 'R');
    l.px(Math.floor(cx), cy, 'H');
  }
  return l.fin();
}

/* ---------------- La michi y los perros ---------------- */

/** La gata blanca con moño rosa y gafas. `paso` alterna las patitas al caminar. */
function dibujarGata(paso: 0 | 1) {
  const l = lienzo(16, 16);
  // orejas
  for (const [x, y, c] of [[3, 0, 'N'], [2, 1, 'N'], [3, 1, 'W'], [4, 1, 'N'], [2, 2, 'N'], [3, 2, 'P'], [4, 2, 'W'], [5, 2, 'N']] as const) l.px(x, y, c);
  for (const [x, y, c] of [[12, 0, 'N'], [11, 1, 'N'], [12, 1, 'W'], [13, 1, 'N'], [10, 2, 'N'], [11, 2, 'W'], [12, 2, 'P'], [13, 2, 'N']] as const) l.px(x, y, c);
  // cabeza
  l.caja(3, 4, 10, 6, 'W');
  // moño rosa
  l.rect(6, 1, 2, 3, 'P');
  l.rect(9, 1, 2, 3, 'P');
  l.px(8, 2, 'R');
  l.px(6, 1, 'W');
  // gafas redondas: marco fino y lunas celestes con brillo
  for (const x0 of [3, 9]) {
    l.rect(x0 + 1, 5, 2, 1, 'N');
    l.rect(x0, 6, 1, 2, 'N');
    l.rect(x0 + 3, 6, 1, 2, 'N');
    l.rect(x0 + 1, 8, 2, 1, 'N');
    l.rect(x0 + 1, 6, 2, 2, 'C');
    l.px(x0 + 1, 6, 'W');
  }
  l.rect(7, 6, 2, 1, 'N');
  // nariz y boca
  l.rect(7, 8, 2, 1, 'P');
  l.px(7, 9, 'N');
  l.px(8, 9, 'N');
  // cuerpo
  l.caja(5, 11, 6, 3, 'W');
  l.rect(6 + paso, 13, 1, 1, 'E');
  l.rect(9 - paso, 13, 1, 1, 'E');
  // cola
  l.rect(12, 12, 2, 1, 'W');
  l.px(13 + paso, 11, 'W');
  l.px(14, 10 + paso, 'W');
  return l.fin();
}

/** Perro callejero: orejas caídas, collar rojo y la lengua afuera. */
function dibujarPerro(paso: 0 | 1, tono: 'K' | 'M' | 'E') {
  const l = lienzo(16, 16);
  const oreja = tono === 'M' ? 'N' : 'M';
  l.caja(4, 2, 8, 7, tono);
  l.caja(2, 3, 2, 5 + paso, oreja);
  l.caja(12, 3, 2, 5 + (1 - paso), oreja);
  l.px(6, 5, 'N');
  l.px(9, 5, 'N');
  l.px(6, 4, 'W');
  l.rect(6, 7, 4, 2, 'E');
  l.rect(7, 7, 2, 1, 'N');
  l.px(8, 9, 'R');
  l.rect(4, 10, 8, 1, 'R');
  l.px(8, 11, 'Y');
  l.caja(5, 11, 6, 3, tono);
  l.px(8, 11, 'Y');
  l.rect(5 + paso, 13, 1, 1, 'E');
  l.rect(10 - paso, 13, 1, 1, 'E');
  return l.fin();
}

/** Sardina: los perros la persiguen menos mientras la michi está acelerada. */
function dibujarSardina() {
  const l = lienzo(16, 16);
  l.caja(3, 6, 9, 4, 'C');
  l.rect(4, 8, 7, 2, 'W');
  l.px(4, 7, 'N');
  l.rect(7, 6, 1, 3, 'B');
  for (const [x, y] of [[13, 5], [13, 6], [14, 4], [14, 5], [13, 9], [13, 10], [14, 10], [14, 11]]) l.px(x, y, 'C');
  l.px(12, 7, 'C');
  l.px(12, 8, 'C');
  return l.fin();
}

/* ---------------- Engaño: la lata y los vasos ---------------- */

/** Lata de Mike's de mango (genérica, sin logo real). */
function dibujarLata() {
  const l = lienzo(16, 16);
  l.caja(5, 2, 6, 12, 'O');
  l.rect(5, 2, 6, 1, 'W');
  l.rect(5, 13, 6, 1, 'W');
  l.rect(5, 6, 6, 4, 'Y');
  l.rect(7, 7, 2, 2, 'O');
  l.px(7, 8, 'R');
  l.px(9, 6, 'H');
  l.rect(6, 3, 1, 10, 'E');
  return l.fin();
}

/** Vaso del trilero, boca abajo. */
function dibujarVaso() {
  const l = lienzo(16, 16);
  for (let y = 2; y <= 13; y++) {
    const mitad = 3 + Math.floor((y - 2) / 4);
    l.rect(8 - mitad - 1, y, mitad * 2 + 2, 1, 'N');
    l.rect(8 - mitad, y, mitad * 2, 1, 'R');
  }
  l.rect(4, 1, 8, 1, 'N');
  l.rect(4, 6, 8, 1, 'W');
  l.rect(3, 10, 10, 1, 'W');
  l.rect(5, 3, 1, 9, 'P');
  l.rect(1, 14, 14, 1, 'N');
  return l.fin();
}

/* ---------------- Penales y shooter ---------------- */

function dibujarPelota() {
  const l = lienzo(16, 16);
  l.circulo(8, 8, 7, 'W', 'N');
  // sombra en la parte de abajo a la derecha, para que parezca redonda
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x + 0.5 - 8, y + 0.5 - 8);
      if (d < 6.4 && x + y >= 17) l.px(x, y, x + y >= 20 ? 'B' : 'C');
    }
  // el pentágono del centro y los cinco gajos negros que tocan el borde
  for (const [x0, x1, y] of [[7, 8, 6], [6, 9, 7], [6, 9, 8], [7, 8, 9]] as const) l.rect(x0, y, x1 - x0 + 1, 1, 'N');
  for (const [x, y] of [[7, 2], [8, 2], [6, 3], [9, 3], [2, 6], [2, 7], [3, 5], [13, 6], [13, 7], [12, 5], [4, 12], [5, 12], [5, 13], [11, 12], [10, 12], [10, 13]] as const) l.px(x, y, 'N');
  // costuras desde el pentágono hacia los gajos
  for (const [x, y] of [[7, 5], [8, 5], [7, 4], [8, 4], [5, 7], [4, 7], [4, 6], [10, 7], [11, 7], [11, 6], [6, 10], [5, 11], [9, 10], [10, 11]] as const) l.px(x, y, 'A');
  // brillo arriba a la izquierda
  l.px(4, 4, 'W');
  l.px(5, 3, 'W');
  return l.fin();
}

/** Blanco del shooter: un agente enemigo con visor (16x24). La cabeza ocupa las filas 0 a 7. */
function dibujarBlanco() {
  const l = lienzo(16, 24);
  l.circulo(8, 4.5, 3.6, 'A', 'N');
  l.rect(5, 4, 6, 2, 'R');
  l.px(6, 4, 'Y');
  l.caja(3, 9, 10, 9, 'B');
  l.rect(3, 9, 10, 2, 'A');
  l.rect(7, 11, 2, 6, 'A');
  l.caja(4, 19, 3, 4, 'A');
  l.caja(9, 19, 3, 4, 'A');
  return l.fin();
}

/** Rehén con las manos arriba: no se le dispara (16x24). */
function dibujarRehen() {
  const l = lienzo(16, 24);
  l.rect(1, 2, 2, 7, 'E');
  l.rect(13, 2, 2, 7, 'E');
  l.circulo(8, 4.5, 3.6, 'E', 'N');
  l.rect(5, 1, 6, 2, 'M');
  l.px(6, 4, 'N');
  l.px(9, 4, 'N');
  l.rect(7, 6, 2, 1, 'R');
  l.caja(3, 9, 10, 9, 'W');
  l.rect(7, 10, 2, 7, 'C');
  l.caja(4, 19, 3, 4, 'B');
  l.caja(9, 19, 3, 4, 'B');
  return l.fin();
}

/* ---------------- El árbol ---------------- */

const ANCHO_ARBOL = 64;
const ALTO_ARBOL = 88;
const CX = 32;
const PISOS = 5;
/** Altura del borde superior de cada piso de la copa (0 arriba, 4 abajo). */
const pisoY = (t: number) => 12 + t * 13;
/** Media anchura de la copa a la altura y, para el piso t. */
function mitadArbol(y: number, t: number): number {
  return Math.round(2 + t * 3.3 + (y - pisoY(t)) * (0.72 + 0.035 * t));
}
/** Cuánto cuelga cada rama bajo el borde del piso (dientes de sierra). */
function diente(x: number, t: number): number {
  const k = (x + t * 2 + 70) % 7;
  return k < 3 ? 2 : k === 3 || k === 6 ? 1 : 0;
}

/** Cada luz del árbol pertenece a la guirnalda de un piso; cada uno de los 10 regalos superados enciende las suyas. */
function curvaGuirnalda(x: number, t: number): number {
  const m = Math.max(3, mitadArbol(pisoY(t) + 8, t) - 2);
  const u = Math.max(-1, Math.min(1, (x - CX) / m));
  return pisoY(t) + 4 + Math.round(5 * (1 - u * u));
}

export const LUCES_ARBOL: { x: number; y: number; dia: number }[] = (() => {
  const luces: { x: number; y: number; dia: number }[] = [];
  for (let t = 0; t < PISOS; t++) {
    const m = Math.max(3, mitadArbol(pisoY(t) + 8, t) - 2);
    const n = 1 + Math.round(m / 5.5);
    for (let i = 0; i < n; i++) {
      const x = Math.round(CX - m + ((i + 0.5) * (m * 2)) / n);
      luces.push({ x, y: curvaGuirnalda(x, t), dia: ((luces.length * 3) % 10) + 1 });
    }
  }
  return luces;
})();

const COLORES_LUZ = ['R', 'Y', 'C', 'P', 'W'];

/** Bolas colgadas de las ramas: x relativa al centro en la mitad de su piso, y absoluta, y color. */
const ADORNOS: { t: number; f: number; dy: number; c: string }[] = [
  { t: 0, f: 0.0, dy: 11, c: 'R' },
  { t: 1, f: -0.55, dy: 12, c: 'C' },
  { t: 2, f: 0.55, dy: 13, c: 'Y' },
  { t: 3, f: -0.6, dy: 13, c: 'Y' },
  { t: 3, f: 0.35, dy: 14, c: 'C' },
  { t: 4, f: -0.5, dy: 13, c: 'R' },
  { t: 4, f: 0.55, dy: 13, c: 'Y' },
];

/** Estrella de la punta (13x10): Y = cuerpo, w = brillo, N = contorno. */
const ESTRELLA = [
  '......N......',
  '.....NYN.....',
  '....NYwYN....',
  'NNNNYYwYYNNNN',
  'NYYYYYYYYYYYN',
  '.NYYYYYYYYYN.',
  '..NYYYYYYYN..',
  '..NYYYNYYYN..',
  '.NYYN...NYYN.',
  '.NNN.....NNN.',
];

type Capas = { fondo: string[]; cuerpo: string[]; frente: string[]; estrella: string[] };

function copaEn(l: Lienzo, t: number, relleno: 'completa' | 'sombra') {
  const y0 = pisoY(t);
  for (let y = y0; y < y0 + 16; y++) {
    const m = mitadArbol(y, t);
    l.rect(CX - m - 1, y, m * 2 + 2, 1, 'N');
    l.rect(CX - m, y, m * 2, 1, relleno === 'sombra' ? 'A' : 'H');
    if (relleno === 'sombra') continue;
    for (let x = CX - m; x < CX + m; x++) {
      const der = x >= CX + Math.ceil(m * 0.62);
      // sombra tramada solo en el borde derecho y unas pocas agujas sueltas
      if (der && x % 2 === 0 && y % 2 === 0) l.px(x, y, 'A');
      else if ((x * 3 + y * 5) % 23 === 0) l.px(x, y, 'A');
      else if (!der && (x * 7 + y * 3) % 31 === 0) l.px(x, y, 'W');
    }
  }
  // ramas caídas: dientes de sierra con nieve en las puntas
  const mb = mitadArbol(y0 + 15, t);
  for (let x = CX - mb; x < CX + mb; x++) {
    const d = diente(x, t);
    for (let k = 0; k < d; k++) l.px(x, y0 + 16 + k, relleno === 'sombra' ? 'A' : 'H');
    l.px(x, y0 + 16 + d, 'N');
    if (relleno === 'completa' && d >= 2) l.px(x, y0 + 16 + d - 1, 'W');
    else if (relleno === 'completa' && d === 1 && x % 2 === 0) l.px(x, y0 + 16, 'W');
  }
  l.px(CX - mb - 1, y0 + 16, 'N');
  l.px(CX + mb, y0 + 16, 'N');
  if (relleno === 'completa') {
    // nieve sobre el borde de arriba y sombra del piso sobre el de abajo
    for (let x = CX - mitadArbol(y0 + 1, t); x < CX + mitadArbol(y0 + 1, t); x += 2) l.px(x, y0, 'W');
    if (t < PISOS - 1) for (let x = CX - mb + 1; x < CX + mb - 1; x++) for (let k = 1; k <= 2; k++) if ((x + k) % 2 === 0) l.px(x, y0 + 16 + diente(x, t) + k, 'A');
  }
}

function tronco(l: Lienzo, sombra: boolean) {
  l.rect(CX - 5, 82, 10, 5, 'N');
  l.rect(CX - 4, 82, 8, 5, sombra ? 'A' : 'M');
  if (!sombra) {
    l.rect(CX - 3, 82, 2, 5, 'K');
    l.rect(CX + 2, 82, 2, 5, 'A');
  }
}

/** Las cuatro capas del árbol (cada una del mismo tamaño, para apilarlas con profundidad). */
export function generarArbolCapas(encendidos: number, destello: 0 | 1 = 0): Capas {
  // fondo: la silueta oscura, que se asoma al girar y le da volumen
  const fondo = lienzo(ANCHO_ARBOL, ALTO_ARBOL);
  tronco(fondo, true);
  for (let t = PISOS - 1; t >= 0; t--) copaEn(fondo, t, 'sombra');

  // cuerpo: los pisos con agujas, nieve y el montículo de nieve
  const cuerpo = lienzo(ANCHO_ARBOL, ALTO_ARBOL);
  tronco(cuerpo, false);
  for (let t = PISOS - 1; t >= 0; t--) copaEn(cuerpo, t, 'completa');
  for (let x = 4; x < ANCHO_ARBOL - 4; x++) {
    const borde = Math.abs(x - CX) / (CX - 4);
    const alto = Math.round(3 * (1 - borde * borde));
    for (let k = 0; k < alto; k++) cuerpo.px(x, 86 - k, k === alto - 1 && alto > 1 ? 'W' : 'E');
    if (alto > 0) cuerpo.px(x, 87, 'C');
  }
  cuerpo.rect(CX - 12, 85, 4, 1, 'W');

  // frente: guirnaldas, luces y bolas (lo que más se despega al girar)
  const frente = lienzo(ANCHO_ARBOL, ALTO_ARBOL);
  for (let t = 0; t < PISOS; t++) {
    const m = Math.max(3, mitadArbol(pisoY(t) + 8, t) - 2);
    for (let x = CX - m; x <= CX + m; x++) frente.px(x, curvaGuirnalda(x, t), x % 2 ? 'O' : 'Y');
  }
  for (const a of ADORNOS) {
    const y = pisoY(a.t) + a.dy;
    const x = CX + Math.round(a.f * mitadArbol(y, a.t));
    frente.circulo(x, y, 1.9, a.c, 'N');
    frente.px(x - 1, y - 1, 'W');
  }
  LUCES_ARBOL.forEach((luz, i) => {
    const prendida = luz.dia <= encendidos;
    const color = prendida ? COLORES_LUZ[(i + destello) % COLORES_LUZ.length] : 'B';
    frente.rect(luz.x, luz.y + 1, 2, 2, color);
    frente.rect(luz.x, luz.y, 2, 1, 'N');
    if (!prendida) frente.px(luz.x, luz.y + 2, 'A');
    // destello en cruz sobre algunas luces prendidas
    if (prendida && (i + destello) % 3 === 0) {
      frente.px(luz.x - 2, luz.y + 1, 'W');
      frente.px(luz.x + 3, luz.y + 1, 'W');
      frente.px(luz.x, luz.y - 1, 'W');
      frente.px(luz.x + 1, luz.y + 3, 'W');
    }
  });

  // estrella aparte, para que pueda girar sola
  const estrella = lienzo(13, 10);
  const e = encendidos >= 10 ? (destello ? 'W' : 'Y') : 'A';
  const brillo = encendidos >= 10 ? 'W' : 'B';
  ESTRELLA.forEach((fila, y) =>
    [...fila].forEach((c, x) => {
      if (c === '.') return;
      estrella.px(x, y, c === 'N' ? 'N' : c === 'w' ? brillo : e);
    }),
  );
  return { fondo: fondo.fin(), cuerpo: cuerpo.fin(), frente: frente.fin(), estrella: estrella.fin() };
}

/** El árbol entero en un solo dibujo (64x88): cuerpo, adornos y estrella. Sirve para miniaturas y pruebas. */
export function generarArbol(encendidos: number, destello: 0 | 1 = 0): string[] {
  const { cuerpo, frente, estrella } = generarArbolCapas(encendidos, destello);
  const g = cuerpo.map((f) => [...f]);
  for (let y = 0; y < ALTO_ARBOL; y++) for (let x = 0; x < ANCHO_ARBOL; x++) if (frente[y][x] !== '.') g[y][x] = frente[y][x];
  estrella.forEach((fila, y) =>
    [...fila].forEach((c, x) => {
      if (c !== '.' && y < ALTO_ARBOL && x + 25 < ANCHO_ARBOL) g[y + 1][x + 25] = c;
    }),
  );
  return g.map((f) => f.join(''));
}

/** Bola de Navidad colgante (16x16): gorro dorado, brillo y una franja. */
function dibujarBola(color: string, franja: string) {
  const l = lienzo(16, 16);
  l.rect(7, 0, 2, 2, 'N');
  l.rect(6, 2, 4, 2, 'N');
  l.rect(7, 2, 2, 2, 'Y');
  l.circulo(8, 10, 5.4, color, 'N');
  l.rect(4, 10, 8, 2, franja);
  for (let x = 4; x < 12; x += 2) l.px(x, 10, color);
  l.rect(5, 6, 2, 2, 'W');
  l.px(5, 8, 'W');
  l.px(11, 13, 'A');
  l.px(10, 14, 'A');
  return l.fin();
}
export const bolaRoja = dibujarBola('R', 'Y');
export const bolaAzul = dibujarBola('C', 'W');
export const bolaDorada = dibujarBola('Y', 'R');
export const bolaRosa = dibujarBola('P', 'W');
export const bolaHueso = dibujarBola('W', 'R');

export const favor = dibujarFavor();
export const bolsaBodega = dibujarBolsa();
export const confesion = dibujarConfesion();
export const makis = dibujarMakis();
export const gata = dibujarGata(0);
export const gataPaso = dibujarGata(1);
export const perro = dibujarPerro(0, 'K');
export const perroPaso = dibujarPerro(1, 'K');
export const perroOscuro = dibujarPerro(0, 'M');
export const perroOscuroPaso = dibujarPerro(1, 'M');
export const perroClaro = dibujarPerro(0, 'E');
export const perroClaroPaso = dibujarPerro(1, 'E');
export const sardina = dibujarSardina();
export const lata = dibujarLata();
export const vaso = dibujarVaso();
export const pelota = dibujarPelota();
export const blanco = dibujarBlanco();
export const rehen = dibujarRehen();
