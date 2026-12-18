import { useCallback, useEffect, useRef, useState } from 'react';
import { aleatorio } from '../azar';
import { COLOR, Marcador, pintar, Portada, spriteLienzo, textoDerrota, useBucle, usePartida, estilosConsola as e } from '../consola';
import { pintarRotulo } from '../escenario';
import { avanzar, CONFETI, lanzar, pintarParticulas, rnd, type Particula } from '../particulas';
import { useEnvio } from '../comun';
import { tocar, tono } from '../../hooks/useSonido';
import type { PropsJuego } from '../../tipos';

type Config = { enunciado: string; rondas: number; meta?: number; fallos_max?: number; minimo_seg: number };
type Punto = 'crudo' | 'punto' | 'quemado';

const ANCHO = 320;
const ALTO = 240;
const BARRA = { x: 24, y: 198, w: 272, h: 22 };
const HORNO = { x: 96, y: 40, w: 128, h: 128 };
const VENTANA = { x: 112, y: 72, w: 96, h: 58 };
const CENTRO = { x: 160, y: 102 };
const pausa = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));
/** Ancho de la franja dorada (fracción de la barra) y vueltas por segundo del marcador, según la galleta. */
const ancho = (ronda: number) => Math.max(0.075, 0.21 - ronda * 0.016);
const velocidad = (ronda: number) => 0.9 + ronda * 0.15;
/** Desde la 4.ª galleta la franja dorada no se queda quieta: se desliza de lado a lado. */
const deriva = (ronda: number) => (ronda >= 3 ? 0.04 + (ronda - 3) * 0.012 : 0);
const posSlot = (i: number, total: number) => ({ x: ANCHO / 2 - ((total - 1) * 30) / 2 + i * 30, y: 18 });

type Estado = {
  t: number;
  t0: number; // cuándo empezó la ronda (en t)
  ronda: number;
  centro: number;
  base: number;
  fase: number;
  pos: number;
  deriva: number;
  espera: boolean; // true mientras se muestra el resultado de la galleta
  resultado: Punto | null;
  perfecta: boolean;
  tiempoRes: number; // segundos desde que se sacó
  slots: (Punto | null)[];
  aciertos: number;
  fallos: number;
  particulas: Particula[];
  humo: Particula[];
  rotulo: { texto: string; t: number; color: string } | null;
  caballero: string;
  destello: number;
  temblor: number;
  fin: null | 'ganada' | 'perdida';
  cierre: number;
  rondas: number;
  meta: number;
  fallosMax: number;
};

/**
 * «El horno de galletas»: una barra con una franja dorada, el punto exacto. El marcador va y viene cada vez más rápido
 * y la franja se angosta y cambia de lugar. Toca para sacar la galleta justo en su punto: cruda, dorada o quemada.
 * La galleta del horno cambia de color mientras el marcador avanza.
 */
