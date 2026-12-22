import { useCallback, useEffect, useRef, useState } from 'react';
import { aleatorio } from '../azar';
import { COLOR, Marcador, pintar, Portada, puntoEnLienzo, spriteLienzo, textoDerrota, useBucle, usePartida, estilosConsola as e } from '../consola';
import { pintarCopos, pintarRotulo, pintarVidas } from '../escenario';
import { avanzar, CONFETI, lanzar, pintarParticulas, rnd, type Particula } from '../particulas';
import { tocar, tono } from '../../hooks/useSonido';
import type { PropsJuego } from '../../tipos';

type Config = { enunciado: string; duracion_seg: number; vidas?: number };

const ANCHO = 320;
const ALTO = 240;
const HEROE = { x: 160, y: 132 };
/** 0 arriba, 1 derecha, 2 abajo, 3 izquierda. */
const DIRS = [
  { nombre: 'arriba', dx: 0, dy: -1, origen: { x: 160, y: 22 } },
  { nombre: 'derecha', dx: 1, dy: 0, origen: { x: 292, y: 132 } },
  { nombre: 'abajo', dx: 0, dy: 1, origen: { x: 160, y: 226 } },
  { nombre: 'izquierda', dx: -1, dy: 0, origen: { x: 28, y: 132 } },
] as const;
const DURA_ESCUDO = 0.6; // el escudo se baja solo: hay que subirlo en el momento justo
const VENTANA = [0.6, 0.95]; // tramo del recorrido en que el escudo desvía el rayo

type Rayo = { dir: number; p: number; dur: number; rapido: boolean; rebota: number; resuelto: boolean };
type Estado = {
  t: number;
  escudo: number; // dirección del escudo (-1 = ninguno)
  escudoT: number; // segundos que le quedan
  destello: number;
  rayos: Rayo[];
  cola: { en: number; dir: number; rapido: boolean }[];
  proximo: number;
  disparo: number[]; // retroceso de cada dron
  golpeDron: number[];
  vidas: number;
  racha: number;
  desviados: number;
  particulas: Particula[];
  avisos: { texto: string; x: number; y: number; t: number; color: string }[];
  rotulo: { texto: string; t: number; color: string } | null;
  temblor: number;
  rojo: number;
  fin: null | 'ganada' | 'perdida';
  cierre: number;
  duracion: number;
  maxVidas: number;
};

/**
 * «El escudo del héroe»: cuatro drones del villano disparan rayos desde arriba, abajo y los costados. Sube el escudo hacia
 * donde viene cada rayo (flechas, WASD o tocando ese lado). El escudo se baja solo, así que hay que subirlo a tiempo:
 * los rayos desviados se devuelven y revientan al dron. Aguanta `duracion_seg` segundos con tus vidas.
 */
