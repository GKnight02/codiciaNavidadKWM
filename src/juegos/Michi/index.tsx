import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { aleatorio } from '../azar';
import { COLOR, Marcador, pintar, Portada, textoDerrota, useBucle, usePartida, estilosConsola as e } from '../consola';
import { tocar } from '../../hooks/useSonido';
import type { PropsJuego } from '../../tipos';
import estilos from './Michi.module.css';

type Config = { enunciado: string; duracion_seg: number; meta?: number };

/** 13x13 casillas de 16 px: calles en las filas y columnas múltiplos de 3, manzanas de 2x2 en medio. */
const N = 13;
const T = 16;
const LADO = N * T;
const ESQUINAS: [number, number][] = [[0, 0], [N - 1, 0], [0, N - 1], [N - 1, N - 1]];
/** Segundos que la michi aguanta pegada a una esquina del mapa antes de quedarse ahí. */
const AGUANTE_ESQUINA = 2.2;

type Dir = [number, number];
const DIRS: Dir[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const calle = (x: number, y: number) => x >= 0 && y >= 0 && x < N && y < N && (x % 3 === 0 || y % 3 === 0);

type Cuerpo = { tx: number; ty: number; nx: number; ny: number; p: number; dir: Dir };
type Perro = Cuerpo & { tipo: number; tono: string };
type Estado = {
  t: number;
  michi: Cuerpo;
  deseo: Dir | null;
  perros: Perro[];
  sardina: { x: number; y: number } | null;
  proximaSardina: number;
  susto: number;
  esquina: number;
  fin: null | 'atrapada' | 'esquina' | 'ganada';
  duracion: number;
  partículas: Particula[];
  /** Segundos de sacudida de cámara. */
  temblor: number;
  /** Segundos desde que se acabó la partida (para dejar ver el final antes de cerrar). */
  cierre: number;
  /** Aviso "¡llegó otro!" y su posición. */
  aviso: { t: number; x: number; y: number } | null;
  polvo: number;
  ultimaSardina: number;
};

type Particula = { x: number; y: number; vx: number; vy: number; vida: number; max: number; color: string; tam: number; g: number };
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const CONFETI = [COLOR.Y, COLOR.R, COLOR.W, COLOR.C, COLOR.H];

/** Estallido de cuadritos en coordenadas de casilla (se pintan en píxeles). */
function chispas(s: Estado, x: number, y: number, n: number, colores: string[], o: { v?: number; arriba?: number; g?: number; vida?: number; tam?: number } = {}) {
  for (let i = 0; i < n; i++) {
    const ang = rnd(0, Math.PI * 2);
    const v = rnd(0.3, 1) * (o.v ?? 40);
    const vida = rnd(0.5, 1) * (o.vida ?? 0.7);
    s.partículas.push({ x: x * T + T / 2, y: y * T + T / 2, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v - (o.arriba ?? 0), vida, max: vida, color: colores[i % colores.length], tam: o.tam ?? (Math.random() < 0.3 ? 3 : 2), g: o.g ?? 60 });
  }
  if (s.partículas.length > 160) s.partículas.splice(0, s.partículas.length - 160);
}

const pos = (c: Cuerpo) => ({ x: c.tx + (c.nx - c.tx) * c.p, y: c.ty + (c.ny - c.ty) * c.p });

/** Distancias por calle desde una casilla (BFS): así los perros cortan camino de verdad. */
function distancias(x0: number, y0: number): number[] {
  const d = Array<number>(N * N).fill(Infinity);
  const cola: [number, number][] = [[x0, y0]];
  d[y0 * N + x0] = 0;
  while (cola.length) {
    const [x, y] = cola.shift()!;
    for (const [dx, dy] of DIRS) {
      const a = x + dx;
      const b = y + dy;
      if (calle(a, b) && d[b * N + a] === Infinity) {
        d[b * N + a] = d[y * N + x] + 1;
        cola.push([a, b]);
      }
    }
  }
  return d;
}

/** La calle más cercana a un punto cualquiera (para objetivos que caen dentro de una manzana). */
function aCalle(x: number, y: number): [number, number] {
  const cx = Math.max(0, Math.min(N - 1, Math.round(x)));
  const cy = Math.max(0, Math.min(N - 1, Math.round(y)));
  if (calle(cx, cy)) return [cx, cy];
  const sx = Math.round(cx / 3) * 3;
  const sy = Math.round(cy / 3) * 3;
  return Math.abs(sx - cx) < Math.abs(sy - cy) ? [Math.min(N - 1, sx), cy] : [cx, Math.min(N - 1, sy)];
}

function nuevoPerro(x: number, y: number, tipo: number): Perro {
  return { tx: x, ty: y, nx: x, ny: y, p: 1, dir: [0, 0], tipo, tono: ['perro', 'perro_oscuro', 'perro_claro', 'perro'][tipo] };
}

/**
 * La michi no se queda en la esquina: la gata blanca de moño rosa y gafas recorre la cuadra
 * mientras los perros la persiguen. Si la alcanzan, o si se queda pegada a una esquina del mapa,
 * pierde. Hay que aguantar `duracion_seg` segundos. Llega un perro más a los 25 y a los 50.
 */
export default function Michi({ config, iniciarPartida, enviarPuntaje }: PropsJuego<Config>) {
  const duracion = config.duracion_seg;
  const { partida, empezar, pidiendo, error } = usePartida(iniciarPartida);
  const [jugando, setJugando] = useState(false);
  const [hud, setHud] = useState({ t: 0, perros: 2, susto: 0, esquina: 0 });
  const [anterior, setAnterior] = useState<{ titulo: string; detalle?: string } | null>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const est = useRef<Estado | null>(null);
  const azar = useRef<() => number>(Math.random);
  const toque = useRef<{ x: number; y: number } | null>(null);

  const comenzar = useCallback(async () => {
    const p = await empezar();
    if (!p) return;
    azar.current = aleatorio(p.semilla);
    est.current = {
      t: 0,
      michi: { tx: 6, ty: 6, nx: 6, ny: 6, p: 1, dir: [0, 0] },
      deseo: null,
      perros: [nuevoPerro(0, 0, 0), nuevoPerro(N - 1, N - 1, 1)],
      sardina: null,
      proximaSardina: 6,
      susto: 0,
      esquina: 0,
      fin: null,
      duracion,
      partículas: [],
      temblor: 0,
      cierre: 0,
      aviso: null,
      polvo: 0,
      ultimaSardina: -9,
    };
    setJugando(true);
  }, [empezar, duracion]);

  const terminar = useCallback(
    async (s: Estado) => {
      if (!partida) return;
      const segundos = Math.floor(s.t);
      const r = await enviarPuntaje(s.fin === 'ganada' ? duracion : segundos, partida.id);
      setJugando(false);
      if (!r.correcto) {
        const motivo = s.fin === 'esquina' ? 'Se quedó en la esquina.' : 'Los perros la dejaron en la esquina.';
        setAnterior(textoDerrota(r, `${motivo} Aguantó ${segundos} de ${duracion} segundos.`));
      }
    },
    [partida, enviarPuntaje, duracion],
  );

  const mover = useCallback((d: Dir) => {
    if (est.current) est.current.deseo = d;
  }, []);

  useEffect(() => {
    if (!jugando) return;
    const teclas: Record<string, Dir> = {
      ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1],
      d: [1, 0], a: [-1, 0], s: [0, 1], w: [0, -1],
    };
    const alTecla = (ev: KeyboardEvent) => {
      const d = teclas[ev.key] ?? teclas[ev.key.toLowerCase()];
      if (!d) return;
      ev.preventDefault();
      mover(d);
    };
    window.addEventListener('keydown', alTecla);
    return () => window.removeEventListener('keydown', alTecla);
  }, [jugando, mover]);

  useBucle((dt) => {
    const s = est.current;
    const c = lienzo.current?.getContext('2d');
    if (!s || !c) return;
    if (!s.fin) actualizar(s, dt, azar.current);
    efectosVivos(s, dt);
    dibujar(c, s);
    if (s.fin) {
      if (s.cierre === 0) {
        tocar(s.fin === 'ganada' ? 'exito' : 'ladrido');
        s.temblor = s.fin === 'ganada' ? 0 : 0.35;
        const pm = pos(s.michi);
        if (s.fin === 'ganada') for (let i = 0; i < 4; i++) chispas(s, pm.x + rnd(-2, 2), pm.y + rnd(-2, 1), 14, CONFETI, { v: 70, arriba: 50, g: 90, vida: 1.4 });
        else chispas(s, pm.x, pm.y, 26, [COLOR.R, COLOR.W, COLOR.Y], { v: 90, g: 70, vida: 0.8 });
      }
      s.cierre += dt;
      if (s.cierre > 0.9) {
        est.current = null;
        void terminar(s);
      }
      return;
    }
    if (s.t >= duracion) s.fin = 'ganada';
    setHud((h) =>
      Math.floor(h.t) === Math.floor(s.t) && h.perros === s.perros.length && (h.susto > 0) === (s.susto > 0) && (h.esquina > 0) === (s.esquina > 0)
        ? h
        : { t: s.t, perros: s.perros.length, susto: s.susto, esquina: s.esquina },
    );
  }, jugando);

  if (!jugando) {
    return (
      <section className={e.consola}>
        <Portada
          enunciado={config.enunciado}
          reglas={[
            'Flechas o WASD; en el celular, desliza o usa la cruceta.',
            'Si un perro la alcanza, pierdes.',
            `Si se queda pegada a una esquina del mapa más de ${AGUANTE_ESQUINA} s, también.`,
            'Las sardinas la aceleran y asustan a los perros un ratito.',
          ]}
          boton="Correr"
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
          Perros <b>{hud.perros}</b>
        </span>
        <span className={hud.esquina > 0 ? estilos.peligro : hud.susto > 0 ? estilos.turbo : undefined}>
          {hud.esquina > 0 ? '¡Sal de la esquina!' : hud.susto > 0 ? '¡Sardina!' : ' '}
        </span>
      </Marcador>
      <canvas
        ref={lienzo}
        width={LADO}
        height={LADO}
        className={`${e.lienzo} ${estilos.mapa}`}
        onPointerDown={(ev) => {
          toque.current = { x: ev.clientX, y: ev.clientY };
        }}
        onPointerMove={(ev) => {
          const t0 = toque.current;
          if (!t0) return;
          const dx = ev.clientX - t0.x;
          const dy = ev.clientY - t0.y;
          if (Math.hypot(dx, dy) < 14) return;
          mover(Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]);
          toque.current = { x: ev.clientX, y: ev.clientY };
        }}
        onPointerUp={() => (toque.current = null)}
        onPointerCancel={() => (toque.current = null)}
        aria-label="Mapa de la cuadra: mueve a la michi con las flechas o deslizando"
      />
      <div className={estilos.cruceta} aria-label="Cruceta">
        {(
          [
            ['arriba', [0, -1], '▲'],
            ['izquierda', [-1, 0], '◀'],
            ['derecha', [1, 0], '▶'],
            ['abajo', [0, 1], '▼'],
          ] as const
        ).map(([nombre, d, flecha]) => (
          <button
            key={nombre}
            type="button"
            className={estilos[nombre]}
            style={{ '--a': nombre } as CSSProperties}
            onPointerDown={(ev) => {
              ev.preventDefault();
              mover([d[0], d[1]]);
            }}
            aria-label={`Ir hacia ${nombre}`}
          >
            {flecha}
          </button>
        ))}
      </div>
    </section>
  );
}

