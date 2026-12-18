import { useCallback, useEffect, useRef, useState } from 'react';
import { aleatorio } from '../azar';
import { COLOR, Marcador, pintar, Portada, textoDerrota, useBucle, usePartida, estilosConsola as e } from '../consola';
import { pintarCopos, pintarRotulo, pintarVidas } from '../escenario';
import { avanzar, CONFETI, lanzar, pintarParticulas, rnd, type Particula } from '../particulas';
import { tocar } from '../../hooks/useSonido';
import type { PropsJuego } from '../../tipos';

type Config = { enunciado: string; duracion_seg: number; vidas?: number };

const ANCHO = 320;
const ALTO = 240;
const SUELO = 188;
const X_TRINEO = 70;
const GRAVEDAD = 900;
const SALTO = 330;
const CORTE = 0.62; // soltar el salto antes recorta la altura (queda un saltito que apenas pasa una roca)
const BUFER = 0.12; // un toque justo antes de aterrizar se guarda y salta al tocar el suelo
const CERCA = 7; // pasar un obstáculo con menos de esto de margen cuenta como "¡CERCA!"

type Tipo = 'roca' | 'muneco' | 'baston' | 'rampa';
type Obstaculo = { x: number; tipo: Tipo; ancho: number; alto: number; golpeado: boolean; pasado: boolean; margen: number };
type Estrella = { x: number; y: number; viva: boolean };
type Regalo = { x: number; viva: boolean };
type Aviso = { texto: string; x: number; y: number; t: number; color: string };
type Estado = {
  t: number;
  y: number; // altura sobre el suelo (0 = patinando)
  vy: number;
  suelo: boolean;
  saltoCorte: boolean;
  bufer: number;
  angulo: number;
  aplasta: number; // squash al aterrizar
  vuelta: number; // vuelta de campana al chocar
  vel: number;
  freno: number; // 1 = a toda velocidad; baja al chocar y se recupera
  recorrido: number;
  vidas: number;
  inmune: number;
  escudo: number;
  estrellas: number;
  racha: number;
  obstaculos: Obstaculo[];
  tesoros: Estrella[];
  regalos: Regalo[];
  proximo: number;
  proximoRegalo: number;
  particulas: Particula[];
  avisos: Aviso[];
  temblor: number;
  destello: number;
  rotulo: { texto: string; t: number; color: string } | null;
  fin: null | 'ganada' | 'perdida';
  cierre: number;
  duracion: number;
  maxVidas: number;
};

const FORMAS: Record<Tipo, { ancho: number; alto: number }> = {
  roca: { ancho: 22, alto: 22 },
  muneco: { ancho: 20, alto: 30 },
  baston: { ancho: 12, alto: 32 },
  rampa: { ancho: 46, alto: 12 },
};

/**
 * «La carrera del trineo»: el trineo corre solo por la nieve y cada vez más rápido. Salta (toca, espacio o flecha
 * arriba; mantén apretado para ir más alto) las rocas, los muñecos y los bastones. Cada 5 estrellas
 * recuperas una vida. Aguanta `duracion_seg` segundos con tus vidas.
 */
