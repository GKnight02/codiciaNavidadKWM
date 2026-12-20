import { useCallback, useRef, useState } from 'react';
import { aleatorio } from '../azar';
import { COLOR, Marcador, pintar, Portada, puntoEnLienzo, textoDerrota, useBucle, usePartida, estilosConsola as e } from '../consola';
import { pintarCopos, pintarRotulo, pintarVidas } from '../escenario';
import { avanzar, CONFETI, lanzar, pintarParticulas, rnd, type Particula } from '../particulas';
import { tocar, tono } from '../../hooks/useSonido';
import type { PropsJuego } from '../../tipos';
import { ESCONDITES, FILA, pintarParque } from './parque';

type Config = { enunciado: string; duracion_seg: number; vidas?: number; meta?: number };

const ANCHO = 320;
const ALTO = 240;
const TAM = 48; // un sprite de 16 px a escala 3
const SALIDA = { x: ANCHO / 2, y: ALTO - 4 }; // de dónde sale la bola

type Amiga = 'kinm' | 'miriam' | 'wendy';
type Quien = 'caballero' | Amiga;
/** Las tres se turnan para asomarse, en este orden. */
const AMIGAS: Amiga[] = ['kinm', 'miriam', 'wendy'];
const SPRITE: Record<Quien, string> = { caballero: 'muneco_caballero', kinm: 'muneca_kinm', miriam: 'muneca_miriam', wendy: 'muneca_wendy' };
type Lado = 'izq' | 'der' | 'arriba';
type Asomado = {
  escondite: number;
  quien: Quien;
  lado: Lado;
  t: number; // segundos desde que empezó a asomar
  sube: number;
  sostiene: number;
  baja: number;
  golpe: number; // segundos desde que le dieron (0 = intacto)
  salvado: boolean;
};
type Bola = { x0: number; y0: number; x1: number; y1: number; t: number; dur: number };
type Mancha = { x: number; y: number; t: number };
type Texto = { texto: string; x: number; y: number; t: number; color: string };
type Estado = {
  t: number;
  asomados: Asomado[];
  bolas: Bola[];
  manchas: Mancha[];
  textos: Texto[];
  particulas: Particula[];
  proximo: number;
  turnoAmiga: number; // a cuál de las tres le toca asomarse
  puntos: number;
  vidas: number;
  racha: number;
  mejorRacha: number;
  temblor: number;
  rojo: number;
  rotulo: { texto: string; t: number; color: string } | null;
  fin: null | 'tiempo' | 'vidas';
  cierre: number;
  duracion: number;
  maxVidas: number;
  meta: number;
};

const ease = (k: number) => 1 - Math.pow(1 - k, 3);
/** Rebote leve al final de la subida. */
const rebote = (k: number) => (k >= 1 ? 1 : ease(k) + Math.sin(k * Math.PI) * 0.1);

/** Dónde queda y qué tanto se ve quien asoma (para dibujarlo y para saber si le diste). */
function posicion(a: Asomado) {
  const esc = ESCONDITES[a.escondite];
  let p = a.t < a.sube ? rebote(a.t / a.sube) : a.t < a.sube + a.sostiene ? 1 : Math.max(0, 1 - (a.t - a.sube - a.sostiene) / a.baja);
  if (a.golpe > 0) p = Math.min(p, Math.max(0, 1 - a.golpe / 0.35));
  let x: number;
  let y: number;
  let clip: [number, number, number, number];
  if (a.lado === 'der') {
    x = esc.der - TAM + p * (TAM - 6);
    y = esc.base - TAM;
    clip = [esc.der, 0, ANCHO, ALTO];
  } else if (a.lado === 'izq') {
    x = esc.izq - p * (TAM - 6);
    y = esc.base - TAM;
    clip = [0, 0, esc.izq, ALTO];
  } else {
    x = esc.cx - TAM / 2 + (a.escondite % 2 ? 4 : -4);
    y = esc.tope - p * (TAM - 4);
    clip = [0, 0, ANCHO, esc.tope];
  }
  return { x, y, p, clip };
}

/** El rectángulo visible de quien asoma: lo que se puede golpear. */
function visible(a: Asomado) {
  const { x, y, p, clip } = posicion(a);
  const x0 = Math.max(x + 8, clip[0]);
  const x1 = Math.min(x + TAM - 8, clip[2]);
  const y0 = Math.max(y + 6, clip[1]);
  const y1 = Math.min(y + TAM, clip[3]);
  return { x0, y0, x1, y1, p, ok: x1 - x0 > 6 && y1 - y0 > 8 && p > 0.3 };
}

