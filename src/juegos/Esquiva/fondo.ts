import { COLOR } from '../consola';

const r = (c: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number) => {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};
const luz = (c: CanvasRenderingContext2D, x: number, y: number, radio: number, alfa: number) => {
  c.save();
  c.fillStyle = COLOR.Y;
  for (let i = 3; i >= 1; i--) {
    c.globalAlpha = alfa * (1 - i / 4);
    const q = (radio * i) / 3;
    c.fillRect(Math.round(x - q), Math.round(y - q * 0.8), Math.round(q * 2), Math.round(q * 1.6));
  }
  c.restore();
};

/** Ventana con luz, cortinas y marco; `viva` la apaga y prende. */
function ventana(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, prendida: boolean) {
  r(c, COLOR.N, x - 1, y - 1, w + 2, h + 2);
  r(c, prendida ? COLOR.Y : COLOR.A, x, y, w, h);
  if (prendida) r(c, COLOR.W, x + 1, y + 1, 2, 2);
  r(c, COLOR.N, x + Math.floor(w / 2), y, 1, h);
  if (prendida) {
    r(c, COLOR.R, x, y, 2, h);
    r(c, COLOR.R, x + w - 2, y, 2, h);
  }
}

/** El pueblo nevado de fondo: cielo, montañas, bosque, edificios distintos, farolas, un árbol grande y el piso. */
export function pintarPaisaje(c: CanvasRenderingContext2D, t: number, ancho: number, suelo: number) {
  // cielo en bandas duras
  r(c, COLOR.N, -8, -8, ancho + 16, 56);
  r(c, COLOR.A, -8, 48, ancho + 16, 40);
  r(c, COLOR.B, -8, 88, ancho + 16, 40);
  // aurora que ondula
  c.save();
  c.globalAlpha = 0.28;
  for (let i = 0; i < 3; i++) {
    c.fillStyle = [COLOR.H, COLOR.C, COLOR.P][i];
    for (let x = 0; x < ancho; x += 4) c.fillRect(x, 40 + i * 8 + Math.round(Math.sin(x / 36 + t * 0.6 + i * 1.3) * 7), 4, 5);
  }
  c.restore();
  for (let i = 0; i < 26; i++) {
    c.fillStyle = Math.floor(t * 2 + i) % 3 ? COLOR.E : COLOR.W;
    c.fillRect((i * 53) % ancho, 6 + ((i * 29) % 100), 2, 2);
  }
  // luna con halo y cráteres
  c.save();
  c.globalAlpha = 0.12;
  r(c, COLOR.W, ancho - 78, 2, 58, 58);
  c.restore();
  r(c, COLOR.W, ancho - 62, 14, 24, 24);
  r(c, COLOR.A, ancho - 52, 14, 16, 16);
  r(c, COLOR.E, ancho - 66, 22, 4, 10);
  r(c, COLOR.C, ancho - 58, 28, 3, 3);

  // montañas lejanas con cara en sombra
  const base = suelo - 54;
  for (const [cx, alto, w] of [[40, 70, 130], [150, 88, 150], [260, 64, 120], [330, 78, 130]] as const) {
    for (let k = 0; k < alto; k += 3) {
      const ancho2 = (k / alto) * w;
      r(c, k < 10 ? COLOR.W : COLOR.B, cx - ancho2 / 2, base - alto + k, ancho2 / 2, 3);
      r(c, k < 10 ? COLOR.E : COLOR.A, cx, base - alto + k, ancho2 / 2, 3);
    }
  }
  r(c, COLOR.A, 0, base - 2, ancho, 60);

  // bosque lejano en siluetas
  for (let x = -6; x < ancho + 10; x += 17) {
    const h = 20 + ((x * 7) % 5) * 5;
    r(c, COLOR.N, x + 6, base - h + 14, 4, h);
    for (let k = 0; k < 3; k++) r(c, COLOR.N, x + 8 - (11 - k * 3), base - h + 4 + k * 7, (11 - k * 3) * 2, 8);
  }

  // el pueblo: iglesia con campanario, panadería, torre del reloj, casa y casita (todas distintas)
  const y0 = suelo;
  // 1) casita con chimenea (izq)
  {
    const x = 4;
    r(c, COLOR.N, x - 1, y0 - 47, 50, 48);
    r(c, COLOR.M, x, y0 - 46, 48, 46);
    for (let k = 0; k < 46; k += 6) r(c, COLOR.N, x, y0 - 46 + k + 5, 48, 1);
    for (let k = 0; k < 14; k += 2) {
      r(c, COLOR.N, x - 5 + k, y0 - 46 - k, 58 - k * 2, 2);
      r(c, k < 4 ? COLOR.W : COLOR.R, x - 3 + k, y0 - 46 - k, 54 - k * 2, 2);
    }
    r(c, COLOR.N, x + 36, y0 - 70, 8, 16);
    r(c, COLOR.M, x + 37, y0 - 69, 6, 14);
    for (let k = 0; k < 3; k++) {
      const f = (t * 0.5 + k / 3) % 1;
      c.save();
      c.globalAlpha = 0.6 * (1 - f);
      r(c, COLOR.E, x + 38 + Math.sin(f * 7) * 4, y0 - 74 - f * 22, 4 + f * 4, 4 + f * 3);
      c.restore();
    }
    ventana(c, x + 8, y0 - 32, 12, 14, Math.floor(t * 0.4) % 4 !== 0);
    ventana(c, x + 28, y0 - 32, 12, 14, true);
    r(c, COLOR.N, x + 17, y0 - 19, 14, 19);
    r(c, COLOR.K, x + 18, y0 - 18, 12, 18);
    r(c, COLOR.H, x + 20, y0 - 16, 8, 6);
    r(c, COLOR.R, x + 23, y0 - 14, 2, 2);
  }
  // 2) panadería con toldo de rayas
  {
    const x = 62;
    r(c, COLOR.N, x - 1, y0 - 41, 54, 42);
    r(c, COLOR.K, x, y0 - 40, 52, 40);
    r(c, COLOR.N, x - 3, y0 - 46, 58, 8);
    r(c, COLOR.W, x - 2, y0 - 46, 56, 4);
    for (let k = 0; k < 13; k++) r(c, k % 2 ? COLOR.W : COLOR.R, x + k * 4, y0 - 32, 4, 8);
    for (let k = 0; k < 13; k++) r(c, k % 2 ? COLOR.W : COLOR.R, x + k * 4, y0 - 24, 4, 3);
    r(c, COLOR.M, x + 6, y0 - 39, 40, 6);
    r(c, COLOR.Y, x + 9, y0 - 38, 34, 3);
    ventana(c, x + 6, y0 - 18, 16, 14, true);
    r(c, COLOR.N, x + 32, y0 - 19, 12, 19);
    r(c, COLOR.M, x + 33, y0 - 18, 10, 18);
    r(c, COLOR.Y, x + 40, y0 - 10, 2, 2);
  }
  // 3) torre del reloj (centro)
  {
    const x = 130;
    r(c, COLOR.N, x - 1, y0 - 85, 38, 86);
    r(c, COLOR.B, x, y0 - 84, 36, 84);
    r(c, COLOR.C, x, y0 - 84, 4, 84);
    for (let k = 0; k < 9; k++) r(c, COLOR.A, x + 4, y0 - 80 + k * 9, 28, 1);
    // tejado puntiagudo
    for (let k = 0; k < 20; k += 2) {
      r(c, COLOR.N, x + 17 - (20 - k) , y0 - 84 - k - 2, (20 - k) * 2 + 2, 2);
      r(c, k > 14 ? COLOR.W : COLOR.R, x + 18 - (20 - k), y0 - 84 - k - 2, (20 - k) * 2, 2);
    }
    r(c, COLOR.Y, x + 17, y0 - 110, 2, 4);
    // reloj con manecillas que giran
    r(c, COLOR.N, x + 6, y0 - 76, 24, 24);
    r(c, COLOR.W, x + 8, y0 - 74, 20, 20);
    const a = t * 0.8;
    const b = t * 0.07;
    for (let k = 0; k < 7; k++) {
      r(c, COLOR.N, x + 17 + Math.sin(a) * k * 1.3, y0 - 65 - Math.cos(a) * k * 1.3, 1, 1);
      if (k < 5) r(c, COLOR.R, x + 17 + Math.sin(b) * k * 1.3, y0 - 65 - Math.cos(b) * k * 1.3, 2, 2);
    }
    r(c, COLOR.N, x + 12, y0 - 44, 12, 16); // campanario
    r(c, COLOR.A, x + 13, y0 - 43, 10, 14);
    r(c, COLOR.Y, x + 16 + Math.round(Math.sin(t * 3)), y0 - 40, 4, 5);
    r(c, COLOR.N, x + 12, y0 - 19, 12, 19);
    r(c, COLOR.M, x + 13, y0 - 18, 10, 18);
  }
  // 4) iglesia con cruz y vitral
  {
    const x = 186;
    r(c, COLOR.N, x - 1, y0 - 56, 56, 57);
    r(c, COLOR.E, x, y0 - 55, 54, 55);
    for (let k = 0; k < 55; k += 8) r(c, COLOR.C, x, y0 - 55 + k + 7, 54, 1);
    for (let k = 0; k < 16; k += 2) {
      r(c, COLOR.N, x - 4 + k, y0 - 55 - k, 62 - k * 2, 2);
      r(c, k < 4 ? COLOR.W : COLOR.A, x - 2 + k, y0 - 55 - k, 58 - k * 2, 2);
    }
    r(c, COLOR.N, x + 25, y0 - 82, 4, 14); // cruz
    r(c, COLOR.N, x + 21, y0 - 78, 12, 4);
    r(c, COLOR.Y, x + 26, y0 - 81, 2, 12);
    r(c, COLOR.Y, x + 22, y0 - 77, 10, 2);
    // vitral redondo
    r(c, COLOR.N, x + 18, y0 - 46, 18, 18);
    for (let i = 0; i < 4; i++) r(c, [COLOR.R, COLOR.Y, COLOR.C, COLOR.H][(i + Math.floor(t)) % 4], x + 19 + (i % 2) * 8, y0 - 45 + Math.floor(i / 2) * 8, 8, 8);
    r(c, COLOR.N, x + 27, y0 - 45, 1, 16);
    r(c, COLOR.N, x + 19, y0 - 37, 16, 1);
    r(c, COLOR.N, x + 21, y0 - 24, 12, 24);
    r(c, COLOR.M, x + 22, y0 - 23, 10, 23);
    r(c, COLOR.N, x + 27, y0 - 23, 1, 23);
    ventana(c, x + 6, y0 - 22, 8, 14, true);
    ventana(c, x + 40, y0 - 22, 8, 14, true);
  }
  // 5) casita de ladrillo (der)
  {
    const x = 252;
    r(c, COLOR.N, x - 1, y0 - 37, 52, 38);
    r(c, COLOR.R, x, y0 - 36, 50, 36);
    for (let k = 0; k < 36; k += 4) {
      r(c, COLOR.N, x, y0 - 36 + k + 3, 50, 1);
      for (let q = (k / 4) % 2 ? 0 : 5; q < 50; q += 10) r(c, COLOR.N, x + q, y0 - 36 + k, 1, 3);
    }
    for (let k = 0; k < 12; k += 2) {
      r(c, COLOR.N, x - 4 + k, y0 - 36 - k, 58 - k * 2, 2);
      r(c, k < 4 ? COLOR.W : COLOR.M, x - 2 + k, y0 - 36 - k, 54 - k * 2, 2);
    }
    ventana(c, x + 8, y0 - 26, 12, 12, true);
    ventana(c, x + 30, y0 - 26, 12, 12, Math.floor(t * 0.5) % 3 !== 1);
    r(c, COLOR.N, x + 19, y0 - 14, 12, 14);
    r(c, COLOR.K, x + 20, y0 - 13, 10, 13);
    // corona de la puerta
    r(c, COLOR.H, x + 22, y0 - 11, 6, 5);
    r(c, COLOR.R, x + 24, y0 - 9, 2, 2);
  }
  // luces colgando de casa en casa
  for (let x = 40; x < 290; x += 3) {
    const y = y0 - 40 + Math.sin((x - 40) / 22) * 8;
    r(c, COLOR.N, x, y, 3, 1);
  }
  for (let x = 44; x < 290; x += 14) {
    const y = y0 - 38 + Math.sin((x - 40) / 22) * 8;
    r(c, [COLOR.R, COLOR.Y, COLOR.C, COLOR.H][Math.floor(t * 2 + x / 14) % 4], x, y, 3, 4);
  }
  // farolas con halo
  for (const x of [52, 118, 176, 244, 306]) {
    r(c, COLOR.N, x, y0 - 34, 3, 34);
    r(c, COLOR.Y, x - 3, y0 - 40, 9, 7);
    r(c, COLOR.N, x - 4, y0 - 42, 11, 3);
    luz(c, x + 1, y0 - 37, 16, 0.2 + Math.sin(t * 5 + x) * 0.02);
  }
  // arbolito navideño grande a un costado de la iglesia, con adornos que titilan
  for (let k = 0; k < 4; k++) {
    const w = 14 + k * 12;
    r(c, COLOR.N, 160 - w / 2 - 1, y0 - 58 + k * 10, w + 2, 12);
    r(c, COLOR.H, 160 - w / 2, y0 - 57 + k * 10, w, 10);
    r(c, COLOR.W, 160 - w / 2, y0 - 57 + k * 10, w, 2);
  }
  r(c, COLOR.M, 158, y0 - 18, 5, 18);
  r(c, COLOR.Y, 158, y0 - 64, 4, 6);
  for (let i = 0; i < 9; i++) r(c, Math.floor(t * 2.2 + i) % 2 ? [COLOR.R, COLOR.Y, COLOR.C][i % 3] : COLOR.N, 148 + ((i * 11) % 24), y0 - 52 + ((i * 13) % 32), 2, 2);

  // piso de nieve con montoncitos, huellas y adoquines
  r(c, COLOR.E, -8, suelo, ancho + 16, 120);
  r(c, COLOR.W, -8, suelo, ancho + 16, 4);
  for (let x = -6; x < ancho + 10; x += 30) {
    const h = 3 + ((x * 3) % 4);
    r(c, COLOR.W, x, suelo - h + 2, 22, h);
    r(c, COLOR.E, x + 2, suelo + 3, 18, 1);
  }
  for (let x = 4; x < ancho; x += 22) {
    r(c, COLOR.C, x, suelo + 12 + (x % 3) * 4, 6, 2);
    if (x % 44 === 4) r(c, COLOR.K, x + 8, suelo + 18, 3, 3); // adoquín asomando
  }
  // muñeco de nieve decorativo
  r(c, COLOR.W, 22, suelo - 12, 14, 12);
  r(c, COLOR.W, 25, suelo - 22, 8, 10);
  r(c, COLOR.N, 27, suelo - 19, 1, 1);
  r(c, COLOR.N, 30, suelo - 19, 1, 1);
  r(c, COLOR.O, 28, suelo - 17, 4, 1);
  r(c, COLOR.R, 25, suelo - 12, 8, 2);
  r(c, COLOR.N, 25, suelo - 25, 8, 3);
}
