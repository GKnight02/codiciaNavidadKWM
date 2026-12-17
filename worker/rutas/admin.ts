import { Hono } from 'hono';
import type { Ctx } from '../entorno';
import { ahoraSql, fechaApertura, hoy } from '../fecha';
import { parseDia } from '../juego';
import { igualSeguro, normalizar } from '../respuestas';
import { montarJuego } from './dias';
import { crearSesion, crearSesionAdmin, requiereAdmin } from '../sesion';

export const admin = new Hono<Ctx>();

/** Él entra con la frase y su clave: recibe ambas cookies. */
admin.post('/admin/entrar', async (c) => {
  const cuerpo = await c.req.json<{ frase?: unknown; clave?: unknown }>().catch(() => ({}) as Record<string, unknown>);
  const frase = typeof cuerpo.frase === 'string' ? cuerpo.frase : '';
  const clave = typeof cuerpo.clave === 'string' ? cuerpo.clave : '';
  const okFrase = igualSeguro(normalizar(frase), normalizar(c.env.FRASE_ENTRADA));
  const okClave = Boolean(c.env.CLAVE_ADMIN) && igualSeguro(clave, c.env.CLAVE_ADMIN);
  if (!okFrase || !okClave) {
    await c.env.DB.prepare(`INSERT INTO eventos (tipo) VALUES ('entrada_fallida')`).run();
    return c.json({ error: 'credenciales' }, 401);
  }
  await crearSesion(c);
  await crearSesionAdmin(c);
  return c.json({ ok: true });
});

admin.use('/admin/resumen', requiereAdmin);
admin.use('/admin/vales/*', requiereAdmin);
admin.use('/admin/dias/*', requiereAdmin);

admin.get('/admin/resumen', async (c) => {
  const db = c.env.DB;
  const [dias, eventos] = await db.batch([
    db.prepare(
      `SELECT d.dia, d.titulo, d.tipo, d.premio, d.premio_sprite, d.mensaje,
              p.intentos, p.abierto_en, p.completado_en,
              v.estado AS vale_estado, v.pedido_en, v.canjeado_en
       FROM dias d LEFT JOIN progreso p ON p.dia = d.dia LEFT JOIN vales v ON v.dia = d.dia
       ORDER BY d.dia`,
    ),
    db.prepare(`SELECT id, tipo, dia, detalle, creado_en FROM eventos ORDER BY id DESC LIMIT 60`),
  ]);
  const inicio = c.env.FECHA_INICIO;
  return c.json({
    hoy: hoy(c.env),
    inicio,
    simulada: Boolean(c.env.FECHA_SIMULADA),
    dias: (dias.results as Record<string, unknown>[]).map((d) => ({
      ...d,
      abre: fechaApertura(inicio, d.dia as number),
    })),
    eventos: eventos.results,
  });
});

admin.post('/admin/vales/:n/entregar', async (c) => {
  const n = parseDia(c.req.param('n'));
  if (n === null) return c.json({ error: 'dia_invalido' }, 404);
  const db = c.env.DB;
  const [r] = await db.batch([
    db.prepare(`UPDATE vales SET estado = 'canjeado', canjeado_en = ? WHERE dia = ? AND estado != 'canjeado'`).bind(ahoraSql(), n),
    db.prepare(`INSERT INTO eventos (tipo, dia) VALUES ('entregado', ?)`).bind(n),
  ]);
  if (!r.meta?.changes) return c.json({ error: 'sin_cambios' }, 409);
  return c.json({ ok: true });
});

/** Máximo de caracteres de un mensaje del caballero: cabe en la notita del vale. */
export const MAX_MENSAJE = 600;

/** Cambia el mensaje del vale de un día. Vacío lo deja en NULL (la interfaz muestra el TODO). */
admin.post('/admin/dias/:n/mensaje', async (c) => {
  const n = parseDia(c.req.param('n'));
  if (n === null) return c.json({ error: 'dia_invalido' }, 404);
  const cuerpo = await c.req.json<{ mensaje?: unknown }>().catch(() => ({}) as { mensaje?: unknown });
  if (typeof cuerpo.mensaje !== 'string') return c.json({ error: 'mensaje_invalido' }, 400);
  const mensaje = cuerpo.mensaje.trim();
  if (mensaje.length > MAX_MENSAJE) return c.json({ error: 'mensaje_largo' }, 400);
  const r = await c.env.DB.prepare(`UPDATE dias SET mensaje = ? WHERE dia = ?`).bind(mensaje || null, n).run();
  if (!r.meta?.changes) return c.json({ error: 'dia_invalido' }, 404);
  return c.json({ ok: true, mensaje: mensaje || null });
});

/* --- Previsualización: ignora la fecha y nunca escribe progreso --- */
montarJuego(admin, '/admin/dias', true);