/**
 * «Guerra de nieve en el parque»: el caballero, Kinm, Miriam y Wendy se esconden detrás del farol, el árbol, el arbusto, la banca
 * y el basurero, y asoman un momento. Toca para tirar una bola de nieve. A ellas no se les tira: quita una vida.
 */
export default function Nieve({ config, iniciarPartida, enviarPuntaje }: PropsJuego<Config>) {
  const duracion = config.duracion_seg;
  const maxVidas = config.vidas ?? 3;
  const meta = config.meta ?? 18;
  const { partida, empezar, pidiendo, error } = usePartida(iniciarPartida);
  const [jugando, setJugando] = useState(false);
  const [hud, setHud] = useState({ puntos: 0, vidas: maxVidas, racha: 0 });
  const [anterior, setAnterior] = useState<{ titulo: string; detalle?: string } | null>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const est = useRef<Estado | null>(null);
  const azar = useRef<() => number>(Math.random);

  const comenzar = useCallback(async () => {
    const p = await empezar();
    if (!p) return;
    azar.current = aleatorio(p.semilla);
    est.current = {
      t: 0, asomados: [], bolas: [], manchas: [], textos: [], particulas: [], proximo: 0.8, turnoAmiga: 0, puntos: 0, vidas: maxVidas,
      racha: 0, mejorRacha: 0, temblor: 0, rojo: 0, rotulo: null, fin: null, cierre: 0, duracion, maxVidas, meta,
    };
    setHud({ puntos: 0, vidas: maxVidas, racha: 0 });
    setJugando(true);
  }, [empezar, duracion, maxVidas, meta]);

  const terminar = useCallback(
    async (s: Estado) => {
      if (!partida) return;
      const r = await enviarPuntaje(s.puntos, partida.id);
      setJugando(false);
      if (!r.correcto) {
        setAnterior(textoDerrota(r, s.fin === 'vidas' ? `Le diste demasiadas veces a Kinm, Miriam y Wendy: ${s.puntos} puntos.` : `Hiciste ${s.puntos} de ${meta} puntos.`));
      }
    },
    [partida, enviarPuntaje, meta],
  );

  /** Tira una bola hacia (x, y). */
  const lanzarBola = useCallback((x: number, y: number) => {
    const s = est.current;
    if (!s || s.fin) return;
    s.bolas.push({ x0: SALIDA.x + rnd(-10, 10), y0: SALIDA.y, x1: x, y1: y, t: 0, dur: 0.17 });
    tono(rnd(300, 380), 0.07, 'triangle', 0.06);
  }, []);

  useBucle((dt) => {
    const s = est.current;
    const c = lienzo.current?.getContext('2d');
    if (!s || !c) return;
    if (!s.fin) actualizar(s, dt, azar.current);
    s.particulas = avanzar(s.particulas, dt);
    s.temblor = Math.max(0, s.temblor - dt);
    s.rojo = Math.max(0, s.rojo - dt);
    dibujar(c, s);
    if (s.fin) {
      if (s.cierre === 0) {
        const bien = s.puntos >= s.meta;
        tocar(bien ? 'exito' : 'error');
        if (bien) for (let i = 0; i < 4; i++) lanzar(s.particulas, rnd(40, 280), rnd(60, 140), 14, CONFETI, { v: 90, arriba: 90, g: 120, vida: 1.5 });
      }
      s.cierre += dt;
      if (s.cierre > 1.1) {
        est.current = null;
        void terminar(s);
      }
      return;
    }
    if (s.t >= s.duracion) s.fin = 'tiempo';
    setHud((h) => (h.puntos === s.puntos && h.vidas === s.vidas && h.racha === s.racha ? h : { puntos: s.puntos, vidas: s.vidas, racha: s.racha }));
  }, jugando);

  if (!jugando) {
    return (
      <section className={e.consola}>
        <Portada
          enunciado={config.enunciado}
          reglas={[
            'Toca donde asome el caballero para tirarle una bola de nieve.',
            `Si asoma Kinm, Miriam o Wendy, no les tires: pierdes una vida (tienes ${maxVidas}).`,
            `Haz ${meta} puntos en ${duracion} segundos. Se esconden detrás del farol, el árbol, el arbusto, la banca y el basurero.`,
          ]}
          boton="A tirar"
          pidiendo={pidiendo}
          error={error}
          onEmpezar={comenzar}
          anterior={anterior}
        />
      </section>
    );
  }

  return (
    <section className={e.consola}>
      <Marcador>
        <span>
          Puntos <b>{hud.puntos}</b>/{meta}
        </span>
        <span>
          Racha <b>{hud.racha}</b>
        </span>
        <span>
          Vidas <b>{hud.vidas}</b>
        </span>
      </Marcador>
      <canvas
        ref={lienzo}
        width={ANCHO}
        height={ALTO}
        className={e.lienzo}
        onPointerDown={(ev) => {
          ev.preventDefault();
          if (!lienzo.current) return;
          const p = puntoEnLienzo(lienzo.current, ev);
          lanzarBola(p.x, p.y);
        }}
        aria-label="Parque nevado: toca donde asome el caballero para tirarle una bola de nieve"
      />
      <p className={e.ayudita}>Toca donde asome el caballero. A Kinm, Miriam y Wendy, no.</p>
    </section>
  );
}