export default function Escudo({ config, iniciarPartida, enviarPuntaje }: PropsJuego<Config>) {
  const duracion = config.duracion_seg;
  const maxVidas = config.vidas ?? 1;
  const { partida, empezar, pidiendo, error } = usePartida(iniciarPartida);
  const [jugando, setJugando] = useState(false);
  const [hud, setHud] = useState({ t: 0, vidas: maxVidas, racha: 0 });
  const [anterior, setAnterior] = useState<{ titulo: string; detalle?: string } | null>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const est = useRef<Estado | null>(null);
  const azar = useRef<() => number>(Math.random);

  const comenzar = useCallback(async () => {
    const p = await empezar();
    if (!p) return;
    azar.current = aleatorio(p.semilla);
    est.current = {
      t: 0, escudo: -1, escudoT: 0, destello: 0, rayos: [], cola: [], proximo: 1.8, disparo: [0, 0, 0, 0], golpeDron: [0, 0, 0, 0],
      vidas: maxVidas, racha: 0, desviados: 0, particulas: [], avisos: [], rotulo: null, temblor: 0, rojo: 0, fin: null, cierre: 0, duracion, maxVidas,
    };
    setHud({ t: 0, vidas: maxVidas, racha: 0 });
    setJugando(true);
  }, [empezar, duracion, maxVidas]);

  const terminar = useCallback(
    async (s: Estado) => {
      if (!partida) return;
      const segundos = Math.floor(s.t);
      const r = await enviarPuntaje(s.fin === 'ganada' ? duracion : segundos, partida.id);
      setJugando(false);
      if (!r.correcto) setAnterior(textoDerrota(r, `Se acabaron las vidas. Aguantaste ${segundos} de ${duracion} segundos.`));
    },
    [partida, enviarPuntaje, duracion],
  );

  const subir = useCallback((dir: number) => {
    const s = est.current;
    if (!s || s.fin) return;
    s.escudo = dir;
    s.escudoT = DURA_ESCUDO;
    tono(260 + dir * 40, 0.06, 'square', 0.04);
  }, []);

  useEffect(() => {
    if (!jugando) return;
    const mapa: Record<string, number> = { arrowup: 0, w: 0, arrowright: 1, d: 1, arrowdown: 2, s: 2, arrowleft: 3, a: 3 };
    const dn = (ev: KeyboardEvent) => {
      const d = mapa[ev.key.toLowerCase()];
      if (d === undefined) return;
      ev.preventDefault();
      if (!ev.repeat) subir(d);
    };
    window.addEventListener('keydown', dn);
    return () => window.removeEventListener('keydown', dn);
  }, [jugando, subir]);

  useBucle((dt) => {
    const s = est.current;
    const c = lienzo.current?.getContext('2d');
    if (!s || !c) return;
    if (!s.fin) actualizar(s, dt, azar.current);
    s.particulas = avanzar(s.particulas, dt);
    s.temblor = Math.max(0, s.temblor - dt);
    s.rojo = Math.max(0, s.rojo - dt);
    s.destello = Math.max(0, s.destello - dt);
    dibujar(c, s);
    if (s.fin) {
      if (s.cierre === 0) {
        tocar(s.fin === 'ganada' ? 'exito' : 'trago');
        if (s.fin === 'ganada') for (let i = 0; i < 4; i++) lanzar(s.particulas, rnd(40, 280), rnd(60, 140), 14, CONFETI, { v: 90, arriba: 90, g: 120, vida: 1.5 });
      }
      s.cierre += dt;
      if (s.cierre > 1.1) {
        est.current = null;
        void terminar(s);
      }
      return;
    }
    if (s.t >= duracion) s.fin = 'ganada';
    setHud((h) => (Math.floor(h.t) === Math.floor(s.t) && h.vidas === s.vidas && h.racha === s.racha ? h : { t: s.t, vidas: s.vidas, racha: s.racha }));
  }, jugando);

  if (!jugando) {
    return (
      <section className={e.consola}>
        <Portada
          enunciado={config.enunciado}
          reglas={[
            'Flechas, WASD o toca el lado del que viene el rayo para subir el escudo hacia allá.',
            'El escudo se baja solo en menos de un segundo: súbelo cuando el rayo ya esté llegando.',
            'Los rayos desviados se devuelven y revientan al dron.',
            maxVidas === 1
              ? `Aguanta ${duracion} segundos. Solo tienes una vida: si te pega un rayo, se acabó.`
              : `Aguanta ${duracion} segundos. Cada rayo que te pega te quita una de tus ${maxVidas} vidas.`,
          ]}
          boton="Escudo arriba"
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
          Racha <b>{hud.racha}</b>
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
          const dx = p.x - HEROE.x;
          const dy = p.y - HEROE.y;
          subir(Math.abs(dx) * 0.8 > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0);
        }}
        aria-label="Azotea de la ciudad: toca el lado del que viene el rayo para subir el escudo"
      />
      <p className={e.ayudita}>Flechas, WASD o toca el lado del rayo. El escudo dura menos de un segundo.</p>
    </section>
  );
}