export default function Trineo({ config, iniciarPartida, enviarPuntaje }: PropsJuego<Config>) {
  const duracion = config.duracion_seg;
  const maxVidas = config.vidas ?? 3;
  const { partida, empezar, pidiendo, error } = usePartida(iniciarPartida);
  const [jugando, setJugando] = useState(false);
  const [hud, setHud] = useState({ t: 0, vidas: maxVidas, estrellas: 0 });
  const [anterior, setAnterior] = useState<{ titulo: string; detalle?: string } | null>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const est = useRef<Estado | null>(null);
  const azar = useRef<() => number>(Math.random);
  const apretando = useRef(false);

  const comenzar = useCallback(async () => {
    const p = await empezar();
    if (!p) return;
    azar.current = aleatorio(p.semilla);
    apretando.current = false;
    est.current = {
      t: 0, y: 0, vy: 0, suelo: true, saltoCorte: false, bufer: 0, angulo: 0, aplasta: 0, vuelta: 0, vel: 130, freno: 1, recorrido: 0,
      vidas: maxVidas, inmune: 0, escudo: 0, estrellas: 0, racha: 0, obstaculos: [], tesoros: [], regalos: [], proximo: 260, proximoRegalo: 11,
      particulas: [], avisos: [], temblor: 0, destello: 0, rotulo: null, fin: null, cierre: 0, duracion, maxVidas,
    };
    setHud({ t: 0, vidas: maxVidas, estrellas: 0 });
    setJugando(true);
  }, [empezar, duracion, maxVidas]);

  const terminar = useCallback(
    async (s: Estado) => {
      if (!partida) return;
      const segundos = Math.floor(s.t);
      const r = await enviarPuntaje(s.fin === 'ganada' ? duracion : segundos, partida.id);
      setJugando(false);
      if (!r.correcto) setAnterior(textoDerrota(r, `El trineo se quedó sin vidas. Aguantaste ${segundos} de ${duracion} segundos.`));
    },
    [partida, enviarPuntaje, duracion],
  );

  const saltar = useCallback(() => {
    const s = est.current;
    if (!s || s.fin) return;
    apretando.current = true;
    if (s.suelo && s.vuelta === 0) despegar(s, SALTO);
    else s.bufer = BUFER;
  }, []);
  const soltar = useCallback(() => {
    apretando.current = false;
  }, []);

  useEffect(() => {
    if (!jugando) return;
    const dn = (ev: KeyboardEvent) => {
      if (ev.key === ' ' || ev.key === 'ArrowUp' || ev.key.toLowerCase() === 'w') {
        ev.preventDefault();
        if (!ev.repeat) saltar();
      }
    };
    const up = (ev: KeyboardEvent) => {
      if (ev.key === ' ' || ev.key === 'ArrowUp' || ev.key.toLowerCase() === 'w') soltar();
    };
    window.addEventListener('keydown', dn);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', dn);
      window.removeEventListener('keyup', up);
    };
  }, [jugando, saltar, soltar]);

  useBucle((dt) => {
    const s = est.current;
    const c = lienzo.current?.getContext('2d');
    if (!s || !c) return;
    if (!s.fin) actualizar(s, dt, azar.current, apretando.current);
    s.particulas = avanzar(s.particulas, dt);
    s.temblor = Math.max(0, s.temblor - dt);
    s.destello = Math.max(0, s.destello - dt);
    dibujar(c, s);
    if (s.fin) {
      if (s.cierre === 0) {
        tocar(s.fin === 'ganada' ? 'exito' : 'trago');
        if (s.fin === 'ganada') for (let i = 0; i < 4; i++) lanzar(s.particulas, rnd(40, 280), rnd(60, 140), 14, CONFETI, { v: 90, arriba: 90, g: 120, vida: 1.5 });
      }
      s.cierre += dt;
      if (s.cierre > 1) {
        est.current = null;
        void terminar(s);
      }
      return;
    }
    if (s.t >= duracion) s.fin = 'ganada';
    setHud((h) => (Math.floor(h.t) === Math.floor(s.t) && h.vidas === s.vidas && h.estrellas === s.estrellas ? h : { t: s.t, vidas: s.vidas, estrellas: s.estrellas }));
  }, jugando);

  if (!jugando) {
    return (
      <section className={e.consola}>
        <Portada
          enunciado={config.enunciado}
          reglas={[
            'Toca la pantalla, espacio o flecha arriba para saltar.',
            'Mantén apretado para ir más alto; suelta para caer rápido. Un toque justo antes de aterrizar salta al tocar el suelo.',
            'Las rampas te lanzan solas. Los regalos dan un escudo. Cada 5 estrellas recuperas una vida.',
            `Con ${maxVidas} golpes, el trineo se detiene.`,
          ]}
          boton="Arrancar"
          pidiendo={pidiendo}
          error={error}
          onEmpezar={comenzar}
          anterior={anterior}
        />
      </section>
    );
  }

  const restantes = Math.max(0, Math.ceil(duracion - hud.t));
  return (
    <section className={e.consola}>
      <Marcador>
        <span>
          Aguanta <b>{restantes}</b> s
        </span>
        <span>
          Vidas <b>{hud.vidas}</b>
        </span>
        <span>
          Estrellas <b>{hud.estrellas % 5}</b>/5
        </span>
      </Marcador>
      <canvas
        ref={lienzo}
        width={ANCHO}
        height={ALTO}
        className={e.lienzo}
        onPointerDown={(ev) => {
          ev.preventDefault();
          lienzo.current?.setPointerCapture(ev.pointerId);
          saltar();
        }}
        onPointerUp={soltar}
        onPointerCancel={soltar}
        aria-label="Pista de nieve: toca para que el trineo salte los obstáculos"
      />
      <p className={e.ayudita}>Toca, espacio o flecha arriba. Mantén para saltar más alto.</p>
    </section>
  );
}

/** Despega con velocidad vertical `v` (también lo usan las rampas). */
function despegar(s: Estado, v: number) {
  s.vy = v;
  s.suelo = false;
  s.saltoCorte = false;
  s.bufer = 0;
  s.aplasta = -0.12; // se estira al despegar
  tocar('salto');
  lanzar(s.particulas, X_TRINEO - 10, SUELO, 8, [COLOR.W, COLOR.E, COLOR.C], { v: 50, arriba: 28, g: 140, vida: 0.45 });
}

