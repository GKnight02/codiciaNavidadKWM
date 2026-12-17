import { useCallback, useEffect, useRef, useState } from 'react';
import { aleatorio } from '../azar';
import { COLOR, Marcador, pintar, Portada, puntoEnLienzo, textoDerrota, useBucle, usePartida, estilosConsola as e } from '../consola';
import { tocar } from '../../hooks/useSonido';
import type { PropsJuego, Resultado } from '../../tipos';

type Config = { enunciado: string; tiros?: number; meta?: number };

const ANCHO = 320;
const ALTO = 240;
const ARCO = { izq: 50, der: 270, arriba: 40, abajo: 140 };
const CENTRO = 160;
const PUNTO = { x: 160, y: 208 };
/** Segundos mínimos que el servidor exige para ganar (5 tiros × 2,5 s) más un margen. */
const MINIMO_SEG = 13;

type Lado = 'izq' | 'centro' | 'der';
type Fase = 'apuntar' | 'fuerza' | 'tiro' | 'resultado';
type Desenlace = 'gol' | 'atajada' | 'afuera' | 'nubes' | 'suave';

const TEXTOS: Record<Desenlace, string> = {
  gol: '¡GOOOL!',
  atajada: '¡Atajada!',
  afuera: '¡Afuera!',
  nubes: '¡A las nubes!',
  suave: 'Muy suave…',
};

/** Semiancho de la franja verde: se achica poco a poco, pero siempre deja margen. */
const anchoZona = (n: number) => 0.115 - n * 0.007;
const salida = (k: number) => 1 - (1 - k) * (1 - k) * (1 - k);
const ladoDe = (x: number): Lado => (x < CENTRO - 30 ? 'izq' : x > CENTRO + 30 ? 'der' : 'centro');
const POS_ARQUERO: Record<Lado, number> = { izq: 88, centro: 160, der: 232 };

type Estado = {
  fase: Fase;
  t: number;
  /** Tiempo desde que empezó la fase actual. */
  tf: number;
  tiro: number;
  goles: number;
  mira: { x: number; y: number };
  fuerza: number;
  objetivo: { x: number; y: number };
  arquero: Lado;
  desenlace: Desenlace | null;
  historia: Lado[];
  partículas: Particula[];
  estela: { x: number; y: number }[];
  /** Segundos de sacudida de cámara que quedan. */
  temblor: number;
  /** Segundos desde que la red recibió la pelota. */
  onda: number;
  /** Segundos de brillo de pantalla (cortes duros, sin transparencias a medias). */
  destello: number;
};

type Particula = { x: number; y: number; vx: number; vy: number; vida: number; max: number; color: string; tam: number; g: number };

const CONFETI = [COLOR.Y, COLOR.R, COLOR.W, COLOR.C, COLOR.H];
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

function lanzarPartículas(s: Estado, x: number, y: number, n: number, colores: string[], o: { v?: number; arriba?: number; g?: number; vida?: number; tam?: number } = {}) {
  for (let i = 0; i < n; i++) {
    const ang = rnd(0, Math.PI * 2);
    const v = rnd(0.35, 1) * (o.v ?? 90);
    const vida = rnd(0.5, 1) * (o.vida ?? 0.9);
    s.partículas.push({ x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v - (o.arriba ?? 0), vida, max: vida, color: colores[i % colores.length], tam: o.tam ?? (Math.random() < 0.3 ? 3 : 2), g: o.g ?? 240 });
  }
  if (s.partículas.length > 140) s.partículas.splice(0, s.partículas.length - 140);
}