function actualizar(s: Estado, dt: number, azar: () => number) {
  s.t += dt;
  const prog = s.t / s.duracion;
  s.escudoT = Math.max(0, s.escudoT - dt);
  if (s.escudoT === 0) s.escudo = -1;
  for (let i = 0; i < 4; i++) {
    s.disparo[i] = Math.max(0, s.disparo[i] - dt * 4);
    s.golpeDron[i] = Math.max(0, s.golpeDron[i] - dt);
  }
  if (s.rotulo) {
    s.rotulo.t += dt;
    if (s.rotulo.t > 1) s.rotulo = null;
  }
  for (const a of s.avisos) a.t += dt;
  s.avisos = s.avisos.filter((a) => a.t < 0.8);

  // --- qué disparar: al principio uno a la vez; después parejas seguidas, rayos rápidos y ráfagas desde un mismo lado
  s.proximo -= dt;
  if (s.proximo <= 0) {
    const dir = Math.floor(azar() * 4);
    const rapido = prog > 0.4 && azar() < 0.12 + prog * 0.1;
    s.cola.push({ en: 0, dir, rapido });
    if (prog > 0.35 && azar() < 0.18 + prog * 0.2) {
      // segundo rayo casi pegado, de otro lado: hay que cambiar rápido de escudo
      s.cola.push({ en: 0.65 + azar() * 0.25, dir: (dir + 1 + Math.floor(azar() * 3)) % 4, rapido: false });
    }
    if (prog > 0.7 && azar() < 0.2) {
      // ráfaga: dos del mismo lado, separados un instante
      s.cola.push({ en: 0.6, dir, rapido: false });
    }
    s.proximo = 0.95 - prog * 0.2 + azar() * 0.2;
  }
  for (const q of s.cola) q.en -= dt;
  for (const q of s.cola.filter((x) => x.en <= 0)) {
    s.rayos.push({ dir: q.dir, p: 0, dur: (1.6 - prog * 0.4) * (q.rapido ? 0.8 : 1), rapido: q.rapido, rebota: 0, resuelto: false });
    s.disparo[q.dir] = 1;
    tono(q.rapido ? 880 : 640, 0.06, 'sawtooth', 0.03);
  }
  s.cola = s.cola.filter((x) => x.en > 0);

  // --- los rayos avanzan; en la ventana de llegada el escudo los desvía o te pegan
  for (const r of s.rayos) {
    if (r.rebota > 0) {
      r.rebota += dt * 2.6;
      continue;
    }
    r.p += dt / r.dur;
    if (!r.resuelto && r.p >= VENTANA[0] && s.escudo === r.dir && s.escudoT > 0) {
      r.resuelto = true;
      r.rebota = 0.001;
      s.racha++;
      s.desviados++;
      s.destello = 0.12;
      const o = DIRS[r.dir].dx * 22;
      const o2 = DIRS[r.dir].dy * 22;
      lanzar(s.particulas, HEROE.x + o, HEROE.y + o2, 14, [COLOR.C, COLOR.W, COLOR.Y], { v: 90, arriba: 20, g: 40, vida: 0.5 });
      s.avisos.push({ texto: r.p > 0.8 ? '¡JUSTO!' : '¡DESVIADO!', x: HEROE.x + o * 1.7, y: HEROE.y + o2 * 1.7 - 6, t: 0, color: r.p > 0.8 ? COLOR.Y : COLOR.C });
      tono(1100, 0.08, 'triangle', 0.1);
      tocar(s.racha % 5 === 0 ? 'combo' : 'paso');
      if (s.racha % 10 === 0) s.rotulo = { texto: `¡RACHA x${s.racha}!`, t: 0, color: COLOR.Y };
    } else if (!r.resuelto && r.p >= VENTANA[1]) {
      r.resuelto = true;
      s.vidas--;
      s.racha = 0;
      s.temblor = 0.35;
      s.rojo = 0.45;
      const d = DIRS[r.dir];
      lanzar(s.particulas, HEROE.x + d.dx * 14, HEROE.y + d.dy * 14, 22, [COLOR.R, COLOR.Y, COLOR.W], { v: 130, arriba: 40, g: 200, vida: 0.7 });
      s.rotulo = { texto: '¡AUCH!', t: 0, color: COLOR.R };
      tocar('golpe');
      r.p = 2; // el rayo se disipa
      if (s.vidas <= 0) s.fin = 'perdida';
    }
  }
  // los desviados revientan al dron al volver
  for (const r of s.rayos) {
    if (r.rebota >= 1 && r.rebota < 50) {
      r.rebota = 99;
      s.golpeDron[r.dir] = 0.5;
      const o = DIRS[r.dir].origen;
      lanzar(s.particulas, o.x, o.y, 18, [COLOR.R, COLOR.Y, COLOR.O, COLOR.W], { v: 110, arriba: 30, g: 120, vida: 0.7 });
      tocar('moneda');
    }
  }
  s.rayos = s.rayos.filter((r) => r.p < 1.5 && r.rebota < 50);
}