/** Avanza un cuerpo por la calle; en cada casilla `decidir` elige la siguiente dirección. */
function avanzar(cu: Cuerpo, vel: number, dt: number, decidir: (x: number, y: number, dir: Dir) => Dir | null) {
  let paso = vel * dt;
  while (paso > 0) {
    if (cu.p >= 1) {
      cu.tx = cu.nx;
      cu.ty = cu.ny;
      cu.p = 0;
      const d = decidir(cu.tx, cu.ty, cu.dir);
      if (!d) {
        cu.p = 1;
        cu.dir = [0, 0];
        return;
      }
      cu.dir = d;
      cu.nx = cu.tx + d[0];
      cu.ny = cu.ty + d[1];
    }
    const resto = 1 - cu.p;
    const usado = Math.min(resto, paso);
    cu.p += usado;
    paso -= usado;
  }
}

function actualizar(s: Estado, dt: number, azar: () => number) {
  s.t += dt;
  s.susto = Math.max(0, s.susto - dt);

  // llegan más perros
  if (s.perros.length < 3 && s.t >= 25) {
    s.perros.push(nuevoPerro(N - 1, 0, 2));
    s.aviso = { t: 0, x: N - 1, y: 0 };
    chispas(s, N - 1, 0, 12, [COLOR.W, COLOR.C], { v: 50 });
    tocar('ladrido');
  }
  if (s.perros.length < 4 && s.t >= 50) {
    s.perros.push(nuevoPerro(0, N - 1, 3));
    s.aviso = { t: 0, x: 0, y: N - 1 };
    chispas(s, 0, N - 1, 12, [COLOR.W, COLOR.C], { v: 50 });
    tocar('ladrido');
  }

  // la michi: puede dar media vuelta en cualquier momento
  const m = s.michi;
  const deseo = s.deseo;
  if (deseo && m.p < 1 && deseo[0] === -m.dir[0] && deseo[1] === -m.dir[1] && (m.dir[0] || m.dir[1])) {
    [m.tx, m.nx] = [m.nx, m.tx];
    [m.ty, m.ny] = [m.ny, m.ty];
    m.p = 1 - m.p;
    m.dir = deseo;
  }
  avanzar(m, s.susto > 0 ? 7.5 : 5.3, dt, (x, y, dir) => {
    if (deseo && calle(x + deseo[0], y + deseo[1])) return deseo;
    if ((dir[0] || dir[1]) && calle(x + dir[0], y + dir[1])) return dir;
    return null;
  });
  if (deseo && m.dir[0] === 0 && m.dir[1] === 0 && calle(m.tx + deseo[0], m.ty + deseo[1])) {
    m.dir = deseo;
    m.nx = m.tx + deseo[0];
    m.ny = m.ty + deseo[1];
    m.p = 0;
  }
  const pm = pos(m);

  // polvito de las patas y bolitas de nieve que levantan al correr
  s.polvo -= dt;
  if (s.polvo <= 0 && (m.dir[0] || m.dir[1])) {
    s.polvo = s.susto > 0 ? 0.05 : 0.11;
    chispas(s, pm.x - m.dir[0] * 0.3, pm.y - m.dir[1] * 0.3 + 0.35, s.susto > 0 ? 2 : 1, s.susto > 0 ? [COLOR.Y, COLOR.W] : [COLOR.W, COLOR.C], { v: 14, g: -10, vida: 0.45, tam: 2 });
  }

  // esquina: pegada a una esquina del mapa demasiado tiempo
  const cerca = ESQUINAS.some(([x, y]) => Math.abs(pm.x - x) + Math.abs(pm.y - y) <= 1.01);
  s.esquina = cerca ? s.esquina + dt : 0;
  if (s.esquina > AGUANTE_ESQUINA) s.fin = 'esquina';

  // sardinas
  if (!s.sardina && s.t >= s.proximaSardina) {
    for (let i = 0; i < 30; i++) {
      const x = Math.floor(azar() * N);
      const y = Math.floor(azar() * N);
      if (calle(x, y) && Math.abs(x - pm.x) + Math.abs(y - pm.y) >= 6) {
        s.sardina = { x, y };
        break;
      }
    }
    s.proximaSardina = s.t + 9;
  }
  if (s.sardina && Math.hypot(s.sardina.x - pm.x, s.sardina.y - pm.y) < 0.6) {
    chispas(s, s.sardina.x, s.sardina.y, 22, [COLOR.Y, COLOR.W, COLOR.C], { v: 60, arriba: 20, vida: 0.8 });
    s.sardina = null;
    s.susto = 4.5;
    s.ultimaSardina = s.t;
    s.temblor = 0.12;
    tocar('bonus');
  }

  // perros
  const velPerro = s.susto > 0 ? 2.2 : Math.min(4.1, 2.9 + s.t * 0.016);
  const mt = aCalle(pm.x, pm.y);
  for (const p of s.perros) {
    avanzar(p, velPerro, dt, (x, y, dir) => {
      let objetivo: [number, number];
      if (s.susto > 0) {
        // huyen a la esquina más lejana de la michi
        objetivo = ESQUINAS.reduce((a, b) => (Math.hypot(b[0] - pm.x, b[1] - pm.y) > Math.hypot(a[0] - pm.x, a[1] - pm.y) ? b : a));
      } else if (p.tipo === 0) objetivo = mt;
      else if (p.tipo === 1) objetivo = aCalle(pm.x + m.dir[0] * 3, pm.y + m.dir[1] * 3);
      else if (p.tipo === 2) {
        const otro = pos(s.perros[0]);
        objetivo = aCalle(2 * pm.x - otro.x, 2 * pm.y - otro.y);
      } else {
        // el cuarto ronda las esquinas y la caza si se acerca
        const lejos = Math.hypot(x - pm.x, y - pm.y) > 5;
        objetivo = lejos ? ESQUINAS[Math.floor(s.t / 6) % 4] : mt;
      }
      const d = distancias(objetivo[0], objetivo[1]);
      // a veces se distraen y dan una vuelta cualquiera (la michi respira un poquito)
      const distraido = azar() < 0.1;
      const opciones = DIRS.filter(([dx, dy]) => calle(x + dx, y + dy) && !(dx === -dir[0] && dy === -dir[1] && (dir[0] || dir[1])));
      const lista = opciones.length ? opciones : DIRS.filter(([dx, dy]) => calle(x + dx, y + dy));
      if (distraido) return lista[Math.floor(azar() * lista.length)];
      let mejor = lista[0];
      let menor = Infinity;
      for (const o of lista) {
        const v = d[(y + o[1]) * N + (x + o[0])] + azar() * 0.4;
        if (v < menor) {
          menor = v;
          mejor = o;
        }
      }
      return mejor;
    });
    const pp = pos(p);
    if (Math.hypot(pp.x - pm.x, pp.y - pm.y) < 0.5) s.fin = 'atrapada';
  }
}