function aviso(s: Estado, texto: string, x: number, y: number, color: string) {
  s.avisos.push({ texto, x, y, t: 0, color });
}

function actualizar(s: Estado, dt: number, azar: () => number, apretando: boolean) {
  s.t += dt;
  s.inmune = Math.max(0, s.inmune - dt);
  s.escudo = Math.max(0, s.escudo - dt);
  s.bufer = Math.max(0, s.bufer - dt);
  s.aplasta += (0 - s.aplasta) * Math.min(1, dt * 14);
  s.freno = Math.min(1, s.freno + dt * 1.1);
  const prog = s.t / s.duracion;
  s.vel = (150 + prog * 125) * (0.55 + 0.45 * s.freno);
  s.recorrido += s.vel * dt;
  if (s.rotulo) {
    s.rotulo.t += dt;
    if (s.rotulo.t > 1.1) s.rotulo = null;
  }
  for (const a of s.avisos) a.t += dt;
  s.avisos = s.avisos.filter((a) => a.t < 0.8);

  // --- vuelta de campana tras un choque
  if (s.vuelta > 0) {
    s.vuelta = Math.max(0, s.vuelta - dt * 3.2);
    if (s.vuelta === 0) s.angulo = 0;
  }

  // --- salto con altura variable: soltar a tiempo lo corta; la caída es más rápida que la subida
  if (!s.suelo) {
    if (!apretando && s.vy > 0 && !s.saltoCorte) {
      s.vy *= CORTE;
      s.saltoCorte = true;
    }
    s.vy -= GRAVEDAD * dt * (apretando || s.vy > 0 ? 1 : 1.5);
    s.y += s.vy * dt;
    if (s.y <= 0) {
      const impacto = Math.min(1, -s.vy / 420);
      s.y = 0;
      s.vy = 0;
      s.suelo = true;
      s.aplasta = 0.1 + impacto * 0.2; // se agacha al aterrizar
      lanzar(s.particulas, X_TRINEO - 8, SUELO, 9 + Math.round(impacto * 6), [COLOR.W, COLOR.E, COLOR.C], { v: 60 + impacto * 40, arriba: 25, g: 140, vida: 0.45 });
      if (s.bufer > 0 && s.vuelta === 0) despegar(s, SALTO);
    }
  } else if (Math.random() < dt * 34) {
    // rocío de nieve que levantan las cuchillas
    lanzar(s.particulas, X_TRINEO - 24, SUELO - 1, 1, [COLOR.W, COLOR.C, COLOR.E], { v: 26, arriba: 18, g: 70, vida: 0.4, tam: 2 });
  }
  // la nariz sigue la trayectoria (sube al subir, baja al caer), con suavidad
  if (s.vuelta === 0) s.angulo += ((s.suelo ? 0 : -s.vy * 0.0009) - s.angulo) * Math.min(1, dt * 12);

  // --- obstáculos, rampas y estrellas aparecen a la derecha, separados lo justo para poder saltarlos
  s.proximo -= s.vel * dt;
  if (s.proximo <= 0) {
    const r = azar();
    const x = ANCHO + 20;
    if (r < 0.14 && s.t > 3) {
      // rampa: te lanza sola y deja un arco de estrellas en el aire
      s.obstaculos.push({ x, tipo: 'rampa', ancho: FORMAS.rampa.ancho, alto: FORMAS.rampa.alto, golpeado: false, pasado: false, margen: 99 });
      for (let k = 0; k < 4; k++) s.tesoros.push({ x: x + 70 + k * 26, y: 36 + Math.sin((k / 3) * Math.PI) * 38, viva: true });
      s.proximo = s.vel * 1.5;
    } else {
      const tipo: Tipo = r < 0.45 ? 'roca' : r < 0.78 ? 'muneco' : 'baston';
      const forma = FORMAS[tipo];
      s.obstaculos.push({ x, tipo, ancho: forma.ancho, alto: forma.alto, golpeado: false, pasado: false, margen: 99 });
      // a veces una estrella flotando sobre el obstáculo (recompensa por saltar bien)
      if (azar() < 0.55) s.tesoros.push({ x: x + forma.ancho / 2, y: forma.alto + 34 + azar() * 12, viva: true });
      // dos obstáculos pegados a veces (hay que saltar los dos)
      const doble = (tipo === 'roca' || tipo === 'baston') && s.t > 7 && azar() < 0.35;
      const triple = doble && s.t > 20 && azar() < 0.4;
      if (doble) s.obstaculos.push({ x: x + 34, tipo: tipo === 'baston' ? 'baston' : 'roca', ancho: FORMAS[tipo === 'baston' ? 'baston' : 'roca'].ancho, alto: FORMAS[tipo === 'baston' ? 'baston' : 'roca'].alto, golpeado: false, pasado: false, margen: 99 });
      if (triple) s.obstaculos.push({ x: x + 68, tipo: 'roca', ancho: FORMAS.roca.ancho, alto: FORMAS.roca.alto, golpeado: false, pasado: false, margen: 99 });
      // distancia hasta el próximo: lo que se recorre en ~0,95-1,5 s de salto
      s.proximo = s.vel * (0.95 + azar() * 0.55) + (triple ? 68 : doble ? 34 : 0);
    }
  }
  if (s.t > 4 && s.tesoros.length < 6 && azar() < dt * 0.5) s.tesoros.push({ x: ANCHO + 16, y: 20 + azar() * 40, viva: true });
  // un regalo con escudo de vez en cuando, a ras del suelo
  s.proximoRegalo -= dt;
  if (s.proximoRegalo <= 0 && s.t < s.duracion - 6) {
    s.regalos.push({ x: ANCHO + 24, viva: true });
    s.proximoRegalo = 16 + azar() * 6;
  }

  for (const o of s.obstaculos) o.x -= s.vel * dt;
  for (const q of s.tesoros) q.x -= s.vel * dt;
  for (const g of s.regalos) g.x -= s.vel * dt;
  s.obstaculos = s.obstaculos.filter((o) => o.x > -50);
  s.tesoros = s.tesoros.filter((q) => q.viva && q.x > -20);
  s.regalos = s.regalos.filter((g) => g.viva && g.x > -20);

  // --- choques (la caja del trineo es algo más chica que el dibujo)
  for (const o of s.obstaculos) {
    const izq = o.x - o.ancho / 2;
    const der = o.x + o.ancho / 2;
    if (o.tipo === 'rampa') {
      // al pasar por la rampa con el trineo en el suelo, sale disparado
      if (!o.pasado && s.suelo && X_TRINEO > izq + 8 && X_TRINEO < der) {
        o.pasado = true;
        despegar(s, SALTO * 1.28);
        s.racha++;
        aviso(s, '¡RAMPA!', X_TRINEO + 10, SUELO - 64, COLOR.C);
      }
      continue;
    }
    const solapaX = X_TRINEO + 20 > izq + 3 && X_TRINEO - 22 < der - 3;
    if (solapaX) o.margen = Math.min(o.margen, s.y - (o.alto - 6));
    if (!o.golpeado && solapaX && s.y < o.alto - 6 && s.inmune <= 0) {
      o.golpeado = true;
      if (s.escudo > 0) {
        // el escudo se rompe y el obstáculo sale volando
        s.escudo = 0;
        s.inmune = 0.6;
        s.destello = 0.3;
        aviso(s, '¡ESCUDO!', X_TRINEO + 10, SUELO - 60, COLOR.C);
        lanzar(s.particulas, X_TRINEO + 6, SUELO - 20, 18, [COLOR.C, COLOR.W, COLOR.B], { v: 110, arriba: 40, g: 120, vida: 0.6 });
        tocar('bonus');
        o.x = -99;
        continue;
      }
      s.vidas--;
      s.inmune = 1.4;
      s.temblor = 0.35;
      s.freno = 0;
      s.racha = 0;
      s.vuelta = 1;
      s.vy = Math.max(s.vy, 170); // rebota hacia arriba
      s.suelo = false;
      s.saltoCorte = true;
      s.rotulo = { texto: '¡PUM!', t: 0, color: COLOR.R };
      lanzar(s.particulas, X_TRINEO, SUELO - 12 - s.y, 26, [COLOR.W, COLOR.R, COLOR.Y], { v: 130, arriba: 70, g: 260, vida: 0.75 });
      tocar('golpe');
      if (s.vidas <= 0) s.fin = 'perdida';
    }
    // pasó el obstáculo sin tocarlo: ¿raspando?
    if (!o.golpeado && !o.pasado && der < X_TRINEO - 22) {
      o.pasado = true;
      s.racha++;
      if (o.margen >= 0 && o.margen < CERCA) {
        aviso(s, '¡CERCA!', X_TRINEO, SUELO - 70 - s.y, COLOR.Y);
        lanzar(s.particulas, izq + 8, SUELO - o.alto, 8, [COLOR.Y, COLOR.W], { v: 70, arriba: 50, g: 160, vida: 0.5 });
        tocar('moneda');
      } else if (s.racha > 0 && s.racha % 5 === 0) {
        aviso(s, `¡x${s.racha}!`, X_TRINEO, SUELO - 70 - s.y, COLOR.W);
        tocar('combo');
      }
    }
  }
  for (const q of s.tesoros) {
    if (Math.abs(q.x - X_TRINEO) < 22 && Math.abs(SUELO - q.y - (SUELO - 14 - s.y)) < 26) {
      q.viva = false;
      s.estrellas++;
      lanzar(s.particulas, q.x, SUELO - q.y, 10, [COLOR.Y, COLOR.W], { v: 70, arriba: 40, g: 120, vida: 0.5 });
      if (s.estrellas % 5 === 0 && s.vidas < s.maxVidas) {
        s.vidas++;
        s.rotulo = { texto: '¡+1 VIDA!', t: 0, color: COLOR.Y };
        tocar('bonus');
      } else tocar('moneda');
    }
  }
  for (const g of s.regalos) {
    if (Math.abs(g.x - X_TRINEO) < 24 && s.y < 30) {
      g.viva = false;
      s.escudo = 6;
      s.destello = 0.25;
      aviso(s, '¡ESCUDO!', X_TRINEO + 10, SUELO - 60, COLOR.C);
      lanzar(s.particulas, g.x, SUELO - 14, 16, [COLOR.R, COLOR.Y, COLOR.W, COLOR.H], { v: 90, arriba: 60, g: 160, vida: 0.7 });
      tocar('bonus');
    }
  }
}

