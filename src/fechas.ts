/** Los regalos abren del 16 al 25 de diciembre: el regalo 1 es el 16 y el 10 es Navidad. */
export const TOTAL_REGALOS = 10;
export const PRIMER_DIA_DEL_MES = 16;

/** Día del mes (16–25) en que abre el regalo n. */
export const diaDelMes = (n: number) => PRIMER_DIA_DEL_MES - 1 + n;

/** "2026-12-16" del regalo n. */
export const fechaDelRegalo = (n: number) => `2026-12-${String(diaDelMes(n)).padStart(2, '0')}`;