/** Posición de la pelota (con su parábola, el rebote tras el tiro y su tamaño). */
function pelotaEn(s: Estado) {
  let x = PUNTO.x;
  let y = PUNTO.y;
  let escala = 2;
  let f = 0;
  if (s.fase === 'tiro' || s.fase === 'resultado') {
    const k = Math.min(1, s.tf / 0.6);
    f = s.fase === 'resultado' ? 1 : salida(k);
    const kk = s.fase === 'resultado' ? 1 : k;
    x = PUNTO.x + (s.objetivo.x - PUNTO.x) * f;
    // parábola real: sube y baja con el tiempo, mientras avanza frenándose por el aire
    y = PUNTO.y + (s.objetivo.y - PUNTO.y) * f - 4 * kk * (1 - kk) * 26;
    escala = f > 0.45 ? 1 : 2;
    if (s.fase === 'resultado') {
      const t = s.tf;
      const kx = POS_ARQUERO[s.arquero];
      if (s.desenlace === 'gol') {
        // la red amortigua la pelota: cae y rebota una vez, chiquito
        const caida = Math.min(t, 0.35) / 0.35;
        y += 16 * caida * caida - (t > 0.35 ? 5 * Math.sin(Math.min(1, (t - 0.35) / 0.3) * Math.PI) : 0);
        x += (x < CENTRO ? 1 : -1) * Math.min(t, 0.6) * 6;
      } else if (s.desenlace === 'atajada' || s.desenlace === 'suave') {
        y += -40 * t + 260 * t * t;
        x += (x < kx ? -1 : 1) * t * 70;
        escala = 1;
      } else if (s.desenlace === 'afuera') {
        y += 120 * t * t;
        x += (x < CENTRO ? -1 : 1) * t * 30;
      }
    }
  }
  return { x, y, escala, f };
}

/**
 * Penales contra el arquero oscuro. Cada tiro: fijar la mira (que no se queda quieta) y luego
 * la fuerza (solo vale la franja verde). El arquero se tira hacia donde más pateaste.
 * Hay que meter los 5 seguidos: el primer fallo termina la partida.
 */
