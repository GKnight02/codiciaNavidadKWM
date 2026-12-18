import { COLOR } from '../consola';

const r = (c: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number) => {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), w, h);
};

/** Chimenea con humito que sube. */
function chimenea(c: CanvasRenderingContext2D, x: number, y: number, t: number, n: number) {
  r(c, COLOR.N, x, y, 6, 6);
  r(c, COLOR.M, x + 1, y + 1, 4, 4);
  r(c, COLOR.W, x, y, 6, 1);
  c.save();
  for (let k = 0; k < 3; k++) {
    const f = (t * 0.7 + k / 3 + n * 0.17) % 1;
    c.globalAlpha = 0.85 * (1 - f);
    const tam = 2 + Math.floor(f * 3);
    r(c, COLOR.E, x + 2 + Math.sin(f * 6 + n) * 3, y - 2 - f * 13, tam, tam);
  }
  c.restore();
}

/** Luces que parpadean sobre una línea. */
function luces(c: CanvasRenderingContext2D, x: number, y: number, largo: number, t: number, n: number, paso = 5) {
  for (let k = 0; k * paso < largo; k++) {
    r(c, [COLOR.R, COLOR.Y, COLOR.C, COLOR.H][Math.floor(t * 2.5 + k + n) % 4], x + k * paso, y + (k % 2), 2, 2);
  }
}