/** Partículas, cámara y avisos: siguen aunque la partida ya haya terminado. */
function efectosVivos(s: Estado, dt: number) {
  s.temblor = Math.max(0, s.temblor - dt);
  for (const q of s.partículas) {
    q.vida -= dt;
    q.vy += q.g * dt;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
  }
  s.partículas = s.partículas.filter((q) => q.vida > 0);
  if (s.aviso) {
    s.aviso.t += dt;
    if (s.aviso.t > 1.6) s.aviso = null;
  }
}

const TECHOS = ['M', 'K', 'B', 'R', 'O', 'A'];

function dibujar(c: CanvasRenderingContext2D, s: Estado) {
  c.imageSmoothingEnabled = false;
  c.save();
  if (s.temblor > 0) c.translate(Math.round(rnd(-1, 1) * s.temblor * 12), Math.round(rnd(-1, 1) * s.temblor * 12));
  // asfalto
  c.fillStyle = COLOR.A;
  c.fillRect(-4, -4, LADO + 8, LADO + 8);
  // líneas de la pista: se mueven despacito, como si hubiera tránsito
  c.fillStyle = COLOR.B;
  for (let i = 0; i < N; i += 3) {
    for (let k = 2; k < LADO; k += 8) {
      c.fillRect(i * T + 7, k, 2, 4);
      c.fillRect(k, i * T + 7, 4, 2);
    }
  }
  // manzanas: casitas con techo nevado, luces navideñas y chimenea que humea
  let n = 0;
  for (let by = 1; by < N; by += 3)
    for (let bx = 1; bx < N; bx += 3) {
      const x = bx * T;
      const y = by * T;
      c.fillStyle = COLOR.N;
      c.fillRect(x, y, T * 2, T * 2);
      c.fillStyle = COLOR[TECHOS[n % TECHOS.length]];
      c.fillRect(x + 2, y + 2, T * 2 - 4, T * 2 - 4);
      // nieve en el techo, con bordes mordidos
      c.fillStyle = COLOR.W;
      c.fillRect(x + 2, y + 2, T * 2 - 4, 4);
      for (let k = 0; k < 5; k++) c.fillRect(x + 2 + k * 6 + (n % 2) * 2, y + 6, 4, k % 2 ? 1 : 2);
      c.fillStyle = COLOR.N;
      c.fillRect(x + 2, y + 10, T * 2 - 4, 2);
      // guirnalda de luces que parpadea
      for (let k = 0; k < 6; k++) {
        const luz = Math.floor(s.t * 2.5 + k + n) % 4;
        c.fillStyle = [COLOR.R, COLOR.Y, COLOR.C, COLOR.H][luz];
        c.fillRect(x + 4 + k * 5, y + 11 + (k % 2), 2, 2);
      }
      for (let k = 0; k < 3; k++) {
        c.fillStyle = (n + k + Math.floor(s.t * 0.6)) % 3 ? COLOR.Y : COLOR.N;
        c.fillRect(x + 5 + k * 8, y + 16, 5, 5);
      }
      // chimenea con humito que sube
      if (n % 2 === 0) {
        c.fillStyle = COLOR.N;
        c.fillRect(x + 22, y - 3, 5, 5);
        c.fillStyle = COLOR.E;
        for (let k = 0; k < 3; k++) {
          const f = (s.t * 0.7 + k / 3 + n * 0.17) % 1;
          const tam = 2 + Math.floor(f * 3);
          c.fillRect(Math.round(x + 24 + Math.sin(f * 6 + n) * 3), Math.round(y - 4 - f * 12), tam, tam);
        }
      }
      n++;
    }
  // esquinas peligrosas: marcas que avisan cuando la michi se acerca
  const pm0 = pos(s.michi);
  for (const [x, y] of ESQUINAS) {
    const cerca = Math.abs(pm0.x - x) + Math.abs(pm0.y - y) <= 1.01;
    const alerta = s.esquina > 0 && cerca;
    c.fillStyle = alerta && Math.floor(s.t * 10) % 2 ? COLOR.R : COLOR.N;
    c.fillRect(x * T + 2, y * T + 2, T - 4, T - 4);
    c.fillStyle = COLOR.A;
    c.fillRect(x * T + 4, y * T + 4, T - 8, T - 8);
    c.fillStyle = alerta ? COLOR.R : COLOR.B;
    c.fillRect(x * T + 7, y * T + 5, 2, 4);
    c.fillRect(x * T + 7, y * T + 10, 2, 2);
  }
  // sardina: salta, brilla y gira un destello alrededor
  if (s.sardina) {
    const sx = s.sardina.x * T;
    const sy = s.sardina.y * T;
    const bota = Math.round(Math.abs(Math.sin(s.t * 5)) * 3);
    const pulso = Math.floor(s.t * 6) % 3;
    c.fillStyle = COLOR.Y;
    c.fillRect(sx + 2 - pulso, sy + 2 - pulso, 2, 2);
    c.fillRect(sx + 12 + pulso, sy + 2 - pulso, 2, 2);
    c.fillRect(sx + 2 - pulso, sy + 12 + pulso, 2, 2);
    c.fillRect(sx + 12 + pulso, sy + 12 + pulso, 2, 2);
    const a = s.t * 4;
    c.fillStyle = COLOR.W;
    c.fillRect(Math.round(sx + 7 + Math.cos(a) * 9), Math.round(sy + 7 + Math.sin(a) * 9), 2, 2);
    c.fillStyle = COLOR.N;
    c.fillRect(sx + 3, sy + 14, 10, 1);
    pintar(c, 'sardina', sx, sy - bota);
  }
  // perros: sombra, saltito al correr, '!' cuando huyen
  const pasoAnim = Math.floor(s.t * 8) % 2;
  for (const p of s.perros) {
    const pp = pos(p);
    const huyen = s.susto > 0;
    const px = Math.round(pp.x * T + (huyen ? Math.sin(s.t * 40) : 0));
    const py = Math.round(pp.y * T) - (pasoAnim && (p.dir[0] || p.dir[1]) ? 1 : 0);
    c.fillStyle = COLOR.N;
    c.fillRect(px + 3, Math.round(pp.y * T) + 14, 10, 2);
    pintar(c, pasoAnim ? `${p.tono}_paso` : p.tono, px, py, 1, p.dir[0] < 0);
    if (huyen) {
      c.fillStyle = COLOR.Y;
      c.fillRect(px + 7, py - 6 - (Math.floor(s.t * 6) % 2), 2, 4);
      c.fillRect(px + 7, py - 1 - (Math.floor(s.t * 6) % 2), 2, 2);
    }
  }
  // michi: sombra, rebotito al correr, aura de luz con la sardina y barrita de peligro
  const mueve = s.michi.dir[0] || s.michi.dir[1];
  const salto = mueve ? Math.round(Math.abs(Math.sin(s.t * 14)) * 2) : Math.round(Math.abs(Math.sin(s.t * 3)) * 1);
  const mx = Math.round(pm0.x * T);
  const my = Math.round(pm0.y * T);
  c.fillStyle = COLOR.N;
  c.fillRect(mx + 3, my + 14, 10, 2);
  if (s.susto > 0) {
    // aura: cuadritos de luz que giran (se apagan de golpe al final)
    const quedan = s.susto > 1 || Math.floor(s.t * 8) % 2;
    if (quedan)
      for (let k = 0; k < 6; k++) {
        const a = s.t * 5 + (k * Math.PI) / 3;
        c.fillStyle = k % 2 ? COLOR.Y : COLOR.W;
        c.fillRect(Math.round(mx + 7 + Math.cos(a) * 11), Math.round(my + 7 + Math.sin(a) * 9 - salto), 2, 2);
      }
  }
  pintar(c, mueve && Math.floor(s.t * 8) % 2 ? 'gata_paso' : 'gata', mx, my - salto, 1, s.michi.dir[0] < 0);
  if (s.esquina > 0) {
    // barrita que se acaba: es el tiempo que le queda en la esquina
    const llena = Math.max(0, 1 - s.esquina / AGUANTE_ESQUINA);
    c.fillStyle = COLOR.N;
    c.fillRect(mx, my - 6, 16, 4);
    c.fillStyle = Math.floor(s.t * 10) % 2 ? COLOR.R : COLOR.Y;
    c.fillRect(mx + 1, my - 5, Math.round(14 * llena), 2);
  }

  // copos de nieve delante de todo
  c.fillStyle = COLOR.W;
  for (let i = 0; i < 22; i++) {
    const nx = (i * 41 + Math.sin(s.t * 0.9 + i) * 8 + LADO * 4) % LADO;
    const ny = (s.t * (10 + (i % 4) * 5) + i * 37) % LADO;
    c.fillRect(Math.round(nx), Math.round(ny), i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1);
  }

  // partículas: polvo, destellos y confeti (se encogen, no se funden)
  for (const q of s.partículas) {
    const tam = Math.max(1, Math.ceil(q.tam * Math.min(1, (q.vida / q.max) * 1.6)));
    c.fillStyle = q.color;
    c.fillRect(Math.round(q.x), Math.round(q.y), tam, tam);
  }

  // aviso de que llegó otro perro
  if (s.aviso) {
    const { x, y, t } = s.aviso;
    const ax = Math.min(LADO - 40, Math.max(2, x * T - 12));
    const ay = Math.min(LADO - 12, Math.max(2, y * T + (y === 0 ? 18 : -10) - Math.min(1, t * 4) * 0));
    if (Math.floor(t * 8) % 2 === 0) {
      c.fillStyle = COLOR.N;
      c.fillRect(ax - 2, ay - 2, 40, 12);
      c.fillStyle = COLOR.R;
      c.font = 'bold 9px "Pixelify Sans", monospace';
      c.textAlign = 'left';
      c.fillText('¡OTRO PERRO!', ax, ay + 7);
    }
  }

  // sardina cobrada: aviso grande un instante
  if (s.t - s.ultimaSardina < 0.7) {
    const k = (s.t - s.ultimaSardina) / 0.7;
    c.font = 'bold 14px "Pixelify Sans", monospace';
    c.textAlign = 'center';
    c.fillStyle = COLOR.N;
    c.fillText('¡SARDINA!', LADO / 2 + 1, 28 - k * 10 + 1);
    c.fillStyle = COLOR.Y;
    c.fillText('¡SARDINA!', LADO / 2, 28 - k * 10);
  }

  // barra de progreso: la cuadra se va iluminando
  c.fillStyle = COLOR.N;
  c.fillRect(0, 0, LADO, 3);
  c.fillStyle = s.fin === 'ganada' || Math.floor(s.t * 6) % 6 ? COLOR.Y : COLOR.W;
  c.fillRect(0, 0, Math.round(LADO * Math.min(1, s.t / s.duracion)), 2);

  // marco de peligro en la esquina: corte duro, nada de transparencias a medias
  if (s.esquina > 0 && Math.floor(s.t * 10) % 2) {
    c.fillStyle = COLOR.R;
    c.fillRect(0, 0, LADO, 3);
    c.fillRect(0, LADO - 3, LADO, 3);
    c.fillRect(0, 0, 3, LADO);
    c.fillRect(LADO - 3, 0, 3, LADO);
  }

  // final: el cartel cae con rebote
  if (s.fin) {
    const k = Math.min(1, s.cierre / 0.35);
    const esc = 0.3 + 0.7 * k + Math.sin(k * Math.PI) * 0.4;
    const texto = s.fin === 'ganada' ? '¡SALVADA!' : s.fin === 'esquina' ? '¡ESQUINA!' : '¡ATRAPADA!';
    c.save();
    c.translate(LADO / 2, LADO / 2);
    c.scale(esc, esc);
    c.font = 'bold 26px "Pixelify Sans", monospace';
    c.textAlign = 'center';
    c.fillStyle = COLOR.N;
    c.fillText(texto, 2, 10);
    c.fillStyle = s.fin === 'ganada' ? COLOR.Y : COLOR.R;
    c.fillText(texto, 0, 8);
    c.restore();
  }
  c.restore();
}
