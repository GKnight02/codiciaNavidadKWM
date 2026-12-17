import { COLOR } from './consola';

/** Cuadritos que salen disparados (polvo, chispas, confeti). Se encogen en vez de desvanecerse. */
export type Particula = { x: number; y: number; vx: number; vy: number; vida: number; max: number; color: string; tam: number; g: number };

export const CONFETI = [COLOR.Y, COLOR.R, COLOR.W, COLOR.C, COLOR.H];
export const rnd = (a: number, b: number) => a + Math.random() * (b - a);

type Opciones = { v?: number; arriba?: number; g?: number; vida?: number; tam?: number };

export function lanzar(lista: Particula[], x: number, y: number, n: number, colores: string[], o: Opciones = {}) {
  for (let i = 0; i < n; i++) {
    const ang = rnd(0, Math.PI * 2);
    const v = rnd(0.3, 1) * (o.v ?? 80);
    const vida = rnd(0.5, 1) * (o.vida ?? 0.8);
    lista.push({ x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v - (o.arriba ?? 0), vida, max: vida, color: colores[i % colores.length], tam: o.tam ?? (Math.random() < 0.3 ? 3 : 2), g: o.g ?? 220 });
  }
  if (lista.length > 160) lista.splice(0, lista.length - 160);
}

/** Mueve las partículas y devuelve las que siguen vivas. */
export function avanzar(lista: Particula[], dt: number): Particula[] {
  for (const q of lista) {
    q.vida -= dt;
    q.vy += q.g * dt;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
  }
  return lista.filter((q) => q.vida > 0);
}

export function pintarParticulas(c: CanvasRenderingContext2D, lista: Particula[]) {
  for (const q of lista) {
    const tam = Math.max(1, Math.ceil(q.tam * Math.min(1, (q.vida / q.max) * 1.6)));
    c.fillStyle = q.color;
    c.fillRect(Math.round(q.x), Math.round(q.y), tam, tam);
  }
}
