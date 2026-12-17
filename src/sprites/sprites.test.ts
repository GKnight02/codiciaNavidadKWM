import { describe, expect, it } from 'vitest';
import { PALETA } from './paleta';
import { SPRITES } from './dibujos';
import { generarArbol } from './dibujos/sacrificios';
import * as iconos from './dibujos/iconos';
import * as caja from './dibujos/caja';

function revisar(nombre: string, d: readonly string[]) {
  const ancho = d[0].length;
  d.forEach((fila, y) => {
    expect(fila.length, `${nombre} fila ${y}`).toBe(ancho);
    for (const c of fila) expect(c === '.' || c in PALETA, `${nombre} letra ${c}`).toBe(true);
  });
}

describe('sprites', () => {
  it('todas las matrices son rectangulares y usan solo la paleta', () => {
    for (const [n, d] of Object.entries(SPRITES)) revisar(n, d);
    for (const [n, d] of Object.entries(iconos)) if (Array.isArray(d) && typeof d[0] === 'string') revisar(n, d as string[]);
    for (const [n, d] of Object.entries(caja)) if (Array.isArray(d) && typeof d[0] === 'string') revisar(n, d as string[]);
  });

  it('los premios miden 16x16', () => {
    for (const n of ['corazon', 'estrella', 'favor', 'bolsa_bodega', 'entrada_cine', 'confesion', 'makis', 'pelota', 'gata', 'perro', 'sardina', 'lata', 'vaso']) {
      expect(SPRITES[n].length, n).toBe(16);
      expect(SPRITES[n][0].length, n).toBe(16);
    }
  });

  it('el árbol se prende con cada sacrificio', () => {
    for (let d = 0; d <= 5; d++) revisar(`arbol ${d}`, generarArbol(d));
    const luces = (d: number) => generarArbol(d).join('').replace(/[^YRWC]/g, '').length;
    for (let d = 1; d <= 5; d++) expect(luces(d)).toBeGreaterThan(luces(d - 1));
  });
});
