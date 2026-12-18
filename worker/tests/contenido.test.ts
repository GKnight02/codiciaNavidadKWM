import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { aSql, leerContenido, revisar } from '../../scripts/contenido';
import { SPRITES } from '../../src/sprites/dibujos';

const raiz = join(import.meta.dirname, '..', '..');
const dias = leerContenido(readFileSync(join(raiz, 'docs/CONTENIDO.md'), 'utf8'));

describe('docs/CONTENIDO.md', () => {
  it('tiene los 10 días y cada config cumple el contrato de su juego', () => {
    expect(dias.map((d) => d.tipo)).toEqual(['nieve', 'caja', 'trineo', 'galletas', 'cascabeles', 'penales', 'michi', 'escudo', 'esquiva', 'makis']);
    const { errores, avisos } = revisar(dias);
    expect(errores).toEqual([]);
    // los 10 mensajes ya están escritos: no queda ningún TODO
    expect(avisos).toEqual([]);
  });

  it('los 5 primeros son fáciles y medios, con premios que cuestan de verdad', () => {
    expect(dias.slice(0, 5).map((d) => d.config.dificultad)).toEqual(['facil', 'facil', 'medio', 'medio', 'medio']);
    expect(dias.slice(5).every((d) => d.config.dificultad === undefined)).toBe(true);
  });

  it('los premios son las codicias acordados, en orden', () => {
    expect(dias.map((d) => d.premio)).toEqual([
      'Codicia: 3 chicles',
      'Codicia: 3 galletas rellenitas',
      'Codicia: una bolsa de gomitas',
      'Codicia: una bolsa grande de chifles',
      'Codicia: 3 helados de menos de 5 soles',
      'Codicia: 3 anticuchos',
      'Codicia: una cosa a elección de la tienda',
      'Codicia: 6 alitas',
      'Codicia: una pizza',
      'Codicia: un pedido de makis',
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
    malos[5].config.sobra = 1;
    malos[6].respuestas = [];
    // el día 8 ya no es trivia: se simula una para comprobar que el revisor sigue cuidando esa mecánica
    malos[7].tipo = 'trivia';
    malos[7].config = { enunciado: 'x', preguntas: 10, segundos: 12, fallos_max: 1 };
    malos[7].puntaje_min = null;
    malos[7].respuestas = Array.from({ length: 12 }, (_, i) => ({ texto: `P${i}`, opciones: ['a', 'b', 'c', 'd'], correcta: 0 }));
    (malos[7].respuestas as { correcta: number }[])[0].correcta = 9;
    malos[7].respuestas = malos[7].respuestas!.slice(0, 5);
    malos[8].respuestas = [{ texto: 'x', correcta: 'verdad' }];
    const { errores } = revisar(malos);
    expect(errores).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^Día 6: .*"sobra"/),
        expect.stringMatching(/^Día 7: .*"respuestas" debe ser null/),
        expect.stringMatching(/^Día 8: hacen falta al menos 11 preguntas/),
        expect.stringMatching(/^Día 8: la pregunta 1: "correcta"/),
        expect.stringMatching(/^Día 9: .*"respuestas" debe ser null/),
      ]),
    );
  });
});
