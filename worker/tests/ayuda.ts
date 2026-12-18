import { expect, vi } from 'vitest';
import app from '../index';
import type { Env } from '../entorno';
import { crearD1 } from './d1falsa';

export const FRASE = 'Amistad no lineal';

export function nuevoEnv(extra: Partial<Env> = {}): Env {
  return {
    DB: crearD1(),
    FRASE_ENTRADA: FRASE,
    CLAVE_ADMIN: 'clave-secreta',
    FIRMA_COOKIE: 'firma-de-prueba-con-mas-de-32-caracteres',
    FECHA_INICIO: '2026-12-16',
    WHATSAPP: '51999999999',
    FECHA_SIMULADA: '2026-12-25',
    ...extra,
  };
}

export function cookiesDe(res: Response): string {
  return res.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ');
}

export async function entrar(env: Env): Promise<string> {
  const res = await app.request('/api/entrar', { method: 'POST', body: JSON.stringify({ frase: '  amistad NO lineal! ' }), headers: { 'Content-Type': 'application/json' } }, env);
  expect(res.status).toBe(200);
  return cookiesDe(res);
}

export async function entrarAdmin(env: Env): Promise<string> {
  const res = await app.request('/api/admin/entrar', { method: 'POST', body: JSON.stringify({ frase: FRASE, clave: 'clave-secreta' }) }, env);
  expect(res.status).toBe(200);
  return cookiesDe(res);
}

export function pedir(env: Env, ruta: string, cookie: string, cuerpo?: unknown) {
  return app.request(
    ruta,
    cuerpo === undefined
      ? { headers: { Cookie: cookie } }
      : { method: 'POST', body: JSON.stringify(cuerpo), headers: { Cookie: cookie, 'Content-Type': 'application/json' } },
    env,
  );
}

export async function json(env: Env, ruta: string, cookie: string, cuerpo?: unknown) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (await pedir(env, ruta, cookie, cuerpo)).json<any>();
}

/** Lo que solo sabe el servidor: la respuesta de la ronda en curso (para jugar sin adivinar). */
export async function respuestaEnCurso(env: Env, id: string): Promise<string> {
  const fila = await env.DB.prepare('SELECT datos FROM partidas WHERE id = ?').bind(id).first<{ datos: string }>();
  return JSON.parse(fila!.datos).ronda.correcta;
}

/** Una respuesta que seguro está mal para la ronda en curso. */
export async function respuestaMala(env: Env, id: string): Promise<string> {
  const buena = await respuestaEnCurso(env, id);
  if (buena === 'verdad') return 'engano';
  if (buena === 'engano') return 'verdad';
  return String((Number(buena) + 1) % 3);
}

/** La mecánica de trivia sigue en el servidor aunque el día 8 sea «escudo»: se prueba convirtiendo ese día en trivia. */
export async function prepararTrivia(env: Env) {
  const preguntas = Array.from({ length: 12 }, (_, i) => ({ texto: `Pregunta ${i + 1}`, opciones: ['a', 'b', 'c', 'd'], correcta: 0 }));
  await env.DB.prepare(`UPDATE dias SET tipo = 'trivia', config = ?, respuestas = ?, puntaje_min = NULL WHERE dia = 8`)
    .bind(JSON.stringify({ enunciado: 'x', preguntas: 10, segundos: 12, fallos_max: 1 }), JSON.stringify(preguntas))
    .run();
}

/** Avanza el reloj que ve el servidor (Date.now). */
export function adelantar(ms: number) {
  vi.setSystemTime(Date.now() + ms);
}

/**
 * Juega un día entero y lo gana: pide partida, espera lo que dura (habilidad) o contesta bien
 * cada ronda (trivia/engaño). `base` es /api/dias o /api/admin/dias.
 */
export async function ganarDia(env: Env, cookie: string, base: string, n: number) {
  const dia = await json(env, `${base}/${n}`, cookie);
  const partida = await json(env, `${base}/${n}/partida`, cookie, {});
  if (partida.ronda) {
    let r = { fin: null as string | null, resultado: undefined as unknown };
    while (!r.fin) {
      r = await json(env, `${base}/${n}/partida/${partida.id}/responder`, cookie, { respuesta: await respuestaEnCurso(env, partida.id) });
    }
    return r.resultado as { correcto: boolean; vale: { premio: string; mensaje: string } | null; yaCompletado?: boolean };
  }
  const segundos = dia.tipo === 'penales' ? (dia.config.tiros ?? 5) * 2.5 : (dia.config.minimo_seg ?? dia.config.duracion_seg);
  adelantar(segundos * 1000 + 100);
  return json(env, `${base}/${n}/puntaje`, cookie, { puntaje: dia.config.meta, partida: partida.id });
}