const rc = (c: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number) => {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};
/** Número estable (0..1) para cada casilla de un paisaje que se repite: así nada "salta" al desplazarse. */
const azarDe = (n: number, k = 0) => (Math.imul(n * 7919 + k * 104729 + 12345, 2654435761) >>> 8) % 1000 / 1000;

/** Recorre las casillas de ancho `w` visibles para un desplazamiento `desp` y llama a `f(x, n)`. */
function capa(desp: number, w: number, f: (x: number, n: number) => void) {
  const primero = Math.floor(desp / w) - 1;
  const ultimo = Math.floor((desp + ANCHO) / w) + 1;
  for (let n = primero; n <= ultimo; n++) f(Math.round(n * w - desp), n);
}

/** Bandas de cielo que clarean con el avance: de noche cerrada a casi amanecer. */
function pintarCielo(c: CanvasRenderingContext2D, s: Estado) {
  const k = Math.min(1, s.t / s.duracion);
  const bandas = k < 0.34 ? [COLOR.N, COLOR.A, COLOR.A, COLOR.B] : k < 0.68 ? [COLOR.A, COLOR.A, COLOR.B, COLOR.B] : [COLOR.A, COLOR.B, COLOR.B, COLOR.C];
  bandas.forEach((col, i) => rc(c, col, 0, i * 30, ANCHO, 31));
  // aurora: cintas que ondulan
  c.save();
  c.globalAlpha = 0.3;
  for (let i = 0; i < 3; i++) {
    c.fillStyle = [COLOR.H, COLOR.C, COLOR.P][i];
    for (let x = 0; x < ANCHO; x += 4) c.fillRect(x, 20 + i * 8 + Math.round(Math.sin(x / 38 + s.t * 0.7 + i) * 8), 4, 5);
  }
  c.restore();
  // estrellas que titilan, luna con cráteres y halo
  for (let i = 0; i < 26; i++) {
    c.fillStyle = Math.floor(s.t * 2 + i) % 3 ? COLOR.E : COLOR.W;
    c.fillRect((i * 53) % ANCHO, 6 + ((i * 29) % 70), 2, 2);
  }
  c.save();
  c.globalAlpha = 0.12;
  rc(c, COLOR.W, 248, 4, 50, 50);
  c.restore();
  rc(c, COLOR.W, 262, 14, 20, 20);
  rc(c, COLOR.A, 270, 14, 14, 14);
  rc(c, COLOR.E, 258, 20, 4, 8);
  rc(c, COLOR.C, 265, 24, 3, 3);
}