function actualizar(s: Estado, dt: number, azar: () => number) {
  s.t += dt;
  const avance = Math.min(1, s.t / s.duracion);

  // --- aparecen: cada vez más seguido y por menos tiempo
  s.proximo -= dt;
  if (s.proximo <= 0 && s.asomados.length < (avance > 0.5 ? 4 : 3)) {
    const libres = ESCONDITES.map((_, i) => i).filter((i) => !s.asomados.some((a) => a.escondite === i));
    if (libres.length) {
      const i = libres[Math.floor(azar() * libres.length)];
      const lados = ESCONDITES[i].lados;
      const amiga = azar() < 0.22 + avance * 0.08;
      const quien: Quien = amiga ? AMIGAS[s.turnoAmiga++ % AMIGAS.length] : 'caballero';
      s.asomados.push({
        escondite: i, quien, lado: lados[Math.floor(azar() * lados.length)], t: 0,
        sube: 0.22, sostiene: 1.05 - avance * 0.45, baja: 0.2, golpe: 0, salvado: false,
      });
    }
    s.proximo = 0.85 - avance * 0.35 + azar() * 0.25;
  }

  // --- los que asoman
  for (const a of s.asomados) {
    a.t += dt;
    if (a.golpe > 0) a.golpe += dt;
    // la amiga que se escondió sin que le tiraran: un "uf" de alivio
    if (a.quien !== 'caballero' && !a.salvado && a.golpe === 0 && a.t > a.sube + a.sostiene) a.salvado = true;
  }
  s.asomados = s.asomados.filter((a) => a.t < a.sube + a.sostiene + a.baja && (a.golpe === 0 || a.golpe < 0.5));

  // --- las bolas vuelan y, al llegar, golpean o se estrellan
  for (const b of s.bolas) {
    b.t += dt;
    if (b.t >= b.dur) resolverBola(s, b);
  }
  s.bolas = s.bolas.filter((b) => b.t < b.dur);

  for (const m of s.manchas) m.t += dt;
  s.manchas = s.manchas.filter((m) => m.t < 3.2);
  for (const x of s.textos) x.t += dt;
  s.textos = s.textos.filter((x) => x.t < 0.8);
  if (s.rotulo) {
    s.rotulo.t += dt;
    if (s.rotulo.t > 1) s.rotulo = null;
  }
}

