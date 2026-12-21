import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../index';
import type { Env } from '../entorno';
import { adelantar, entrar, entrarAdmin, FRASE, ganarDia, json, nuevoEnv, pedir, prepararTrivia, respuestaEnCurso, respuestaMala } from './ayuda';

let env: Env;

beforeEach(() => {
  env = nuevoEnv();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-21T15:00:00Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('sesión', () => {
  it('rechaza una frase incorrecta y no crea cookie', async () => {
    const res = await app.request('/api/entrar', { method: 'POST', body: JSON.stringify({ frase: 'amistad lineal' }) }, env);
    expect(res.status).toBe(401);
    expect(res.headers.getSetCookie()).toHaveLength(0);
  });

  it('acepta la frase sin importar mayúsculas, tildes ni signos', async () => {
    expect(await entrar(env)).toMatch(/sesion=/);
  });

  it('sin cookie no hay estado', async () => {
    expect((await app.request('/api/estado', {}, env)).status).toBe(401);
  });

  it('una cookie alterada no sirve', async () => {
    const cookie = await entrar(env);
    const alterada = cookie.replace(/ella\.\d+/, 'ella.1');
    expect((await pedir(env, '/api/estado', alterada)).status).toBe(401);
  });

  it('la cookie es HttpOnly, SameSite=Lax y dura 60 días', async () => {
    const res = await app.request('/api/entrar', { method: 'POST', body: JSON.stringify({ frase: FRASE }) }, env);
    const c = res.headers.getSetCookie()[0];
    expect(c).toMatch(/HttpOnly/);
    expect(c).toMatch(/SameSite=Lax/);
    expect(c).toMatch(/Max-Age=5184000/);
  });
});

describe('estado y desbloqueo', () => {
  it('el 18 de diciembre hay 3 regalos abiertos de 10 y los cerrados no revelan nada', async () => {
    env = nuevoEnv({ FECHA_SIMULADA: '2026-12-18' });
    const cookie = await entrar(env);
    const datos = await json(env, '/api/estado', cookie);
    expect(datos.dias).toHaveLength(10);
    expect(datos.dias.filter((d: { estado: string }) => d.estado === 'disponible')).toHaveLength(3);
    const cerrado = datos.dias[3];
    expect(cerrado).toMatchObject({ estado: 'bloqueado', titulo: null, tipo: null, abre: '2026-12-19' });
  });

  it('antes del 16 no hay nada abierto', async () => {
    env = nuevoEnv({ FECHA_SIMULADA: '2026-12-15' });
    const cookie = await entrar(env);
    const datos = await json(env, '/api/estado', cookie);
    expect(datos.dias.every((d: { estado: string }) => d.estado === 'bloqueado')).toBe(true);
  });

  it('un día futuro devuelve 403, también para abrir partida', async () => {
    env = nuevoEnv({ FECHA_SIMULADA: '2026-12-17' });
    const cookie = await entrar(env);
    expect((await pedir(env, '/api/dias/3', cookie)).status).toBe(403);
    expect((await pedir(env, '/api/dias/3/partida', cookie, {})).status).toBe(403);
    expect((await pedir(env, '/api/dias/11', cookie)).status).toBe(404);
  });
});

describe('nada secreto viaja al navegador', () => {
  it('los días no incluyen respuestas, preguntas ni frases', async () => {
    const cookie = await entrar(env);
    for (let n = 1; n <= 10; n++) {
      const texto = await (await pedir(env, `/api/dias/${n}`, cookie)).text();
      expect(texto).not.toMatch(/"respuestas"|puntaje_min|correcta|media_premio/);
    }
    expect(await (await pedir(env, '/api/dias/8', cookie)).text()).not.toMatch(/Vormir|Teseracto/);
    expect(await (await pedir(env, '/api/dias/9', cookie)).text()).not.toMatch(/six-pack|Yape/);
  });

  it('los 5 primeros son fáciles y medios, los otros 5 difíciles, y la meta de habilidad es la del servidor', async () => {
    const cookie = await entrar(env);
    const niveles = ['facil', 'facil', 'medio', 'medio', 'medio', 'dificil', 'dificil', 'dificil', 'dificil', 'dificil'];
    for (let n = 1; n <= 10; n++) expect((await json(env, `/api/dias/${n}`, cookie)).config.dificultad).toBe(niveles[n - 1]);
    expect((await json(env, '/api/dias/7', cookie)).config.meta).toBe(70);
  });

  it('la ronda de trivia llega sin la respuesta y con las opciones barajadas por el servidor', async () => {
    await prepararTrivia(env);
    const cookie = await entrar(env);
    const p = await json(env, '/api/dias/8/partida', cookie, {});
    expect(p.ronda).toMatchObject({ tipo: 'pregunta', numero: 1, segundos: 12 });
    expect(p.ronda.opciones).toHaveLength(4);
    expect(JSON.stringify(p)).not.toMatch(/correcta/);
    expect(p.reglas).toEqual({ meta: 10, fallos_max: 1, segundos: 12 });
  });
});

describe('juegos de habilidad', () => {
  it('sin partida no hay puntaje', async () => {
    const cookie = await entrar(env);
    const r = await pedir(env, '/api/dias/6/puntaje', cookie, { puntaje: 5 });
    expect(r.status).toBe(400);
    expect((await r.json<{ error: string }>()).error).toBe('partida_invalida');
  });

  it('el puntaje antes de tiempo no vale', async () => {
    const cookie = await entrar(env);
    const p = await json(env, '/api/dias/7/partida', cookie, {});
    adelantar(10_000);
    const r = await json(env, '/api/dias/7/puntaje', cookie, { puntaje: 70, partida: p.id });
    expect(r.error).toBe('muy_pronto');
  });

  it('perder sí se puede rápido: cuenta como intento', async () => {
    const cookie = await entrar(env);
    const p = await json(env, '/api/dias/6/partida', cookie, {});
    adelantar(2_000);
    expect(await json(env, '/api/dias/6/puntaje', cookie, { puntaje: 0, partida: p.id })).toMatchObject({ correcto: false, intentos: 1 });
  });

  it('la michi no puede sobrevivir más segundos de los que pasaron', async () => {
    const cookie = await entrar(env);
    const p = await json(env, '/api/dias/7/partida', cookie, {});
    adelantar(70_500);
    expect((await json(env, '/api/dias/7/puntaje', cookie, { puntaje: 500, partida: p.id })).error).toBe('puntaje_invalido');
  });

  it('cada partida sirve una sola vez y gana solo con la meta', async () => {
    const cookie = await entrar(env);
    const p = await json(env, '/api/dias/6/partida', cookie, {});
    adelantar(13_000);
    const bajo = await json(env, '/api/dias/6/puntaje', cookie, { puntaje: 4, partida: p.id });
    expect(bajo).toMatchObject({ correcto: false, vale: null, intentos: 1 });
    expect((await json(env, '/api/dias/6/puntaje', cookie, { puntaje: 5, partida: p.id })).error).toBe('partida_invalida');

    const ganado = await ganarDia(env, cookie, '/api/dias', 6);
    expect(ganado.correcto).toBe(true);
    expect(ganado.vale.premio).toBe('Codicia: 3 anticuchos');
    expect(ganado.vale.mensaje).toMatch(/anticuchos/);
  });

  it('la primera pista llega recién a la 5.ª derrota y no hay botón de ayuda', async () => {
    const cookie = await entrar(env);
    const perder = async () => {
      const p = await json(env, '/api/dias/6/partida', cookie, {});
      adelantar(13_000);
      return json(env, '/api/dias/6/puntaje', cookie, { puntaje: 0, partida: p.id });
    };
    for (let i = 1; i <= 4; i++) expect((await perder()).pistas).toEqual([]);
    const quinta = await perder();
    expect(quinta.pistas).toHaveLength(1);
    expect(quinta.ayuda).toBeUndefined();
    await perder();
    await perder();
    expect((await perder()).pistas).toHaveLength(2);
  });

  it('una partida de vista previa no sirve para ella', async () => {
    const admin = await entrarAdmin(env);
    const p = await json(env, '/api/admin/dias/6/partida', admin, {});
    adelantar(13_000);
    expect((await json(env, '/api/dias/6/puntaje', admin, { puntaje: 5, partida: p.id })).error).toBe('partida_invalida');
  });

  it('limita las partidas nuevas por minuto', async () => {
    const cookie = await entrar(env);
    for (let i = 0; i < 15; i++) expect((await pedir(env, '/api/dias/6/partida', cookie, {})).status).toBe(200);
    expect((await pedir(env, '/api/dias/6/partida', cookie, {})).status).toBe(429);
  });
});

describe('trivia', () => {
  beforeEach(async () => {
    await prepararTrivia(env);
  });

  it('gana con 10 aciertos y el vale son las alitas', async () => {
    const cookie = await entrar(env);
    const r = await ganarDia(env, cookie, '/api/dias', 8);
    expect(r.correcto).toBe(true);
    expect(r.vale?.premio).toBe('Codicia: 6 alitas');
  });

  it('con dos errores pierde la partida y cuenta como intento', async () => {
    const cookie = await entrar(env);
    const p = await json(env, '/api/dias/8/partida', cookie, {});
    const r1 = await json(env, `/api/dias/8/partida/${p.id}/responder`, cookie, { respuesta: await respuestaMala(env, p.id) });
    expect(r1).toMatchObject({ correcto: false, errores: 1, fin: null });
    expect(r1.siguiente.numero).toBe(2);
    const r2 = await json(env, `/api/dias/8/partida/${p.id}/responder`, cookie, { respuesta: await respuestaMala(env, p.id) });
    expect(r2.fin).toBe('perdida');
    expect(r2.resultado).toMatchObject({ correcto: false, intentos: 1, vale: null });
    expect((await pedir(env, `/api/dias/8/partida/${p.id}/responder`, cookie, { respuesta: '0' })).status).toBe(409);
  });

  it('contestar después del reloj cuenta como error aunque esté bien', async () => {
    const cookie = await entrar(env);
    const p = await json(env, '/api/dias/8/partida', cookie, {});
    const buena = await respuestaEnCurso(env, p.id);
    adelantar(15_000);
    const r = await json(env, `/api/dias/8/partida/${p.id}/responder`, cookie, { respuesta: buena });
    expect(r).toMatchObject({ correcto: false, tarde: true, errores: 1 });
  });

  it('no se repiten preguntas en una misma partida', async () => {
    const cookie = await entrar(env);
    const p = await json(env, '/api/dias/8/partida', cookie, {});
    const vistas = [p.ronda.texto];
    let r = { fin: null, siguiente: p.ronda };
    while (!r.fin) {
      r = await json(env, `/api/dias/8/partida/${p.id}/responder`, cookie, { respuesta: await respuestaEnCurso(env, p.id) });
      if (r.siguiente) vistas.push(r.siguiente.texto);
    }
    expect(new Set(vistas).size).toBe(vistas.length);
  });
});

describe('engaño (mecánica aún disponible, el día 9 ahora es «esquiva»)', () => {
  beforeEach(async () => {
    const frases = Array.from({ length: 12 }, (_, i) => ({ texto: `Frase ${i + 1}`, correcta: i % 3 === 0 ? 'verdad' : 'engano' }));
    await env.DB.prepare(`UPDATE dias SET tipo = 'engano', config = ?, respuestas = ?, puntaje_min = NULL WHERE dia = 9`)
      .bind(JSON.stringify({ enunciado: 'x', meta: 8, latas: 4, segundos: 15 }), JSON.stringify(frases))
      .run();
  });

  it('alterna frase y trilero; el trilero revela dónde estaba la lata', async () => {
    const cookie = await entrar(env);
    const p = await json(env, '/api/dias/9/partida', cookie, {});
    expect(p.ronda.tipo).toBe('frase');
    expect(p.reglas).toEqual({ meta: 8, fallos_max: 3, segundos: 15 });
    const r1 = await json(env, `/api/dias/9/partida/${p.id}/responder`, cookie, { respuesta: await respuestaEnCurso(env, p.id) });
    expect(r1.siguiente.tipo).toBe('trile');
    expect(r1.siguiente.cambios.length).toBeGreaterThanOrEqual(6);
    const lata = await respuestaEnCurso(env, p.id);
    const r2 = await json(env, `/api/dias/9/partida/${p.id}/responder`, cookie, { respuesta: lata });
    expect(r2).toMatchObject({ correcto: true, revelar: Number(lata) });
    expect(r2.siguiente.tipo).toBe('frase');
  });

  it('con cada lata el trilero va más rápido y a la cuarta pierde', async () => {
    const cookie = await entrar(env);
    const p = await json(env, '/api/dias/9/partida', cookie, {});
    const velocidades: number[] = [];
    let r;
    for (let i = 0; i < 4; i++) {
      r = await json(env, `/api/dias/9/partida/${p.id}/responder`, cookie, { respuesta: await respuestaMala(env, p.id) });
      if (r.siguiente?.tipo === 'trile') velocidades.push(r.siguiente.ms);
    }
    expect(r.fin).toBe('perdida');
    expect(r.errores).toBe(4);
    expect(velocidades[1]).toBeLessThan(velocidades[0]);
  });

  it('gana con 8 aciertos y el vale es la pizza', async () => {
    const cookie = await entrar(env);
    const r = await ganarDia(env, cookie, '/api/dias', 9);
    expect(r.vale?.premio).toBe('Codicia: una pizza');
  });
});

describe('esquiva y makis (días 9 y 10)', () => {
  it('son juegos de habilidad con partida de un uso', async () => {
    const cookie = await entrar(env);
    expect((await json(env, '/api/dias/9', cookie)).tipo).toBe('esquiva');
    expect((await json(env, '/api/dias/10', cookie)).tipo).toBe('makis');
  });

  it('esquiva: ganar antes de los 45 s reales no vale', async () => {
    const cookie = await entrar(env);
    const p = await json(env, '/api/dias/9/partida', cookie, {});
    adelantar(10_000);
    expect((await json(env, '/api/dias/9/puntaje', cookie, { puntaje: 45, partida: p.id })).error).toBe('muy_pronto');
  });

  it('esquiva: no se puede sacar más puntaje que segundos pasaron', async () => {
    const cookie = await entrar(env);
    const p = await json(env, '/api/dias/9/partida', cookie, {});
    adelantar(20_000);
    expect((await json(env, '/api/dias/9/puntaje', cookie, { puntaje: 40, partida: p.id })).error).toBe('puntaje_invalido');
  });

  it('makis: las 5 etapas no se pasan en pocos segundos', async () => {
    const cookie = await entrar(env);
    const p = await json(env, '/api/dias/10/partida', cookie, {});
    adelantar(25_000);
    expect((await json(env, '/api/dias/10/puntaje', cookie, { puntaje: 5, partida: p.id })).error).toBe('muy_pronto');
    const q = await json(env, '/api/dias/10/partida', cookie, {});
    adelantar(25_000);
    expect((await json(env, '/api/dias/10/puntaje', cookie, { puntaje: 3, partida: q.id })).error).toBe('puntaje_invalido');
    const r = await json(env, '/api/dias/10/partida', cookie, {});
    adelantar(80_100);
    expect(await json(env, '/api/dias/10/puntaje', cookie, { puntaje: 5, partida: r.id })).toMatchObject({ correcto: true });
  });

  it('ganar esquiva da la pizza y ganar makis da el pedido', async () => {
    const cookie = await entrar(env);
    expect((await ganarDia(env, cookie, '/api/dias', 9)).vale?.premio).toBe('Codicia: una pizza');
    expect((await ganarDia(env, cookie, '/api/dias', 10)).vale?.premio).toBe('Codicia: un pedido de makis');
  });
});

describe('vales', () => {
  it('jugar otra vez no duplica el vale', async () => {
    const cookie = await entrar(env);
    await ganarDia(env, cookie, '/api/dias', 10);
    const otra = await ganarDia(env, cookie, '/api/dias', 10);
    expect(otra.yaCompletado).toBe(true);
    const { vales } = await json(env, '/api/vales', cookie);
    expect(vales).toHaveLength(1);
    const estado = await json(env, '/api/estado', cookie);
    expect(estado.completados).toBe(1);
    expect(estado.dias[9]).toMatchObject({ estado: 'completado', premio_sprite: 'makis' });
  });

  it('pedir pasa a pedido y devuelve el enlace de WhatsApp', async () => {
    const cookie = await entrar(env);
    await ganarDia(env, cookie, '/api/dias', 7);
    const r = await json(env, '/api/vales/7/pedir', cookie, {});
    expect(r.vale.estado).toBe('pedido');
    expect(r.enlace).toMatch(/^https:\/\/wa\.me\/51999999999\?text=/);
    expect(decodeURIComponent(r.enlace)).toMatch(/papas rellenas/);
  });
});

describe('admin', () => {
  it('sin clave no hay panel', async () => {
    const cookie = await entrar(env);
    expect((await pedir(env, '/api/admin/resumen', cookie)).status).toBe(403);
    const mal = await app.request('/api/admin/entrar', { method: 'POST', body: JSON.stringify({ frase: FRASE, clave: 'no' }) }, env);
    expect(mal.status).toBe(401);
  });

  it('previsualiza un día futuro sin tocar el progreso y marca entregado', async () => {
    env = nuevoEnv({ FECHA_SIMULADA: '2026-12-21' });
    const cookie = await entrarAdmin(env);
    const r = await ganarDia(env, cookie, '/api/admin/dias', 10);
    expect(r).toMatchObject({ correcto: true, prueba: true });
    const trivia = await ganarDia(env, cookie, '/api/admin/dias', 8);
    expect(trivia.correcto).toBe(true);
    const resumen = await json(env, '/api/admin/resumen', cookie);
    expect(resumen.dias.every((d: { completado_en: string | null }) => d.completado_en === null)).toBe(true);

    await ganarDia(env, cookie, '/api/dias', 6);
    expect((await pedir(env, '/api/admin/vales/6/entregar', cookie, {})).status).toBe(200);
    const { vales } = await json(env, '/api/vales', cookie);
    expect(vales[0].estado).toBe('canjeado');
  });

  it('cambia el mensaje de un vale', async () => {
    const ella = await entrar(env);
    expect((await pedir(env, '/api/admin/dias/6/mensaje', ella, { mensaje: 'hola' })).status).toBe(403);
    const cookie = await entrarAdmin(env);
    expect((await pedir(env, '/api/admin/dias/6/mensaje', cookie, { mensaje: '  Mensaje nuevo  ' })).status).toBe(200);
    const r = await ganarDia(env, cookie, '/api/dias', 6);
    expect(r.vale.mensaje).toBe('Mensaje nuevo');
    expect((await pedir(env, '/api/admin/dias/6/mensaje', cookie, { mensaje: 'x'.repeat(601) })).status).toBe(400);
    expect((await pedir(env, '/api/admin/dias/11/mensaje', cookie, { mensaje: 'hola' })).status).toBe(404);
  });
});

describe('juegos nuevos de los días 1 al 5', () => {
  it('son de habilidad y llegan con su dificultad y meta', async () => {
    const cookie = await entrar(env);
    const esperado = ['nieve', 'caja', 'trineo', 'galletas', 'cascabeles'];
    for (let n = 1; n <= 5; n++) {
      const d = await json(env, `/api/dias/${n}`, cookie);
      expect(d.tipo).toBe(esperado[n - 1]);
      expect(JSON.stringify(d)).not.toMatch(/"respuestas"|correcta/);
    }
    expect((await json(env, '/api/dias/1', cookie)).config.meta).toBe(18);
    expect((await json(env, '/api/dias/5', cookie)).config.meta).toBe(40);
  });

  it('caja y galletas no se ganan antes de su tiempo mínimo', async () => {
    const cookie = await entrar(env);
    const p = await json(env, '/api/dias/2/partida', cookie, {});
    adelantar(5_000);
    expect((await json(env, '/api/dias/2/puntaje', cookie, { puntaje: 1, partida: p.id })).error).toBe('muy_pronto');
    const q = await json(env, '/api/dias/4/partida', cookie, {});
    adelantar(5_000);
    expect((await json(env, '/api/dias/4/puntaje', cookie, { puntaje: 7, partida: q.id })).error).toBe('muy_pronto');
    const r = await json(env, '/api/dias/4/partida', cookie, {});
    adelantar(12_100);
    expect(await json(env, '/api/dias/4/puntaje', cookie, { puntaje: 7, partida: r.id })).toMatchObject({ correcto: true });
  });

  it('no se puede sacar más puntaje del que cabe en el juego', async () => {
    const cookie = await entrar(env);
    // la caja solo da 1 punto; 57 campanas tampoco; el trineo no aguanta más segundos de los que pasaron (se prueba con 500)
    const a = await json(env, '/api/dias/2/partida', cookie, {});
    adelantar(21_000);
    expect((await json(env, '/api/dias/2/puntaje', cookie, { puntaje: 2, partida: a.id })).error).toBe('puntaje_invalido');
    const b = await json(env, '/api/dias/5/partida', cookie, {});
    adelantar(41_000);
    expect((await json(env, '/api/dias/5/puntaje', cookie, { puntaje: 57, partida: b.id })).error).toBe('puntaje_invalido');
    const c = await json(env, '/api/dias/3/partida', cookie, {});
    adelantar(46_000);
    expect((await json(env, '/api/dias/3/puntaje', cookie, { puntaje: 500, partida: c.id })).error).toBe('puntaje_invalido');
  });

  it('nieve: ganar antes de los 30 s no vale, y no se puede llevar más puntos que los que caen', async () => {
    const cookie = await entrar(env);
    const p = await json(env, '/api/dias/1/partida', cookie, {});
    adelantar(10_000);
    expect((await json(env, '/api/dias/1/puntaje', cookie, { puntaje: 18, partida: p.id })).error).toBe('muy_pronto');
    const q = await json(env, '/api/dias/1/partida', cookie, {});
    adelantar(31_000);
    expect((await json(env, '/api/dias/1/puntaje', cookie, { puntaje: 200, partida: q.id })).error).toBe('puntaje_invalido');
  });

  it('ganar cada uno da su codicia (nada de cosas baratas)', async () => {
    const cookie = await entrar(env);
    const premios = ['dulces', 'galletas rellenitas', 'gaseosas', 'chifles', 'helados'];
    for (let n = 1; n <= 5; n++) expect((await ganarDia(env, cookie, '/api/dias', n)).vale?.premio).toMatch(new RegExp(premios[n - 1]));
  });
});
