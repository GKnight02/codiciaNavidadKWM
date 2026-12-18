/**
 * Sprites de los juegos navideños de los días 1 al 5: carbón, roca nevada y canasta.
 * Se dibujan con código, igual que los de codicias.ts.
 */
import { lienzo } from './codicias';

/** Carbón (16x16): una piedra oscura con brasitas fresa, para que se note que no es un adorno. */
function dibujarCarbon() {
  const l = lienzo(16, 16);
  l.circulo(8, 9, 5.6, 'A', 'N');
  l.rect(3, 8, 3, 3, 'N');
  l.rect(9, 11, 4, 2, 'N');
  l.rect(5, 4, 3, 2, 'B');
  l.px(9, 6, 'B');
  l.px(10, 7, 'B');
  l.px(6, 7, 'C');
  l.px(10, 10, 'R');
  l.px(5, 12, 'R');
  l.px(11, 9, 'O');
  return l.fin();
}

/** Roca con nieve encima (16x16). */
function dibujarRoca() {
  const l = lienzo(16, 16);
  l.circulo(8, 10, 6, 'B', 'N');
  l.rect(2, 12, 12, 3, 'A');
  l.rect(4, 6, 5, 3, 'C');
  // nieve en la cima
  l.rect(4, 3, 8, 3, 'W');
  l.rect(3, 5, 10, 2, 'W');
  l.rect(5, 7, 2, 1, 'W');
  l.rect(9, 7, 3, 1, 'E');
  l.rect(3, 4, 1, 1, 'N');
  l.rect(12, 4, 1, 1, 'N');
  l.rect(5, 2, 6, 1, 'N');
  return l.fin();
}

/** Canasta de mimbre con moño fresa (24x16). */
function dibujarCanasta() {
  const l = lienzo(24, 16);
  // asa
  l.rect(4, 0, 16, 1, 'N');
  l.rect(3, 1, 1, 6, 'N');
  l.rect(20, 1, 1, 6, 'N');
  l.rect(4, 1, 1, 5, 'K');
  l.rect(19, 1, 1, 5, 'K');
  l.rect(5, 1, 14, 1, 'K');
  // cuerpo
  l.caja(1, 6, 22, 9, 'K');
  l.rect(1, 6, 22, 2, 'M');
  l.rect(1, 10, 22, 1, 'M');
  l.rect(1, 13, 22, 1, 'M');
  for (let x = 3; x < 22; x += 4) {
    l.rect(x, 8, 1, 2, 'M');
    l.rect(x + 2, 11, 1, 2, 'M');
  }
  l.rect(1, 6, 22, 1, 'O');
  // moño
  l.rect(9, 7, 6, 3, 'R');
  l.rect(11, 6, 2, 5, 'Y');
  return l.fin();
}

export const carbon = dibujarCarbon();
export const roca = dibujarRoca();
export const canasta = dibujarCanasta();
