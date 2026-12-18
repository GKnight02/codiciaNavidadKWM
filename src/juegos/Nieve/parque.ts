import { COLOR } from '../consola';

/** Un escondite del parque: dónde está, cómo se dibuja y por dónde puede asomar quien se esconde. */
export type Escondite = {
  nombre: string;
  cx: number;
  /** y de los pies de quien se esconde. */
  base: number;
  /** Lados por donde asoma ('arriba' = por encima del objeto). */
  lados: ('izq' | 'der' | 'arriba')[];
  /** Borde del objeto (para tapar y recortar). */
  izq: number;
  der: number;
  tope: number;
  dibujar: (c: CanvasRenderingContext2D, t: number, sacudida: number) => void;
};

const rect = (c: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number) => {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), w, h);
};

/** Halo de luz con anillos duros (sin degradados lisos). */
function halo(c: CanvasRenderingContext2D, x: number, y: number, radio: number, alfa: number) {
  c.save();
  c.fillStyle = COLOR.Y;
  for (let i = 4; i >= 1; i--) {
    c.globalAlpha = alfa * (1 - i / 5);
    const r = (radio * i) / 4;
    c.fillRect(Math.round(x - r), Math.round(y - r * 0.8), Math.round(r * 2), Math.round(r * 1.6));
  }
  c.restore();
}

function farol(c: CanvasRenderingContext2D, t: number) {
  const parpadeo = 0.55 + Math.sin(t * 7) * 0.05 + (Math.sin(t * 31) > 0.97 ? -0.2 : 0);
  halo(c, 50, 88, 30, parpadeo * 0.22);
  rect(c, COLOR.N, 45, 88, 10, 72);
  rect(c, COLOR.A, 47, 90, 6, 70);
  rect(c, COLOR.B, 47, 90, 2, 70);
  rect(c, COLOR.N, 44, 154, 12, 6); // base
  rect(c, COLOR.N, 38, 76, 24, 14); // linterna
  rect(c, COLOR.Y, 41, 79, 18, 9);
  rect(c, COLOR.W, 44, 81, 6, 4);
  rect(c, COLOR.N, 36, 72, 28, 5); // tejado
  rect(c, COLOR.W, 38, 70, 24, 3); // nieve encima
}

function arbol(c: CanvasRenderingContext2D, t: number) {
  // tronco
  rect(c, COLOR.N, 146, 96, 28, 64);
  rect(c, COLOR.M, 148, 96, 24, 64);
  rect(c, COLOR.K, 148, 96, 6, 64);
  for (let i = 0; i < 4; i++) rect(c, COLOR.N, 156 + (i % 2) * 6, 104 + i * 14, 3, 6);
  rect(c, COLOR.N, 140, 154, 40, 6); // raíces
  rect(c, COLOR.M, 142, 154, 36, 4);
  // copa en pisos con nieve encima
  const pisos = [[160, 92, 96], [160, 66, 74], [160, 42, 50]];
  for (const [cx, y, w] of pisos) {
    rect(c, COLOR.N, cx - w / 2 - 2, y - 2, w + 4, 30);
    rect(c, COLOR.H, cx - w / 2, y, w, 26);
    rect(c, COLOR.A, cx - w / 2, y + 16, w, 10);
    rect(c, COLOR.W, cx - w / 2, y, w, 6);
    rect(c, COLOR.W, cx - w / 2 + 6, y + 6, 14, 3);
  }
  // lucecitas del árbol
  const colores = [COLOR.R, COLOR.Y, COLOR.C];
  for (let i = 0; i < 9; i++) {
    c.fillStyle = Math.floor(t * 2 + i) % 2 ? colores[i % 3] : COLOR.N;
    c.fillRect(124 + ((i * 17) % 72), 52 + ((i * 23) % 62), 3, 3);
  }
  rect(c, COLOR.Y, 158, 34, 4, 6); // estrellita
}

function arbusto(c: CanvasRenderingContext2D) {
  rect(c, COLOR.N, 236, 128, 64, 34);
  rect(c, COLOR.H, 238, 130, 60, 30);
  rect(c, COLOR.A, 238, 148, 60, 12);
  rect(c, COLOR.H, 232, 140, 8, 18);
  rect(c, COLOR.H, 296, 140, 8, 18);
  rect(c, COLOR.W, 242, 128, 22, 5); // nieve encima
  rect(c, COLOR.W, 272, 130, 18, 4);
  // bayas
  for (const [x, y] of [[248, 142], [262, 150], [278, 140], [286, 152]]) rect(c, COLOR.R, x, y, 4, 4);
}

function banca(c: CanvasRenderingContext2D) {
  // respaldo con tablones
  rect(c, COLOR.N, 54, 174, 84, 24);
  for (let i = 0; i < 3; i++) {
    rect(c, COLOR.K, 56, 176 + i * 7, 80, 5);
    rect(c, COLOR.M, 56, 180 + i * 7, 80, 1);
  }
  rect(c, COLOR.W, 56, 172, 80, 4); // nieve en el respaldo
  // asiento
  rect(c, COLOR.N, 50, 196, 92, 10);
  rect(c, COLOR.K, 52, 198, 88, 6);
  rect(c, COLOR.M, 52, 203, 88, 2);
  rect(c, COLOR.W, 56, 195, 50, 3);
  // patas de hierro
  rect(c, COLOR.N, 58, 206, 8, 8);
  rect(c, COLOR.N, 126, 206, 8, 8);
  rect(c, COLOR.B, 60, 206, 2, 8);
  rect(c, COLOR.B, 128, 206, 2, 8);
}

