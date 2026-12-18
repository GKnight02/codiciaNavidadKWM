import { COLOR } from './consola';

/**
 * Decorado nocturno de los juegos navideños (días 1 a 5): cielo en bandas duras, estrellas que titilan,
 * casitas con ventanas, piso de nieve y copos. Todo en el lienzo de 320 px de ancho.
 */
export function pintarNoche(c: CanvasRenderingContext2D, t: number, ancho: number, alto: number, suelo: number, opciones: { casitas?: boolean; desplazo?: number } = {}) {
  const desplazo = opciones.desplazo ?? 0;
  c.fillStyle = COLOR.N;
  c.fillRect(0, 0, ancho, Math.round(alto * 0.3));
  c.fillStyle = COLOR.A;
  c.fillRect(0, Math.round(alto * 0.3), ancho, alto);
  c.fillStyle = COLOR.B;
  c.fillRect(0, suelo - 70, ancho, 12);
  c.fillStyle = COLOR.A;
  c.fillRect(0, suelo - 58, ancho, 12);
  for (let i = 0; i < 18; i++) {
    c.fillStyle = Math.floor(t * 2 + i) % 3 ? COLOR.E : COLOR.W;
    c.fillRect((i * 53) % ancho, 6 + ((i * 29) % 80), 2, 2);
  }
  if (opciones.casitas) {
    const ancho1 = 56;
    const base = -(((desplazo * 0.3) % ancho1) + ancho1) % ancho1;
    for (let i = 0; i < Math.ceil(ancho / ancho1) + 2; i++) {
      const x = Math.round(base + i * ancho1) - 8;
      const n = Math.floor((desplazo * 0.3) / ancho1) + i;
      c.fillStyle = COLOR.N;
      c.fillRect(x, suelo - 46, 44, 46);
      c.fillStyle = [COLOR.M, COLOR.A, COLOR.B][((n % 3) + 3) % 3];
      c.fillRect(x + 2, suelo - 44, 40, 44);
      c.fillStyle = COLOR.W;
      c.fillRect(x + 2, suelo - 44, 40, 4);
      for (let k = 0; k < 3; k++) {
        c.fillStyle = (n + k + Math.floor(t * 0.5)) % 3 ? COLOR.Y : COLOR.N;
        c.fillRect(x + 7 + k * 12, suelo - 30, 6, 8);
      }
    }
  }
  // piso de nieve
  c.fillStyle = COLOR.E;
  c.fillRect(0, suelo, ancho, alto - suelo);
  c.fillStyle = COLOR.W;
  c.fillRect(0, suelo, ancho, 4);
  c.fillStyle = COLOR.C;
  const paso = 22;
  const origen = -(((desplazo % paso) + paso) % paso);
  for (let k = 0; k < Math.ceil(ancho / paso) + 1; k++) c.fillRect(Math.round(origen + k * paso) + 6, suelo + 12 + ((k + Math.floor(desplazo / paso)) % 3 + 3) % 3 * 4, 6, 2);
}

/** Copos que caen por delante de todo. */
export function pintarCopos(c: CanvasRenderingContext2D, t: number, ancho: number, alto: number) {
  c.fillStyle = COLOR.W;
  for (let i = 0; i < 20; i++) {
    const nx = (i * 43 + Math.sin(t * 0.9 + i) * 8 + ancho * 4) % ancho;
    const ny = (t * (10 + (i % 4) * 5) + i * 31) % alto;
    const g = i % 5 === 0 ? 2 : 1;
    c.fillRect(Math.round(nx), Math.round(ny), g, g);
  }
}

/** Rótulo grande con rebote (¡BIEN!, ¡CUIDADO!...). `t` son los segundos desde que apareció. */
export function pintarRotulo(c: CanvasRenderingContext2D, texto: string, t: number, ancho: number, y: number, color: string) {
  const k = Math.min(1, t / 0.25);
  const esc = 0.3 + 0.7 * k + Math.sin(k * Math.PI) * 0.4;
  c.save();
  c.translate(ancho / 2, y);
  c.scale(esc, esc);
  c.font = 'bold 26px "Pixelify Sans", monospace';
  c.textAlign = 'center';
  c.fillStyle = COLOR.N;
  c.fillText(texto, 2, 10);
  c.fillStyle = color;
  c.fillText(texto, 0, 8);
  c.restore();
}

/** Corazoncitos de vida (llenos o apagados). */
export function pintarVidas(c: CanvasRenderingContext2D, vidas: number, max: number, x: number, y: number) {
  for (let i = 0; i < max; i++) {
    const viva = i < vidas;
    c.fillStyle = COLOR.N;
    c.fillRect(x + i * 15 - 1, y - 1, 12, 12);
    c.fillStyle = viva ? COLOR.R : COLOR.B;
    c.fillRect(x + i * 15, y, 10, 10);
    c.fillStyle = viva ? COLOR.W : COLOR.A;
    c.fillRect(x + i * 15 + 2, y + 2, 3, 2);
  }
}