function resolverBola(s: Estado, b: Bola) {
  // el de más adelante (fila de abajo) gana si se solapan
  const candidatos = s.asomados
    .filter((a) => a.golpe === 0)
    .map((a) => ({ a, v: visible(a) }))
    .filter(({ v }) => v.ok && b.x1 >= v.x0 - 5 && b.x1 <= v.x1 + 5 && b.y1 >= v.y0 - 5 && b.y1 <= v.y1 + 4)
    .sort((p, q) => FILA(ESCONDITES[q.a.escondite]) - FILA(ESCONDITES[p.a.escondite]));
  const blanco = candidatos[0];
  if (!blanco) {
    lanzar(s.particulas, b.x1, b.y1, 7, [COLOR.W, COLOR.C, COLOR.E], { v: 55, arriba: 25, g: 160, vida: 0.4, tam: 2 });
    s.manchas.push({ x: b.x1, y: b.y1, t: 0 });
    if (s.manchas.length > 14) s.manchas.shift();
    if (s.racha > 0) s.textos.push({ texto: 'FALLÓ', x: b.x1, y: b.y1 - 10, t: 0, color: COLOR.C });
    s.racha = 0;
    tono(150, 0.08, 'square', 0.04);
    return;
  }
  const { a, v } = blanco;
  a.golpe = 0.0001;
  const cx = (v.x0 + v.x1) / 2;
  const cy = (v.y0 + v.y1) / 2;
  lanzar(s.particulas, b.x1, b.y1, 16, [COLOR.W, COLOR.W, COLOR.C, COLOR.E], { v: 100, arriba: 45, g: 230, vida: 0.6 });
  if (a.quien === 'caballero') {
    s.puntos++;
    s.racha++;
    s.mejorRacha = Math.max(s.mejorRacha, s.racha);
    s.manchas.push({ x: cx + rnd(-6, 6), y: cy, t: 0 });
    const frases = ['¡PLAF!', '¡Tsk!', '¡En el yelmo!', '¡Directo!'];
    s.textos.push({ texto: frases[s.puntos % frases.length], x: cx, y: v.y0 - 4, t: 0, color: COLOR.Y });
    lanzar(s.particulas, cx, v.y0 + 4, 5, [COLOR.Y, COLOR.W], { v: 60, arriba: 70, g: 200, vida: 0.7, tam: 3 }); // estrellitas mareadas
    tocar(s.racha >= 3 ? 'combo' : 'moneda');
    if (s.racha > 0 && s.racha % 5 === 0) {
      s.rotulo = { texto: `¡RACHA x${s.racha}!`, t: 0, color: COLOR.Y };
      tocar('bonus');
    }
  } else {
    s.vidas--;
    s.racha = 0;
    s.temblor = 0.35;
    s.rojo = 0.4;
    s.textos.push({ texto: '¡AY!', x: cx, y: v.y0 - 4, t: 0, color: COLOR.R });
    lanzar(s.particulas, cx, cy, 14, [COLOR.R, COLOR.P, COLOR.W], { v: 90, arriba: 50, g: 200, vida: 0.7 });
    tocar('golpe');
    if (s.vidas <= 0) s.fin = 'vidas';
  }
}

