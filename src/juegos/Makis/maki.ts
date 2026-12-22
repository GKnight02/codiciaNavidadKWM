import { COLOR } from '../consola';

/** Círculo de píxeles (se dibuja por filas para que quede redondo y nítido). */
function disco(c: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
  c.fillStyle = color;
  for (let dy = -r; dy <= r; dy++) {
    const w = Math.round(Math.sqrt(r * r - dy * dy + r * 0.5));
    c.fillRect(cx - w, cy + dy, w * 2, 1);
  }
}

const punto = (c: CanvasRenderingContext2D, x: number, y: number, color: string, t = 1) => {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), t, t);
};

/**
 * Un maki visto de frente: aro de alga con brillo, arroz con granitos y el relleno de su sabor
 * (mango, salmón, pepino o queso) con su propio detalle. `m` es el radio.
 * Si `lleno`, ya está puesto en la bandeja: se ve apagado en azules con una palomita.
 */
export function dibujarMaki(c: CanvasRenderingContext2D, cx: number, cy: number, sabor: number, relleno: string, sombra: string, lleno = false, m = 7) {
  const f = Math.max(2, Math.round(m * 0.5));
  disco(c, cx, cy, m, COLOR.N);
  const aro = m >= 10 ? 3 : 2;
  disco(c, cx, cy, m - aro, lleno ? COLOR.B : COLOR.W);
  if (!lleno) {
    // brillo del alga en el arco de arriba a la izquierda
    for (let a = 3.3; a < 4.5; a += m >= 12 ? 0.12 : 0.22) punto(c, cx + Math.cos(a) * (m - 1), cy + Math.sin(a) * (m - 1), COLOR.B);
    // granitos de arroz entre el alga y el relleno
    const n = m >= 12 ? 14 : 8;
    const rr = (m - aro + f + 1) / 2;
    for (let k = 0; k < n; k++) {
      const a = k * ((Math.PI * 2) / n) + 0.35;
      punto(c, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, k % 3 === 0 ? COLOR.Y : COLOR.E);
    }
  }
  disco(c, cx, cy, f + 1, lleno ? COLOR.A : sombra);
  disco(c, cx, cy, f, lleno ? COLOR.C : relleno);

  if (!lleno && f >= 3) {
    if (sabor === 0) {
      // mango: tajadas con vetas
      c.fillStyle = COLOR.O;
      c.fillRect(cx - Math.floor(f / 2) - 1, cy - f + 2, 1, f * 2 - 3);
      c.fillRect(cx + Math.floor(f / 2), cy - f + 2, 1, f * 2 - 3);
      c.fillRect(cx - 1, cy + f - 3, 3, 1);
    } else if (sabor === 1) {
      // salmón: vetas rosadas y blancas
      c.fillStyle = COLOR.P;
      c.fillRect(cx - f + 1, cy - 1, f + 1, 1);
      c.fillRect(cx - 1, cy - f + 2, f - 1, 1);
      c.fillStyle = COLOR.W;
      c.fillRect(cx - 1, cy + 1, f, 1);
      if (f >= 5) c.fillRect(cx - f + 2, cy + f - 3, f - 1, 1);
    } else if (sabor === 2) {
      // pepino: cáscara, pulpa clara y semillitas
      disco(c, cx, cy, f - 1, COLOR.E);
      punto(c, cx, cy, COLOR.A);
      if (f >= 4) {
        punto(c, cx - 2, cy - 1, COLOR.A);
        punto(c, cx + 1, cy + 1, COLOR.A);
      }
    } else {
      // queso: agujeritos
      c.fillStyle = COLOR.K;
      const h = f >= 4 ? 2 : 1;
      c.fillRect(cx - f + 2, cy - 1, h, h);
      c.fillRect(cx + 1, cy + 1, h, h);
      if (f >= 5) c.fillRect(cx - 1, cy - f + 2, 2, 2);
    }
    // brillito de salsa
    c.fillStyle = COLOR.W;
    c.fillRect(cx - f + 1, cy - f + 1, f >= 5 ? 2 : 1, f >= 5 ? 2 : 1);
  }
  if (lleno) {
    // palomita: ya está puesto
    c.fillStyle = COLOR.Y;
    c.fillRect(cx - 4, cy, 2, 2);
    c.fillRect(cx - 2, cy + 2, 2, 2);
    c.fillRect(cx, cy, 2, 2);
    c.fillRect(cx + 2, cy - 2, 2, 2);
    c.fillRect(cx + 4, cy - 4, 2, 2);
  }
}