/** Montañas nevadas lejanas: triángulos de verdad, con una cara en sombra. */
function pintarMontanas(c: CanvasRenderingContext2D, s: Estado) {
  const base = SUELO - 40;
  capa(s.recorrido * 0.05, 150, (x, n) => {
    const alto = 56 + azarDe(n) * 34;
    const ancho = 120 + azarDe(n, 1) * 30;
    for (let r = 0; r < alto; r += 3) {
      const w = (r / alto) * ancho;
      const cx = x + 75;
      rc(c, r < 10 ? COLOR.W : COLOR.B, cx - w / 2, base - alto + r, w / 2, 3);
      rc(c, r < 10 ? COLOR.E : COLOR.A, cx, base - alto + r, w / 2, 3);
      // vetas de nieve en la ladera
      if (r > 14 && (r / 3 + n) % 4 === 0) rc(c, COLOR.C, cx - w / 4, base - alto + r, 4, 2);
    }
  });
  rc(c, COLOR.A, 0, base - 2, ANCHO, 40);
}

/** Bosque lejano, en siluetas, y pinos de primer plano con adornos. */
function pintarBosque(c: CanvasRenderingContext2D, s: Estado) {
  capa(s.recorrido * 0.14, 22, (x, n) => {
    const h = 22 + azarDe(n, 3) * 20;
    const y = SUELO - 36;
    rc(c, COLOR.N, x + 8, y - h + 14, 4, h);
    for (let r = 0; r < 3; r++) rc(c, COLOR.N, x + 10 - (14 - r * 3), y - h + 4 + r * 8, (14 - r * 3) * 2, 8);
  });
}