const r = (c: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number) => {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};

/** La ciudad de fondo: cielo, luna, reflectores que barren, edificios en dos planos con ventanas y letreros. */
function pintarCiudad(c: CanvasRenderingContext2D, t: number) {
  r(c, COLOR.N, 0, 0, ANCHO, 70);
  r(c, COLOR.A, 0, 70, ANCHO, 60);
  r(c, COLOR.B, 0, 130, ANCHO, 110);
  for (let i = 0; i < 24; i++) {
    c.fillStyle = Math.floor(t * 2 + i) % 3 ? COLOR.E : COLOR.W;
    c.fillRect((i * 53) % ANCHO, 4 + ((i * 29) % 60), 2, 2);
  }
  // luna con halo en bandas y nubes que pasan
  c.save();
  c.globalAlpha = 0.12;
  r(c, COLOR.C, 24, 12, 28, 28);
  r(c, COLOR.C, 20, 16, 36, 20);
  c.restore();
  r(c, COLOR.W, 30, 18, 16, 16);
  r(c, COLOR.A, 37, 18, 11, 11);
  r(c, COLOR.E, 33, 26, 3, 3);
  for (let i = 0; i < 3; i++) {
    const nx = ((t * (5 + i * 3) + i * 120) % (ANCHO + 80)) - 40;
    const ny = 40 + i * 17;
    c.save();
    c.globalAlpha = 0.5;
    r(c, COLOR.A, nx, ny, 34, 5);
    r(c, COLOR.A, nx + 6, ny - 4, 20, 5);
    r(c, COLOR.B, nx + 2, ny + 3, 30, 2);
    c.restore();
  }
  // fuegos artificiales lejanos
  for (let i = 0; i < 2; i++) {
    const ciclo = (t * 0.45 + i * 0.5) % 1;
    const fx = 120 + i * 90 + Math.floor((t * 0.45 + i * 0.5) / 1) * 17 % 40;
    const fy = 30 + i * 12;
    if (ciclo < 0.6) {
      const rad = ciclo * 26;
      const col = [COLOR.Y, COLOR.R, COLOR.C, COLOR.W][Math.floor(t * 0.45 + i * 0.5 + i) % 4];
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        c.save();
        c.globalAlpha = 1 - ciclo / 0.6;
        r(c, col, fx + Math.cos(a) * rad, fy + Math.sin(a) * rad + ciclo * 6, 2, 2);
        c.restore();
      }
    }
  }
  // helicóptero de la policía con su reflector
  {
    const hx = ((t * 14) % (ANCHO + 120)) - 60;
    const hy = 52 + Math.sin(t * 1.5) * 3;
    r(c, COLOR.N, hx, hy, 14, 6);
    r(c, COLOR.R, hx + 2, hy + 1, 6, 3);
    r(c, COLOR.N, hx + 12, hy + 2, 10, 2);
    r(c, COLOR.N, hx - 4, hy - 3, 22, 1);
    if (Math.floor(t * 12) % 2) r(c, COLOR.N, hx + 4, hy - 5, 6, 2);
    r(c, Math.floor(t * 2) % 2 ? COLOR.R : COLOR.N, hx + 20, hy + 1, 2, 2);
    c.save();
    c.globalAlpha = 0.14;
    for (let k = 0; k < 40; k += 2) r(c, COLOR.W, hx + 5 + k * 0.5 - (2 + k * 0.25), hy + 6 + k * 1.2, 4 + k * 0.5, 3);
    c.restore();
  }
  // reflectores que barren el cielo
  c.save();
  c.globalAlpha = 0.1;
  for (const [bx, fase] of [[70, 0], [250, 2]] as const) {
    const ang = Math.sin(t * 0.6 + fase) * 0.5;
    for (let k = 0; k < 70; k += 2) {
      const ancho = 3 + k * 0.35;
      c.fillStyle = COLOR.W;
      c.fillRect(Math.round(bx + Math.sin(ang) * k * 1.3 - ancho / 2), Math.round(150 - k * 1.7), Math.round(ancho), 3);
    }
  }
  c.restore();
  // edificios lejanos
  const lejos = [[0, 56, 34], [30, 80, 40], [66, 62, 30], [92, 92, 38], [126, 70, 32], [156, 100, 44], [196, 66, 34], [226, 86, 40], [262, 60, 30], [290, 78, 36]];
  for (const [x, alto, ancho] of lejos) {
    r(c, COLOR.A, x, 150 - alto, ancho, alto + 8);
    r(c, COLOR.B, x, 150 - alto, 3, alto + 8);
    r(c, COLOR.W, x, 150 - alto, ancho, 2);
    for (let k = 0; k < 4; k++) for (let q = 0; q < Math.floor(ancho / 9); q++) if ((x + k * 3 + q * 5 + Math.floor(t * 0.5)) % 4) r(c, COLOR.C, x + 5 + q * 9, 150 - alto + 8 + k * 14, 4, 5);
  }
  // edificios cercanos, con antena y letrero parpadeante
  const cerca = [[-6, 70, 50], [48, 54, 44], [230, 62, 48], [276, 78, 56]];
  cerca.forEach(([x, alto, ancho], i) => {
    r(c, COLOR.N, x, 190 - alto, ancho, alto + 40);
    r(c, COLOR.M, x + 2, 192 - alto, ancho - 4, alto + 40);
    r(c, COLOR.K, x + 2, 192 - alto, 3, alto + 40);
    r(c, COLOR.W, x, 190 - alto, ancho, 3);
    r(c, COLOR.N, x + ancho / 2, 176 - alto, 2, 14);
    r(c, Math.floor(t * 3 + i) % 2 ? COLOR.R : COLOR.N, x + ancho / 2 - 1, 174 - alto, 4, 3);
    for (let k = 0; k < Math.floor(alto / 14); k++) for (let q = 0; q < Math.floor((ancho - 8) / 11); q++) {
      const prendida = (i + k * 3 + q * 7 + Math.floor(t * 0.4)) % 3 !== 0;
      r(c, COLOR.N, x + 6 + q * 11, 198 - alto + k * 14, 8, 9);
      r(c, prendida ? COLOR.Y : COLOR.A, x + 7 + q * 11, 199 - alto + k * 14, 6, 7);
    }
    if (i === 3) {
      r(c, COLOR.N, x + 8, 212 - alto, 40, 12);
      r(c, Math.floor(t * 2) % 2 ? COLOR.R : COLOR.Y, x + 10, 214 - alto, 36, 8);
    }
    if (i === 1) {
      // tanque de agua con patas
      r(c, COLOR.N, x + 6, 176 - alto, 2, 12);
      r(c, COLOR.N, x + 22, 176 - alto, 2, 12);
      r(c, COLOR.N, x + 3, 162 - alto, 24, 16);
      r(c, COLOR.K, x + 5, 164 - alto, 20, 12);
      r(c, COLOR.M, x + 5, 170 - alto, 20, 2);
      r(c, COLOR.N, x + 1, 160 - alto, 28, 3);
    }
    if (i === 0) {
      // arbolito navideño en la azotea con luces
      r(c, COLOR.M, x + 30, 182 - alto, 3, 8);
      for (let k = 0; k < 3; k++) r(c, COLOR.H, x + 24 + k * 2, 164 - alto + k * 7, 15 - k * 4, 8);
      r(c, COLOR.Y, x + 30, 159 - alto, 3, 3);
      for (let k = 0; k < 5; k++) r(c, [COLOR.R, COLOR.Y, COLOR.C][(k + Math.floor(t * 2)) % 3], x + 26 + ((k * 5) % 12), 168 - alto + k * 3, 2, 2);
    }
  });
  // luces navideñas colgadas entre los edificios cercanos
  for (const [x1, x2, y0] of [[44, 54, 132], [92, 230, 146]] as const) {
    for (let x = x1; x <= x2; x += 5) {
      const f = (x - x1) / (x2 - x1);
      const y = y0 + Math.sin(f * Math.PI) * 14;
      r(c, COLOR.N, x, y, 5, 1);
      r(c, [COLOR.R, COLOR.Y, COLOR.C, COLOR.W][(Math.floor(x / 5) + Math.floor(t * 3)) % 4], x + 1, y + 1, 2, 3);
    }
  }
  // la calle de abajo: asfalto, rayas, farolas y autos con faros
  r(c, COLOR.N, 0, 222, ANCHO, 18);
  r(c, COLOR.A, 0, 224, ANCHO, 16);
  for (let x = -20; x < ANCHO; x += 28) r(c, COLOR.E, ((x + t * 18) % (ANCHO + 28)), 231, 14, 2);
  for (const x of [20, 100, 180, 250]) {
    r(c, COLOR.N, x, 200, 2, 22);
    r(c, COLOR.N, x - 3, 198, 8, 3);
    c.save();
    c.globalAlpha = 0.18;
    r(c, COLOR.Y, x - 8, 201, 18, 4);
    r(c, COLOR.Y, x - 5, 205, 12, 4);
    c.restore();
    r(c, COLOR.Y, x - 2, 199, 4, 2);
  }
  for (let i = 0; i < 2; i++) {
    const dirc = i ? -1 : 1;
    const cx = i ? ANCHO + 30 - ((t * 34 + i * 70) % (ANCHO + 60)) : ((t * 28) % (ANCHO + 60)) - 30;
    const cy = i ? 234 : 226;
    r(c, COLOR.N, cx, cy, 22, 8);
    r(c, i ? COLOR.R : COLOR.C, cx + 1, cy + 1, 20, 5);
    r(c, COLOR.N, cx + 5, cy - 4, 11, 5);
    r(c, COLOR.W, cx + 7, cy - 3, 7, 3);
    r(c, COLOR.Y, dirc > 0 ? cx + 20 : cx, cy + 2, 2, 2);
    c.save();
    c.globalAlpha = 0.25;
    r(c, COLOR.Y, dirc > 0 ? cx + 22 : cx - 10, cy + 1, 10, 4);
    c.restore();
  }
}

