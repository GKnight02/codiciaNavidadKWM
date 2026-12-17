import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { aSql, leerContenido, revisar } from '../../scripts/contenido';
import { SPRITES } from '../../src/sprites/dibujos';

const raiz = join(import.meta.dirname, '..', '..');
const dias = leerContenido(readFileSync(join(raiz, 'docs/CONTENIDO.md'), 'utf8'));

describe('docs/CONTENIDO.md', () => {
  it('tiene los 5 días y cada config cumple el contrato de su juego', () => {
    expect(dias.map((d) => d.tipo)).toEqual(['penales', 'michi', 'trivia', 'engano', 'shooter']);
    expect(revisar(dias)).toEqual({ errores: [], avisos: [] });
  });

  it('los premios son los sacrificios acordados, en orden', () => {
    expect(dias.map((d) => d.premio)).toEqual([
      'Sacrificio: un solo favor',
      'Sacrificio: una sola cosa de la bodega',
      'Sacrificio: una entrada al cine',
      'Sacrificio: una sola confesión',
      'Sacrificio: un pedido de makis',
    ]);
  });

  it('cada tipo existe en registro.ts', () => {
    const registro = readFileSync(join(raiz, 'src/juegos/registro.ts'), 'utf8');
    for (const d of dias) expect(registro, `día ${d.dia}: ${d.tipo}`).toContain(`\n  ${d.tipo}: lazy(`);
  });

  it('los sprites de premio existen', () => {
    for (const d of dias) expect(SPRITES[d.premio_sprite], `día ${d.dia}: ${d.premio_sprite}`).toBeDefined();
  });

  it('la migración generada está al día con CONTENIDO.md', () => {
    const migracion = readFileSync(join(raiz, 'migrations/0004_dias.sql'), 'utf8');
    expect(migracion.replace(/\r\n/g, '\n')).toBe(aSql(dias));
  });

  it('el revisor detecta días que no se pueden ganar', () => {
    const malos = structuredClone(dias);
    malos[0].config.sobra = 1;
    malos[1].respuestas = [];
    (malos[2].respuestas as { correcta: number }[])[0].correcta = 9;
    malos[2].respuestas = malos[2].respuestas!.slice(0, 5);
    malos[3].respuestas = (malos[3].respuestas as { correcta: string }[]).map((f) => ({ ...f, correcta: 'engano' }));
    const { errores } = revisar(malos);
    expect(errores).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^Día 1: .*"sobra"/),
        expect.stringMatching(/^Día 2: .*"respuestas" debe ser null/),
        expect.stringMatching(/^Día 3: hacen falta al menos 11 preguntas/),
        expect.stringMatching(/^Día 3: la pregunta 1: "correcta"/),
        expect.stringMatching(/^Día 4: debe haber frases de verdad y de engaño/),
      ]),
    );
  });
});
