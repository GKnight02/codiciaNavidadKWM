import { useCallback, useRef, useState } from 'react';
import { aleatorio } from '../azar';
import { COLOR, Marcador, pintar, Portada, puntoEnLienzo, textoDerrota, useBucle, usePartida, estilosConsola as e } from '../consola';
import { tocar } from '../../hooks/useSonido';
import type { PropsJuego } from '../../tipos';

type Config = { enunciado: string; duracion_seg: number; precision_min: number; meta?: number };

const ANCHO = 320;
const ALTO = 200;
const ESC = 2;
const BW = 16 * ESC;
const BH = 24 * ESC;
/** Las ventanas y huecos del edificio donde se asoman los blancos. */
const PUESTOS = [
  { x: 24, y: 40 }, { x: 96, y: 40 }, { x: 192, y: 40 }, { x: 264, y: 40 },
  { x: 40, y: 128 }, { x: 144, y: 128 }, { x: 248, y: 128 },
];

type Blanco = { puesto: number; x: number; y: number; vx: number; nace: number; vida: number; rehen: boolean; caido: number };
type Golpe = { x: number; y: number; t: number; texto: string; color: string };
type Estado = {
  t: number;
  proximo: number;
  blancos: Blanco[];
  golpes: Golpe[];
  disparos: number;
  aciertos: number;
  puntos: number;
  mira: { x: number; y: number };
  retroceso: number;
};

/**
 * Puntería de agente: blancos que se asoman por el edificio y se mueven de lado.
 * Cabeza 2, cuerpo 1; al rehén ni lo toques (−3). Si la precisión baja del mínimo, no cuenta nada.
 */
export default function Shooter({ config, iniciarPartida, enviarPuntaje }: PropsJuego<Config>) {
  const duracion = config.duracion_seg;
  const meta = config.meta ?? 45;
  const { partida, empezar, pidiendo, error } = usePartida(iniciarPartida);
  const [jugando, setJugando] = useState(false);
  const [hud, setHud] = useState({ t: 0, puntos: 0, precision: 100 });
  const [anterior, setAnterior] = useState<{ titulo: string; detalle?: string } | null>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const est = useRef<Estado | null>(null);
  const azar = useRef<() => number>(Math.random);

  const comenzar = useCallback(async () => {
    const p = await empezar();
    if (!p) return;
    azar.current = aleatorio(p.semilla);
    est.current = { t: -3, proximo: 0, blancos: [], golpes: [], disparos: 0, aciertos: 0, puntos: 0, mira: { x: ANCHO / 2, y: ALTO / 2 }, retroceso: 0 };
    setHud({ t: 0, puntos: 0, precision: 100 });
    setJugando(true);
  }, [empezar]);

  const terminar = useCallback(
    async (s: Estado) => {
      if (!partida) return;
      const precision = s.disparos ? Math.round((s.aciertos / s.disparos) * 100) : 0;
      const vale = precision >= config.precision_min;
      const r = await enviarPuntaje(vale ? Math.max(0, s.puntos) : 0, partida.id);
      setJugando(false);
      if (!r.correcto)
        setAnterior(
          textoDerrota(
            r,
            !vale
              ? `Precisión ${precision} %. Con menos de ${config.precision_min} % no cuenta: disparar a lo loco no es estrategia.`
              : `${s.puntos} puntos de ${meta}. Casi agente. Casi.`,
          ),
        );
    },
    [partida, enviarPuntaje, config.precision_min, meta],
  );

  const disparar = useCallback((x: number, y: number) => {
    const s = est.current;
    if (!s || s.t < 0) return;
    s.mira = { x, y };
    s.disparos++;
    s.retroceso = 1;
    tocar('disparo');
    // el de más adelante (el último en aparecer) recibe el tiro
    for (let i = s.blancos.length - 1; i >= 0; i--) {
      const b = s.blancos[i];
      if (b.caido) continue;
      if (x < b.x + 2 || x > b.x + BW - 2 || y < b.y || y > b.y + BH) continue;
      b.caido = s.t;
      s.aciertos++;
      if (b.rehen) {
        s.puntos -= 3;
        s.golpes.push({ x, y, t: s.t, texto: '-3 ¡REHÉN!', color: COLOR.R });
        tocar('error');
      } else {
        const cabeza = y < b.y + 9 * ESC;
        s.puntos += cabeza ? 2 : 1;
        s.golpes.push({ x, y, t: s.t, texto: cabeza ? '+2' : '+1', color: cabeza ? COLOR.Y : COLOR.W });
        tocar(cabeza ? 'combo' : 'golpe');
      }
      return;
    }
  }, []);

  useBucle((dt) => {
    const s = est.current;
    const c = lienzo.current?.getContext('2d');
    if (!s || !c) return;
    s.t += dt;
    s.retroceso = Math.max(0, s.retroceso - dt * 6);
    if (s.t >= duracion) {
      est.current = null;
      tocar('arranque');
      void terminar(s);
      return;
    }
    if (s.t >= 0) {
      const k = s.t / duracion;
      // aparecen más seguido y duran menos
      if (s.t >= s.proximo) {
        const libres = PUESTOS.map((_, i) => i).filter((i) => !s.blancos.some((b) => b.puesto === i && !b.caido));
        if (libres.length) {
          const puesto = libres[Math.floor(azar.current() * libres.length)];
          const p = PUESTOS[puesto];
          const mueve = k > 0.25 && azar.current() < 0.3 + k * 0.5;
          s.blancos.push({
            puesto,
            x: p.x,
            y: p.y,
            vx: mueve ? (azar.current() < 0.5 ? -1 : 1) * (30 + k * 60) : 0,
            nace: s.t,
            vida: 1.35 - k * 0.6,
            rehen: azar.current() < 0.2,
            caido: 0,
          });
        }
        s.proximo = s.t + 0.8 - k * 0.32 + azar.current() * 0.2;
      }
      for (const b of s.blancos) {
        if (b.caido) continue;
        b.x += b.vx * dt;
        if (b.x < 4 || b.x > ANCHO - BW - 4) b.vx = -b.vx;
      }
      s.blancos = s.blancos.filter((b) => (b.caido ? s.t - b.caido < 0.35 : s.t - b.nace < b.vida));
      s.golpes = s.golpes.filter((g) => s.t - g.t < 0.6);
    }
    dibujar(c, s);
    const precision = s.disparos ? Math.round((s.aciertos / s.disparos) * 100) : 100;
    setHud((h) => (Math.ceil(h.t) === Math.ceil(s.t) && h.puntos === s.puntos && h.precision === precision ? h : { t: s.t, puntos: s.puntos, precision }));
  }, jugando);

  if (!jugando) {
    return (
      <section className={e.consola}>
        <Portada
          enunciado={config.enunciado}
          reglas={[
            `${duracion} segundos. Necesitas ${meta} puntos.`,
            'Cabeza 2, cuerpo 1. Al rehén (el de fondo claro) no: −3.',
            `Precisión mínima ${config.precision_min} %: cada tiro fallado cuenta.`,
          ]}
          boton="Cargar"
          pidiendo={pidiendo}
          error={error}
          onEmpezar={comenzar}
          anterior={anterior}
        />
      </section>
    );
  }

  const queda = Math.max(0, Math.ceil(duracion - Math.max(0, hud.t)));
  return (
    <section className={e.consola}>
      <Marcador>
        <span>
          Tiempo <b>{hud.t < 0 ? duracion : queda}</b>
        </span>
        <span>
          Puntos <b>{hud.puntos}</b>/{meta}
        </span>
        <span style={{ color: hud.precision < config.precision_min ? 'var(--fresa)' : undefined }}>
          Precisión <b>{hud.precision}%</b>
        </span>
      </Marcador>
      <canvas
        ref={lienzo}
        width={ANCHO}
        height={ALTO}
        className={e.lienzo}
        style={{ cursor: 'none' }}
        onPointerMove={(ev) => {
          if (est.current && lienzo.current) est.current.mira = puntoEnLienzo(lienzo.current, ev);
        }}
        onPointerDown={(ev) => {
          ev.preventDefault();
          if (!lienzo.current) return;
          const p = puntoEnLienzo(lienzo.current, ev);
          disparar(p.x, p.y);
        }}
        aria-label="Campo de tiro: toca o haz clic sobre los blancos"
      />
    </section>
  );
}