function dron(c: CanvasRenderingContext2D, x: number, y: number, dir: number, retro: number, golpe: number, t: number) {
  const tembl = golpe > 0 ? Math.round(Math.sin(t * 60) * 2) : 0;
  const d = DIRS[dir];
  const px = x + tembl - d.dx * retro * 4;
  const py = y - d.dy * retro * 4;
  r(c, COLOR.N, px - 11, py - 7, 22, 14);
  r(c, golpe > 0 ? COLOR.R : COLOR.A, px - 9, py - 5, 18, 10);
  r(c, COLOR.B, px - 9, py - 5, 18, 3);
  r(c, Math.floor(t * 8) % 2 ? COLOR.R : COLOR.O, px - 3, py - 2, 6, 5); // ojo
  r(c, COLOR.W, px - 2, py - 1, 2, 2);
  // hélices
  const giro = Math.floor(t * 30) % 2;
  r(c, COLOR.N, px - 16, py - 9, giro ? 9 : 5, 2);
  r(c, COLOR.N, px + (giro ? 7 : 11), py - 9, giro ? 9 : 5, 2);
  r(c, COLOR.N, px - 4, py + 7, 8, 3);
  if (golpe > 0) r(c, COLOR.Y, px - 14, py - 12, 28, 2);
}

function dibujar(c: CanvasRenderingContext2D, s: Estado) {
  c.imageSmoothingEnabled = false;
  c.save();
  if (s.temblor > 0) c.translate(Math.round(rnd(-1, 1) * s.temblor * 14), Math.round(rnd(-1, 1) * s.temblor * 14));

  pintarCiudad(c, s.t);

  // la azotea donde está el héroe: baldosas, borde con nieve, ductos y farolito
  r(c, COLOR.N, 100, 84, 120, 100);
  r(c, COLOR.A, 102, 86, 116, 96);
  for (let y = 0; y < 96; y += 12) for (let x = ((y / 12) % 2) * 8; x < 116; x += 16) r(c, COLOR.B, 102 + x, 86 + y, 14, 10);
  r(c, COLOR.W, 100, 84, 120, 4);
  r(c, COLOR.W, 100, 84, 4, 100);
  r(c, COLOR.W, 216, 84, 4, 100);
  r(c, COLOR.W, 100, 180, 120, 4);
  // luces navideñas en el borde de la azotea, ductos de ventilación y un charco de nieve
  for (let x = 104; x < 218; x += 8) {
    r(c, [COLOR.R, COLOR.Y, COLOR.C, COLOR.W][(Math.floor(x / 8) + Math.floor(s.t * 3)) % 4], x, 84, 3, 3);
    r(c, [COLOR.Y, COLOR.R, COLOR.W, COLOR.C][(Math.floor(x / 8) + Math.floor(s.t * 3)) % 4], x, 181, 3, 3);
  }
  r(c, COLOR.N, 106, 92, 14, 12);
  r(c, COLOR.C, 107, 93, 12, 4);
  r(c, COLOR.B, 107, 97, 12, 6);
  r(c, COLOR.N, 200, 164, 14, 12);
  r(c, COLOR.C, 201, 165, 12, 4);
  r(c, COLOR.B, 201, 169, 12, 6);
  r(c, COLOR.W, 178, 168, 14, 3);
  r(c, COLOR.E, 181, 166, 8, 2);
  r(c, COLOR.W, 108, 160, 18, 3);
  // marca de héroe en el piso (anillo y cruz)
  c.strokeStyle = COLOR.C;
  c.lineWidth = 2;
  c.strokeRect(HEROE.x - 22, HEROE.y - 22, 44, 44);
  r(c, COLOR.C, HEROE.x - 1, HEROE.y - 28, 2, 8);
  r(c, COLOR.C, HEROE.x - 1, HEROE.y + 20, 2, 8);
  r(c, COLOR.C, HEROE.x - 28, HEROE.y - 1, 8, 2);
  r(c, COLOR.C, HEROE.x + 20, HEROE.y - 1, 8, 2);

  // drones en los cuatro lados, con su retroceso al disparar
  DIRS.forEach((d, i) => dron(c, d.origen.x, d.origen.y, i, s.disparo[i], s.golpeDron[i], s.t));

  // rayos
  for (const ra of s.rayos) {
    const d = DIRS[ra.dir];
    let k = ra.p;
    if (ra.rebota > 0) k = Math.max(0, 1 - ra.rebota * 1.0) * 0.72;
    const x = d.origen.x + (HEROE.x - d.origen.x) * k;
    const y = d.origen.y + (HEROE.y - d.origen.y) * k;
    if (ra.rebota > 99 || ra.p >= 1) continue;
    const color = ra.rebota > 0 ? COLOR.C : ra.rapido ? COLOR.Y : COLOR.R;
    // estela
    for (let i = 4; i >= 1; i--) {
      const kk = ra.rebota > 0 ? Math.min(0.72, k + i * 0.04) : Math.max(0, k - i * 0.05);
      c.save();
      c.globalAlpha = 0.14 * (5 - i);
      r(c, color, d.origen.x + (HEROE.x - d.origen.x) * kk - 3, d.origen.y + (HEROE.y - d.origen.y) * kk - 3, 6, 6);
      c.restore();
    }
    r(c, COLOR.N, x - 5, y - 5, 10, 10);
    r(c, color, x - 4, y - 4, 8, 8);
    r(c, COLOR.W, x - 2, y - 2, 4, 4);
    // aviso: parpadea el borde del tramo en que se puede desviar
    if (ra.rebota === 0 && ra.p > VENTANA[0] - 0.08 && ra.p < VENTANA[1]) {
      c.strokeStyle = COLOR.W;
      c.lineWidth = 1;
      c.strokeRect(Math.round(x - 8) + 0.5, Math.round(y - 8) + 0.5, 16, 16);
    }
  }

  // el héroe: el caballero con la espada, con una capa que ondea y su escudo
  const h = spriteLienzo('caballero_espada');
  pintar(c, 'caballero_espada', HEROE.x - h.width, HEROE.y - h.height + 6 + Math.round(Math.sin(s.t * 3)), 2);
  if (s.escudo >= 0) {
    const d = DIRS[s.escudo];
    const k = Math.min(1, s.escudoT / DURA_ESCUDO);
    const color = k < 0.25 && Math.floor(s.t * 24) % 2 ? COLOR.W : COLOR.C;
    const cx = HEROE.x + d.dx * 24;
    const cy = HEROE.y + d.dy * 24;
    // escudo redondo de espaldas al rayo: un disco con borde, estrella y brillo
    r(c, COLOR.N, cx - 14, cy - 14, 28, 28);
    r(c, COLOR.N, cx - 16, cy - 10, 32, 20);
    r(c, COLOR.N, cx - 10, cy - 16, 20, 32);
    r(c, COLOR.B, cx - 12, cy - 12, 24, 24);
    r(c, COLOR.R, cx - 9, cy - 9, 18, 18);
    r(c, COLOR.W, cx - 6, cy - 6, 12, 12);
    r(c, COLOR.B, cx - 3, cy - 3, 6, 6);
    r(c, COLOR.Y, cx - 1, cy - 1, 2, 2);
    r(c, color, cx - 12, cy - 12, 24, 2);
    r(c, color, cx - 12, cy - 12, 2, 24);
    // barra que se acaba: cuánto escudo queda
    r(c, COLOR.N, cx - 14, cy + (d.dy === 1 ? -22 : 17), 28, 4);
    r(c, k < 0.3 ? COLOR.R : COLOR.Y, cx - 13, cy + (d.dy === 1 ? -21 : 18), Math.round(26 * k), 2);
  }
  // Kinm mirando desde abajo a la izquierda
  pintar(c, 'muneca_kinm', ANCHO - 42, ALTO - 44 - Math.round(Math.abs(Math.sin(s.t * (s.racha > 4 ? 6 : 2))) * (s.racha > 4 ? 6 : 1)), 2);

  pintarParticulas(c, s.particulas);
  pintarCopos(c, s.t, ANCHO, ALTO);

  c.font = 'bold 11px "Pixelify Sans", monospace';
  c.textAlign = 'center';
  for (const a of s.avisos) {
    c.fillStyle = COLOR.N;
    c.fillText(a.texto, Math.round(a.x) + 1, Math.round(a.y - a.t * 22) + 1);
    c.fillStyle = a.color;
    c.fillText(a.texto, Math.round(a.x), Math.round(a.y - a.t * 22));
  }

  if (s.destello > 0) {
    c.save();
    c.globalAlpha = s.destello * 2;
    c.fillStyle = COLOR.W;
    c.fillRect(0, 0, ANCHO, ALTO);
    c.restore();
  }
  if (s.rojo > 0) {
    c.save();
    c.globalAlpha = Math.min(0.5, s.rojo);
    c.fillStyle = COLOR.R;
    c.fillRect(0, 0, ANCHO, 6);
    c.fillRect(0, ALTO - 6, ANCHO, 6);
    c.fillRect(0, 0, 6, ALTO);
    c.fillRect(ANCHO - 6, 0, 6, ALTO);
    c.restore();
  }

  c.fillStyle = COLOR.N;
  c.fillRect(0, 0, ANCHO, 3);
  c.fillStyle = COLOR.Y;
  c.fillRect(0, 0, Math.round(ANCHO * Math.min(1, s.t / s.duracion)), 2);
  pintarVidas(c, s.vidas, s.maxVidas, 8, ALTO - 20 + 4 - 0);

  const rot = s.fin ? { texto: s.fin === 'ganada' ? '¡CIUDAD A SALVO!' : '¡SIN ESCUDO!', t: s.cierre, color: s.fin === 'ganada' ? COLOR.Y : COLOR.R } : s.rotulo;
  if (rot) pintarRotulo(c, rot.texto, rot.t, ANCHO, 100, rot.color);
  c.restore();
}