function pintarPuebloSombra(c: CanvasRenderingContext2D, s: Estado) {
  // casitas con chimenea, techo nevado, luces en el alero, ventanas, puerta y corona
  capa(s.recorrido * 0.32, 78, (x, n) => {
    const tipo = Math.floor(azarDe(n, 5) * 3);
    const ancho = 46 + tipo * 6;
    const alto = 40 + tipo * 4;
    const cuerpo = [COLOR.M, COLOR.A, COLOR.B][tipo];
    const y = SUELO - alto;
    x += Math.round(azarDe(n, 7) * 14);
    // chimenea y humito que sube
    rc(c, COLOR.N, x + ancho - 14, y - 16, 8, 14);
    rc(c, COLOR.M, x + ancho - 13, y - 15, 6, 12);
    for (let k = 0; k < 3; k++) {
      const f = (s.t * 0.5 + k / 3 + azarDe(n, 9)) % 1;
      c.save();
      c.globalAlpha = 0.6 * (1 - f);
      rc(c, COLOR.E, x + ancho - 12 + Math.sin(f * 7 + n) * 4, y - 20 - f * 22, 4 + f * 4, 4 + f * 3);
      c.restore();
    }
    // paredes
    rc(c, COLOR.N, x - 1, y - 1, ancho + 2, alto + 1);
    rc(c, cuerpo, x, y, ancho, alto);
    for (let k = 0; k < alto; k += 6) rc(c, COLOR.N, x, y + k + 5, ancho, 1); // tablas
    // techo a dos aguas con nieve
    for (let r = 0; r < 14; r += 2) {
      rc(c, COLOR.N, x - 6 + r * 0.9, y - r - 2, ancho + 12 - r * 1.8, 2);
      rc(c, r < 4 ? COLOR.W : COLOR.R, x - 4 + r * 0.9, y - r - 2, ancho + 8 - r * 1.8, 2);
    }
    rc(c, COLOR.W, x - 6, y - 2, ancho + 12, 4);
    // luces del alero
    for (let k = 0; k < ancho; k += 6) {
      c.fillStyle = [COLOR.R, COLOR.Y, COLOR.C, COLOR.H][(Math.floor(s.t * 2.5) + k / 6 + n) % 4 | 0];
      c.fillRect(x + 2 + k, y + 3 + (k / 6) % 2, 3, 3);
    }
    // ventanas con cortinas y luz
    const ventanas = tipo === 0 ? 1 : 2;
    for (let k = 0; k < ventanas; k++) {
      const vx = x + 7 + k * 20;
      const prendida = (n + k + Math.floor(s.t * 0.4)) % 4 !== 0;
      rc(c, COLOR.N, vx - 1, y + 13, 12, 13);
      rc(c, prendida ? COLOR.Y : COLOR.A, vx, y + 14, 10, 11);
      if (prendida) rc(c, COLOR.W, vx + 1, y + 15, 3, 3);
      rc(c, COLOR.N, vx + 4, y + 14, 1, 11);
      rc(c, COLOR.R, vx, y + 14, 3, 11);
      rc(c, COLOR.R, vx + 7, y + 14, 3, 11);
    }
    // puerta con corona
    const px = x + ancho - 16;
    rc(c, COLOR.N, px - 1, y + alto - 19, 12, 19);
    rc(c, COLOR.K, px, y + alto - 18, 10, 18);
    rc(c, COLOR.Y, px + 7, y + alto - 9, 2, 2);
    rc(c, COLOR.H, px + 2, y + alto - 15, 6, 6);
    rc(c, COLOR.R, px + 4, y + alto - 13, 2, 2);
    // farol con halo junto a la casa
    const fx = x + ancho + 12;
    rc(c, COLOR.N, fx, SUELO - 36, 3, 36);
    rc(c, COLOR.Y, fx - 3, SUELO - 42, 9, 7);
    c.save();
    c.globalAlpha = 0.18;
    rc(c, COLOR.Y, fx - 10, SUELO - 50, 23, 22);
    c.restore();
    // cerquita de madera con nieve
    for (let k = 0; k < 4; k++) {
      rc(c, COLOR.M, fx + 14 + k * 6, SUELO - 10, 3, 10);
      rc(c, COLOR.W, fx + 14 + k * 6, SUELO - 12, 3, 2);
    }
    rc(c, COLOR.M, fx + 14, SUELO - 7, 21, 2);
  });
}

