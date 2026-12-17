import { Hono, type Context } from 'hono';
import type { Ctx, FilaDia } from '../entorno';
import { estaDesbloqueado, hoy } from '../fecha';
import {
  cargarDia,
  cargarVale,
  configPublica,
  demasiadosIntentos,
  esDeHabilidad,
  marcarAbierto,
  parseDia,
  pistasVisibles,
  puntajeDeEntrada,
  registrarIntento,
  valeDePrueba,
} from '../juego';
import {
  cargarPartida,
  crearPartida,
  demasiadasPartidas,
  responderRonda,
  TIPOS_RONDA,
  usarPartida,
} from '../partidas';

type Progreso = { intentos: number; completado_en: string | null };

async function progresoDe(db: D1Database, n: number): Promise<Progreso> {
  return (
    (await db.prepare('SELECT intentos, completado_en FROM progreso WHERE dia = ?').bind(n).first<Progreso>()) ?? {
      intentos: 0,
      completado_en: null,
    }
  );
}

/** Ella: el día existe y ya está desbloqueado según la fecha de Lima. */
async function diaAbierto(c: Context<Ctx>): Promise<FilaDia | Response> {
  const n = parseDia(c.req.param('n'));
  if (n === null) return c.json({ error: 'dia_invalido' }, 404);
  if (!estaDesbloqueado(n, hoy(c.env), c.env.FECHA_INICIO)) return c.json({ error: 'aun_no' }, 403);
  const fila = await cargarDia(c.env.DB, n);
  if (!fila) return c.json({ error: 'dia_invalido' }, 404);
  return fila;
}

/** Admin: cualquier día, sin mirar la fecha. */
async function diaCualquiera(c: Context<Ctx>): Promise<FilaDia | Response> {
  const n = parseDia(c.req.param('n'));
  const fila = n === null ? null : await cargarDia(c.env.DB, n);
  if (!fila) return c.json({ error: 'dia_invalido' }, 404);
  return fila;
}

function fallosDe(valor: unknown): number {
  const n = Number(valor);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
}

type Cuerpo = Record<string, unknown>;
const leerCuerpo = (c: Context<Ctx>) => c.req.json<Cuerpo>().catch(() => ({}) as Cuerpo);

/**
 * Cierra una partida (ganada o perdida) y arma el resultado.
 * Ella: guarda el intento y, si ganó, el vale. Vista previa: no guarda nada.
 */
async function cerrar(c: Context<Ctx>, fila: FilaDia, gano: boolean, detalle: string, prueba: boolean, fallosPrevios: number) {
  if (prueba) {
    const intentos = fallosPrevios + 1;
    return {
      correcto: gano,
      intentos,
      pistas: gano ? [] : pistasVisibles(fila, intentos),
      vale: gano ? valeDePrueba(fila) : null,
      prueba: true,
    };
  }
  const db = c.env.DB;
  const previo = await progresoDe(db, fila.dia);
  if (previo.completado_en) {
    // Idempotente: jugar otra vez no crea un segundo vale.
    return { correcto: gano, yaCompletado: true, intentos: previo.intentos, pistas: [], vale: gano ? await cargarVale(db, fila.dia) : null };
  }
  const intentos = await registrarIntento(db, fila.dia, gano, detalle);
  return {
    correcto: gano,
    intentos,
    pistas: gano ? [] : pistasVisibles(fila, intentos),
    vale: gano ? await cargarVale(db, fila.dia) : null,
  };
}

/** Las rutas de juego son las mismas para ella (/dias) y para la vista previa (/admin/dias). */
export function montarJuego(app: Hono<Ctx>, base: string, prueba: boolean) {
  const cargar = prueba ? diaCualquiera : diaAbierto;

  app.get(`${base}/:n`, async (c) => {
    const fila = await cargar(c);
    if (fila instanceof Response) return fila;
    const publico = { dia: fila.dia, titulo: fila.titulo, tipo: fila.tipo, config: configPublica(fila) };
    if (prueba) return c.json({ ...publico, completado: false, intentos: 0, pistas: [], vale: null, prueba: true });
    await marcarAbierto(c.env.DB, fila.dia);
    const p = await progresoDe(c.env.DB, fila.dia);
    const completado = Boolean(p.completado_en);
    return c.json({
      ...publico,
      completado,
      intentos: p.intentos,
      pistas: completado ? [] : pistasVisibles(fila, p.intentos),
      vale: completado ? await cargarVale(c.env.DB, fila.dia) : null,
    });
  });

  /** Empieza una partida: semilla para los de habilidad, primera ronda para trivia y engaño. */
  app.post(`${base}/:n/partida`, async (c) => {
    const fila = await cargar(c);
    if (fila instanceof Response) return fila;
    if (await demasiadasPartidas(c.env.DB, fila.dia)) return c.json({ error: 'muy_rapido' }, 429);
    return c.json(await crearPartida(c.env.DB, fila, prueba));
  });

  /** Trivia y engaño: responde la ronda en curso. */
  app.post(`${base}/:n/partida/:id/responder`, async (c) => {
    const fila = await cargar(c);
    if (fila instanceof Response) return fila;
    if (!TIPOS_RONDA.has(fila.tipo)) return c.json({ error: 'usa_puntaje' }, 400);
    const cuerpo = await leerCuerpo(c);
    const partida = await cargarPartida(c.env.DB, c.req.param('id'), fila, prueba);
    if (!partida) return c.json({ error: 'partida_invalida' }, 404);
    const r = await responderRonda(c.env.DB, fila, partida, cuerpo.respuesta);
    if (!r) return c.json({ error: 'partida_cerrada' }, 409);
    if (!r.fin) return c.json(r);
    const resultado = await cerrar(c, fila, r.fin === 'ganada', `${fila.tipo}: ${r.aciertos} bien, ${r.errores} mal`, prueba, fallosDe(cuerpo.fallos));
    return c.json({ ...r, resultado });
  });

  /** Penales, michi y shooter: el puntaje solo vale con una partida que duró lo que dura el juego. */
  app.post(`${base}/:n/puntaje`, async (c) => {
    const fila = await cargar(c);
    if (fila instanceof Response) return fila;
    if (!esDeHabilidad(fila)) return c.json({ error: 'usa_partida' }, 400);
    const cuerpo = await leerCuerpo(c);
    const puntaje = puntajeDeEntrada(cuerpo.puntaje);
    if (puntaje === null) return c.json({ error: 'puntaje_invalido' }, 400);
    if (!prueba && (await demasiadosIntentos(c.env.DB, fila.dia))) return c.json({ error: 'muy_rapido' }, 429);
    const partida = await cargarPartida(c.env.DB, cuerpo.partida, fila, prueba);
    const chequeo = await usarPartida(c.env.DB, fila, partida, puntaje);
    if (!chequeo.ok) return c.json({ error: chequeo.error }, 400);
    const gano = puntaje >= (fila.puntaje_min ?? 1);
    return c.json(await cerrar(c, fila, gano, `puntaje ${puntaje}`, prueba, fallosDe(cuerpo.fallos)));
  });
}

export const dias = new Hono<Ctx>();
montarJuego(dias, '/dias', false);
