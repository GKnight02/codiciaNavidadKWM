import { describe, expect, it } from 'vitest';
import { SPRITES } from '../../sprites/dibujos';
import { CUADROS_CABALLERO } from '../../sprites/dibujos/caballero';
import { DISENOS_VALE } from './TarjetaVale';

describe('diseños de los vales', () => {
  it('hay uno por día y ninguno repite la combinación completa', () => {
    expect(DISENOS_VALE).toHaveLength(10);
    const claves = DISENOS_VALE.map((d) => [d.modelo, d.textura, d.papel, d.talon, d.acento, d.cinta, d.adorno].join('|'));
    expect(new Set(claves).size).toBe(10);
    expect(new Set(DISENOS_VALE.map((d) => d.rotulo)).size).toBe(10);
  });

  it('cada adorno es un sprite que existe', () => {
    for (const d of DISENOS_VALE) expect(SPRITES[d.adorno], `sprite ${d.adorno}`).toBeDefined();
  });

  it('se usan los 5 modelos de papel y los días vecinos no se parecen', () => {
    expect(new Set(DISENOS_VALE.map((d) => d.modelo)).size).toBe(5);
    DISENOS_VALE.slice(1).forEach((d, i) => expect(d.modelo, `regalos ${i + 1} y ${i + 2}`).not.toBe(DISENOS_VALE[i].modelo));
  });
});

describe('caballero oscuro', () => {
  it('todas sus poses son de 32x32 y están registradas por nombre', () => {
    const nombres = Object.keys(CUADROS_CABALLERO);
    expect(nombres.length).toBeGreaterThanOrEqual(8);
    for (const n of nombres) {
      const m = SPRITES[n];
      expect(m, n).toBeDefined();
      expect(m).toHaveLength(32);
      expect(m.every((f) => f.length === 32)).toBe(true);
    }
  });
});