function pintarPinosFrente(c: CanvasRenderingContext2D, s: Estado) {
  capa(s.recorrido * 0.62, 128, (x, n) => {
    c.save();
    c.translate(x + Math.round(azarDe(n, 11) * 40), SUELO - 30);
    pintar(c, azarDe(n, 12) > 0.5 ? 'arbolito' : 'arbolito_b', 0, -6, 2);
    c.restore();
  });
}

function dibujar(c: CanvasRenderingContext2D, s: Estado) {
  c.imageSmoothingEnabled = false;
  c.save();
  const tem = s.temblor > 0 ? s.temblor * 14 : 0;
  c.translate(Math.round(rnd(-1, 1) * tem), Math.round(rnd(-1, 1) * tem));

  pintarCielo(c, s);
  pintarMontanas(c, s);
  pintarBosque(c, s);
  pintarPuebloSombra(c, s);
  pintarPinosFrente(c, s);

  // piso de nieve con destellos que pasan
  c.fillStyle = COLOR.E;
  c.fillRect(0, SUELO, ANCHO, ALTO - SUELO);
  c.fillStyle = COLOR.W;
  c.fillRect(0, SUELO, ANCHO, 4);
  c.fillStyle = COLOR.C;
  const paso = 26;
  const origen = -(((s.recorrido % paso) + paso) % paso);
  for (let k = 0; k < Math.ceil(ANCHO / paso) + 1; k++) {
    const n = Math.floor(s.recorrido / paso) + k;
    c.fillRect(Math.round(origen + k * paso) + 6, SUELO + 12 + (((n % 3) + 3) % 3) * 6, 8, 2);
    if (n % 5 === 0) {
      c.fillStyle = COLOR.W;
      c.fillRect(Math.round(origen + k * paso) + 14, SUELO + 22, 2, 2);
      c.fillStyle = COLOR.C;
    }
  }
  // rastro de las cuchillas
  c.fillStyle = COLOR.C;
  c.fillRect(0, SUELO + 6, X_TRINEO - 20, 1);
  c.fillRect(0, SUELO + 10, X_TRINEO - 24, 1);

  // meta: en los últimos segundos aparece el arco de llegada
  const faltan = s.duracion - s.t;
  if (faltan < 4.2) {
    const x = X_TRINEO + 30 + faltan * s.vel * 0.95;
    c.fillStyle = COLOR.N;
    c.fillRect(Math.round(x - 2), SUELO - 70, 4, 70);
    c.fillRect(Math.round(x - 2 + 56), SUELO - 70, 4, 70);
    c.fillStyle = COLOR.W;
    c.fillRect(Math.round(x - 20), SUELO - 76, 100, 14);
    for (let k = 0; k < 10; k++) {
      c.fillStyle = (k + Math.floor(s.t * 4)) % 2 ? COLOR.N : COLOR.R;
      c.fillRect(Math.round(x - 20 + k * 10), SUELO - 76, 10, 7);
      c.fillStyle = (k + Math.floor(s.t * 4)) % 2 ? COLOR.R : COLOR.N;
      c.fillRect(Math.round(x - 20 + k * 10), SUELO - 69, 10, 7);
    }
  }

  // estrellas por recoger
  for (const q of s.tesoros) {
    const flota = Math.sin(s.t * 6 + q.x * 0.05) * 2;
    if (Math.floor(s.t * 8 + q.x * 0.1) % 7 === 0) {
      c.fillStyle = COLOR.W;
      c.fillRect(Math.round(q.x + 8), Math.round(SUELO - q.y - 14 + flota), 2, 2);
    }
    pintar(c, 'estrella', q.x - 16, SUELO - q.y - 16 + flota, 2);
  }

  // regalos con escudo
  for (const g of s.regalos) {
    const salta = Math.abs(Math.sin(s.t * 5)) * 4;
    c.fillStyle = COLOR.A;
    c.fillRect(Math.round(g.x - 10), SUELO + 1, 20, 3);
    pintar(c, 'regalo', g.x - 16, SUELO - 30 - salta, 2);
  }

  // obstáculos y rampas
  for (const o of s.obstaculos) {
    if (o.tipo === 'rampa') {
      for (let k = 0; k < o.alto; k += 2) {
        const w = Math.round(o.ancho * ((k + 2) / o.alto));
        c.fillStyle = k < 4 ? COLOR.W : k < 8 ? COLOR.E : COLOR.C;
        c.fillRect(Math.round(o.x - o.ancho / 2), SUELO - k - 2, w, 2);
      }
      c.fillStyle = COLOR.B;
      c.fillRect(Math.round(o.x - o.ancho / 2), SUELO - 1, o.ancho, 1);
      c.fillStyle = COLOR.Y;
      c.fillRect(Math.round(o.x + o.ancho / 2 - 6), SUELO - o.alto - 6, 2, 6);
      continue;
    }
    c.fillStyle = COLOR.A;
    c.fillRect(Math.round(o.x - 14), SUELO + 1, 28, 3);
    pintar(c, o.tipo, o.x - 16, SUELO - 30, 2);
  }

  // el trineo: reno + trineo + Kinm, con squash, inclinación y vuelta de campana al chocar
  const parpadea = s.inmune > 0 && s.vuelta === 0 && Math.floor(s.t * 14) % 2;
  c.fillStyle = COLOR.A;
  const sombra = Math.max(10, 46 - s.y * 0.25);
  c.fillRect(Math.round(X_TRINEO - sombra / 2), SUELO + 1, Math.round(sombra), 3);
  if (!parpadea) {
    c.save();
    c.translate(Math.round(X_TRINEO), Math.round(SUELO - s.y));
    c.rotate(s.vuelta > 0 ? -s.vuelta * Math.PI * 2 : s.angulo);
    c.scale(1 + s.aplasta * 0.6, 1 - s.aplasta);
    const trote = s.suelo ? Math.round(Math.abs(Math.sin(s.t * 14)) * 2) : 0;
    pintar(c, 'trineo', -26, -28, 2);
    pintar(c, 'muneca_kinm', -22, -40 + (s.suelo ? Math.round(Math.sin(s.t * 14) * 1) : 0), 1);
    pintar(c, 'reno', 8, -30 - trote, 2);
    // riendas y cascabel
    c.fillStyle = COLOR.M;
    c.fillRect(6, -14, 6, 2);
    c.fillStyle = COLOR.Y;
    c.fillRect(10, -10 + trote, 3, 3);
    c.restore();
    // escudo: burbuja que parpadea al acabarse
    if (s.escudo > 0 && (s.escudo > 1.5 || Math.floor(s.t * 10) % 2)) {
      c.save();
      c.globalAlpha = 0.45;
      c.fillStyle = COLOR.C;
      const bx = X_TRINEO - 30;
      const by = SUELO - s.y - 52;
      c.fillRect(bx + 8, by, 44, 3);
      c.fillRect(bx + 4, by + 3, 52, 3);
      c.fillRect(bx, by + 6, 60, 40);
      c.fillRect(bx + 4, by + 46, 52, 3);
      c.fillRect(bx + 8, by + 49, 44, 3);
      c.globalAlpha = 0.9;
      c.fillStyle = COLOR.W;
      c.fillRect(bx + 8, by + 8, 6, 3);
      c.restore();
    }
  }

  // líneas de velocidad cuando va rápido
  if (s.vel > 170) {
    c.fillStyle = COLOR.W;
    for (let i = 0; i < 5; i++) {
      const y = 70 + ((i * 37 + Math.floor(s.t * 20)) % 100);
      const x = ((i * 91 - s.recorrido * 2.2) % ANCHO + ANCHO) % ANCHO;
      c.fillRect(Math.round(x), y, 14 + (i % 3) * 6, 1);
    }
  }

  pintarParticulas(c, s.particulas);
  pintarCopos(c, s.t, ANCHO, ALTO);

  // avisos que suben
  c.font = 'bold 11px "Pixelify Sans", monospace';
  c.textAlign = 'center';
  for (const a of s.avisos) {
    c.fillStyle = COLOR.N;
    c.fillText(a.texto, Math.round(a.x) + 1, Math.round(a.y - a.t * 22) + 1);
    c.fillStyle = a.color;
    c.fillText(a.texto, Math.round(a.x), Math.round(a.y - a.t * 22));
  }

  // destello al coger el regalo o romper el escudo
  if (s.destello > 0) {
    c.save();
    c.globalAlpha = s.destello * 1.4;
    c.fillStyle = COLOR.W;
    c.fillRect(0, 0, ANCHO, ALTO);
    c.restore();
  }

  c.fillStyle = COLOR.N;
  c.fillRect(0, 0, ANCHO, 3);
  c.fillStyle = COLOR.Y;
  c.fillRect(0, 0, Math.round(ANCHO * Math.min(1, s.t / s.duracion)), 2);
  pintarVidas(c, s.vidas, s.maxVidas, 8, ALTO - 20);

  const rot = s.fin ? { texto: s.fin === 'ganada' ? '¡LLEGASTE!' : '¡VOLCADO!', t: s.cierre, color: s.fin === 'ganada' ? COLOR.Y : COLOR.R } : s.rotulo;
  if (rot) pintarRotulo(c, rot.texto, rot.t, ANCHO, 100, rot.color);
  c.restore();
}