/** Una casa vista desde arriba, de 32x32 px. Hay 6 modelos distintos, así cada manzana se reconoce. */
export function pintarCasa(c: CanvasRenderingContext2D, x: number, y: number, n: number, t: number) {
  const modelo = n % 6;
  r(c, COLOR.N, x, y, 32, 32);
  switch (modelo) {
    case 0: {
      // cabaña de madera a dos aguas: tejas en dos tonos y cumbrera con luces
      for (let k = 0; k < 14; k++) {
        r(c, k < 7 ? (k % 2 ? COLOR.M : COLOR.K) : k % 2 ? COLOR.K : COLOR.M, x + 2, y + 2 + k * 2, 28, 2);
        for (let q = 0; q < 7; q++) r(c, COLOR.N, x + 2 + q * 4 + (k % 2) * 2, y + 2 + k * 2, 1, 2);
      }
      r(c, COLOR.N, x + 2, y + 15, 28, 2);
      r(c, COLOR.W, x + 2, y + 2, 28, 3);
      r(c, COLOR.W, x + 20, y + 20, 10, 5);
      luces(c, x + 3, y + 14, 26, t, n, 4);
      chimenea(c, x + 22, y + 6, t, n);
      break;
    }
    case 1: {
      // teja roja a cuatro aguas: pirámide con aristas y nieve en la punta
      r(c, COLOR.R, x + 2, y + 2, 28, 28);
      for (let k = 0; k < 14; k++) {
        r(c, k % 2 ? COLOR.R : COLOR.O, x + 2 + k, y + 2 + k, 28 - k * 2, 1);
        r(c, k % 2 ? COLOR.R : COLOR.O, x + 2 + k, y + 29 - k, 28 - k * 2, 1);
      }
      for (let k = 0; k < 14; k++) {
        r(c, COLOR.N, x + 2 + k, y + 2 + k, 1, 1);
        r(c, COLOR.N, x + 29 - k, y + 2 + k, 1, 1);
        r(c, COLOR.N, x + 2 + k, y + 29 - k, 1, 1);
        r(c, COLOR.N, x + 29 - k, y + 29 - k, 1, 1);
      }
      r(c, COLOR.W, x + 11, y + 11, 10, 10);
      r(c, COLOR.E, x + 13, y + 13, 6, 6);
      r(c, COLOR.R, x + 15, y + 15, 2, 2); // moño
      luces(c, x + 4, y + 3, 24, t, n, 4);
      break;
    }
    case 2: {
      // azotea plana con arbolito navideño, regalos, tanque de agua y barandilla
      r(c, COLOR.B, x + 2, y + 2, 28, 28);
      r(c, COLOR.A, x + 2, y + 24, 28, 6);
      for (let k = 0; k < 28; k += 4) r(c, COLOR.C, x + 2 + k, y + 2, 2, 28 >> 3);
      r(c, COLOR.N, x + 2, y + 2, 28, 1);
      r(c, COLOR.H, x + 8, y + 12, 8, 4);
      r(c, COLOR.H, x + 9, y + 8, 6, 4);
      r(c, COLOR.H, x + 10, y + 5, 4, 3);
      r(c, COLOR.M, x + 11, y + 16, 2, 3);
      r(c, Math.floor(t * 3) % 2 ? COLOR.Y : COLOR.W, x + 11, y + 4, 2, 2);
      for (const [px, py] of [[10, 10], [13, 13], [9, 14]]) r(c, [COLOR.R, COLOR.Y, COLOR.C][(px + Math.floor(t * 2)) % 3], x + px, y + py, 1, 1);
      r(c, COLOR.R, x + 18, y + 16, 5, 4); // regalos
      r(c, COLOR.W, x + 20, y + 16, 1, 4);
      r(c, COLOR.Y, x + 24, y + 18, 4, 3);
      r(c, COLOR.N, x + 19, y + 5, 9, 9); // tanque
      r(c, COLOR.C, x + 20, y + 6, 7, 7);
      r(c, COLOR.W, x + 21, y + 7, 2, 2);
      break;
    }
    case 3: {
      // panadería: toldo de rayas, letrero y vapor del horno
      r(c, COLOR.K, x + 2, y + 2, 28, 28);
      for (let k = 0; k < 7; k++) r(c, k % 2 ? COLOR.W : COLOR.R, x + 2 + k * 4, y + 2, 4, 14);
      r(c, COLOR.N, x + 2, y + 16, 28, 2);
      for (let k = 0; k < 7; k++) r(c, k % 2 ? COLOR.W : COLOR.R, x + 2 + k * 4, y + 18, 4, 2); // flecos
      r(c, COLOR.M, x + 6, y + 22, 20, 6); // letrero
      r(c, COLOR.Y, x + 8, y + 24, 16, 2);
      r(c, COLOR.W, x + 2, y + 2, 28, 2);
      chimenea(c, x + 24, y + 4, t, n);
      break;
    }
    case 4: {
      // invernadero: techo de cristal con marcos, plantas dentro y luz cálida
      r(c, COLOR.C, x + 2, y + 2, 28, 28);
      for (let k = 0; k < 28; k += 7) {
        r(c, COLOR.W, x + 2 + k, y + 2, 1, 28);
        r(c, COLOR.W, x + 2, y + 2 + k, 28, 1);
      }
      for (const [px, py] of [[5, 6], [14, 5], [22, 8], [6, 16], [16, 15], [24, 17], [8, 24], [20, 23]]) {
        r(c, COLOR.H, x + px, y + py, 5, 4);
        r(c, COLOR.A, x + px + 1, y + py + 3, 3, 1);
        if ((px + Math.floor(t * 0.8)) % 3 === 0) r(c, COLOR.R, x + px + 2, y + py + 1, 1, 1);
      }
      r(c, COLOR.W, x + 3, y + 3, 4, 2);
      c.save();
      c.globalAlpha = 0.18 + Math.sin(t * 2 + n) * 0.06;
      r(c, COLOR.Y, x + 2, y + 2, 28, 28);
      c.restore();
      break;
    }
    default: {
      // casa con patio: techo en L, valla, muñeco de nieve y farolito
      r(c, COLOR.A, x + 2, y + 2, 28, 14);
      r(c, COLOR.A, x + 2, y + 2, 14, 28);
      for (let k = 0; k < 14; k += 2) r(c, COLOR.B, x + 2, y + 3 + k, 28, 1);
      r(c, COLOR.W, x + 2, y + 2, 28, 3);
      r(c, COLOR.W, x + 2, y + 5, 3, 25);
      r(c, COLOR.W, x + 17, y + 17, 13, 13); // patio de nieve
      r(c, COLOR.E, x + 17, y + 17, 13, 1);
      for (let k = 0; k < 13; k += 3) r(c, COLOR.M, x + 17 + k, y + 29, 2, 2); // valla
      r(c, COLOR.W, x + 21, y + 22, 6, 6); // muñeco: dos bolas y una nariz
      r(c, COLOR.W, x + 22, y + 19, 4, 4);
      r(c, COLOR.N, x + 22, y + 20, 1, 1);
      r(c, COLOR.N, x + 25, y + 20, 1, 1);
      r(c, COLOR.O, x + 24, y + 21, 2, 1);
      r(c, COLOR.R, x + 22, y + 22, 4, 1);
      r(c, Math.floor(t * 2) % 2 ? COLOR.Y : COLOR.O, x + 28, y + 24, 2, 3);
      chimenea(c, x + 8, y + 4, t, n);
      luces(c, x + 18, y + 14, 12, t, n, 4);
      break;
    }
  }
}
