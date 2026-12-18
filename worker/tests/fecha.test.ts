import { describe, expect, it } from 'vitest';
import { diasDesbloqueados, estaDesbloqueado, fechaApertura, hoy, hoyEnLima, sumarDias } from '../fecha';

describe('hoy en Lima', () => {
  it('usa la zona de Lima (UTC-5), no UTC', () => {
    // 3:30 UTC del 12 de diciembre = 22:30 del 11 en Lima.
    expect(hoyEnLima(new Date('2026-12-12T03:30:00Z'))).toBe('2026-12-11');
    // 5:00 UTC = medianoche en Lima: ya es 12.
    expect(hoyEnLima(new Date('2026-12-12T05:00:00Z'))).toBe('2026-12-12');
  });

  it('FECHA_SIMULADA reemplaza a hoy solo si es válida', () => {
    const ahora = new Date('2026-12-12T15:00:00Z');
    expect(hoy({ FECHA_SIMULADA: '2026-12-25' }, ahora)).toBe('2026-12-25');
    expect(hoy({ FECHA_SIMULADA: 'mañana' }, ahora)).toBe('2026-12-12');
    expect(hoy({}, ahora)).toBe('2026-12-12');
  });

  it('suma días cruzando meses y años', () => {
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01');
    expect(fechaApertura('2026-12-30', 5)).toBe('2027-01-03');
  });
});

describe('desbloqueo', () => {
  const inicio = '2026-12-16';

  it('abre un regalo por día, del 16 al 25', () => {
    expect(estaDesbloqueado(1, '2026-12-15', inicio)).toBe(false);
    expect(estaDesbloqueado(1, '2026-12-16', inicio)).toBe(true);
    expect(estaDesbloqueado(2, '2026-12-16', inicio)).toBe(false);
    expect(estaDesbloqueado(2, '2026-12-17', inicio)).toBe(true);
    expect(estaDesbloqueado(6, '2026-12-20', inicio)).toBe(false);
    expect(estaDesbloqueado(6, '2026-12-21', inicio)).toBe(true);
    expect(estaDesbloqueado(10, '2026-12-24', inicio)).toBe(false);
    expect(estaDesbloqueado(10, '2026-12-25', inicio)).toBe(true);
    expect(diasDesbloqueados('2026-12-18', inicio)).toBe(3);
    expect(diasDesbloqueados('2027-01-10', inicio)).toBe(10);
  });

  it('un día saltado sigue abierto después', () => {
    expect(estaDesbloqueado(1, '2026-12-28', inicio)).toBe(true);
  });

  it('rechaza días fuera de rango', () => {
    expect(estaDesbloqueado(0, '2027-01-01', inicio)).toBe(false);
    expect(estaDesbloqueado(11, '2027-01-01', inicio)).toBe(false);
    expect(estaDesbloqueado(1.5, '2027-01-01', inicio)).toBe(false);
  });
});
