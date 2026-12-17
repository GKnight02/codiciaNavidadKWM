/**
 * Sprites de "Los 5 sacrificios": premios, personajes de los juegos y el árbol.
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
  l.circulo(8, 8, 6, 'W', 'N');
  l.rect(7, 6, 3, 3, 'N');
  l.px(8, 5, 'N');
  for (const [x, y] of [[3, 5], [4, 5], [12, 5], [11, 5], [4, 11], [5, 12], [11, 12], [12, 11], [8, 2], [7, 2]]) l.px(x, y, 'N');
  l.px(5, 4, 'C');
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

const ANCHO_ARBOL = 48;
const ALTO_ARBOL = 64;

/** Las luces del árbol: cada regalo superado enciende las suyas. */
export const LUCES_ARBOL: { x: number; y: number; dia: number }[] = (() => {
  const luces: { x: number; y: number; dia: number }[] = [];
  const filas = [12, 17, 23, 28, 34, 39, 45, 50];
  filas.forEach((y, f) => {
    const t = Math.floor(f / 2);
    const mitad = mitadArbol(y, t) - 2;
    const n = 2 + Math.floor(f / 2);
    for (let i = 0; i < n; i++) {
      const x = Math.round(24 - mitad + ((i + 0.5) * (mitad * 2)) / n + (f % 2 ? 1.5 : -1.5));
      luces.push({ x, y, dia: ((luces.length * 3) % 5) + 1 });
    }
  });
  return luces;
})();

/** Media anchura de la copa a la altura y, para el piso t (0 arriba, 3 abajo). */
function mitadArbol(y: number, t: number): number {
  const arriba = 8 + t * 11;
  return Math.round(2 + t * 3 + (y - arriba) * 0.8);
}

const COLORES_LUZ = ['R', 'Y', 'C', 'P', 'W'];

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

/**
 * El árbol de 48x64: copa en cuatro pisos, guirnalda dorada, luces y estrella.
 * `encendidos` = regalos superados (0 a 5); `destello` alterna el color de las luces (titilar).
 */
export function generarArbol(encendidos: number, destello: 0 | 1 = 0): string[] {
  const l = lienzo(ANCHO_ARBOL, ALTO_ARBOL);
  // tronco
  l.caja(20, 55, 8, 7, 'M');
  l.rect(21, 55, 2, 7, 'K');
  // copa: cuatro pisos de abajo hacia arriba (el de arriba tapa al de abajo)
  for (let t = 3; t >= 0; t--) {
    const arriba = 8 + t * 11;
    for (let y = arriba; y < arriba + 15; y++) {
      const m = mitadArbol(y, t);
      l.rect(24 - m - 1, y, m * 2 + 2, 1, 'N');
      l.rect(24 - m, y, m * 2, 1, 'H');
      // sombra del lado derecho, tramada (sin verde oscuro en la paleta), y nieve en las puntas
      for (let x = 24 + Math.ceil(m * 0.4); x < 24 + m; x++) if ((x + y) % 2 === 0 || x >= 24 + m - 1) l.px(x, y, 'A');
      if (y === arriba + 14) {
        for (let x = 24 - m; x < 24 + m; x += 3) l.px(x, y, 'W');
      }
    }
    l.rect(24 - mitadArbol(arriba + 15, t) - 1, arriba + 15, mitadArbol(arriba + 15, t) * 2 + 2, 1, 'N');
    // guirnalda en diagonal
    for (let i = 0; i < 12; i++) {
      const y = arriba + 4 + Math.floor(i * 0.8);
      const x = 24 - mitadArbol(y, t) + 2 + i * Math.max(1, Math.floor((mitadArbol(y, t) * 2 - 3) / 12));
      if (x < 24 + mitadArbol(y, t) - 1) l.px(x, y, i % 2 ? 'O' : 'Y');
    }
  }
  // luces
  LUCES_ARBOL.forEach((luz, i) => {
    const prendida = luz.dia <= encendidos;
    const color = prendida ? COLORES_LUZ[(i + destello) % COLORES_LUZ.length] : 'B';
    l.px(luz.x, luz.y, color);
    l.px(luz.x, luz.y + 1, prendida ? color : 'A');
    l.px(luz.x - 1, luz.y, 'N');
  });
  // estrella: apagada hasta el último sacrificio
  const e = encendidos >= 5 ? (destello ? 'W' : 'Y') : 'A';
  const brillo = encendidos >= 5 ? 'W' : 'B';
  ESTRELLA.forEach((fila, y) =>
    [...fila].forEach((c, x) => {
      if (c === '.') return;
      l.px(18 + x, y, c === 'N' ? 'N' : c === 'w' ? brillo : e);
    }),
  );
  return l.fin();
}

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
