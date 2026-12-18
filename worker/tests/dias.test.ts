import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { leerContenido } from '../../scripts/contenido';
import { entrar, entrarAdmin, ganarDia, json, nuevoEnv } from './ayuda';

const dias = leerContenido(readFileSync(join(import.meta.dirname, '..', '..', 'docs/CONTENIDO.md'), 'utf8'));

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-21T15:00:00Z'));
});
afterAll(() => vi.useRealTimers());

/** Los 10 días se pueden ganar desde la vista previa, como haría él antes de mandárselo. */
describe('los 10 días se pueden ganar desde /api/admin/dias/:n', () => {
  const env = nuevoEnv({ FECHA_SIMULADA: '2026-11-01' });
  for (const d of dias) {
    it(`día ${d.dia} · ${d.tipo}`, async () => {
      const cookie = await entrarAdmin(env);
      const r = await ganarDia(env, cookie, '/api/admin/dias', d.dia);
      expect(r.correcto).toBe(true);
      expect(r.vale?.premio).toBe(d.premio);
    });
  }
});

/** Y ella los gana uno por uno, del 16 al 25. */
describe('ella juega del 16 al 25', () => {
  it('gana las 10 codicias', async () => {
    const env = nuevoEnv({ FECHA_SIMULADA: '2026-12-25' });
    const cookie = await entrar(env);
    for (const d of dias) expect((await ganarDia(env, cookie, '/api/dias', d.dia)).correcto).toBe(true);
    const estado = await json(env, '/api/estado', cookie);
    expect(estado.completados).toBe(10);
    expect((await json(env, '/api/vales', cookie)).vales).toHaveLength(10);
  });
});
