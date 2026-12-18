/**
 * Partidas: cada juego empieza pidiéndole una partida al servidor.
 *
 * - Juegos de habilidad (penales, michi, esquiva, makis, shooter, nieve, caja, trineo, galletas, cascabeles): el servidor anota cuándo empezó y solo acepta
 *   el puntaje si pasó el tiempo real que dura el juego. Cada partida sirve para un solo puntaje.
 * - Juegos de rondas (trivia, engaño): el servidor sortea cada pregunta, guarda su respuesta y
 *   el reloj; el navegador solo ve la pregunta en curso. Contestar tarde cuenta como error.
 */
import type { FilaDia } from './entorno';
import { leerJson } from './juego';
import { normalizar } from './respuestas';

export const TIPOS_RONDA = new Set(['trivia', 'engano']);
export const TIPOS_HABILIDAD = new Set(['penales', 'michi', 'esquiva', 'makis', 'shooter', 'nieve', 'caja', 'trineo', 'galletas', 'cascabeles', 'escudo']);

/** Segundos acumulados mínimos (jugando muy bien) para terminar cada una de las 5 etapas de los makis. */
const ETAPAS_MAKIS = [20, 30, 40, 58, 70];

/** Partidas nuevas por minuto y día: frena a quien quiera probar a lo bruto. */
export const MAX_PARTIDAS_POR_MINUTO = 15;
/** Margen por la demora de la red al medir tiempos. */
const MARGEN_MS = 2500;

export type PreguntaTrivia = { texto: string; opciones: string[]; correcta: number };
export type FraseEngano = { texto: string; correcta: 'verdad' | 'engano' };

export type RondaPublica =
  | { tipo: 'pregunta'; numero: number; texto: string; opciones: string[]; segundos: number }
  | { tipo: 'frase'; numero: number; texto: string; segundos: number }
  | { tipo: 'trile'; numero: number; inicio: number; cambios: [number, number][]; ms: number; segundos: number };

type RondaPrivada = { publica: RondaPublica; correcta: string; limite_ms: number; servida_ms: number };

type Datos = { orden: number[]; usadas: number; aciertos: number; errores: number; ronda: RondaPrivada | null };

export type FilaPartida = {
  id: string;
  dia: number;
  prueba: number;
  semilla: number;
  inicio_ms: number;
  estado: 'jugando' | 'ganada' | 'perdida' | 'usada';
  datos: string;
};

export type Reglas = {
  /** Aciertos para ganar (rondas). */
  meta: number;
  /** Errores permitidos: uno más y se pierde la partida. */
  fallos_max: number;
  /** Segundos por pregunta (trivia) o por frase (engaño). */
  segundos: number;
};

/* ---------- azar criptográfico ---------- */

export function entero(n: number): number {
  if (n <= 1) return 0;
  const limite = Math.floor(0x100000000 / n) * n;
  const caja = new Uint32Array(1);
  do crypto.getRandomValues(caja);
  while (caja[0] >= limite);
  return caja[0] % n;
}