function dibujar(c: CanvasRenderingContext2D, s: Estado) {
  c.imageSmoothingEnabled = false;
  c.save();
  if (s.temblor > 0) c.translate(Math.round(rnd(-1, 1) * s.temblor * 14), Math.round(rnd(-1, 1) * s.temblor * 14));

  pintarParque(c, s.t);

  // por filas de profundidad: primero el que se esconde, luego el objeto que lo tapa
  for (const fila of [0, 1]) {
    ESCONDITES.forEach((esc, i) => {
      if (FILA(esc) !== fila) return;
      for (const a of s.asomados.filter((q) => q.escondite === i)) pintarAsomado(c, a, s.t);
      const sacudida = s.asomados.some((a) => a.escondite === i && a.golpe > 0 && a.golpe < 0.3) ? 0.6 : 0;
      esc.dibujar(c, s.t, sacudida);
    });
  }

  // bolas pegadas (se van derritiendo)
  for (const m of s.manchas) {
    const k = m.t > 2.4 ? 1 - (m.t - 2.4) / 0.8 : 1;
    if (k <= 0) continue;
    const r = Math.max(2, Math.round(5 * k));
    c.fillStyle = COLOR.N;
    c.fillRect(Math.round(m.x - r - 1), Math.round(m.y - r + 1), r * 2 + 2, r + 2);
    c.fillStyle = COLOR.W;
    c.fillRect(Math.round(m.x - r), Math.round(m.y - r), r * 2, r);
    c.fillRect(Math.round(m.x - r - 2), Math.round(m.y - 1), 3, 3);
    c.fillRect(Math.round(m.x + r), Math.round(m.y), 3, 3);
  }

  // bolas en vuelo con estela
  for (const b of s.bolas) {
    const k = Math.min(1, b.t / b.dur);
    const x = b.x0 + (b.x1 - b.x0) * k;
    const y = b.y0 + (b.y1 - b.y0) * k - Math.sin(k * Math.PI) * 26;
    for (let i = 1; i <= 3; i++) {
      const kk = Math.max(0, k - i * 0.08);
      c.fillStyle = i === 1 ? COLOR.C : COLOR.E;
      c.fillRect(Math.round(b.x0 + (b.x1 - b.x0) * kk), Math.round(b.y0 + (b.y1 - b.y0) * kk - Math.sin(kk * Math.PI) * 26), 4 - i, 4 - i);
    }
    pintar(c, 'bola_nieve', x - 8 * (1.2 - k * 0.4), y - 8 * (1.2 - k * 0.4), 1);
    c.fillStyle = COLOR.W;
    const r = Math.round(6 - k * 2);
    c.fillRect(Math.round(x - r / 2), Math.round(y - r / 2), r, r);
  }

  pintarParticulas(c, s.particulas);
  pintarCopos(c, s.t, ANCHO, ALTO);

  // textos que suben
  c.font = 'bold 11px "Pixelify Sans", monospace';
  c.textAlign = 'center';
  for (const x of s.textos) {
    c.fillStyle = COLOR.N;
    c.fillText(x.texto, Math.round(x.x) + 1, Math.round(x.y - x.t * 26) + 1);
    c.fillStyle = x.color;
    c.fillText(x.texto, Math.round(x.x), Math.round(x.y - x.t * 26));
  }

  // viñeta roja al lastimar a una de las tres
  if (s.rojo > 0) {
    c.fillStyle = COLOR.R;
    c.globalAlpha = Math.min(0.5, s.rojo);
    c.fillRect(0, 0, ANCHO, 6);
    c.fillRect(0, ALTO - 6, ANCHO, 6);
    c.fillRect(0, 0, 6, ALTO);
    c.fillRect(ANCHO - 6, 0, 6, ALTO);
    c.globalAlpha = 1;
  }

  // reloj arriba, vidas abajo
  c.fillStyle = COLOR.N;
  c.fillRect(0, 0, ANCHO, 3);
  c.fillStyle = COLOR.Y;
  c.fillRect(0, 0, Math.round(ANCHO * Math.min(1, s.t / s.duracion)), 2);
  pintarVidas(c, s.vidas, s.maxVidas, 8, 12);

  const rot = s.fin ? { texto: s.puntos >= s.meta ? '¡GANASTE!' : s.fin === 'vidas' ? '¡A ELLAS NO!' : '¡SE ACABÓ!', t: s.cierre, color: s.puntos >= s.meta ? COLOR.Y : COLOR.R } : s.rotulo;
  if (rot) pintarRotulo(c, rot.texto, rot.t, ANCHO, 100, rot.color);
  c.restore();
}

function pintarAsomado(c: CanvasRenderingContext2D, a: Asomado, t: number) {
  const { x, y, clip } = posicion(a);
  const sprite = SPRITE[a.quien];
  c.save();
  c.beginPath();
  c.rect(clip[0], clip[1], clip[2] - clip[0], clip[3] - clip[1]);
  c.clip();
  // bamboleo mientras espera; mareo al recibir el golpe
  const bambolea = a.golpe > 0 ? Math.round(Math.sin(a.golpe * 50) * 3) : Math.round(Math.sin(t * 9 + a.escondite) * 1);
  const dy = a.golpe === 0 && a.t > a.sube ? Math.round(Math.abs(Math.sin(t * 7 + a.escondite)) * -2) : 0;
  pintar(c, sprite, x + bambolea, y + dy, 3, a.lado === 'izq');
  if (a.golpe > 0) {
    // estrellitas que giran sobre la cabeza
    for (let i = 0; i < 3; i++) {
      const ang = a.golpe * 12 + (i * Math.PI * 2) / 3;
      c.fillStyle = COLOR.Y;
      c.fillRect(Math.round(x + TAM / 2 + Math.cos(ang) * 12), Math.round(y + 8 + Math.sin(ang) * 4), 3, 3);
    }
    // plasta de nieve encima
    c.fillStyle = COLOR.W;
    c.fillRect(Math.round(x + 14), Math.round(y + 12), 18, 8);
    c.fillRect(Math.round(x + 10), Math.round(y + 18), 6, 6);
    c.fillRect(Math.round(x + 30), Math.round(y + 17), 6, 8);
  }
  c.restore();
}
