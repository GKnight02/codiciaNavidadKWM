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
};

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
      // decide el arquero: centro 20 %, hacia donde más pateó 45 %, al otro lado 35 %
      const cuenta = { izq: 0, der: 0 };
      for (const l of s.historia) if (l !== 'centro') cuenta[l]++;
      const predicho: 'izq' | 'der' = cuenta.izq === cuenta.der ? (azar.current() < 0.5 ? 'izq' : 'der') : cuenta.izq > cuenta.der ? 'izq' : 'der';
      const r = azar.current();
      s.arquero = r < 0.2 ? 'centro' : r < 0.65 ? predicho : predicho === 'izq' ? 'der' : 'izq';
      const zona = 0.7;
      const ancho = 0.085 - s.tiro * 0.009;
      const { x, y } = s.mira;
      s.historia.push(ladoDe(x));
      let d: Desenlace;
      if (s.fuerza > zona + ancho) d = 'nubes';
      else if (x < ARCO.izq + 4 || x > ARCO.der - 4 || y < ARCO.arriba + 4) d = 'afuera';
      else {
        const kx = POS_ARQUERO[s.arquero];
        const alcance = y < ARCO.arriba + 30 ? 24 : 40;
        const pies = y > ARCO.abajo - 28 && Math.abs(x - CENTRO) < 16;
        if (s.fuerza < zona - ancho) d = Math.abs(x - kx) < 75 || pies ? 'suave' : 'gol';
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
    const n = s.tiro;
    if (s.fase === 'apuntar') {
      const w1 = 2.1 + n * 0.28;
      const w2 = 3.0 + n * 0.33;
      s.mira = { x: CENTRO + 122 * Math.sin(s.t * w1), y: 92 + 56 * Math.sin(s.t * w2 + 1.3) };
    } else if (s.fase === 'fuerza') {
      const periodo = 0.95 - n * 0.06;
      s.fuerza = (1 - Math.cos((s.tf / periodo) * Math.PI * 2)) / 2;
    } else if (s.fase === 'tiro' && s.tf > 0.55) {
      s.fase = 'resultado';
      s.tf = 0;
      tocar(s.desenlace === 'gol' ? 'gol' : 'atajada');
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
  // cielo y tribuna
  c.fillStyle = COLOR.A;
  c.fillRect(0, 0, ANCHO, ALTO);
  for (let y = 4; y < 32; y += 4)
    for (let x = (y / 4) % 2 ? 2 : 0; x < ANCHO; x += 5) {
      c.fillStyle = (x * 7 + y * 3) % 11 === 0 ? COLOR.R : (x + y) % 3 === 0 ? COLOR.C : COLOR.B;
      c.fillRect(x, y, 2, 2);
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
  // red
  c.fillStyle = COLOR.N;
  c.fillRect(ARCO.izq, ARCO.arriba, ARCO.der - ARCO.izq, ARCO.abajo - ARCO.arriba);
  c.fillStyle = COLOR.A;
  for (let x = ARCO.izq; x < ARCO.der; x += 8) c.fillRect(x, ARCO.arriba, 1, ARCO.abajo - ARCO.arriba);
  for (let y = ARCO.arriba; y < ARCO.abajo; y += 8) c.fillRect(ARCO.izq, y, ARCO.der - ARCO.izq, 1);
  // palos
  c.fillStyle = COLOR.W;
  c.fillRect(ARCO.izq - 4, ARCO.arriba - 4, ARCO.der - ARCO.izq + 8, 4);
  c.fillRect(ARCO.izq - 4, ARCO.arriba, 4, ARCO.abajo - ARCO.arriba);
  c.fillRect(ARCO.der, ARCO.arriba, 4, ARCO.abajo - ARCO.arriba);

  // arquero: el caballero oscuro, que se lanza al lado elegido
  const avance = s.fase === 'tiro' ? Math.min(1, s.tf / 0.35) : s.fase === 'resultado' ? 1 : 0;
  const kx = CENTRO + (POS_ARQUERO[s.arquero] - CENTRO) * avance;
  const giro = s.arquero === 'centro' ? 0 : (s.arquero === 'izq' ? -1 : 1) * 1.1 * avance;
  const salto = s.arquero === 'centro' ? 10 * Math.sin(avance * Math.PI) : 14 * avance;
  c.save();
  c.translate(Math.round(kx), ARCO.abajo - 32 - salto);
  c.rotate(giro);
  const cuadro = s.fase === 'resultado' && s.desenlace !== 'gol' ? 'caballero_espada' : s.fase === 'apuntar' ? (Math.floor(s.t * 2) % 2 ? 'caballero_a' : 'caballero_b') : 'caballero_saluda';
  pintar(c, cuadro, -32, -32, 2);
  c.restore();

  // pelota
  let bx = PUNTO.x;
  let by = PUNTO.y;
  let escala = 2;
  if (s.fase === 'tiro' || s.fase === 'resultado') {
    const k = Math.min(1, s.tf / 0.5);
    const f = s.fase === 'resultado' ? 1 : k;
    bx = PUNTO.x + (s.objetivo.x - PUNTO.x) * f;
    by = PUNTO.y + (s.objetivo.y - PUNTO.y) * f - Math.sin(f * Math.PI) * 18;
    escala = f > 0.5 ? 1 : 2;
    if (s.fase === 'resultado' && s.desenlace !== 'gol' && s.desenlace !== 'nubes' && s.desenlace !== 'afuera') {
      // rebota hacia afuera tras la atajada
      bx += (bx < kx ? -1 : 1) * s.tf * 60;
      by += s.tf * 50;
    }
  }
  pintar(c, 'pelota', bx - 8 * escala, by - 8 * escala, escala);

  // mira
  if (s.fase === 'apuntar' || s.fase === 'fuerza') {
    const { x, y } = s.mira;
    c.fillStyle = s.fase === 'fuerza' ? COLOR.Y : COLOR.R;
    c.fillRect(Math.round(x) - 8, Math.round(y), 5, 2);
    c.fillRect(Math.round(x) + 4, Math.round(y), 5, 2);
    c.fillRect(Math.round(x), Math.round(y) - 8, 2, 5);
    c.fillRect(Math.round(x), Math.round(y) + 4, 2, 5);
  }

  // barra de fuerza
  const bxBarra = 298;
  const arriba = 56;
  const alto = 130;
  c.fillStyle = COLOR.N;
  c.fillRect(bxBarra - 2, arriba - 2, 16, alto + 4);
  c.fillStyle = COLOR.B;
  c.fillRect(bxBarra, arriba, 12, alto);
  const zona = 0.7;
  const ancho = 0.085 - s.tiro * 0.009;
  c.fillStyle = COLOR.H;
  c.fillRect(bxBarra, arriba + alto * (1 - zona - ancho), 12, alto * ancho * 2);
  c.fillStyle = COLOR.R;
  c.fillRect(bxBarra, arriba, 12, alto * (1 - zona - ancho));
  if (s.fase !== 'apuntar') {
    c.fillStyle = COLOR.W;
    c.fillRect(bxBarra - 4, Math.round(arriba + alto * (1 - s.fuerza)) - 1, 20, 3);
  }

  // marcador de tiros
  for (let i = 0; i < 5; i++) {
    c.fillStyle = i < s.goles ? COLOR.Y : i === s.tiro ? COLOR.W : COLOR.B;
    c.fillRect(12 + i * 12, ALTO - 16, 8, 8);
  }

  if (s.fase === 'resultado' && s.desenlace) {
    const texto = TEXTOS[s.desenlace];
    c.font = 'bold 28px "Pixelify Sans", monospace';
    c.textAlign = 'center';
    c.fillStyle = COLOR.N;
    c.fillText(texto, CENTRO + 2, 112);
    c.fillStyle = s.desenlace === 'gol' ? COLOR.Y : COLOR.R;
    c.fillText(texto, CENTRO, 110);
  }
}