export default function Galletas({ config, iniciarPartida, enviarPuntaje }: PropsJuego<Config>) {
  const rondas = config.rondas;
  const meta = config.meta ?? 7;
  const fallosMax = config.fallos_max ?? 2;
  const { partida, empezar, pidiendo, error } = usePartida(iniciarPartida);
  const [jugando, setJugando] = useState(false);
  const [hud, setHud] = useState({ ronda: 0, aciertos: 0, fallos: 0 });
  const [anterior, setAnterior] = useState<{ titulo: string; detalle?: string } | null>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const est = useRef<Estado | null>(null);
  const azar = useRef<() => number>(Math.random);
  const inicio = useRef(0);
  const { enviar } = useEnvio();

  const nuevaRonda = useCallback((s: Estado, r: number) => {
    s.ronda = r;
    s.base = 0.22 + azar.current() * 0.56;
    s.centro = s.base;
    s.deriva = azar.current() * Math.PI * 2;
    s.fase = azar.current() * 2; // el marcador no arranca siempre en el mismo sitio
    s.t0 = s.t;
    s.espera = false;
    s.resultado = null;
    s.tiempoRes = 0;
    s.caballero = 'caballero_cruzado';
  }, []);

  const comenzar = useCallback(async () => {
    const p = await empezar();
    if (!p) return;
    azar.current = aleatorio(p.semilla);
    const s: Estado = {
      t: 0, t0: 0, ronda: 0, centro: 0.5, base: 0.5, deriva: 0, fase: 0, pos: 0, espera: false, resultado: null, perfecta: false, tiempoRes: 0,
      slots: Array(rondas).fill(null), aciertos: 0, fallos: 0, particulas: [], humo: [], rotulo: null, caballero: 'caballero_cruzado',
      destello: 0, temblor: 0, fin: null, cierre: 0, rondas, meta, fallosMax,
    };
    nuevaRonda(s, 0);
    est.current = s;
    inicio.current = performance.now();
    setHud({ ronda: 0, aciertos: 0, fallos: 0 });
    setJugando(true);
  }, [empezar, rondas, meta, fallosMax, nuevaRonda]);

  const terminar = useCallback(
    async (s: Estado) => {
      if (!partida) return;
      const gano = s.fin === 'ganada';
      // una victoria no se manda antes del tiempo mínimo del juego
      const espera = Math.max(0, config.minimo_seg * 1000 + 700 - (performance.now() - inicio.current));
      if (gano && espera) await pausa(espera);
      const r = await enviar(() => enviarPuntaje(s.aciertos, partida.id));
      if (r?.correcto) return;
      setJugando(false);
      setAnterior(textoDerrota(r, `Salieron bien ${s.aciertos} galletas y la meta era ${meta}.`));
    },
    [partida, enviar, enviarPuntaje, config.minimo_seg, meta],
  );

  /** Saca la galleta del horno según dónde esté el marcador. */
  const sacar = useCallback(() => {
    const s = est.current;
    if (!s || s.espera || s.fin) return;
    s.espera = true;
    s.tiempoRes = 0;
    const mitad = ancho(s.ronda) / 2;
    const dist = s.pos - s.centro;
    const res: Punto = Math.abs(dist) <= mitad ? 'punto' : dist < 0 ? 'crudo' : 'quemado';
    s.resultado = res;
    s.perfecta = res === 'punto' && Math.abs(dist) <= mitad * 0.35;
    s.slots[s.ronda] = res;
    if (res === 'punto') {
      s.aciertos++;
      s.destello = s.perfecta ? 0.3 : 0.15;
      s.rotulo = { texto: s.perfecta ? '¡PERFECTA!' : '¡EN SU PUNTO!', t: 0, color: COLOR.Y };
      s.caballero = 'caballero_cruzado_sonrojo';
      lanzar(s.particulas, CENTRO.x, CENTRO.y, s.perfecta ? 26 : 14, [COLOR.Y, COLOR.W, COLOR.O], { v: 110, arriba: 60, g: 140, vida: 0.8, tam: 3 });
      tono(s.perfecta ? 988 : 784, 0.2, 'triangle', 0.1);
      tocar(s.perfecta ? 'combo' : 'moneda');
    } else {
      s.fallos++;
      s.caballero = 'caballero_niega_centro';
      if (res === 'crudo') {
        s.rotulo = { texto: '¡CRUDA!', t: 0, color: COLOR.C };
        lanzar(s.particulas, CENTRO.x, CENTRO.y, 12, [COLOR.E, COLOR.W, COLOR.K], { v: 70, arriba: 20, g: 260, vida: 0.7 });
      } else {
        s.rotulo = { texto: '¡QUEMADA!', t: 0, color: COLOR.R };
        s.temblor = 0.3;
        for (let i = 0; i < 6; i++) lanzar(s.humo, CENTRO.x + rnd(-14, 14), CENTRO.y, 1, [COLOR.A, COLOR.N, COLOR.B], { v: 14, arriba: 36, g: -26, vida: 1.4, tam: 5 });
      }
      tocar('error');
    }
    setHud({ ronda: s.ronda, aciertos: s.aciertos, fallos: s.fallos });
  }, []);

  // espacio o enter también sacan la galleta
  useEffect(() => {
    if (!jugando) return;
    const tecla = (ev: KeyboardEvent) => {
      if (ev.key === ' ' || ev.key === 'Enter') {
        ev.preventDefault();
        if (!ev.repeat) sacar();
      }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [jugando, sacar]);

  useBucle((dt) => {
    const s = est.current;
    const c = lienzo.current?.getContext('2d');
    if (!s || !c) return;
    s.t += dt;
    s.destello = Math.max(0, s.destello - dt);
    s.temblor = Math.max(0, s.temblor - dt);
    s.particulas = avanzar(s.particulas, dt);
    s.humo = avanzar(s.humo, dt);
    if (s.rotulo) {
      s.rotulo.t += dt;
      if (s.rotulo.t > 1.1) s.rotulo = null;
    }
    // el marcador va y viene (onda triangular); la franja se desliza en las últimas galletas
    if (!s.espera && !s.fin) {
      s.centro = Math.min(0.88, Math.max(0.12, s.base + Math.sin(s.t * 1.3 + s.deriva) * deriva(s.ronda)));
      const ciclos = s.fase + (s.t - s.t0) * velocidad(s.ronda);
      const f = ciclos % 2;
      s.pos = f < 1 ? f : 2 - f;
    }
    // vapor del horno
    if (Math.random() < dt * 9) lanzar(s.humo, HORNO.x + 30 + rnd(0, HORNO.w - 60), HORNO.y - 2, 1, [COLOR.W, COLOR.E], { v: 8, arriba: 22, g: -10, vida: 1.1, tam: 3 });
    // resultado de la galleta que acaba de salir
    if (s.espera && !s.fin) {
      s.tiempoRes += dt;
      if (s.tiempoRes > 1) {
        const quedan = s.rondas - (s.ronda + 1);
        if (s.fallos > s.fallosMax || s.aciertos + quedan < s.meta) s.fin = 'perdida';
        else if (quedan === 0) s.fin = s.aciertos >= s.meta ? 'ganada' : 'perdida';
        else {
          nuevaRonda(s, s.ronda + 1);
          setHud((h) => ({ ...h, ronda: s.ronda }));
        }
        if (s.fin) tocar(s.fin === 'ganada' ? 'exito' : 'error');
        if (s.fin === 'ganada') for (let i = 0; i < 4; i++) lanzar(s.particulas, rnd(40, 280), rnd(60, 140), 14, CONFETI, { v: 90, arriba: 90, g: 120, vida: 1.5 });
      }
    }
    dibujar(c, s);
    if (s.fin) {
      s.cierre += dt;
      if (s.cierre > 1.1) {
        est.current = null;
        void terminar(s);
      }
    }
  }, jugando);

  if (!jugando) {
    return (
      <section className={e.consola}>
        <Portada
          enunciado={config.enunciado}
          reglas={[
            'El marcador va y viene: toca (o espacio) cuando esté sobre la franja dorada.',
            'La galleta del horno cambia de color: cruda, dorada o quemada. Sácala en su punto.',
            `Cada galleta va más rápido y con la franja más angosta; desde la cuarta se desliza. Saca bien ${meta} de ${rondas} y no te pases de ${fallosMax} fallos.`,
          ]}
          boton="Hornear"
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
          Galleta <b>{Math.min(hud.ronda + 1, rondas)}</b>/{rondas}
        </span>
        <span>
          Bien <b>{hud.aciertos}</b>/{meta}
        </span>
        <span>
          Fallos <b>{hud.fallos}</b>/{fallosMax}
        </span>
      </Marcador>
      <canvas
        ref={lienzo}
        width={ANCHO}
        height={ALTO}
        className={e.lienzo}
        onPointerDown={(ev) => {
          ev.preventDefault();
          sacar();
        }}
        aria-label="Horno de galletas: toca cuando el marcador esté sobre la franja dorada"
      />
      <p className={e.ayudita}>Toca (o espacio) cuando el marcador pase por la franja dorada.</p>
    </section>
  );
}

const rect = (c: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number) => {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};

/** Una galleta octagonal con chispas de chocolate. `r` es el radio en px. */
function galleta(c: CanvasRenderingContext2D, cx: number, cy: number, r: number, estado: Punto, t: number, pulso = 0) {
  const [borde, base, luz, chispa] =
    estado === 'crudo' ? [COLOR.K, COLOR.E, COLOR.W, COLOR.K] : estado === 'punto' ? [COLOR.M, COLOR.O, COLOR.Y, COLOR.M] : [COLOR.N, COLOR.M, COLOR.A, COLOR.N];
  const paso = Math.max(2, Math.round(r / 5));
  const R = r + Math.round(pulso * 2);
  for (let y = -R; y < R; y += paso) {
    const d = Math.abs(y + paso / 2) / R;
    const hw = d > 0.6 ? R * (1 - (d - 0.6) * 1.25) : R;
    rect(c, borde, cx - hw - 2, cy + y, hw * 2 + 4, paso);
  }
  for (let y = -R + 2; y < R - 2; y += paso) {
    const d = Math.abs(y + paso / 2) / R;
    const hw = (d > 0.6 ? R * (1 - (d - 0.6) * 1.25) : R) - 2;
    rect(c, base, cx - hw, cy + y, hw * 2, paso);
  }
  rect(c, luz, cx - R * 0.6, cy - R * 0.62, R * 0.7, Math.max(2, paso)); // brillo
  rect(c, luz, cx - R * 0.66, cy - R * 0.4, Math.max(2, paso), R * 0.3);
  for (const [dx, dy] of [[-0.45, -0.1], [0.2, -0.45], [0.35, 0.2], [-0.2, 0.4], [0.55, -0.1]]) rect(c, chispa, cx + dx * R - 2, cy + dy * R - 2, Math.max(3, paso), Math.max(3, paso));
  if (estado === 'crudo') for (let i = 0; i < 3; i++) rect(c, COLOR.W, cx - R * 0.5 + i * R * 0.4, cy + R * 0.55 + Math.sin(t * 3 + i) * 1, 3, 2);
}

function dibujar(c: CanvasRenderingContext2D, s: Estado) {
  c.imageSmoothingEnabled = false;
  c.save();
  if (s.temblor > 0) c.translate(Math.round(rnd(-1, 1) * s.temblor * 12), Math.round(rnd(-1, 1) * s.temblor * 12));

  // pared de azulejos
  rect(c, COLOR.W, 0, 0, ANCHO, 170);
  for (let y = 0; y < 170; y += 16) {
    rect(c, COLOR.E, 0, y, ANCHO, 1);
    for (let x = (y / 16) % 2 ? 8 : 0; x < ANCHO; x += 16) rect(c, COLOR.E, x, y, 1, 16);
  }
  // estante de resultados
  rect(c, COLOR.N, 0, 30, ANCHO, 5);
  rect(c, COLOR.M, 0, 28, ANCHO, 4);
  rect(c, COLOR.K, 0, 28, ANCHO, 1);
  s.slots.forEach((res, i) => {
    const p = posSlot(i, s.rondas);
    rect(c, COLOR.E, p.x - 11, p.y - 11, 22, 22);
    rect(c, i === s.ronda && !s.espera ? COLOR.Y : COLOR.C, p.x - 12, p.y - 12, 24, 2);
    rect(c, i === s.ronda && !s.espera ? COLOR.Y : COLOR.C, p.x - 12, p.y + 10, 24, 2);
    if (res) galleta(c, p.x, p.y, 7, res, s.t, res === 'punto' && s.espera && i === s.ronda ? Math.sin(s.tiempoRes * 12) * 0.5 : 0);
    else {
      c.fillStyle = COLOR.C;
      c.font = 'bold 10px "Pixelify Sans", monospace';
      c.textAlign = 'center';
      c.fillText(String(i + 1), p.x, p.y + 4);
    }
  });

  // mesón
  rect(c, COLOR.N, 0, 166, ANCHO, 6);
  rect(c, COLOR.K, 0, 168, ANCHO, 4);
  rect(c, COLOR.M, 0, 172, ANCHO, 70);
  rect(c, COLOR.K, 0, 172, ANCHO, 1);
  for (let x = 0; x < ANCHO; x += 40) rect(c, COLOR.N, x + 39, 172, 1, 70);

  // el caballero cocinero (a la izquierda) y la muñeca de Kinm que mira (a la derecha)
  const cab = spriteLienzo(s.caballero);
  pintar(c, s.caballero, 22, 168 - cab.height * 2 - Math.round(Math.sin(s.t * 3) * 1), 2);
  rect(c, COLOR.W, 20, 168 - cab.height * 2 - 6, 30, 7); // gorro de cocinero
  rect(c, COLOR.W, 24, 168 - cab.height * 2 - 12, 22, 7);
  pintar(c, 'muneca_kinm', 246, 126 + Math.round(Math.abs(Math.sin(s.t * 4)) * (s.resultado === 'punto' ? -6 : -1)), 3);

  // horno
  rect(c, COLOR.N, HORNO.x - 4, HORNO.y - 4, HORNO.w + 8, HORNO.h + 8);
  rect(c, COLOR.B, HORNO.x, HORNO.y, HORNO.w, HORNO.h);
  rect(c, COLOR.C, HORNO.x, HORNO.y, HORNO.w, 3);
  rect(c, COLOR.C, HORNO.x, HORNO.y, 3, HORNO.h);
  rect(c, COLOR.A, HORNO.x + HORNO.w - 4, HORNO.y, 4, HORNO.h);
  // perillas con indicador que gira con el calor
  for (let i = 0; i < 4; i++) {
    const kx = HORNO.x + 18 + i * 30;
    rect(c, COLOR.N, kx - 7, HORNO.y + 8, 14, 14);
    rect(c, COLOR.A, kx - 5, HORNO.y + 10, 10, 10);
    const a = (-2.2 + s.pos * 4.4) * (i === 1 ? 1 : 0.3);
    rect(c, COLOR.R, kx + Math.round(Math.cos(a - Math.PI / 2) * 4) - 1, HORNO.y + 15 + Math.round(Math.sin(a - Math.PI / 2) * 4) - 1, 3, 3);
  }
  // ventana con brasas
  rect(c, COLOR.N, VENTANA.x - 4, VENTANA.y - 4, VENTANA.w + 8, VENTANA.h + 8);
  const calor = s.espera ? (s.resultado === 'quemado' ? 1 : 0.6) : s.pos;
  rect(c, calor > 0.75 ? COLOR.R : calor > 0.4 ? COLOR.O : COLOR.M, VENTANA.x, VENTANA.y, VENTANA.w, VENTANA.h);
  rect(c, calor > 0.75 ? COLOR.O : COLOR.K, VENTANA.x, VENTANA.y + VENTANA.h - 14, VENTANA.w, 14);
  for (let i = 0; i < 8; i++) {
    c.fillStyle = (i + Math.floor(s.t * 8)) % 3 ? COLOR.Y : COLOR.O;
    c.fillRect(VENTANA.x + 4 + i * 11, VENTANA.y + VENTANA.h - 8 - ((Math.floor(s.t * 10) + i) % 3) * 2, 6, 4);
  }
  // charola y galleta
  rect(c, COLOR.N, VENTANA.x, VENTANA.y + VENTANA.h - 22, VENTANA.w, 5);
  rect(c, COLOR.C, VENTANA.x, VENTANA.y + VENTANA.h - 21, VENTANA.w, 2);

  // la galleta cambia de color según el marcador; al sacarla, salta y vuela a su casilla
  const estadoVivo: Punto = s.resultado ?? (s.pos < s.centro - ancho(s.ronda) / 2 ? 'crudo' : s.pos > s.centro + ancho(s.ronda) / 2 ? 'quemado' : 'punto');
  if (!s.espera) {
    galleta(c, CENTRO.x, CENTRO.y + 6 + Math.round(Math.sin(s.t * 4)), 20, estadoVivo, s.t);
  } else if (s.tiempoRes < 0.9) {
    const k = Math.min(1, Math.max(0, (s.tiempoRes - 0.3) / 0.6));
    const slot = posSlot(s.ronda, s.rondas);
    const x = CENTRO.x + (slot.x - CENTRO.x) * k;
    const y = CENTRO.y + 6 + (slot.y - CENTRO.y - 6) * k - Math.sin(k * Math.PI) * 30 - (s.tiempoRes < 0.3 ? Math.sin((s.tiempoRes / 0.3) * Math.PI) * 14 : 0);
    galleta(c, x, y, Math.round(20 - 13 * k), estadoVivo, s.t, s.perfecta ? Math.sin(s.t * 20) * 0.4 : 0);
  }

  // asas de la puerta
  rect(c, COLOR.N, HORNO.x + 14, VENTANA.y + VENTANA.h + 12, HORNO.w - 28, 8);
  rect(c, COLOR.C, HORNO.x + 16, VENTANA.y + VENTANA.h + 13, HORNO.w - 32, 2);
  // patitas
  rect(c, COLOR.N, HORNO.x + 6, HORNO.y + HORNO.h + 3, 12, 8);
  rect(c, COLOR.N, HORNO.x + HORNO.w - 18, HORNO.y + HORNO.h + 3, 12, 8);

  // barra de calor: cruda → dorada → quemada
  const { x: bx, y: by, w: bw, h: bh } = BARRA;
  rect(c, COLOR.N, bx - 4, by - 4, bw + 8, bh + 8);
  const bandas = [COLOR.E, COLOR.E, COLOR.K, COLOR.K, COLOR.M, COLOR.M, COLOR.N];
  bandas.forEach((col, i) => rect(c, col, bx + (bw / bandas.length) * i, by, Math.ceil(bw / bandas.length), bh));
  // franja dorada con parpadeo de brillo
  const w = ancho(s.ronda) * bw;
  const fx = bx + (s.centro - ancho(s.ronda) / 2) * bw;
  rect(c, COLOR.W, fx - 2, by - 2, w + 4, bh + 4);
  rect(c, Math.floor(s.t * 6) % 2 ? COLOR.Y : COLOR.O, fx, by, w, bh);
  rect(c, COLOR.W, fx + w / 2 - 1, by + 2, 2, bh - 4); // el centro exacto
  c.save();
  c.globalAlpha = 0.25 + Math.sin(s.t * 6) * 0.1;
  rect(c, COLOR.Y, fx - 6, by - 6, w + 12, bh + 12);
  c.restore();
  // rótulos de los extremos
  c.font = 'bold 8px "Pixelify Sans", monospace';
  c.textAlign = 'left';
  c.fillStyle = COLOR.N;
  c.fillText('CRUDA', bx, by + bh + 14);
  c.textAlign = 'right';
  c.fillText('QUEMADA', bx + bw, by + bh + 14);
  // marcador: una llamita con su rastro de brasas
  const px = bx + s.pos * bw;
  c.save();
  for (let i = 1; i <= 3; i++) {
    c.globalAlpha = 0.16 * (4 - i);
    rect(c, COLOR.Y, px - 3 - i * 4 * (s.fase % 2 < 1 ? 1 : -1), by - 6, 6, bh + 12);
  }
  c.restore();
  rect(c, COLOR.N, px - 5, by - 12, 10, 4);
  rect(c, COLOR.R, px - 4, by - 14, 8, 4);
  rect(c, COLOR.W, px - 1, by - 8, 2, bh + 16);
  rect(c, COLOR.R, px - 4, by + bh + 8, 8, 4);

  pintarParticulas(c, s.humo);
  pintarParticulas(c, s.particulas);
  if (s.destello > 0) {
    c.save();
    c.globalAlpha = Math.min(0.5, s.destello * 1.6);
    c.fillStyle = COLOR.Y;
    c.fillRect(0, 0, ANCHO, ALTO);
    c.restore();
  }

  const rot = s.fin ? { texto: s.fin === 'ganada' ? '¡QUÉ RICO OLOR!' : '¡SE QUEMÓ TODO!', t: s.cierre, color: s.fin === 'ganada' ? COLOR.Y : COLOR.R } : s.rotulo;
  if (rot) pintarRotulo(c, rot.texto, rot.t, ANCHO, 98, rot.color);
  c.restore();
}