export default function Penales({ config, iniciarPartida, enviarPuntaje }: PropsJuego<Config>) {
  const tiros = config.tiros ?? 5;
  const { partida, empezar, pidiendo, error } = usePartida(iniciarPartida);
  const [jugando, setJugando] = useState(false);
  const [goles, setGoles] = useState(0);
  const [anterior, setAnterior] = useState<{ titulo: string; detalle?: string } | null>(null);
  const [esperando, setEsperando] = useState(false);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const est = useRef<Estado | null>(null);
  const azar = useRef<() => number>(Math.random);
  const inicio = useRef(0);

  const comenzar = useCallback(async () => {
    const p = await empezar();
    if (!p) return;
    azar.current = aleatorio(p.semilla);
    inicio.current = performance.now();
    est.current = {
      fase: 'apuntar', t: 0, tf: 0, tiro: 0, goles: 0,
      mira: { x: CENTRO, y: 90 }, fuerza: 0, objetivo: { x: 0, y: 0 },
      arquero: 'centro', desenlace: null, historia: [],
      partículas: [], estela: [], temblor: 0, onda: 9, destello: 0,
    };
    setGoles(0);
    setJugando(true);
  }, [empezar]);

  const terminar = useCallback(
    async (golesHechos: number) => {
      if (!partida) return;
      setEsperando(golesHechos >= tiros);
      // si ganó muy rápido, espera el mínimo que pide el servidor (el VAR revisa)
      const falta = MINIMO_SEG * 1000 - (performance.now() - inicio.current);
      if (golesHechos >= tiros && falta > 0) await new Promise((r) => setTimeout(r, falta));
      const r: Resultado = await enviarPuntaje(golesHechos, partida.id);
      setEsperando(false);
      setJugando(false);
      if (!r.correcto) setAnterior(textoDerrota(r, golesHechos === 0 ? 'Ni uno. El arquero ni sudó.' : `Metiste ${golesHechos}. Se necesitan ${tiros} seguidos.`));
    },
    [partida, enviarPuntaje, tiros],
  );

  const accion = useCallback(() => {
    const s = est.current;
    if (!s || !jugando) return;
    if (s.fase === 'apuntar') {
      tocar('tic');
      s.fase = 'fuerza';
      s.tf = 0;
    } else if (s.fase === 'fuerza') {
      tocar('patada');
      lanzarPartículas(s, PUNTO.x, PUNTO.y + 10, 10, [COLOR.E, COLOR.K, COLOR.W], { v: 70, arriba: 30, g: 160, vida: 0.6, tam: 2 });
      s.temblor = 0.12;
      // decide el arquero: centro 20 %, hacia donde más pateó 45 %, al otro lado 35 %
      const cuenta = { izq: 0, der: 0 };
      for (const l of s.historia) if (l !== 'centro') cuenta[l]++;
      const predicho: 'izq' | 'der' = cuenta.izq === cuenta.der ? (azar.current() < 0.5 ? 'izq' : 'der') : cuenta.izq > cuenta.der ? 'izq' : 'der';
      const r = azar.current();
      s.arquero = r < 0.25 ? 'centro' : r < 0.55 ? predicho : predicho === 'izq' ? 'der' : 'izq';
      const zona = 0.7;
      const ancho = anchoZona(s.tiro);
      const { x, y } = s.mira;
      s.historia.push(ladoDe(x));
      let d: Desenlace;
      if (s.fuerza > zona + ancho) d = 'nubes';
      else if (x < ARCO.izq + 4 || x > ARCO.der - 4 || y < ARCO.arriba + 4) d = 'afuera';
      else {
        const kx = POS_ARQUERO[s.arquero];
        const alcance = y < ARCO.arriba + 30 ? 20 : 32;
        const pies = y > ARCO.abajo - 28 && Math.abs(x - CENTRO) < 12;
        if (s.fuerza < zona - ancho) d = Math.abs(x - kx) < 60 || pies ? 'suave' : 'gol';
        else d = Math.abs(x - kx) < alcance || pies ? 'atajada' : 'gol';
      }
      s.desenlace = d;
      s.objetivo = d === 'nubes' ? { x, y: -20 } : { x, y };
      s.fase = 'tiro';
      s.tf = 0;
    }
  }, [jugando]);

  useEffect(() => {
    if (!jugando) return;
    const tecla = (ev: KeyboardEvent) => {
      if (ev.key === ' ' || ev.key === 'Enter') {
        ev.preventDefault();
        accion();
      }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [jugando, accion]);

  useBucle((dt) => {
    const s = est.current;
    const c = lienzo.current?.getContext('2d');
    if (!s || !c) return;
    s.t += dt;
    s.tf += dt;
    s.onda += dt;
    s.temblor = Math.max(0, s.temblor - dt);
    s.destello = Math.max(0, s.destello - dt);
    for (const q of s.partículas) {
      q.vida -= dt;
      q.vy += q.g * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
    }
    s.partículas = s.partículas.filter((q) => q.vida > 0);
    if (s.fase === 'tiro') {
      const b = pelotaEn(s);
      s.estela.push({ x: b.x, y: b.y });
      if (s.estela.length > 7) s.estela.shift();
    } else if (s.estela.length) s.estela.shift();
    const n = s.tiro;
    if (s.fase === 'apuntar') {
      const w1 = 1.6 + n * 0.2;
      const w2 = 2.3 + n * 0.24;
      s.mira = { x: CENTRO + 122 * Math.sin(s.t * w1), y: 92 + 56 * Math.sin(s.t * w2 + 1.3) };
    } else if (s.fase === 'fuerza') {
      const periodo = 1.25 - n * 0.05;
      s.fuerza = (1 - Math.cos((s.tf / periodo) * Math.PI * 2)) / 2;
    } else if (s.fase === 'tiro' && s.tf > 0.6) {
      s.fase = 'resultado';
      s.tf = 0;
      tocar(s.desenlace === 'gol' ? 'gol' : 'atajada');
      const b = pelotaEn(s);
      if (s.desenlace === 'gol') {
        s.onda = 0;
        s.destello = 0.18;
        s.temblor = 0.3;
        lanzarPartículas(s, b.x, b.y, 44, CONFETI, { v: 150, arriba: 110, g: 200, vida: 1.5 });
        lanzarPartículas(s, CENTRO, 110, 24, CONFETI, { v: 90, arriba: 160, g: 220, vida: 1.6 });
      } else if (s.desenlace === 'atajada' || s.desenlace === 'suave') {
        s.temblor = 0.2;
        lanzarPartículas(s, b.x, b.y, 16, [COLOR.W, COLOR.Y, COLOR.C], { v: 130, g: 120, vida: 0.5, tam: 2 });
      } else {
        lanzarPartículas(s, b.x, Math.max(b.y, 12), 8, [COLOR.E, COLOR.C], { v: 60, g: 200, vida: 0.6 });
      }
      if (s.desenlace === 'gol') {
        s.goles++;
        setGoles(s.goles);
      }
    } else if (s.fase === 'resultado' && s.tf > 1.3) {
      if (s.desenlace !== 'gol' || s.goles >= tiros) {
        est.current = null;
        void terminar(s.goles);
        return;
      }
      s.tiro++;
      s.fase = 'apuntar';
      s.tf = 0;
    }
    dibujar(c, s);
  }, jugando);

  if (!jugando) {
    return (
      <section className={e.consola}>
        <Portada
          enunciado={config.enunciado}
          reglas={['Toca una vez para fijar la mira y otra para la fuerza.', 'Solo vale la franja verde de la barra.', 'El arquero aprende hacia dónde pateas.']}
          boton="Patear"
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
          Goles <b>{goles}</b>/{tiros}
        </span>
        <span>{esperando ? 'El árbitro revisa el VAR…' : 'Si fallas uno, se acaba.'}</span>
      </Marcador>
      <canvas
        ref={lienzo}
        width={ANCHO}
        height={ALTO}
        className={e.lienzo}
        onPointerDown={(ev) => {
          ev.preventDefault();
          if (lienzo.current) puntoEnLienzo(lienzo.current, ev);
          accion();
        }}
        aria-label="Cancha: toca para fijar la mira y luego la fuerza"
      />
      <p className={e.ayudita}>Toca la cancha (o la barra espaciadora).</p>
    </section>
  );
}

function dibujar(c: CanvasRenderingContext2D, s: Estado) {
  c.imageSmoothingEnabled = false;
  const celebra = s.fase === 'resultado' && s.desenlace === 'gol' && s.tf < 1.3;
  c.save();
  if (s.temblor > 0) c.translate(Math.round(rnd(-1, 1) * s.temblor * 14), Math.round(rnd(-1, 1) * s.temblor * 14));

  // cielo y tribuna: la gente rebota cuando hay gol y los celulares lanzan flashes
  c.fillStyle = COLOR.A;
  c.fillRect(-8, -8, ANCHO + 16, 40);
  c.fillRect(0, 32, ANCHO, ALTO);
  for (let y = 4; y < 32; y += 4)
    for (let x = (y / 4) % 2 ? 2 : 0; x < ANCHO; x += 5) {
      const rebote = celebra ? ((Math.floor(s.t * 8) + x) % 2 ? -2 : 0) : (x * 3 + y) % 9 === 0 ? (Math.floor(s.t * 1.5 + x) % 2 ? -1 : 0) : 0;
      const flash = (Math.floor(s.t * 9) * 31 + x * 7 + y * 13) % 53 === 0;
      c.fillStyle = flash ? COLOR.W : celebra && (x + y) % 4 === 0 ? COLOR.Y : (x * 7 + y * 3) % 11 === 0 ? COLOR.R : (x + y) % 3 === 0 ? COLOR.C : COLOR.B;
      c.fillRect(x, y + rebote, 2, 2);
    }
  // reflectores: dos haces con cortes duros
  c.fillStyle = COLOR.B;
  for (const lado of [0, 1]) {
    const bx = lado ? ANCHO - 14 : 14;
    c.fillRect(bx - 2, 34, 4, 2);
    c.fillStyle = Math.floor(s.t * 3 + lado) % 2 ? COLOR.W : COLOR.Y;
    c.fillRect(bx - 1, 36, 2, 2);
    c.fillStyle = COLOR.B;
  }
  // cancha con franjas
  c.fillStyle = COLOR.H;
  c.fillRect(0, 120, ANCHO, ALTO - 120);
  c.fillStyle = COLOR.A;
  for (let y = 132; y < ALTO; y += 24) c.fillRect(0, y, ANCHO, 12);
  c.fillStyle = COLOR.H;
  for (let y = 132; y < ALTO; y += 24) for (let x = (y / 24) % 2 ? 0 : 2; x < ANCHO; x += 4) c.fillRect(x, y, 2, 12);
  c.fillStyle = COLOR.W;
  c.fillRect(20, ARCO.abajo, ANCHO - 40, 2);
  c.fillRect(PUNTO.x - 2, PUNTO.y + 10, 4, 2);

  // red: se ondula desde el punto donde pegó la pelota
  c.fillStyle = COLOR.N;
  c.fillRect(ARCO.izq, ARCO.arriba, ARCO.der - ARCO.izq, ARCO.abajo - ARCO.arriba);
  const ondulando = s.desenlace === 'gol' && s.onda < 0.9;
  const amp = ondulando ? 5 * Math.exp(-s.onda * 4.5) : 0;
  const ix = s.objetivo.x;
  const iy = s.objetivo.y;
  c.fillStyle = ondulando ? COLOR.C : COLOR.A;
  for (let x = ARCO.izq; x < ARCO.der; x += 8)
    for (let y = ARCO.arriba; y < ARCO.abajo; y += 4) {
      const d = Math.hypot(x - ix, y - iy);
      const dx = ondulando ? Math.round(amp * Math.sin(s.onda * 26 - d / 9) * (x < ix ? -1 : 1) / (1 + d / 28)) : 0;
      c.fillRect(x + dx, y, 1, 4);
    }
  for (let y = ARCO.arriba; y < ARCO.abajo; y += 8)
    for (let x = ARCO.izq; x < ARCO.der; x += 4) {
      const d = Math.hypot(x - ix, y - iy);
      const dy = ondulando ? Math.round(amp * Math.sin(s.onda * 26 - d / 9) / (1 + d / 28)) : 0;
      c.fillRect(x, y + dy, 4, 1);
    }
  // palos: brillan cuando hay gol
  c.fillStyle = s.destello > 0 || celebra && Math.floor(s.t * 8) % 2 ? COLOR.Y : COLOR.W;
  c.fillRect(ARCO.izq - 4, ARCO.arriba - 4, ARCO.der - ARCO.izq + 8, 4);
  c.fillRect(ARCO.izq - 4, ARCO.arriba, 4, ARCO.abajo - ARCO.arriba);
  c.fillRect(ARCO.der, ARCO.arriba, 4, ARCO.abajo - ARCO.arriba);

  // nieve que cae delante de todo
  c.fillStyle = COLOR.W;
  for (let i = 0; i < 26; i++) {
    const nx = (i * 37 + Math.sin(s.t * 0.8 + i) * 7 + ANCHO * 4) % ANCHO;
    const ny = (s.t * (12 + (i % 5) * 5) + i * 53) % ALTO;
    c.fillRect(Math.round(nx), Math.round(ny), i % 4 === 0 ? 2 : 1, i % 4 === 0 ? 2 : 1);
  }

  // arquero: el caballero oscuro; respira y se balancea esperando, y se lanza con aceleración
  const avance = s.fase === 'tiro' ? salida(Math.min(1, s.tf / 0.4)) : s.fase === 'resultado' ? 1 : 0;
  const espera = s.fase === 'apuntar' || s.fase === 'fuerza' ? 1 : 0;
  const balanceo = Math.sin(s.t * 2.4) * 7 * espera;
  const kx = CENTRO + (POS_ARQUERO[s.arquero] - CENTRO) * avance + balanceo;
  const giro = s.arquero === 'centro' ? 0 : (s.arquero === 'izq' ? -1 : 1) * 1.1 * avance;
  const salto = s.arquero === 'centro' ? 10 * Math.sin(avance * Math.PI) : 14 * avance;
  const resp = espera ? Math.round(Math.abs(Math.sin(s.t * 4.2)) * 2) : 0;
  // sombra del arquero
  c.fillStyle = COLOR.A;
  c.fillRect(Math.round(kx) - 14 + Math.round(salto / 2), ARCO.abajo - 1, 28 - Math.round(salto / 2) * 2, 3);
  c.save();
  c.translate(Math.round(kx), ARCO.abajo - 32 - salto - resp);
  c.rotate(giro);
  const cuadro = s.fase === 'resultado' && s.desenlace !== 'gol' ? 'caballero_espada' : s.fase === 'apuntar' ? (Math.floor(s.t * 2) % 2 ? 'caballero_a' : 'caballero_b') : 'caballero_saluda';
  pintar(c, cuadro, -32, -32, 2);
  c.restore();

  // pelota: sombra, estela que se encoge y giro en pasos de 90°
  const b = pelotaEn(s);
  const volando = s.fase === 'tiro';
  const alturaSombra = Math.max(0, PUNTO.y + 12 - b.y) / 60;
  const sx = Math.round(b.x);
  const sy = Math.max(Math.round(PUNTO.y + 12 + (ARCO.abajo + 4 - PUNTO.y - 12) * b.f), s.fase === 'resultado' ? ARCO.abajo + 4 : 0);
  if (s.fase !== 'resultado' || s.desenlace === 'gol') {
    const w = Math.max(6, Math.round(14 - alturaSombra * 6));
    c.fillStyle = COLOR.A;
    c.fillRect(sx - Math.round(w / 2), sy, w, 2);
  }
  if (volando)
    s.estela.forEach((p, i) => {
      const tam = Math.max(2, Math.round(((i + 1) / s.estela.length) * 6));
      c.fillStyle = i > s.estela.length - 3 ? COLOR.W : COLOR.C;
      c.fillRect(Math.round(p.x) - tam / 2, Math.round(p.y) - tam / 2, tam, tam);
    });
  c.save();
  c.translate(Math.round(b.x), Math.round(b.y));
  const gira = volando || (s.fase === 'resultado' && s.desenlace !== 'gol');
  if (gira) c.rotate((Math.floor(s.t * 14) % 4) * (Math.PI / 2));
  const rebotito = s.fase === 'apuntar' || s.fase === 'fuerza' ? -Math.round(Math.abs(Math.sin(s.t * 3)) * 2) : 0;
  pintar(c, 'pelota', -8 * b.escala, -8 * b.escala + rebotito, b.escala);
  c.restore();

  // mira: late y se cierra al fijar la fuerza
  if (s.fase === 'apuntar' || s.fase === 'fuerza') {
    const { x, y } = s.mira;
    const hueco = (s.fase === 'fuerza' ? 4 : 8) + Math.round(Math.sin(s.t * 9) * 1.5);
    c.fillStyle = s.fase === 'fuerza' ? (Math.floor(s.t * 14) % 2 ? COLOR.Y : COLOR.W) : COLOR.R;
    c.fillRect(Math.round(x) - hueco - 4, Math.round(y), 5, 2);
    c.fillRect(Math.round(x) + hueco, Math.round(y), 5, 2);
    c.fillRect(Math.round(x), Math.round(y) - hueco - 4, 2, 5);
    c.fillRect(Math.round(x), Math.round(y) + hueco, 2, 5);
    c.fillStyle = COLOR.W;
    c.fillRect(Math.round(x), Math.round(y), 2, 2);
    // esquinas del cuadrante
    const e = hueco + 2;
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]])
      c.fillRect(Math.round(x) + dx * e - (dx > 0 ? 2 : 0), Math.round(y) + dy * e - (dy > 0 ? 2 : 0), 2, 2);
  }

  // barra de fuerza: brilla y suelta chispa cuando estás dentro de la franja verde
  const bxBarra = 298;
  const arriba = 56;
  const alto = 130;
  const zona = 0.7;
  const ancho = anchoZona(s.tiro);
  const dentro = s.fase === 'fuerza' && Math.abs(s.fuerza - zona) <= ancho;
  c.fillStyle = dentro ? COLOR.Y : COLOR.N;
  c.fillRect(bxBarra - 2, arriba - 2, 16, alto + 4);
  c.fillStyle = COLOR.B;
  c.fillRect(bxBarra, arriba, 12, alto);
  c.fillStyle = COLOR.H;
  c.fillRect(bxBarra, arriba + alto * (1 - zona - ancho), 12, alto * ancho * 2);
  c.fillStyle = COLOR.R;
  c.fillRect(bxBarra, arriba, 12, alto * (1 - zona - ancho));
  c.fillStyle = COLOR.W;
  for (let k = 1; k < 10; k++) c.fillRect(bxBarra, arriba + (alto * k) / 10, 3, 1);
  if (s.fase !== 'apuntar') {
    const my = Math.round(arriba + alto * (1 - s.fuerza));
    if (s.fase === 'fuerza') {
      c.fillStyle = COLOR.C;
      c.fillRect(bxBarra - 3, my + 3, 18, 2);
    }
    c.fillStyle = dentro ? COLOR.Y : COLOR.W;
    c.fillRect(bxBarra - 4, my - 1, 20, 3);
    if (dentro && Math.floor(s.t * 16) % 2) {
      c.fillStyle = COLOR.W;
      c.fillRect(bxBarra - 8, my - 3, 3, 3);
      c.fillRect(bxBarra + 17, my + 1, 3, 3);
    }
  }

  // partículas (polvo, chispas, confeti): se encogen en vez de desvanecerse
  for (const q of s.partículas) {
    const tam = Math.max(1, Math.ceil(q.tam * Math.min(1, (q.vida / q.max) * 1.6)));
    c.fillStyle = q.color;
    c.fillRect(Math.round(q.x), Math.round(q.y), tam, tam);
  }

  // marcador de tiros
  for (let i = 0; i < 5; i++) {
    const brinca = i === s.goles - 1 && s.fase === 'resultado' && s.tf < 0.4 ? -Math.round(Math.sin((s.tf / 0.4) * Math.PI) * 5) : 0;
    c.fillStyle = i < s.goles ? COLOR.Y : i === s.tiro ? (Math.floor(s.t * 3) % 2 ? COLOR.W : COLOR.C) : COLOR.B;
    c.fillRect(12 + i * 12, ALTO - 16 + brinca, 8, 8);
  }

  // rótulo del resultado: aparece con rebote
  if (s.fase === 'resultado' && s.desenlace) {
    const texto = TEXTOS[s.desenlace];
    const k = Math.min(1, s.tf / 0.28);
    const esc = 0.3 + 0.7 * k + Math.sin(k * Math.PI) * 0.4;
    c.save();
    c.translate(CENTRO, 100);
    c.scale(esc, esc);
    if (s.desenlace === 'gol') c.rotate(Math.sin(s.t * 12) * 0.05);
    c.font = 'bold 28px "Pixelify Sans", monospace';
    c.textAlign = 'center';
    c.fillStyle = COLOR.N;
    c.fillText(texto, 2, 12);
    c.fillStyle = s.desenlace === 'gol' ? (Math.floor(s.t * 10) % 2 ? COLOR.Y : COLOR.W) : COLOR.R;
    c.fillText(texto, 0, 10);
    c.restore();
  }

  // destello de gol: marco que parpadea con corte duro
  if (s.destello > 0) {
    c.fillStyle = COLOR.W;
    c.fillRect(0, 0, ANCHO, 3);
    c.fillRect(0, ALTO - 3, ANCHO, 3);
    c.fillRect(0, 0, 3, ALTO);
    c.fillRect(ANCHO - 3, 0, 3, ALTO);
  }
  c.restore();
}