function dibujar(c: CanvasRenderingContext2D, s: Estado) {
  c.imageSmoothingEnabled = false;
  // cielo de atardecer y edificio
  c.fillStyle = COLOR.A;
  c.fillRect(0, 0, ANCHO, ALTO);
  c.fillStyle = COLOR.N;
  c.fillRect(0, 24, ANCHO, ALTO - 24);
  c.fillStyle = COLOR.B;
  for (let y = 28; y < ALTO; y += 8) for (let x = (y / 8) % 2 ? 0 : 12; x < ANCHO; x += 24) c.fillRect(x, y, 22, 6);
  // huecos donde se asoman
  for (const p of PUESTOS) {
    c.fillStyle = COLOR.N;
    c.fillRect(p.x - 6, p.y - 4, BW + 12, BH + 8);
    c.fillStyle = COLOR.M;
    c.fillRect(p.x - 4, p.y - 2, BW + 8, BH + 4);
  }
  // blancos
  for (const b of s.blancos) {
    const asoma = b.caido ? Math.max(0, 1 - (s.t - b.caido) / 0.35) : Math.min(1, (s.t - b.nace) / 0.12, (b.nace + b.vida - s.t) / 0.12);
    const alto = Math.round(BH * asoma);
    if (alto <= 0) continue;
    c.save();
    c.beginPath();
    c.rect(b.x - 8, b.y, BW + 16, alto);
    c.clip();
    pintar(c, b.rehen ? 'rehen' : 'blanco', b.x, b.y + (BH - alto), ESC);
    c.restore();
  }
  // golpes
  c.font = 'bold 12px "Pixelify Sans", monospace';
  c.textAlign = 'center';
  for (const g of s.golpes) {
    c.fillStyle = COLOR.N;
    c.fillText(g.texto, g.x + 1, g.y - 6 - (s.t - g.t) * 30 + 1);
    c.fillStyle = g.color;
    c.fillText(g.texto, g.x, g.y - 6 - (s.t - g.t) * 30);
  }
  // cuenta regresiva
  if (s.t < 0) {
    c.font = 'bold 40px "Pixelify Sans", monospace';
    c.fillStyle = COLOR.N;
    c.fillText(String(Math.ceil(-s.t)), ANCHO / 2 + 2, ALTO / 2 + 14);
    c.fillStyle = COLOR.Y;
    c.fillText(String(Math.ceil(-s.t)), ANCHO / 2, ALTO / 2 + 12);
  }
  // mira
  const { x, y } = s.mira;
  const a = 3 + Math.round(s.retroceso * 4);
  c.fillStyle = COLOR.C;
  c.fillRect(Math.round(x) - a - 5, Math.round(y), 5, 1);
  c.fillRect(Math.round(x) + a + 1, Math.round(y), 5, 1);
  c.fillRect(Math.round(x), Math.round(y) - a - 5, 1, 5);
  c.fillRect(Math.round(x), Math.round(y) + a + 1, 1, 5);
  c.fillRect(Math.round(x), Math.round(y), 1, 1);
}