export function barajar<T>(lista: T[]): T[] {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const j = entero(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* ---------- reglas de cada tipo ---------- */

const numero = (v: unknown, porDefecto: number) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : porDefecto);

export function reglasDe(fila: FilaDia): Reglas {
  const c = leerJson<Record<string, unknown>>(fila.config, {});
  if (fila.tipo === 'trivia') return { meta: numero(c.preguntas, 10), fallos_max: numero(c.fallos_max, 1), segundos: numero(c.segundos, 12) };
  // engaño: 8 aciertos; la 4.ª lata de Mike's la deja fuera
  return { meta: numero(c.meta, 8), fallos_max: numero(c.latas, 4) - 1, segundos: numero(c.segundos, 15) };
}

/** Segundos mínimos que dura de verdad una partida de habilidad. */
export function duracionMinima(fila: FilaDia): number {
  const c = leerJson<Record<string, unknown>>(fila.config, {});
  if (fila.tipo === 'penales') return numero(c.tiros, 5) * 2.5;
  // caja y galletas duran lo que dura abrirlas; lo mínimo posible es `minimo_seg`
  if (typeof c.minimo_seg === 'number') return numero(c.minimo_seg, 15);
  return numero(c.duracion_seg, 45);
}

/** El puntaje más alto que se puede sacar de verdad (si no hay tope, Infinity). */
export function puntajeMaximo(fila: FilaDia, transcurridoMs: number): number {
  const c = leerJson<Record<string, unknown>>(fila.config, {});
  if (fila.tipo === 'penales') return numero(c.tiros, 5);
  if (fila.tipo === 'michi' || fila.tipo === 'esquiva' || fila.tipo === 'trineo' || fila.tipo === 'escudo') return Math.floor(transcurridoMs / 1000) + 1;
  // nieve: asoma un muñeco cada ~0,5 s como mucho (con margen: 3 por segundo)
  if (fila.tipo === 'nieve') return Math.floor(transcurridoMs / 1000) * 3 + 3;
  // caja: 1 si se abrió; galletas: las galletas bien hechas
  if (fila.tipo === 'caja') return 1;
  if (fila.tipo === 'galletas') return numero(c.rondas, 8);
  // cascabeles: el puntaje son las notas acertadas; no hay más que las de la canción
  if (fila.tipo === 'cascabeles') return numero(c.notas, 56);
  // makis: el puntaje son las etapas completas (de 5); cada una exige un mínimo de segundos acumulados
  if (fila.tipo === 'makis') {
    const seg = transcurridoMs / 1000 + 2.5;
    return ETAPAS_MAKIS.filter((min) => seg >= min).length;
  }
  // shooter: aparecen como mucho ~1,5 blancos por segundo y la cabeza vale 2
  if (fila.tipo === 'shooter') return Math.floor(transcurridoMs / 1000) * 3;
  return Infinity;
}

/* ---------- rondas ---------- */

function pool(fila: FilaDia): unknown[] {
  return leerJson<unknown[]>(fila.respuestas, []);
}

/** El trilero: la lata empieza bajo un vaso y se cambia de lugar; con cada lata va más rápido. */
function trile(numeroRonda: number, latas: number): { publica: RondaPublica; correcta: string; extraMs: number } {
  const inicio = entero(3);
  const cuantos = 6 + latas * 2;
  const ms = Math.max(210, 400 - latas * 55);
  const cambios: [number, number][] = [];
  let lata = inicio;
  for (let i = 0; i < cuantos; i++) {
    const a = entero(3);
    const b = (a + 1 + entero(2)) % 3;
    cambios.push([a, b]);
    if (lata === a) lata = b;
    else if (lata === b) lata = a;
  }
  // 1,2 s mostrando dónde está + la mezcla
  const extraMs = 1200 + cuantos * ms;
  return { publica: { tipo: 'trile', numero: numeroRonda, inicio, cambios, ms, segundos: 8 }, correcta: String(lata), extraMs };
}

function siguienteRonda(fila: FilaDia, d: Datos, ahora: number): RondaPrivada {
  const r = reglasDe(fila);
  const n = d.aciertos + d.errores + 1;
  const lista = pool(fila);
  if (fila.tipo === 'trivia') {
    const q = lista[d.orden[d.usadas % d.orden.length]] as PreguntaTrivia;
    d.usadas++;
    const perm = barajar(q.opciones.map((_, i) => i));
    return {
      publica: { tipo: 'pregunta', numero: n, texto: q.texto, opciones: perm.map((i) => q.opciones[i]), segundos: r.segundos },
      correcta: String(perm.indexOf(q.correcta)),
      limite_ms: r.segundos * 1000 + MARGEN_MS,
      servida_ms: ahora,
    };
  }
  // engaño: alterna una frase y un trile
  if (n % 2 === 0) {
    const t = trile(n, d.errores);
    return { publica: t.publica, correcta: t.correcta, limite_ms: t.extraMs + 8000 + MARGEN_MS, servida_ms: ahora };
  }
  if (d.usadas > 0 && d.usadas % d.orden.length === 0) d.orden = barajar(d.orden);
  const f = lista[d.orden[d.usadas % d.orden.length]] as FraseEngano;
  d.usadas++;
  return {
    publica: { tipo: 'frase', numero: n, texto: f.texto, segundos: r.segundos },
    correcta: f.correcta,
    limite_ms: r.segundos * 1000 + MARGEN_MS,
    servida_ms: ahora,
  };
}

/* ---------- base de datos ---------- */

export async function demasiadasPartidas(db: D1Database, dia: number): Promise<boolean> {
  const r = await db
    .prepare(`SELECT COUNT(*) AS total FROM partidas WHERE dia = ? AND creado_en >= datetime('now', '-60 seconds')`)
    .bind(dia)
    .first<{ total: number }>();
  return (r?.total ?? 0) >= MAX_PARTIDAS_POR_MINUTO;
}

export type PartidaPublica = {
  id: string;
  semilla: number;
  reglas?: Reglas;
  ronda?: RondaPublica;
};

export async function crearPartida(db: D1Database, fila: FilaDia, prueba: boolean, ahora = Date.now()): Promise<PartidaPublica> {
  const id = crypto.randomUUID();
  const semilla = entero(0x7fffffff);
  const datos: Datos = { orden: [], usadas: 0, aciertos: 0, errores: 0, ronda: null };
  const publica: PartidaPublica = { id, semilla };
  if (TIPOS_RONDA.has(fila.tipo)) {
    datos.orden = barajar(pool(fila).map((_, i) => i));
    datos.ronda = siguienteRonda(fila, datos, ahora);
    publica.reglas = reglasDe(fila);
    publica.ronda = datos.ronda.publica;
  }
  await db
    .prepare('INSERT INTO partidas (id, dia, prueba, semilla, inicio_ms, datos) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(id, fila.dia, prueba ? 1 : 0, semilla, ahora, JSON.stringify(datos))
    .run();
  return publica;
}

export async function cargarPartida(db: D1Database, id: unknown, fila: FilaDia, prueba: boolean): Promise<FilaPartida | null> {
  if (typeof id !== 'string' || id.length > 64) return null;
  const p = await db.prepare('SELECT * FROM partidas WHERE id = ?').bind(id).first<FilaPartida>();
  if (!p || p.dia !== fila.dia || Boolean(p.prueba) !== prueba) return null;
  return p;
}

export type RespuestaRonda = {
  correcto: boolean;
  tarde: boolean;
  aciertos: number;
  errores: number;
  fin: 'ganada' | 'perdida' | null;
  siguiente?: RondaPublica;
  /** Solo en el trile: dónde estaba la lata (se levantan los vasos). */
  revelar?: number;
};

/** Revisa la ronda en curso y prepara la siguiente. Devuelve null si la partida ya no admite respuestas. */
export async function responderRonda(
  db: D1Database,
  fila: FilaDia,
  partida: FilaPartida,
  respuesta: unknown,
  ahora = Date.now(),
): Promise<RespuestaRonda | null> {
  if (partida.estado !== 'jugando') return null;
  const d = leerJson<Datos>(partida.datos, { orden: [], usadas: 0, aciertos: 0, errores: 0, ronda: null });
  const ronda = d.ronda;
  if (!ronda) return null;
  const r = reglasDe(fila);
  const tarde = ahora - ronda.servida_ms > ronda.limite_ms;
  const dada = typeof respuesta === 'string' ? normalizar(respuesta.slice(0, 40)) : '';
  const correcto = !tarde && dada === ronda.correcta;
  if (correcto) d.aciertos++;
  else d.errores++;
  const fin = d.errores > r.fallos_max ? 'perdida' : d.aciertos >= r.meta ? 'ganada' : null;
  d.ronda = fin ? null : siguienteRonda(fila, d, ahora);
  const cambio = await db
    .prepare(`UPDATE partidas SET estado = ?, datos = ? WHERE id = ? AND estado = 'jugando' AND datos = ?`)
    .bind(fin ?? 'jugando', JSON.stringify(d), partida.id, partida.datos)
    .run();
  // Dos respuestas a la vez: solo cuenta la primera.
  if (!cambio.meta?.changes) return null;
  return {
    correcto,
    tarde,
    aciertos: d.aciertos,
    errores: d.errores,
    fin,
    siguiente: d.ronda?.publica,
    revelar: ronda.publica.tipo === 'trile' ? Number(ronda.correcta) : undefined,
  };
}

export type ChequeoPuntaje = { ok: true } | { ok: false; error: 'partida_invalida' | 'muy_pronto' | 'puntaje_invalido' };

/** Un puntaje vale si viene de una partida abierta de este día; si gana, además tuvo que durar lo que dura el juego. */
export async function usarPartida(
  db: D1Database,
  fila: FilaDia,
  partida: FilaPartida | null,
  puntaje: number,
  ahora = Date.now(),
): Promise<ChequeoPuntaje> {
  if (!partida || partida.estado !== 'jugando') return { ok: false, error: 'partida_invalida' };
  const transcurrido = ahora - partida.inicio_ms;
  // Perder se puede rápido (un penal fallado al toque); ganar exige jugar el tiempo real del juego.
  const gana = puntaje >= (fila.puntaje_min ?? 1);
  if (gana && transcurrido < duracionMinima(fila) * 1000 - 500) return { ok: false, error: 'muy_pronto' };
  if (puntaje > puntajeMaximo(fila, transcurrido)) return { ok: false, error: 'puntaje_invalido' };
  const r = await db.prepare(`UPDATE partidas SET estado = 'usada' WHERE id = ? AND estado = 'jugando'`).bind(partida.id).run();
  if (!r.meta?.changes) return { ok: false, error: 'partida_invalida' };
  return { ok: true };
}