function basurero(c: CanvasRenderingContext2D, _t: number, sacudida: number) {
  const dx = Math.round(Math.sin(sacudida * 40) * sacudida * 3);
  c.save();
  c.translate(dx, 0);
  rect(c, COLOR.N, 205, 174, 34, 42);
  rect(c, COLOR.B, 207, 178, 30, 36);
  rect(c, COLOR.C, 207, 178, 4, 36);
  for (let i = 0; i < 4; i++) rect(c, COLOR.A, 214 + i * 6, 182, 2, 28);
  rect(c, COLOR.N, 202, 168, 40, 8); // tapa
  rect(c, COLOR.C, 204, 170, 36, 4);
  rect(c, COLOR.N, 218, 164, 8, 5); // asa
  rect(c, COLOR.W, 204, 166, 36, 3); // nieve en la tapa
  rect(c, COLOR.Y, 217, 196, 10, 8); // letrero de reciclaje
  rect(c, COLOR.H, 219, 198, 6, 4);
  c.restore();
}

export const ESCONDITES: Escondite[] = [
  { nombre: 'el farol', cx: 50, base: 160, lados: ['izq', 'der'], izq: 45, der: 55, tope: 0, dibujar: (c, t) => farol(c, t) },
  { nombre: 'el árbol', cx: 160, base: 160, lados: ['izq', 'der'], izq: 146, der: 174, tope: 0, dibujar: (c, t) => arbol(c, t) },
  { nombre: 'el arbusto', cx: 268, base: 160, lados: ['arriba'], izq: 236, der: 300, tope: 128, dibujar: (c) => arbusto(c) },
  { nombre: 'la banca', cx: 96, base: 214, lados: ['arriba'], izq: 54, der: 138, tope: 172, dibujar: (c) => banca(c) },
  { nombre: 'el basurero', cx: 222, base: 214, lados: ['izq', 'der'], izq: 205, der: 239, tope: 164, dibujar: (c, t, s) => basurero(c, t, s) },
];

/** Fila de profundidad: los de atrás se pintan antes que los de adelante. */
export const FILA = (e: Escondite) => (e.base < 200 ? 0 : 1);

/** El sendero y el decorado del fondo del parque. */
export function pintarParque(c: CanvasRenderingContext2D, t: number) {
  // cielo en bandas
  rect(c, COLOR.N, 0, 0, 320, 40);
  rect(c, COLOR.A, 0, 40, 320, 40);
  rect(c, COLOR.B, 0, 80, 320, 24);
  // estrellas y luna
  for (let i = 0; i < 22; i++) {
    c.fillStyle = Math.floor(t * 2 + i) % 3 ? COLOR.E : COLOR.W;
    c.fillRect((i * 47) % 320, 6 + ((i * 29) % 56), 2, 2);
  }
  rect(c, COLOR.W, 268, 14, 18, 18);
  rect(c, COLOR.A, 276, 14, 12, 12);
  rect(c, COLOR.W, 264, 18, 4, 10);
  // colinas y pinos lejanos
  rect(c, COLOR.C, 0, 100, 320, 12);
  rect(c, COLOR.E, 0, 106, 320, 60);
  for (let i = 0; i < 12; i++) {
    const x = i * 29 - 6;
    rect(c, COLOR.A, x + 8, 84, 4, 22);
    rect(c, COLOR.H, x + 2, 90, 16, 6);
    rect(c, COLOR.H, x + 4, 82, 12, 6);
    rect(c, COLOR.W, x + 4, 82, 12, 2);
  }
  // reja del fondo
  for (let x = 0; x < 320; x += 12) {
    rect(c, COLOR.M, x + 2, 108, 3, 14);
    rect(c, COLOR.W, x + 2, 106, 3, 2);
  }
  rect(c, COLOR.M, 0, 112, 320, 2);
  // suelo de nieve
  rect(c, COLOR.W, 0, 122, 320, 118);
  rect(c, COLOR.E, 0, 166, 320, 74);
  // sendero que cruza el parque
  rect(c, COLOR.K, 0, 168, 320, 18);
  rect(c, COLOR.M, 0, 168, 320, 2);
  rect(c, COLOR.O, 0, 184, 320, 2);
  for (let x = 6; x < 320; x += 26) rect(c, COLOR.E, x, 176, 10, 2);
  // huellas y montoncitos
  for (const [x, y] of [[20, 132], [110, 140], [210, 136], [300, 144], [70, 228], [180, 232], [280, 226]]) {
    rect(c, COLOR.C, x, y, 8, 2);
    rect(c, COLOR.W, x + 1, y - 2, 6, 2);
  }
}
