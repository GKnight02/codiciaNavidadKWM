import { useCallback, useEffect, useRef, useState } from 'react';
import { COLOR, Marcador, pintar, Portada, puntoEnLienzo, textoDerrota, useBucle, usePartida, estilosConsola as e } from '../consola';
import { avanzar, CONFETI, lanzar, pintarParticulas, rnd, type Particula } from '../particulas';
import { tocar, type NombreSonido } from '../../hooks/useSonido';
import type { PropsJuego } from '../../tipos';
import { dibujarMaki } from './maki';
import mk from './Makis.module.css';

type Frases = { etapas: string[]; acierto: string[]; fallo: string[]; sabotaje: string[]; bloqueo: string[]; asco: string[]; final: string; jefe: string; pedido: string[]; golpe: string[]; falla: string[]; fuego: string[] };
type Config = { enunciado: string; duracion_seg: number; secuencias?: number; frases?: Partial<Frases> };

const ANCHO = 320;
const ALTO = 240;
/** El lienzo se dibuja al doble de resolución para que las letras salgan nítidas. */
const ESC = 2;
const PLATO = { w: 60, h: 60, y: 150, x0: 19, paso: 74 };
const SABORES = [
  { nombre: 'mango', relleno: COLOR.Y, sombra: COLOR.O, sonido: 'sabor0', tecla: '1' },
  { nombre: 'salmón', relleno: COLOR.R, sombra: COLOR.P, sonido: 'sabor1', tecla: '2' },
  { nombre: 'pepino', relleno: COLOR.H, sombra: COLOR.A, sonido: 'sabor2', tecla: '3' },
  { nombre: 'queso', relleno: COLOR.E, sombra: COLOR.K, sonido: 'sabor3', tecla: '4' },
] as const;
const NOMBRES_ETAPA = ['Memoria', 'Pedidos al vuelo', 'Armar y enrollar', 'Hora pico', 'Jefe: el caballero'];
/** Pelea final: makis que hay que acertarle al caballero para vencerlo. */
const GOLPES = 8;
/** Carriles de las bolas de fuego (teclas A, S, D) y alturas clave. */
const CARRILES = [70, 160, 250];
const FUEGO = { ini: 104, bloqueo: 150, suelo: 190 };
const LIMITE_LANZA = 7;
/** Lo que tarda el maki en llegar: en ese tiempo el caballero sigue caminando, hay que apuntar adelante de él. */
const VUELO = 0.45;
/** Distancia (px) entre la mira y el caballero al llegar el maki: perfecto quita 2 vidas, bien quita 1, más lejos falla. */
const PERFECTO = 10;
const BIEN = 24;
const VIDAS = 3;
const ETAPAS = 5;
/** Segundos sin tocar nada en la memoria antes de contar un error. */
const PACIENCIA = 6;
const CLIENTES = ['gata', 'perro', 'perro_claro', 'perro_oscuro'];
const SLOT = { y: 102, w: 98, h: 44, x0: 6, paso: 104 };
/** Cuadro grande del único cliente de la etapa 2. */
const TICKET = { x: 50, y: 102, w: 220, h: 44 };
/** Mesa de armado de la etapa 3: la esterilla donde se arma cada maki. */
const MESA = { x: 96, y: 106, w: 128, h: 38 };
/** Toques para extender el arroz y toques alternados para enrollar. */
const TOQUES_ARROZ = 3;
const TOQUES_ROLLO = 10;
/** Segundos para armar cada maki antes de que se deshaga. */
const TIEMPO_MAKI = 18;
const CABALLERO_ZONA = { x: 0, y: 30, w: 80, h: 74 };

const POR_DEFECTO: Frases = {
  etapas: ['Memoria.', 'Pedidos.', 'Enrollar.', 'Hora pico.', 'El último.'],
  acierto: ['Bien.'],
  fallo: ['Se cayó.'],
  sabotaje: ['Ups.'],
  bloqueo: ['¡Oye!'],
  asco: ['Puaj…'],
  final: '…No está mal.',
  jefe: 'Si quieren pasar, me dan de comer. Sí, makis. Y no me gustan.',
  pedido: ['Otro pedido. Ni se imaginan cuánto lo odio.', 'Sigan. Esto no se va a terminar solo.'],
  golpe: ['¡Mi yelmo! Eso estaba… frío.', 'Tsk. Qué puntería.', 'Ugh. Sabe a mar.'],
  falla: ['Ja. Ni me rozaron.', 'Fallaron. Qué lástima. Digo, bien.'],
  fuego: ['Ahora me toca a mí.', '¡Cuidado con el fuego!', 'Defiéndanse, si pueden.'],
};

type Fase = 'intro' | 'juega' | 'bien';
type Cliente = { sprite: string; pedido: number[]; tiene: number[]; paciencia: number; max: number; sale: number; edad: number };
type Evento = { k: 'ing'; i: number } | { k: 'cliente'; i: number } | { k: 'caballero' } | { k: 'accion'; x?: number } | { k: 'carril'; i: number };

type Estado = {
  t: number;
  tf: number;
  etapa: number;
  fase: Fase;
  vidas: number;
  perdida: number;
  partículas: Particula[];
  temblor: number;
  destello: number;
  globo: { texto: string; t: number };
  pose: { nombre: string; t: number } | null;
  fin: null | 'ganada' | 'perdida';
  cierre: number;
  frases: Frases;
  luz: number[];
  salto: number[];
  rotulo: { texto: string; t: number; color: string } | null;
  // etapa 1: memoria
  m: { ronda: number; sec: number[]; idx: number; sigue: number; sub: 'espera' | 'canta' | 'repite' | 'ok' | 'mal'; subT: number; ultimoToque: number; total: number };
  // etapas 2 y 4: clientes
  clientes: (Cliente | null)[];
  sel: number;
  servidos: number;
  llegados: number;
  total: number;
  proxLlegada: number;
  entrega: number;
  // sabotaje del caballero (etapas 4 y 5)
  sab: { prox: number; aviso: number; objetivo: number; bloqueado: number };
  // enrollar (etapas 3 y 5)
  a: Armado;
  // etapa 5: pelea contra el caballero
  j: Jefe;
  /** Congelado breve al impactar (da peso al golpe). */
  congela: number;
  textos: Flotante[];
  ondas: Onda[];
};

type Flotante = { x: number; y: number; t: number; txt: string; color: string };
type Onda = { x: number; y: number; t: number; max: number; color: string };

/** Etapa 3: cada maki se arma en 3 pasos (arroz, rellenos en orden y enrollar alternando lados). */
type Armado = {
  n: number;
  total: number;
  paso: 'arroz' | 'relleno' | 'enrollar' | 'hecho';
  arroz: number;
  receta: number[];
  puestos: number;
  roll: number;
  /** Último lado tocado al enrollar (0 izquierda, 1 derecha) y cuándo. */
  lado: number;
  ult: number;
  reloj: number;
  resT: number;
};

function nuevaReceta(n: number): number[] {
  const largo = n < 2 ? 1 : 2;
  const sec = [Math.floor(Math.random() * 4)];
  while (sec.length < largo) sec.push(siguienteSabor(sec));
  return sec;
}

function nuevoArmado(n = 0, total = 5): Armado {
  return { n, total, paso: 'arroz', arroz: 0, receta: nuevaReceta(n), puestos: 0, roll: 0, lado: -1, ult: 0, reloj: TIEMPO_MAKI, resT: 0 };
}

type Bola = { carril: number; y: number };
type Jefe = {
  /** pedido: repetir la secuencia · lanza: lanzarle el maki · vuelo: viaja y se ve el resultado · fuego: turno del caballero · cata: cae vencido */
  sub: 'pedido' | 'lanza' | 'vuelo' | 'fuego' | 'cata';
  receta: number[];
  idx: number;
  subT: number;
  golpes: number;
  ronda: number;
  /** Tiempo de paseo del caballero (sigue corriendo mientras vuela el maki). */
  mov: number;
  /** Cuál de los PATRONES está haciendo en este turno. */
  patron: number;
  kx: number;
  lanzado: { dest: number } | null;
  /** Mira horizontal para apuntar el maki y hacia dónde se mueve con las flechas (-1, 0, 1). */
  mira: number;
  mueve: number;
  /** Texto de precisión del último lanzamiento. */
  nota: { texto: string; color: string } | null;
  res: null | 'ok' | 'mal';
  fuegos: Bola[];
  faltan: number;
  sigue: number;
  pausa: number;
  escudo: number[];
  enfria: number[];
};

function recetaJefe(golpes: number): number[] {
  const largo = golpes >= 6 ? 5 : golpes >= 3 ? 4 : 3;
  return secuenciaVariada(largo);
}

function nuevoJefe(): Jefe {
  return { sub: 'pedido', receta: recetaJefe(0), idx: 0, subT: 0, golpes: 0, ronda: 0, mov: 0, patron: Math.floor(Math.random() * PATRONES.length), kx: 38, lanzado: null, mira: 160, mueve: 0, nota: null, res: null, fuegos: [], faltan: 0, sigue: 0, pausa: 0, escudo: [0, 0, 0], enfria: [0, 0, 0] };
}

/** Un tramo del recorrido del caballero: [x al que llega, segundos que tarda, segundos que se queda quieto]. */
type Tramo = [number, number, number];
/**
 * Recorridos que repite el caballero mientras se le lanza el maki. Cada uno termina donde empieza.
 * Los momentos en que se queda quieto o arranca de golpe son los que hay que aprenderse.
 */
const PATRONES: Tramo[][] = [
  // vaivén con pausa en las orillas
  [[55, 0, 0.5], [265, 1.0, 0.5], [55, 1.0, 0]],
  // zigzag corto
  [[60, 0, 0.2], [200, 0.55, 0.1], [110, 0.5, 0.1], [265, 0.6, 0.3], [160, 0.5, 0.1], [60, 0.55, 0]],
  // embestida: espera y se lanza rápido
  [[60, 0, 0.9], [265, 0.3, 0.7], [160, 0.6, 0.5], [60, 0.6, 0]],
  // tres puestos: se detiene a la izquierda, al centro y a la derecha
  [[55, 0, 0.55], [160, 0.45, 0.55], [265, 0.45, 0.55], [160, 0.45, 0.55], [55, 0.45, 0]],
];

/** Posición en un instante `t` (segundos de recorrido), con arranque y frenada suaves entre puntos. */
function posEn(patron: Tramo[], t: number): number {
  const ciclo = patron.reduce((a, l) => a + l[1] + l[2], 0);
  let r = t % ciclo;
  let prev = patron[patron.length - 1][0];
  for (const [x, dur, pausa] of patron) {
    if (r < dur) {
      const u = r / dur;
      return prev + (x - prev) * u * u * (3 - 2 * u);
    }
    r -= dur;
    if (r < pausa) return x;
    r -= pausa;
    prev = x;
  }
  return prev;
}

/** Cada golpe que recibe lo hace correr el recorrido un poco más rápido. */
const ritmoJefe = (j: Jefe) => 1 + 0.07 * j.golpes;
const paseoEn = (j: Jefe, mov: number) => posEn(PATRONES[j.patron], mov * ritmoJefe(j));
const paseo = (j: Jefe) => paseoEn(j, j.mov);

/** Hacia dónde va (-1, 1) mirando hasta `adelante` segundos; 0 si se queda quieto. */
function direccion(j: Jefe, adelante = 0.05): number {
  const x0 = paseo(j);
  for (let k = 1; k * 0.05 <= adelante + 1e-6; k++) {
    const d = paseoEn(j, j.mov + k * 0.05) - x0;
    if (Math.abs(d) > 0.8) return Math.sign(d);
  }
  return 0;
}

/** Dónde va el maki lanzado (p de 0 a 1): sube en arco hacia donde estaba el caballero. */
function posMaki(dest: number, p: number) {
  return { x: 160 + (dest - 160) * p, y: 200 - 130 * p - 34 * Math.sin(p * Math.PI) };
}

function texto(s: Estado, x: number, y: number, txt: string, color: string) {
  s.textos.push({ x, y, t: 0, txt, color });
}
function onda(s: Estado, x: number, y: number, color: string, max = 0.5) {
  s.ondas.push({ x, y, t: 0, max, color });
}

const platoX = (i: number) => PLATO.x0 + i * PLATO.paso;
const elige = <T,>(l: T[]): T => l[Math.floor(Math.random() * l.length)] ?? l[0];
const ritmoDe = (ronda: number) => Math.max(0.36, 0.64 - ronda * 0.032);
const dentro = (p: { x: number; y: number }, r: { x: number; y: number; w: number; h: number }) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
const frase = (l: string[] | undefined, por: string[]) => elige(l?.length ? l : por);

function nuevoEstado(frases: Frases, secuencias: number): Estado {
  const s: Estado = {
    t: 0, tf: 0, etapa: 1, fase: 'intro', vidas: VIDAS, perdida: 9, partículas: [], temblor: 0, destello: 0,
    globo: { texto: '', t: 0 }, pose: null, fin: null, cierre: 0, frases, luz: [0, 0, 0, 0], salto: [0, 0, 0, 0], rotulo: null,
    m: { ronda: 1, sec: [], idx: 0, sigue: 0, sub: 'espera', subT: 0, ultimoToque: 0, total: secuencias },
    clientes: [null, null, null], sel: 0, servidos: 0, llegados: 0, total: 0, proxLlegada: 0, entrega: 0,
    sab: { prox: 5, aviso: 0, objetivo: 0, bloqueado: 0 },
    a: nuevoArmado(),
    j: nuevoJefe(),
    congela: 0, textos: [], ondas: [],
  };
  iniciarEtapa(s, 1);
  return s;
}

function decir(s: Estado, texto: string) {
  s.globo = { texto, t: 0 };
}
function poner(s: Estado, nombre: string, t = 1.1) {
  s.pose = { nombre, t };
}

function nuevoCliente(ocupados: Cliente[], paciencia: number): Cliente {
  const piezas = Math.random() < 0.25 ? 1 : Math.random() < 0.67 ? 2 : 3;
  const pedido = Array.from({ length: piezas }, () => Math.floor(Math.random() * 4)).sort();
  const usados = new Set(ocupados.map((o) => o.sprite));
  const libre = CLIENTES.filter((c) => !usados.has(c));
  return { sprite: elige(libre.length ? libre : CLIENTES), pedido, tiene: [], paciencia, max: paciencia, sale: 0, edad: 0 };
}

/**
 * Siguiente sabor de una secuencia fácil de distinguir: nunca repite el anterior y prefiere
 * el que menos ha salido, para que no queden cosas como 3333432 o 2221122.
 */
function siguienteSabor(sec: number[]): number {
  const ultimo = sec[sec.length - 1];
  const cuenta = [0, 0, 0, 0];
  for (const i of sec) cuenta[i]++;
  const candidatos = [0, 1, 2, 3].filter((i) => i !== ultimo);
  const menor = Math.min(...candidatos.map((i) => cuenta[i]));
  return elige(candidatos.filter((i) => cuenta[i] <= menor + 1));
}

function secuenciaVariada(largo: number): number[] {
  const sec: number[] = [Math.floor(Math.random() * 4)];
  while (sec.length < largo) sec.push(siguienteSabor(sec));
  return sec;
}

function iniciarEtapa(s: Estado, etapa: number) {
  s.etapa = etapa;
  s.vidas = VIDAS;
  s.fase = 'intro';
  s.tf = 0;
  s.clientes = [null, null, null];
  s.sel = 0;
  s.servidos = 0;
  s.llegados = 0;
  s.entrega = 0;
  s.sab = { prox: 4.5, aviso: 0, objetivo: 0, bloqueado: 0 };
  s.rotulo = null;
  decir(s, s.frases.etapas?.[etapa - 1] ?? POR_DEFECTO.etapas[etapa - 1]);
  if (etapa === 1) s.m = { ...s.m, ronda: 1, sec: secuenciaVariada(2), idx: 0, sigue: 0, sub: 'espera', subT: 0 };
  if (etapa === 2) {
    s.total = 5;
    s.proxLlegada = 0.5;
  }
  if (etapa === 3) s.a = nuevoArmado();
  if (etapa === 4) {
    s.total = 8;
    s.proxLlegada = 0.5;
  }
  if (etapa === 5) {
    s.j = nuevoJefe();
    decir(s, s.frases.jefe || POR_DEFECTO.jefe);
  }
}

/**
 * El pedido de makis: cinco etapas seguidas, cada una con sus 3 vidas. Si se acaban en cualquiera,
 * se acabó la partida y el siguiente intento vuelve a empezar desde la memoria.
 * A quien juega le encantan los makis; al caballero oscuro no, y se dedica a sabotear.
 */
export default function Makis({ config, iniciarPartida, enviarPuntaje }: PropsJuego<Config>) {
  const secuencias = config.secuencias ?? 6;
  const { partida, empezar, pidiendo, error } = usePartida(iniciarPartida);
  const [jugando, setJugando] = useState(false);
  const [hud, setHud] = useState({ etapa: 1, vidas: VIDAS, fase: 'intro' as Fase });
  const [anterior, setAnterior] = useState<{ titulo: string; detalle?: string } | null>(null);
  const [esperando, setEsperando] = useState(false);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const est = useRef<Estado | null>(null);
  const inicio = useRef(0);

  const comenzar = useCallback(async () => {
    const p = await empezar();
    if (!p) return;
    inicio.current = performance.now();
    est.current = nuevoEstado({ ...POR_DEFECTO, ...(config.frases ?? {}) }, secuencias);
    setHud({ etapa: 1, vidas: VIDAS, fase: 'intro' });
    setJugando(true);
  }, [empezar, secuencias, config.frases]);

  const terminar = useCallback(
    async (s: Estado) => {
      if (!partida) return;
      const hechas = s.fin === 'ganada' ? ETAPAS : s.etapa - 1;
      setEsperando(s.fin === 'ganada');
      // si fue más rápido de lo que el servidor acepta, espera el mínimo (el chef revisa el pedido)
      const falta = config.duracion_seg * 1000 - (performance.now() - inicio.current);
      if (s.fin === 'ganada' && falta > 0) await new Promise((r) => setTimeout(r, falta));
      const r = await enviarPuntaje(hechas, partida.id);
      setEsperando(false);
      setJugando(false);
      if (!r.correcto) setAnterior(textoDerrota(r, `Se te cayó el pedido en la etapa ${s.etapa}: ${NOMBRES_ETAPA[s.etapa - 1]}. Hay que volver a empezar desde la primera.`));
    },
    [partida, enviarPuntaje, config.duracion_seg],
  );

  const evento = useCallback((ev: Evento) => {
    const s = est.current;
    if (s && !s.fin) manejar(s, ev);
  }, []);

  useEffect(() => {
    if (!jugando) return;
    const ing: Record<string, number> = { a: 0, s: 1, d: 2, f: 3 };
    const tecla = (ev: KeyboardEvent) => {
      const s = est.current;
      if (!s) return;
      const k = ev.key.toLowerCase();
      const fuego = s.etapa === 5 && s.j.sub === 'fuego';
      const apunta = s.etapa === 5 && s.j.sub === 'lanza';
      if (s.etapa === 3 && (k === 'arrowleft' || k === 'arrowright')) {
        ev.preventDefault();
        evento({ k: 'ing', i: k === 'arrowleft' ? 0 : 3 });
        return;
      }
      if (apunta && (k === 'arrowleft' || k === 'arrowright' || k === 'a' || k === 'd')) {
        ev.preventDefault();
        s.j.mueve = k === 'arrowleft' || k === 'a' ? -1 : 1;
        return;
      }
      if (k === ' ' || k === 'enter') {
        ev.preventDefault();
        evento(s.etapa === 3 || (s.etapa === 5 && s.j.sub === 'lanza') ? { k: 'accion' } : { k: 'caballero' });
      } else if (fuego && (k === 'a' || k === 's' || k === 'd' || k === '1' || k === '2' || k === '3')) {
        ev.preventDefault();
        evento({ k: 'carril', i: k === 'a' || k === '1' ? 0 : k === 's' || k === '2' ? 1 : 2 });
      } else if (s.etapa === 4 && (k === '1' || k === '2' || k === '3')) {
        ev.preventDefault();
        evento({ k: 'cliente', i: Number(k) - 1 });
      } else if (k in ing) {
        ev.preventDefault();
        evento({ k: 'ing', i: ing[k] });
      } else if (k >= '1' && k <= '4') {
        ev.preventDefault();
        evento({ k: 'ing', i: Number(k) - 1 });
      }
    };
    const suelta = (ev: KeyboardEvent) => {
      const s = est.current;
      if (!s) return;
      const k = ev.key.toLowerCase();
      const dir = k === 'arrowleft' || k === 'a' ? -1 : k === 'arrowright' || k === 'd' ? 1 : 0;
      if (dir && s.j.mueve === dir) s.j.mueve = 0;
    };
    window.addEventListener('keydown', tecla);
    window.addEventListener('keyup', suelta);
    return () => {
      window.removeEventListener('keydown', tecla);
      window.removeEventListener('keyup', suelta);
    };
  }, [jugando, evento]);

  useBucle((dt) => {
    const s = est.current;
    const c = lienzo.current?.getContext('2d');
    if (!s || !c) return;
    actualizar(s, dt);
    dibujar(c, s);
    if (s.fin) {
      s.cierre += dt;
      if (s.cierre > 1.4) {
        est.current = null;
        void terminar(s);
      }
      return;
    }
    setHud((h) => (h.etapa === s.etapa && h.vidas === s.vidas && h.fase === s.fase ? h : { etapa: s.etapa, vidas: s.vidas, fase: s.fase }));
  }, jugando);

  if (!jugando) {
    return (
      <section className={e.consola}>
        <Portada
          enunciado={config.enunciado}
          reglas={[
            'Son 5 etapas seguidas, cada una con 3 vidas.',
            'Si se acaban las vidas de cualquiera, vuelves a la primera.',
            'Toca los platos (o 1 2 3 4 / A S D F) para armar los makis.',
            'En la hora pico, si el caballero levanta la mano, tócalo (o espacio) antes de que sabotee.',
            'En la etapa final se pelea contra él: makis para atacar, A S D para defenderte del fuego.',
          ]}
          boton="Tomar el pedido"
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
          Etapa <b>{hud.etapa}</b>/{ETAPAS}
        </span>
        <span>
          Vidas <b>{hud.vidas}</b>
        </span>
        <span>{esperando ? 'El chef revisa el pedido…' : NOMBRES_ETAPA[hud.etapa - 1]}</span>
      </Marcador>
      <div className={mk.marco}>
      <canvas
        ref={lienzo}
        width={ANCHO * ESC}
        height={ALTO * ESC}
        className={`${e.lienzo} ${mk.suave}`}
        onPointerDown={(ev) => {
          ev.preventDefault();
          const s = est.current;
          if (!lienzo.current || !s) return;
          const bruto = puntoEnLienzo(lienzo.current, ev);
          const p = { x: bruto.x / ESC, y: bruto.y / ESC };
          if (s.fase === 'intro' || (s.etapa === 3 && s.a.paso === 'arroz') || (s.etapa === 5 && s.j.sub === 'lanza')) return evento({ k: 'accion', x: p.x });
          if (s.etapa === 3 && s.a.paso === 'enrollar') return evento({ k: 'ing', i: p.x < ANCHO / 2 ? 0 : 3 });
          if (s.etapa === 5 && s.j.sub === 'fuego') return evento({ k: 'carril', i: p.x < ANCHO / 3 ? 0 : p.x < (ANCHO * 2) / 3 ? 1 : 2 });
          if (s.etapa === 5 && s.j.sub !== 'pedido') return;
          if (dentro(p, CABALLERO_ZONA)) return evento({ k: 'caballero' });
          if (s.etapa === 4 && p.y >= SLOT.y - 4 && p.y <= SLOT.y + SLOT.h + 4)
            for (let i = 0; i < 3; i++) if (p.x >= SLOT.x0 + i * SLOT.paso - 4 && p.x <= SLOT.x0 + i * SLOT.paso + SLOT.w + 4) return evento({ k: 'cliente', i });
          if (p.y >= PLATO.y - 10) for (let i = 0; i < 4; i++) if (p.x >= platoX(i) - 6 && p.x <= platoX(i) + PLATO.w + 6) evento({ k: 'ing', i });
        }}
        onPointerMove={(ev) => {
          const s = est.current;
          if (!lienzo.current || !s || s.etapa !== 5 || s.j.sub !== 'lanza') return;
          s.j.mira = Math.max(24, Math.min(ANCHO - 24, puntoEnLienzo(lienzo.current, ev).x / ESC));
        }}
        aria-label="Cocina de makis: toca los platos, al caballero o la barra según la etapa"
      />
      {hud.fase === 'intro' && (
        <div
          className={mk.panel}
          role="button"
          tabIndex={0}
          onPointerDown={(ev) => {
            ev.preventDefault();
            evento({ k: 'accion' });
          }}
        >
          <h3 className={mk.titulo}>
            Etapa {hud.etapa}: {NOMBRES_ETAPA[hud.etapa - 1]}
          </h3>
          <ul className={mk.puntos}>
            {INSTRUCCIONES[hud.etapa - 1].map((punto) => (
              <li key={punto}>{punto}</li>
            ))}
          </ul>
          <p className={mk.empezar}>Toca para empezar</p>
        </div>
      )}
      </div>
      <p className={e.ayudita}>Toca los platos o las teclas 1 2 3 4. Espacio regaña al caballero, frena la barra o lanza el maki. En el jefe, flechas o toque para apuntar.</p>
    </section>
  );
}

/* ---------------- Reglas ---------------- */

function perderVida(s: Estado, x: number, y: number) {
  s.vidas--;
  s.perdida = 0;
  s.temblor = 0.3;
  tocar('error');
  lanzar(s.partículas, x, y, 16, [COLOR.R, COLOR.W, COLOR.N], { v: 90, g: 220, vida: 0.7 });
  decir(s, frase(s.frases.fallo, POR_DEFECTO.fallo));
  poner(s, 'caballero_feliz', 1.2);
  if (s.vidas <= 0) {
    s.fin = 'perdida';
    s.cierre = 0;
    s.rotulo = { texto: '¡SE CAYÓ EL PEDIDO!', t: 0, color: COLOR.R };
  }
}

function acierto(s: Estado, x: number, y: number, color: string) {
  lanzar(s.partículas, x, y, 12, [color, COLOR.W], { v: 70, arriba: 50, g: 200, vida: 0.6 });
}

function terminarEtapa(s: Estado) {
  s.fase = 'bien';
  s.tf = 0;
  s.destello = 0.15;
  tocar('exito');
  s.rotulo = { texto: `¡ETAPA ${s.etapa}!`, t: 0, color: COLOR.Y };
  for (let k = 0; k < 4; k++) lanzar(s.partículas, platoX(k) + PLATO.w / 2, PLATO.y + 10, 12, CONFETI, { v: 80, arriba: 130, g: 240, vida: 1.1 });
}

function pegarDe(s: Estado, ing: number) {
  s.luz[ing] = 0.25;
  s.salto[ing] = 0.3;
}

/** Lo que se explica al empezar cada etapa (se lee con calma y se empieza al tocar). */
const INSTRUCCIONES: string[][] = [
  ['Mira y escucha: el caballero canta los makis uno por uno.', 'Repite la secuencia tocando los platos en el mismo orden.', 'Cada secuencia trae un maki más. Cada error cuesta una vida.'],
  ['Llega un cliente con su pedido: lo ves a color en el cuadro.', 'Toca los platos de lo que pide antes de que se acabe su paciencia.', 'Un plato que no pidió le quita paciencia. Si se va, pierdes una vida.'],
  ['Extiende el arroz: toca 3 veces (o espacio).', 'Pon los rellenos del cartel en orden, tocando los platos. Si fallas, pierdes una vida.', 'Enrolla alternando izquierda y derecha, con ritmo: ni muy rápido ni muy lento.'],
  ['Hay 3 mesas: toca una (o 1, 2, 3) y luego los platos que pide.', 'Atiende primero a la que tenga menos paciencia.', 'Si el caballero levanta la mano, tócalo antes de que barra el pedido.'],
  [
    'Repite con los platos (o A S D F) la secuencia que pide el caballero.',
    'Lánzale el maki: toca donde va a estar (o ← → y espacio). Perfecto quita 2, bien 1.',
    'Contra el fuego, A S D (o tocar el carril) levantan un escudo. Cada bola que cae quita una vida.',
  ],
];

function empezarEtapa(s: Estado) {
  s.fase = 'juega';
  s.tf = 0;
  s.m.sub = 'espera';
  s.m.subT = 0;
  s.m.ultimoToque = s.t;
  s.rotulo = null;
  tocar('arranque');
}

function manejar(s: Estado, ev: Evento) {
  // cualquier toque cierra las indicaciones (con un respiro para no saltárselas sin querer)
  if (s.fase === 'intro') {
    if (s.tf > 0.8) empezarEtapa(s);
    return;
  }
  if (s.fase !== 'juega') return;
  // regañar al caballero antes de que sabotee
  if (ev.k === 'caballero') {
    if (s.etapa === 4 && s.sab.aviso > 0) {
      s.sab.aviso = 0;
      s.sab.bloqueado = 1;
      s.sab.prox = 5 + Math.random() * 3;
      decir(s, frase(s.frases.bloqueo, POR_DEFECTO.bloqueo));
      poner(s, 'caballero_niega_centro', 1);
      lanzar(s.partículas, 40, 60, 14, [COLOR.W, COLOR.C], { v: 80, g: 100, vida: 0.6 });
      tocar('combo');
    }
    return;
  }
  if (ev.k === 'cliente') {
    if (s.etapa === 4) s.sel = ev.i;
    return;
  }
  if (ev.k === 'accion') {
    if (s.etapa === 3) untarArroz(s);
    else if (s.etapa === 5) lanzarMaki(s, ev.x);
    return;
  }
  if (ev.k === 'carril') {
    escudar(s, ev.i);
    return;
  }
  const i = ev.i;
  // etapa 3: rellenos en orden y enrollar alternando lados
  if (s.etapa === 3) {
    const a = s.a;
    if (a.paso === 'relleno') {
      pegarDe(s, i);
      const x = platoX(i) + PLATO.w / 2;
      if (a.receta[a.puestos] === i) {
        tocar(SABORES[i].sonido as NombreSonido);
        acierto(s, x, PLATO.y + 20, SABORES[i].relleno);
        a.puestos++;
        if (a.puestos >= a.receta.length) {
          a.paso = 'enrollar';
          a.roll = 0;
          a.lado = -1;
          a.ult = s.t;
        }
      } else {
        texto(s, x, PLATO.y, '¡Ese no era!', COLOR.R);
        deshacerMaki(s);
        perderVida(s, x, PLATO.y + 20);
      }
    } else if (a.paso === 'enrollar') rodar(s, i < 2 ? 0 : 1);
    return;
  }
  // etapa 1: repetir la secuencia
  if (s.etapa === 1) {
    const m = s.m;
    if (m.sub !== 'repite') return;
    m.ultimoToque = s.t;
    pegarDe(s, i);
    const centro = { x: platoX(i) + PLATO.w / 2, y: PLATO.y + 24 };
    if (m.sec[m.idx] === i) {
      tocar(SABORES[i].sonido as NombreSonido);
      acierto(s, centro.x, centro.y, SABORES[i].relleno);
      m.idx++;
      if (m.idx >= m.sec.length) {
        m.sub = 'ok';
        m.subT = 0;
        s.destello = 0.1;
        decir(s, frase(s.frases.acierto, POR_DEFECTO.acierto));
        poner(s, 'caballero_c', 1);
        tocar('exito');
      }
    } else {
      perderVida(s, centro.x, centro.y);
      m.sub = 'mal';
      m.subT = 0;
    }
    return;
  }
  // etapas 2 y 4: llenar la bandeja del cliente elegido
  if (s.etapa === 2 || s.etapa === 4) {
    if (s.entrega > 0) return;
    const k = s.etapa === 2 ? 0 : s.sel;
    const cl = s.clientes[k];
    pegarDe(s, i);
    if (!cl || cl.sale > 0) return;
    const faltan = cl.pedido.filter((x) => x === i).length - cl.tiene.filter((x) => x === i).length;
    if (faltan > 0) {
      cl.tiene.push(i);
      tocar(SABORES[i].sonido as NombreSonido);
      acierto(s, platoX(i) + PLATO.w / 2, PLATO.y + 20, SABORES[i].relleno);
      if (cl.tiene.length >= cl.pedido.length) servir(s, k);
    } else {
      cl.paciencia -= s.etapa === 2 ? 1.8 : 1.2;
      s.temblor = 0.12;
      tocar('golpe');
    }
    return;
  }
  // etapa 5, turno de la persona: repetir el pedido del caballero
  if (s.etapa === 5 && s.j.sub === 'pedido') {
    pegarDe(s, i);
    const j = s.j;
    const x = platoX(i) + PLATO.w / 2;
    if (j.receta[j.idx] === i) {
      tocar(SABORES[i].sonido as NombreSonido);
      acierto(s, x, PLATO.y + 20, SABORES[i].relleno);
      j.idx++;
      if (j.idx >= j.receta.length) {
        j.sub = 'lanza';
        j.subT = 0;
        j.mov = 0;
        j.patron = (j.patron + 1 + Math.floor(Math.random() * (PATRONES.length - 1))) % PATRONES.length;
        j.mira = 160;
        j.mueve = 0;
        j.kx = paseo(j);
        j.lanzado = null;
        j.res = null;
        s.destello = 0.1;
        s.rotulo = { texto: '¡LÁNZALO!', t: 0, color: COLOR.W };
        tocar('exito');
      }
    } else {
      j.idx = 0;
      perderVida(s, x, PLATO.y + 20);
    }
  }
}

/** Tira el maki hacia la mira; llega un rato después, y el caballero ya se movió: hay que apuntar a donde va a estar. */
function lanzarMaki(s: Estado, x?: number) {
  const j = s.j;
  if (j.sub !== 'lanza') return;
  if (x !== undefined) j.mira = Math.max(24, Math.min(ANCHO - 24, x));
  j.lanzado = { dest: j.mira };
  j.nota = null;
  j.sub = 'vuelo';
  j.subT = 0;
  j.res = null;
  tocar('tic');
}

function escudar(s: Estado, i: number) {
  const j = s.j;
  if (s.etapa !== 5 || j.sub !== 'fuego' || j.enfria[i] > 0) return;
  j.escudo[i] = 0.3;
  j.enfria[i] = 0.6;
  tocar('tic');
}

function servir(s: Estado, k: number) {
  const cl = s.clientes[k];
  if (!cl) return;
  s.servidos++;
  s.entrega = s.etapa === 2 ? 0.9 : 0.35;
  cl.sale = 0.001;
  lanzar(s.partículas, s.etapa === 2 ? 160 : SLOT.x0 + k * SLOT.paso + 48, SLOT.y + 20, 18, CONFETI, { v: 90, arriba: 70, g: 200, vida: 0.9 });
  tocar('moneda');
  if (Math.random() < 0.7) {
    decir(s, frase(s.frases.acierto, POR_DEFECTO.acierto));
    poner(s, 'caballero_c', 0.9);
  }
}

function untarArroz(s: Estado) {
  const a = s.a;
  if (a.paso !== 'arroz' || s.fase !== 'juega') return;
  a.arroz++;
  tocar('tic');
  lanzar(s.partículas, MESA.x + 20 + a.arroz * 28, MESA.y + 20, 8, [COLOR.W, COLOR.E], { v: 50, arriba: 30, g: 160, vida: 0.5, tam: 2 });
  if (a.arroz >= TOQUES_ARROZ) a.paso = 'relleno';
}

/** El maki se deshace: vuelve a empezar desde el arroz con el mismo cartel y el reloj lleno. */
function deshacerMaki(s: Estado) {
  const a = s.a;
  a.paso = 'arroz';
  a.arroz = 0;
  a.puestos = 0;
  a.roll = 0;
  a.lado = -1;
  a.reloj = TIEMPO_MAKI;
}

/** Un toque al enrollar: hay que alternar lados y con ritmo (ni resbalando de rápido ni dejándolo aflojar). */
function rodar(s: Estado, lado: number) {
  const a = s.a;
  if (a.paso !== 'enrollar') return;
  const x = lado === 0 ? MESA.x + 10 : MESA.x + MESA.w - 10;
  if (a.roll > 0 && lado === a.lado) {
    a.roll = Math.max(0, a.roll - 1);
    texto(s, x, MESA.y, '¡Alterna!', COLOR.R);
    tocar('error');
    return;
  }
  if (a.roll > 0 && s.t - a.ult < 0.11) {
    a.roll = Math.max(0, a.roll - 2);
    texto(s, x, MESA.y, '¡Resbala!', COLOR.R);
    tocar('error');
    return;
  }
  a.roll++;
  a.lado = lado;
  a.ult = s.t;
  tocar(SABORES[lado === 0 ? 0 : 2].sonido as NombreSonido);
  lanzar(s.partículas, x, MESA.y + 24, 4, [COLOR.W, COLOR.E, COLOR.N], { v: 40, arriba: 20, g: 140, vida: 0.4, tam: 2 });
  if (a.roll >= TOQUES_ROLLO) {
    a.paso = 'hecho';
    a.resT = 0;
    a.n++;
    s.destello = 0.08;
    tocar('premio');
    lanzar(s.partículas, 160, 126, 22, [COLOR.W, COLOR.Y, COLOR.R], { v: 100, arriba: 60, g: 220, vida: 0.9 });
    decir(s, frase(s.frases.asco, POR_DEFECTO.asco));
    poner(s, 'caballero_niega_centro', 1);
  }
}

function actualizar(s: Estado, dt: number) {
  s.t += dt;
  s.tf += dt;
  if (s.congela > 0) {
    s.congela -= dt;
    return;
  }
  s.perdida += dt;
  s.globo.t += dt;
  s.temblor = Math.max(0, s.temblor - dt);
  s.destello = Math.max(0, s.destello - dt);
  for (let i = 0; i < 4; i++) {
    s.luz[i] = Math.max(0, s.luz[i] - dt);
    s.salto[i] = Math.max(0, s.salto[i] - dt);
  }
  if (s.pose) {
    s.pose.t -= dt;
    if (s.pose.t <= 0) s.pose = null;
  }
  if (s.rotulo) s.rotulo.t += dt;
  s.partículas = avanzar(s.partículas, dt);
  for (const f of s.textos) f.t += dt;
  s.textos = s.textos.filter((f) => f.t < 0.9);
  for (const o of s.ondas) o.t += dt;
  s.ondas = s.ondas.filter((o) => o.t < o.max);
  // brasas que suben por la sala del jefe
  if (s.etapa === 5 && Math.random() < dt * 14) lanzar(s.partículas, rnd(0, ANCHO), ALTO, 1, [COLOR.R, COLOR.Y, COLOR.O], { v: 10, arriba: 40, g: -12, vida: 2.2, tam: 2 });
  if (s.fin) return;

  // en las indicaciones el juego espera a que la persona toque para empezar
  if (s.fase === 'intro') return;
  if (s.fase === 'bien') {
    if (s.tf > 1.4) {
      if (s.etapa >= ETAPAS) {
        s.fin = 'ganada';
        s.cierre = 0;
        s.rotulo = { texto: '¡CABALLERO VENCIDO!', t: 0, color: COLOR.Y };
        tocar('premio');
      } else iniciarEtapa(s, s.etapa + 1);
    }
    return;
  }

  if (s.etapa === 1) etapaMemoria(s, dt);
  else if (s.etapa === 2 || s.etapa === 4) etapaClientes(s, dt);
  else if (s.etapa === 3) etapaArmado(s, dt);
  else etapaJefe(s, dt);
}

function etapaMemoria(s: Estado, dt: number) {
  const m = s.m;
  m.subT += dt;
  if (m.sub === 'espera' && m.subT > 1) {
    m.sub = 'canta';
    m.idx = 0;
    m.sigue = 0.15;
    m.subT = 0;
  } else if (m.sub === 'canta') {
    m.sigue -= dt;
    if (m.sigue <= 0) {
      if (m.idx >= m.sec.length) {
        m.sub = 'repite';
        m.idx = 0;
        m.subT = 0;
        m.ultimoToque = s.t;
      } else {
        const i = m.sec[m.idx++];
        const ritmo = ritmoDe(m.ronda);
        s.luz[i] = ritmo * 0.78;
        s.salto[i] = ritmo * 0.78;
        tocar(SABORES[i].sonido as NombreSonido);
        lanzar(s.partículas, platoX(i) + PLATO.w / 2, PLATO.y + 20, 4, [SABORES[i].relleno, COLOR.W], { v: 40, arriba: 40, g: 120, vida: 0.4, tam: 2 });
        m.sigue = ritmo;
      }
    }
  } else if (m.sub === 'repite') {
    if (s.t - m.ultimoToque > PACIENCIA) {
      perderVida(s, ANCHO / 2, 120);
      m.sub = 'mal';
      m.subT = 0;
    }
  } else if (m.sub === 'ok' && m.subT > 1) {
    if (m.ronda >= m.total) terminarEtapa(s);
    else {
      m.ronda++;
      m.sec.push(siguienteSabor(m.sec));
      m.sub = 'espera';
      m.subT = 0;
    }
  } else if (m.sub === 'mal' && m.subT > 1.1) {
    m.sub = 'espera';
    m.subT = 0;
  }
}

function etapaClientes(s: Estado, dt: number) {
  s.entrega = Math.max(0, s.entrega - dt);
  const hora = s.etapa === 4;
  const slots = hora ? 3 : 1;
  // llegada de clientes
  s.proxLlegada -= dt;
  const vivos = s.clientes.filter(Boolean) as Cliente[];
  if (s.llegados < s.total && s.proxLlegada <= 0 && (hora ? vivos.length < 3 : vivos.length === 0)) {
    const k = s.clientes.findIndex((c, i) => i < slots && !c);
    if (k >= 0) {
      const pac = (hora ? 6.8 : 4.4) * (1 - (hora ? 0.02 : 0.03) * s.llegados);
      s.clientes[k] = nuevoCliente(vivos, pac);
      s.llegados++;
      if (hora && !s.clientes[s.sel]) s.sel = k;
      s.proxLlegada = hora ? 1.7 - s.llegados * 0.1 : 0.9;
      tocar('tic');
    }
  }
  for (let k = 0; k < s.clientes.length; k++) {
    const cl = s.clientes[k];
    if (!cl) continue;
    cl.edad += dt;
    if (cl.sale > 0) {
      cl.sale += dt;
      if (cl.sale > 1) s.clientes[k] = null;
      continue;
    }
    if (s.entrega > 0 && !hora) continue;
    cl.paciencia -= dt;
    if (cl.paciencia <= 0) {
      s.servidos++;
      cl.sale = 0.001;
      cl.paciencia = 0;
      perderVida(s, hora ? SLOT.x0 + k * SLOT.paso + 48 : 160, SLOT.y + 20);
      if (s.fin) return;
    }
  }
  if (hora) sabotaje(s, dt);
  if (s.servidos >= s.total && s.clientes.every((c) => !c)) terminarEtapa(s);
}

function sabotaje(s: Estado, dt: number) {
  const b = s.sab;
  b.bloqueado = Math.max(0, b.bloqueado - dt);
  if (b.aviso > 0) {
    b.aviso -= dt;
    if (b.aviso <= 0) {
      // lo logró: barre el pedido
      s.temblor = 0.25;
      tocar('golpe');
      if (s.etapa === 4) {
        const cl = s.clientes[b.objetivo];
        if (cl && cl.sale === 0) {
          cl.tiene = [];
          cl.paciencia = Math.max(0.5, cl.paciencia - 1.5);
          lanzar(s.partículas, SLOT.x0 + b.objetivo * SLOT.paso + 48, SLOT.y + 24, 18, [COLOR.R, COLOR.Y, COLOR.W], { v: 110, g: 200, vida: 0.7 });
        }
      }
      b.prox = 5 + Math.random() * 3;
    }
    return;
  }
  b.prox -= dt;
  if (b.prox <= 0) {
    if (s.etapa === 4) {
      const con = s.clientes.map((c, i) => (c && c.sale === 0 ? i : -1)).filter((i) => i >= 0);
      if (!con.length) {
        b.prox = 1;
        return;
      }
      b.objetivo = elige(con);
    }
    b.aviso = 1.4;
    decir(s, frase(s.frases.sabotaje, POR_DEFECTO.sabotaje));
    tocar('cuenta');
  }
}

function etapaArmado(s: Estado, dt: number) {
  const a = s.a;
  if (a.paso === 'hecho') {
    a.resT += dt;
    if (a.resT > 0.9) {
      if (a.n >= a.total) terminarEtapa(s);
      else s.a = nuevoArmado(a.n, a.total);
    }
    return;
  }
  a.reloj -= dt;
  if (a.reloj <= 0) {
    texto(s, 160, MESA.y, '¡Se deshizo!', COLOR.R);
    deshacerMaki(s);
    perderVida(s, 160, 126);
    return;
  }
  // si se deja de enrollar, el rollo se afloja de a poquito
  if (a.paso === 'enrollar' && a.roll > 0 && s.t - a.ult > 1) {
    a.roll--;
    a.ult = s.t;
  }
}

function etapaJefe(s: Estado, dt: number) {
  const j = s.j;
  j.subT += dt;
  for (let i = 0; i < 3; i++) {
    j.escudo[i] = Math.max(0, j.escudo[i] - dt);
    j.enfria[i] = Math.max(0, j.enfria[i] - dt);
  }
  if (j.sub === 'pedido') {
    j.kx = 38;
  } else if (j.sub === 'lanza') {
    j.mov += dt;
    j.kx = paseo(j);
    j.mira = Math.max(24, Math.min(ANCHO - 24, j.mira + j.mueve * 190 * dt));
    // si se les pasa el tiempo, el maki se cae solo (sin quitar vida)
    if (j.subT > LIMITE_LANZA) {
      j.res = 'mal';
      j.nota = { texto: '¡Se acabó el tiempo!', color: COLOR.R };
      j.sub = 'vuelo';
      j.subT = VUELO + 0.001;
      decir(s, frase(s.frases.falla, POR_DEFECTO.falla));
      poner(s, 'caballero_feliz', 1);
    }
  } else if (j.sub === 'vuelo') {
    if (j.res === null) {
      j.mov += dt;
      j.kx = paseo(j);
      if (j.lanzado) {
        const q = posMaki(j.lanzado.dest, Math.min(1, j.subT / VUELO));
        lanzar(s.partículas, q.x, q.y, 2, [COLOR.W, COLOR.Y, COLOR.R], { v: 25, g: 40, vida: 0.35, tam: 2 });
      }
      if (j.subT >= VUELO && j.lanzado) resolverLanzamiento(s);
    } else if (j.subT > 1.3) {
      j.sub = 'fuego';
      j.subT = 0;
      j.fuegos = [];
      j.faltan = Math.min(10, 4 + j.ronda);
      j.sigue = 0.7;
      j.pausa = 0;
      j.lanzado = null;
      decir(s, frase(s.frases.fuego, POR_DEFECTO.fuego));
      poner(s, 'caballero_espada', 2);
      s.rotulo = { texto: '¡FUEGO!', t: 0, color: COLOR.R };
      s.temblor = 0.15;
      tocar('cuenta');
    }
  } else if (j.sub === 'fuego') {
    j.sigue -= dt;
    if (j.faltan > 0 && j.sigue <= 0) {
      const ultimo = j.fuegos.length ? j.fuegos[j.fuegos.length - 1].carril : -1;
      let carril = Math.floor(Math.random() * 3);
      if (carril === ultimo && Math.random() < 0.6) carril = (carril + 1 + Math.floor(Math.random() * 2)) % 3;
      j.fuegos.push({ carril, y: FUEGO.ini });
      j.faltan--;
      j.sigue = Math.max(0.5, 0.95 - 0.05 * Math.min(j.ronda, 9));
      lanzar(s.partículas, CARRILES[carril], FUEGO.ini, 8, [COLOR.R, COLOR.Y], { v: 50, g: -20, vida: 0.4, tam: 2 });
      onda(s, CARRILES[carril], FUEGO.ini, COLOR.O, 0.35);
    }
    const vel = 120 + 10 * Math.min(j.ronda, 8);
    // el caballero echa llamas por las manos
    if (Math.random() < dt * 30) lanzar(s.partículas, 160 + rnd(-18, 18), 84, 1, [COLOR.R, COLOR.Y], { v: 30, arriba: 50, g: -60, vida: 0.5, tam: 2 });
    for (const f of j.fuegos) {
      f.y += vel * dt;
      if (Math.random() < dt * 40) lanzar(s.partículas, CARRILES[f.carril] + rnd(-4, 4), f.y - 10, 1, [COLOR.R, COLOR.Y, COLOR.O], { v: 15, arriba: -10, g: -40, vida: 0.35, tam: 2 });
      if (f.y >= FUEGO.bloqueo && j.escudo[f.carril] > 0) {
        f.y = 9999;
        lanzar(s.partículas, CARRILES[f.carril], FUEGO.bloqueo, 18, [COLOR.C, COLOR.W, COLOR.Y], { v: 100, g: 120, vida: 0.5 });
        onda(s, CARRILES[f.carril], FUEGO.bloqueo, COLOR.C);
        texto(s, CARRILES[f.carril], FUEGO.bloqueo - 6, '¡BLOQUEO!', COLOR.C);
        tocar('combo');
      } else if (f.y >= FUEGO.suelo) {
        f.y = 9999;
        onda(s, CARRILES[f.carril], FUEGO.suelo, COLOR.R, 0.6);
        texto(s, CARRILES[f.carril], FUEGO.suelo - 10, '-1', COLOR.R);
        lanzar(s.partículas, CARRILES[f.carril], FUEGO.suelo, 22, [COLOR.R, COLOR.Y, COLOR.O, COLOR.N], { v: 120, arriba: 60, g: 260, vida: 0.7 });
        perderVida(s, CARRILES[f.carril], FUEGO.suelo);
        if (s.fin) return;
      }
    }
    j.fuegos = j.fuegos.filter((f) => f.y < 9000);
    if (j.faltan === 0 && !j.fuegos.length) {
      j.pausa += dt;
      if (j.pausa > 0.8) {
        j.ronda++;
        j.sub = 'pedido';
        j.subT = 0;
        j.idx = 0;
        j.receta = recetaJefe(j.golpes);
        decir(s, frase(s.frases.pedido, POR_DEFECTO.pedido));
        poner(s, 'caballero_a', 1);
        s.rotulo = { texto: 'TU TURNO', t: 0, color: COLOR.Y };
      }
    }
  } else if (j.sub === 'cata') {
    if (Math.random() < dt * 8) lanzar(s.partículas, 40 + rnd(-12, 12), 40, 1, [COLOR.P, COLOR.R], { v: 20, arriba: 40, g: -30, vida: 1, tam: 3 });
    if (j.subT > 3.8) terminarEtapa(s);
  }
}

function resolverLanzamiento(s: Estado) {
  const j = s.j;
  const dest = j.lanzado?.dest ?? j.kx;
  const error = Math.abs(j.kx - dest);
  const dano = error <= PERFECTO ? 2 : error <= BIEN ? 1 : 0;
  if (dano > 0) {
    j.res = 'ok';
    j.golpes = Math.min(GOLPES, j.golpes + dano);
    j.nota = dano === 2 ? { texto: '¡PERFECTO! x2', color: COLOR.Y } : { texto: '¡BIEN!', color: COLOR.E };
    s.temblor = dano === 2 ? 0.4 : 0.3;
    s.destello = 0.12;
    s.congela = dano === 2 ? 0.14 : 0.09;
    tocar(dano === 2 ? 'premio' : 'golpe');
    lanzar(s.partículas, j.kx, 66, dano === 2 ? 50 : 34, [COLOR.R, COLOR.Y, COLOR.W, COLOR.E], { v: 150, arriba: 40, g: 200, vida: 0.9 });
    onda(s, j.kx, 66, COLOR.W, 0.45);
    onda(s, j.kx, 66, COLOR.Y, 0.6);
    texto(s, j.kx, 40, j.golpes >= GOLPES ? '¡K.O.!' : dano === 2 ? '-2' : '-1', dano === 2 ? COLOR.Y : COLOR.W);
    if (j.golpes >= GOLPES) {
      j.sub = 'cata';
      j.subT = 0;
      decir(s, s.frases.final || POR_DEFECTO.final);
      poner(s, 'caballero_rosa', 5);
      s.rotulo = { texto: '¡K.O.!', t: 0, color: COLOR.Y };
      lanzar(s.partículas, j.kx, 66, 40, CONFETI, { v: 170, arriba: 70, g: 220, vida: 1.3 });
      tocar('abrir');
      return;
    }
    decir(s, frase(s.frases.golpe, POR_DEFECTO.golpe));
    poner(s, 'caballero_niega_centro', 1.2);
  } else {
    j.res = 'mal';
    // hacia dónde iba: si la mira quedó por delante de él, "te pasaste"; si quedó atrás, "muy atrás"
    const dir = direccion(j, 0.6);
    const delante = (dest - j.kx) * dir > 0;
    j.nota = { texto: dir === 0 ? '¡Muy lejos!' : delante ? '¡Te pasaste!' : '¡Muy atrás!', color: COLOR.R };
    tocar('error');
    lanzar(s.partículas, dest, 70, 12, [COLOR.W, COLOR.C, COLOR.E], { v: 80, g: 160, vida: 0.5 });
    texto(s, dest, 52, '¡FALLÓ!', COLOR.E);
    decir(s, frase(s.frases.falla, POR_DEFECTO.falla));
    poner(s, 'caballero_feliz', 1.2);
  }
}

/* ---------------- Dibujo ---------------- */

function lineas(c: CanvasRenderingContext2D, texto: string, ancho: number): string[] {
  const out: string[] = [];
  let actual = '';
  for (const palabra of texto.split(' ')) {
    const prueba = actual ? `${actual} ${palabra}` : palabra;
    if (c.measureText(prueba).width > ancho && actual) {
      out.push(actual);
      actual = palabra;
    } else actual = prueba;
  }
  if (actual) out.push(actual);
  return out;
}

/** Maki a color (`lleno` = ya está en la bandeja). `m` es el radio. El dibujo vive en maki.ts. */
function miniMaki(c: CanvasRenderingContext2D, cx: number, cy: number, i: number, lleno = false, m = 7) {
  dibujarMaki(c, cx, cy, i, SABORES[i].relleno, SABORES[i].sombra, lleno, m);
}

function plato(c: CanvasRenderingContext2D, i: number, s: Estado) {
  const x = platoX(i);
  const lit = s.luz[i] > 0;
  const brinco = s.salto[i] > 0 ? Math.round(Math.sin((s.salto[i] / 0.3) * Math.PI) * -5) : 0;
  const ola = s.fase === 'bien' ? -Math.round(Math.abs(Math.sin(s.tf * 9 - i)) * 5) : 0;
  const y = PLATO.y + brinco + ola;
  const sab = SABORES[i];
  c.fillStyle = COLOR.N;
  c.fillRect(x + 6, PLATO.y + 52, PLATO.w - 12, 3);
  c.fillStyle = lit ? COLOR.Y : COLOR.N;
  c.fillRect(x + 6, y + 34, 48, 16);
  c.fillRect(x + 2, y + 38, 56, 9);
  c.fillStyle = lit ? COLOR.W : COLOR.E;
  c.fillRect(x + 8, y + 36, 44, 12);
  c.fillRect(x + 4, y + 40, 52, 5);
  c.fillStyle = lit ? COLOR.Y : COLOR.B;
  c.fillRect(x + 12, y + 40, 36, 5);
  const cx = x + 30;
  const cy = y + 22;
  miniMaki(c, cx, cy, i, false, 14);
  if (lit) {
    c.fillStyle = COLOR.Y;
    for (const [dx, dy] of [[-32, 0], [32, 0], [0, -29], [0, 29], [-23, -21], [23, -21], [-23, 21], [23, 21]]) c.fillRect(cx + dx - 1, cy + dy - 1, 3, 3);
  }
  c.font = '13px "Pixelify Sans", monospace';
  c.textAlign = 'center';
  c.fillStyle = COLOR.N;
  c.fillText(sab.tecla, cx + 1, PLATO.y + 69);
  c.fillStyle = lit ? COLOR.Y : COLOR.C;
  c.fillText(sab.tecla, cx, PLATO.y + 68);
}

/** Un cliente con su pedido. `grande` es el cuadro de la etapa 2; si no, es una de las tres mesas de la hora pico. */
function dibujarCliente(c: CanvasRenderingContext2D, cl: Cliente, x: number, y: number, w: number, sel: boolean, t: number, rotulo: string, grande: boolean) {
  const h = grande ? TICKET.h : SLOT.h;
  const sale = cl.sale > 0;
  const quedan = Math.max(0, cl.paciencia / cl.max);
  // entra con un saltito desde arriba
  const llega = Math.min(1, cl.edad / 0.35);
  const dy = Math.round((1 - llega) * -24);
  y += dy;
  c.fillStyle = sel ? (Math.floor(t * 6) % 2 ? COLOR.Y : COLOR.W) : COLOR.N;
  c.fillRect(x - 2, y - 2, w + 4, h + 4);
  c.fillStyle = COLOR.M;
  c.fillRect(x, y, w, h);
  c.fillStyle = COLOR.K;
  c.fillRect(x, y, w, 3);
  // cliente
  const esc = grande ? 2 : 1;
  pintar(c, cl.sprite, x + (grande ? 8 : 4), y + (grande ? 3 : 15) - (sale ? Math.round(cl.sale * 8) : 0), esc, true);
  // etiqueta de la mesa / del pedido
  c.font = '10px "Pixelify Sans", monospace';
  c.textAlign = 'left';
  c.fillStyle = COLOR.N;
  c.fillText(rotulo, x + (grande ? 52 : 5) + 1, y + (grande ? 11 : 14));
  c.fillStyle = COLOR.W;
  c.fillText(rotulo, x + (grande ? 52 : 5), y + (grande ? 10 : 13));
  // el pedido: los makis que ya pusiste se ven llenos; los que faltan, apagados
  const m = grande ? 9 : 8;
  const paso = grande ? 30 : 22;
  const ix = x + (grande ? 70 : 42);
  for (let i = 0; i < cl.pedido.length; i++) {
    const antes = cl.pedido.slice(0, i).filter((v) => v === cl.pedido[i]).length;
    const tiene = cl.tiene.filter((v) => v === cl.pedido[i]).length > antes;
    miniMaki(c, ix + i * paso, y + (grande ? 24 : 24), cl.pedido[i], tiene, m);
  }
  // paciencia
  c.fillStyle = COLOR.N;
  c.fillRect(x + 4, y + h - 9, w - 8, 6);
  c.fillStyle = quedan < 0.3 && Math.floor(t * 8) % 2 ? COLOR.R : quedan < 0.6 ? COLOR.Y : COLOR.H;
  c.fillRect(x + 5, y + h - 8, Math.round((w - 10) * quedan), 4);
  if (sale) {
    c.font = '11px "Pixelify Sans", monospace';
    c.textAlign = 'center';
    c.fillStyle = COLOR.N;
    c.fillText(cl.paciencia <= 0 ? '¡Me voy!' : '¡Gracias!', x + w / 2 + 1, y + 21);
    c.fillStyle = cl.paciencia <= 0 ? COLOR.R : COLOR.Y;
    c.fillText(cl.paciencia <= 0 ? '¡Me voy!' : '¡Gracias!', x + w / 2, y + 20);
  }
}

function dibujar(c: CanvasRenderingContext2D, s: Estado) {
  c.imageSmoothingEnabled = false;
  c.save();
  c.scale(ESC, ESC);
  if (s.temblor > 0) c.translate(Math.round(rnd(-1, 1) * s.temblor * 14), Math.round(rnd(-1, 1) * s.temblor * 14));

  // restaurante nocturno: pared, farolitos, mesa de madera
  c.fillStyle = COLOR.A;
  c.fillRect(-8, -8, ANCHO + 16, ALTO + 16);
  c.fillStyle = COLOR.N;
  c.fillRect(-8, -8, ANCHO + 16, 14);
  for (let i = 0; i < 7; i++) {
    const lx = 20 + i * 46;
    c.fillStyle = COLOR.N;
    c.fillRect(lx + 6, 6, 2, 6 + (i % 2) * 4);
    c.fillStyle = (Math.floor(s.t * 2) + i) % 3 ? COLOR.R : COLOR.Y;
    c.fillRect(lx, 12 + (i % 2) * 4, 14, 10);
    c.fillStyle = COLOR.W;
    c.fillRect(lx + 2, 14 + (i % 2) * 4, 3, 3);
  }
  c.fillStyle = COLOR.M;
  c.fillRect(-8, 144, ANCHO + 16, ALTO);
  c.fillStyle = COLOR.K;
  c.fillRect(-8, 144, ANCHO + 16, 5);
  c.fillStyle = COLOR.N;
  c.fillRect(-8, 149, ANCHO + 16, 1);
  c.fillStyle = COLOR.M;
  for (let y = 172; y < ALTO; y += 20) for (let x = 0; x < ANCHO + 16; x += 4) if ((x + y) % 12 < 8) c.fillRect(x - 8, y, 4, 1);

  if (s.etapa === 5) dibujarSala(c, s);

  // etapa y vidas (esquinas de arriba)
  c.fillStyle = COLOR.N;
  c.fillRect(2, 2, 74, 14);
  c.fillRect(ANCHO - 70, 2, 68, 14);
  c.font = '10px "Pixelify Sans", monospace';
  c.textAlign = 'left';
  c.fillStyle = COLOR.Y;
  c.fillText(`ETAPA ${s.etapa}/${ETAPAS}`, 6, 12);
  for (let i = 0; i < VIDAS; i++) {
    const viva = i < s.vidas;
    const recien = i === s.vidas && s.perdida < 0.5;
    c.fillStyle = viva ? COLOR.R : recien && Math.floor(s.perdida * 20) % 2 ? COLOR.W : COLOR.B;
    const hx = ANCHO - 64 + i * 20;
    const hy = 5 + (recien ? -Math.round(s.perdida * 12) : 0);
    c.fillRect(hx, hy, 4, 4);
    c.fillRect(hx + 6, hy, 4, 4);
    c.fillRect(hx - 1, hy + 2, 12, 4);
    c.fillRect(hx + 1, hy + 6, 8, 2);
    c.fillRect(hx + 3, hy + 8, 4, 2);
  }

  // caballero: se queja, sabotea y se pone rosa al probar
  const b = s.sab;
  const avisando = b.aviso > 0;
  const jefe = s.etapa === 5 ? s.j : null;
  const cata = jefe?.sub === 'cata';
  const fuego = jefe?.sub === 'fuego';
  const sinGlobo = jefe?.sub === 'lanza' || jefe?.sub === 'vuelo' || fuego;
  let pose = s.pose?.nombre ?? (Math.floor(s.t * 2) % 2 ? 'caballero_a' : 'caballero_b');
  if (avisando) pose = 'caballero_espada';
  let kx = 38;
  if (s.etapa === 2 && s.entrega > 0) kx = 38 + Math.round(Math.sin((1 - s.entrega / 0.9) * Math.PI) * 70);
  if (jefe && (jefe.sub === 'lanza' || jefe.sub === 'vuelo')) kx = Math.round(jefe.kx);
  if (fuego) kx = 160;
  const caida = cata && jefe ? Math.min(1, jefe.subT / 0.8) : 0;
  const tiembla = avisando || fuego ? Math.round(Math.sin(s.t * 50) * 2) : 0;
  c.fillStyle = COLOR.N;
  c.fillRect(kx - 22, 100, 44, 3);
  if (fuego && jefe) {
    // aura de fuego que late alrededor del caballero (halo en bandas con corte duro)
    const lat = 1 + Math.sin(s.t * 9) * 0.12;
    c.save();
    c.globalAlpha = 0.18;
    c.fillStyle = COLOR.R;
    c.fillRect(kx - Math.round(40 * lat), 28, Math.round(80 * lat), 74);
    c.fillStyle = COLOR.Y;
    c.fillRect(kx - Math.round(28 * lat), 38, Math.round(56 * lat), 58);
    c.restore();
  }
  if (jefe && jefe.sub === 'lanza') {
    // rayitas de velocidad detrás de él
    const dir = direccion(jefe);
    c.fillStyle = COLOR.C;
    if (dir !== 0) for (let k = 0; k < 4; k++) c.fillRect(Math.round(kx - dir * (30 + k * 7 + ((s.t * 90) % 6))), 44 + k * 14, 10 - k * 2, 2);
  }
  const parpadeo = !!jefe && jefe.sub === 'vuelo' && jefe.res === 'ok' && jefe.subT < 0.8 && Math.floor(s.t * 24) % 2 === 0;
  if (!parpadeo) {
  c.save();
  c.translate(kx + tiembla, 66 + Math.round(caida * 22));
  c.rotate(cata ? -caida * 1.4 : avisando || fuego ? Math.sin(s.t * 20) * 0.06 : 0);
  pintar(c, pose, -32, -32, 2);
  c.restore();
  }
  if (avisando) {
    c.fillStyle = Math.floor(s.t * 10) % 2 ? COLOR.R : COLOR.Y;
    c.fillRect(kx + 22, 30, 4, 10);
    c.fillRect(kx + 22, 43, 4, 4);
  }
  if (s.etapa === 3) {
    for (let i = 0; i < s.a.total; i++) {
      c.fillStyle = i < s.a.n ? COLOR.H : COLOR.B;
      c.fillRect(6 + i * 14, 104, 10, 6);
    }
  }

  // vida del jefe
  if (jefe) {
    c.fillStyle = COLOR.N;
    c.fillRect(92, 2, 136, 16);
    c.font = '9px "Pixelify Sans", monospace';
    c.textAlign = 'left';
    c.fillStyle = COLOR.E;
    c.fillText('JEFE', 96, 13);
    for (let i = 0; i < GOLPES; i++) {
      const viva = i < GOLPES - jefe.golpes;
      const recien = !viva && i === GOLPES - jefe.golpes && jefe.sub !== 'cata' && jefe.subT < 0.6 && jefe.res === 'ok';
      c.fillStyle = viva ? COLOR.R : recien && Math.floor(s.t * 20) % 2 ? COLOR.W : COLOR.B;
      c.fillRect(126 + i * 12, 5, 10, 10);
      if (viva) {
        c.fillStyle = COLOR.P;
        c.fillRect(128 + i * 12, 7, 3, 2);
      }
    }
  }

  // globo del caballero, con letras que van saliendo
  const letras = Math.floor(s.globo.t * 55);
  c.font = '11px "Pixelify Sans", monospace';
  const visibles = s.globo.texto.slice(0, letras);
  const ls = lineas(c, s.globo.texto, 214);
  const alto = Math.max(1, ls.length) * 12 + 8;
  if (!sinGlobo) {
    c.fillStyle = COLOR.N;
    c.fillRect(78, 28, 234, alto + 4);
    c.fillRect(74, 44, 6, 8);
    c.fillStyle = COLOR.E;
    c.fillRect(80, 30, 230, alto);
    c.fillRect(76, 45, 6, 6);
    c.fillStyle = COLOR.N;
    c.textAlign = 'left';
    let usadas = 0;
    ls.forEach((l, k) => {
      const resto = Math.max(0, visibles.length - usadas);
      c.fillText(l.slice(0, resto), 86, 43 + k * 12);
      usadas += l.length + 1;
    });
  }

  // contenido de cada etapa
  {
    if (s.etapa === 1) dibujarMemoria(c, s);
    else if (s.etapa === 2) {
      const cl = s.clientes[0];
      if (cl) dibujarCliente(c, cl, TICKET.x, TICKET.y, TICKET.w, false, s.t, 'PIDE:', true);
    } else if (s.etapa === 3) dibujarArmado(c, s);
    else if (s.etapa === 4) {
      s.clientes.forEach((cl, k) => {
        if (cl) dibujarCliente(c, cl, SLOT.x0 + k * SLOT.paso, SLOT.y, SLOT.w, k === s.sel, s.t, `MESA ${k + 1}`, false);
        else {
          c.fillStyle = COLOR.N;
          c.fillRect(SLOT.x0 + k * SLOT.paso, SLOT.y, SLOT.w, SLOT.h);
          c.fillStyle = COLOR.M;
          c.fillRect(SLOT.x0 + k * SLOT.paso + 2, SLOT.y + 2, SLOT.w - 4, SLOT.h - 4);
        }
      });
      if (b.aviso > 0) {
        const px = SLOT.x0 + b.objetivo * SLOT.paso + SLOT.w / 2;
        c.fillStyle = Math.floor(s.t * 10) % 2 ? COLOR.R : COLOR.Y;
        c.fillRect(px - 2, SLOT.y - 14, 4, 8);
        c.fillRect(px - 2, SLOT.y - 4, 4, 3);
      }
      c.font = '10px "Pixelify Sans", monospace';
      c.textAlign = 'right';
      c.fillStyle = COLOR.E;
      c.fillText(`${s.servidos}/${s.total}`, ANCHO - 6, SLOT.y - 6);
    } else dibujarJefe(c, s);
  }
  if (!(s.etapa === 5 && s.j.sub !== 'pedido')) for (let i = 0; i < 4; i++) plato(c, i, s);

  pintarParticulas(c, s.partículas);
  for (const o of s.ondas) {
    const k = o.t / o.max;
    const r = Math.round(6 + k * 42);
    const g = k < 0.5 ? 3 : 2;
    c.fillStyle = o.color;
    c.fillRect(Math.round(o.x) - r, Math.round(o.y) - r, r * 2, g);
    c.fillRect(Math.round(o.x) - r, Math.round(o.y) + r - g, r * 2, g);
    c.fillRect(Math.round(o.x) - r, Math.round(o.y) - r, g, r * 2);
    c.fillRect(Math.round(o.x) + r - g, Math.round(o.y) - r, g, r * 2);
  }
  for (const f of s.textos) {
    const sube = Math.round(f.t * 34);
    const crece = f.t < 0.12 ? 15 : 12;
    textoCentrado(c, f.txt, Math.round(f.x), Math.round(f.y) - sube, f.color, crece);
  }

  // indicaciones de la etapa

  // rótulo grande, con rebote
  const rot = s.fase === 'intro' ? null : s.etapa === 5 && s.fase === 'juega' && !s.fin && s.j.sub !== 'cata' && s.rotulo && s.rotulo.t > 1.1 ? null : s.rotulo;
  if (rot) {
    const k = Math.min(1, rot.t / 0.25);
    const esc = 0.3 + 0.7 * k + Math.sin(k * Math.PI) * 0.4;
    c.save();
    c.translate(ANCHO / 2, s.etapa === 5 && s.fase === 'juega' && !s.fin ? 176 : 126);
    c.scale(esc, esc);
    c.font = '22px "Pixelify Sans", monospace';
    c.textAlign = 'center';
    c.fillStyle = COLOR.N;
    c.fillText(rot.texto, 2, 10);
    c.fillStyle = rot.color;
    c.fillText(rot.texto, 0, 8);
    c.restore();
  }

  if (s.etapa === 5 && s.vidas === 1 && !s.fin && Math.floor(s.t * 3) % 2 === 0) {
    c.fillStyle = COLOR.R;
    c.fillRect(0, 0, ANCHO, 2);
    c.fillRect(0, ALTO - 2, ANCHO, 2);
    c.fillRect(0, 0, 2, ALTO);
    c.fillRect(ANCHO - 2, 0, 2, ALTO);
  }
  if (s.destello > 0) {
    c.fillStyle = COLOR.W;
    c.fillRect(0, 0, ANCHO, 3);
    c.fillRect(0, ALTO - 3, ANCHO, 3);
    c.fillRect(0, 0, 3, ALTO);
    c.fillRect(ANCHO - 3, 0, 3, ALTO);
  }
  c.restore();
}

function dibujarMemoria(c: CanvasRenderingContext2D, s: Estado) {
  const m = s.m;
  const n = m.sec.length;
  const ancho = n * 10 + 6;
  const gx = Math.round(ANCHO / 2 - ancho / 2);
  c.fillStyle = COLOR.N;
  c.fillRect(gx - 2, 108, ancho + 4, 16);
  c.fillStyle = COLOR.W;
  c.fillRect(gx, 110, ancho, 12);
  for (let k = 0; k < n; k++) {
    const hecha = m.sub === 'repite' ? k < m.idx : m.sub === 'ok';
    const cantada = m.sub === 'canta' && k < m.idx;
    c.fillStyle = hecha ? SABORES[m.sec[k]].relleno : cantada ? COLOR.C : COLOR.B;
    c.fillRect(gx + 5 + k * 10, 113, 6, 6);
  }
  c.font = '9px "Pixelify Sans", monospace';
  c.textAlign = 'center';
  c.fillStyle = COLOR.E;
  c.fillText(`Secuencia ${m.ronda}/${m.total}`, ANCHO / 2, 136);
  if (m.sub === 'repite') {
    const quedan = Math.max(0, 1 - (s.t - m.ultimoToque) / PACIENCIA);
    c.fillStyle = COLOR.N;
    c.fillRect(19, 232, 282, 6);
    c.fillStyle = quedan < 0.3 && Math.floor(s.t * 8) % 2 ? COLOR.R : COLOR.Y;
    c.fillRect(20, 233, Math.round(280 * quedan), 4);
  }
}

function dibujarArmado(c: CanvasRenderingContext2D, s: Estado) {
  const a = s.a;
  const { x, y, w, h } = MESA;
  const cx = x + w / 2;
  const cy = y + h / 2;
  // cartel: los rellenos que pide este maki, en orden
  const px = ANCHO / 2 - ((a.receta.length - 1) * 30) / 2;
  c.fillStyle = COLOR.N;
  c.fillRect(Math.round(px) - 19, 77, a.receta.length * 30 + 8, 24);
  c.fillStyle = COLOR.M;
  c.fillRect(Math.round(px) - 17, 79, a.receta.length * 30 + 4, 20);
  a.receta.forEach((sab, k) => {
    miniMaki(c, Math.round(px + k * 30), 89, sab, k < a.puestos, 8);
    if (a.paso === 'relleno' && k === a.puestos) {
      c.fillStyle = Math.floor(s.t * 8) % 2 ? COLOR.Y : COLOR.W;
      c.fillRect(Math.round(px + k * 30) - 5, 98, 10, 2);
    }
  });
  // esterilla de bambú
  c.fillStyle = COLOR.N;
  c.fillRect(x - 3, y - 3, w + 6, h + 6);
  c.fillStyle = COLOR.K;
  c.fillRect(x, y, w, h);
  c.fillStyle = COLOR.M;
  for (let i = 0; i < w; i += 8) c.fillRect(x + i, y, 2, h);
  if (a.paso !== 'enrollar' && a.paso !== 'hecho') {
    // hoja de alga con brillo y el arroz que se va extendiendo
    c.fillStyle = COLOR.N;
    c.fillRect(x + 8, y + 4, w - 16, h - 8);
    c.fillStyle = COLOR.A;
    c.fillRect(x + 10, y + 6, w - 20, 3);
    const ancho = Math.round(((w - 20) * a.arroz) / TOQUES_ARROZ);
    c.fillStyle = COLOR.W;
    c.fillRect(x + 10, y + 9, ancho, h - 16);
    c.fillStyle = COLOR.E;
    for (let k = 0; k < ancho; k += 6) c.fillRect(x + 12 + k, y + 12 + ((k * 7) % (h - 22)), 2, 2);
    // rellenos puestos, en tiras
    a.receta.slice(0, a.puestos).forEach((sab, k) => {
      c.fillStyle = SABORES[sab].sombra;
      c.fillRect(x + 14, y + 12 + k * 10, w - 28, 8);
      c.fillStyle = SABORES[sab].relleno;
      c.fillRect(x + 14, y + 13 + k * 10, w - 28, 5);
    });
  } else {
    // el rollo crece mientras la hoja se acaba
    const q = a.paso === 'hecho' ? 1 : a.roll / TOQUES_ROLLO;
    const hoja = Math.round((w - 16) * (1 - q));
    if (hoja > 0) {
      c.fillStyle = COLOR.N;
      c.fillRect(x + w - 8 - hoja, y + 4, hoja, h - 8);
      c.fillStyle = COLOR.W;
      c.fillRect(x + w - 6 - hoja, y + 9, Math.max(0, hoja - 4), h - 16);
    }
    const brinco = a.paso === 'hecho' ? -Math.round(Math.sin(Math.min(1, a.resT / 0.5) * Math.PI) * 8) : 0;
    const giro = a.lado === 0 ? -1 : 1;
    c.save();
    c.translate(cx, cy + brinco);
    c.rotate(a.paso === 'hecho' ? 0 : giro * 0.12 * Math.max(0, 1 - (s.t - a.ult) * 5));
    miniMaki(c, 0, 0, a.receta[0], false, 7 + Math.round(q * 11));
    c.restore();
    // flechas: la que toca se enciende
    if (a.paso === 'enrollar') {
      for (const lado of [0, 1]) {
        const toca = a.roll === 0 || lado !== a.lado;
        const ax = lado === 0 ? 62 : ANCHO - 62;
        const d = lado === 0 ? -1 : 1;
        c.fillStyle = COLOR.N;
        c.fillRect(ax - 14, cy - 14, 28, 28);
        c.fillStyle = toca ? (Math.floor(s.t * 6) % 2 ? COLOR.Y : COLOR.W) : COLOR.B;
        c.fillRect(ax - 12, cy - 12, 24, 24);
        c.fillStyle = COLOR.N;
        for (let dy = -4; dy <= 4; dy++) {
          const fin = Math.round(6 - Math.abs(dy) * 1.5);
          c.fillRect(d > 0 ? ax - 4 : ax - fin, cy + dy, fin + 4, 1);
        }
      }
    }
  }
  // reloj de este maki
  if (a.paso !== 'hecho') {
    const q = Math.max(0, a.reloj / TIEMPO_MAKI);
    c.fillStyle = COLOR.N;
    c.fillRect(19, 232, 282, 6);
    c.fillStyle = q < 0.3 && Math.floor(s.t * 8) % 2 ? COLOR.R : COLOR.Y;
    c.fillRect(20, 233, Math.round(280 * q), 4);
    const pista = a.paso === 'arroz' ? `Extiende el arroz: toca o espacio (${a.arroz}/${TOQUES_ARROZ})` : a.paso === 'relleno' ? 'Toca el relleno que sigue en el cartel' : 'Alterna izquierda y derecha, con ritmo';
    textoCentrado(c, pista, ANCHO / 2, 229, COLOR.E, 10);
  } else textoCentrado(c, '¡Bien enrollado!', ANCHO / 2, 229, COLOR.Y, 11);
}

/** La sala del jefe: muro de piedra, antorchas que parpadean y suelo de losas. */
function dibujarSala(c: CanvasRenderingContext2D, s: Estado) {
  c.fillStyle = COLOR.N;
  c.fillRect(-8, -8, ANCHO + 16, ALTO + 16);
  // muro de ladrillos
  for (let fila = 0; fila < 12; fila++) {
    const y = 6 + fila * 11;
    for (let x = (fila % 2) * -12 - 8; x < ANCHO + 8; x += 24) {
      c.fillStyle = (fila + Math.floor(x / 24)) % 5 === 0 ? COLOR.N : COLOR.A;
      c.fillRect(x + 1, y, 22, 9);
    }
  }
  // suelo de losas con perspectiva
  c.fillStyle = COLOR.N;
  c.fillRect(-8, 144, ANCHO + 16, ALTO);
  for (let y = 146; y < ALTO; y += 20) {
    for (let x = -8; x < ANCHO + 16; x += 40) {
      c.fillStyle = COLOR.A;
      c.fillRect(x + (Math.floor(y / 20) % 2) * 20, y, 38, 17);
    }
  }
  // antorchas
  for (const tx of [16, ANCHO - 16]) {
    const f = Math.floor(s.t * 10) % 3;
    c.save();
    c.globalAlpha = 0.1;
    c.fillStyle = COLOR.Y;
    c.fillRect(tx - 44, 40, 88, 100);
    c.fillRect(tx - 30, 52, 60, 76);
    c.restore();
    c.fillStyle = COLOR.N;
    c.fillRect(tx - 3, 78, 6, 44);
    c.fillStyle = COLOR.M;
    c.fillRect(tx - 2, 80, 4, 40);
    c.fillStyle = COLOR.K;
    c.fillRect(tx - 5, 74, 10, 8);
    c.fillStyle = COLOR.N;
    c.fillRect(tx - 7, 58 - f, 14, 18);
    c.fillStyle = COLOR.R;
    c.fillRect(tx - 5, 60 - f, 10, 14);
    c.fillRect(tx - 2, 54 - f * 2, 4, 8);
    c.fillStyle = COLOR.Y;
    c.fillRect(tx - 3, 64 - f, 6, 9);
    c.fillStyle = COLOR.W;
    c.fillRect(tx - 1, 68 - f, 2, 4);
  }
  // en el turno del caballero la sala se tiñe de rojo, a bandas
  if (s.j.sub === 'fuego') {
    c.save();
    c.globalAlpha = 0.08 + 0.04 * Math.sin(s.t * 8);
    c.fillStyle = COLOR.R;
    c.fillRect(0, 0, ANCHO, ALTO);
    c.restore();
  }
}

function textoCentrado(c: CanvasRenderingContext2D, texto: string, x: number, y: number, color: string, px = 11) {
  c.font = `${px}px "Pixelify Sans", monospace`;
  c.textAlign = 'center';
  c.fillStyle = COLOR.N;
  c.fillText(texto, x + 1, y + 1);
  c.fillStyle = color;
  c.fillText(texto, x, y);
}

/** Una bola de fuego pixelada que cae, con llama que parpadea. */
function bolaFuego(c: CanvasRenderingContext2D, x: number, y: number, t: number) {
  const k = Math.floor(t * 12) % 2;
  c.fillStyle = COLOR.N;
  c.fillRect(x - 9, y - 9, 18, 18);
  c.fillStyle = COLOR.R;
  c.fillRect(x - 7, y - 7, 14, 14);
  c.fillRect(x - 3, y - 15 - k * 2, 6, 8);
  c.fillStyle = COLOR.Y;
  c.fillRect(x - 5, y - 5, 10, 10);
  c.fillRect(x - 2, y - 12 - k * 2, 4, 6);
  c.fillStyle = COLOR.W;
  c.fillRect(x - 2, y - 2, 4, 4);
}

function dibujarJefe(c: CanvasRenderingContext2D, s: Estado) {
  const j = s.j;
  if (j.sub === 'pedido') {
    const n = j.receta.length;
    const x0 = ANCHO / 2 - ((n - 1) * 24) / 2;
    c.fillStyle = COLOR.N;
    c.fillRect(Math.round(x0) - 14, 104, n * 24 + 4, 20);
    c.fillStyle = COLOR.M;
    c.fillRect(Math.round(x0) - 12, 106, n * 24, 16);
    for (let i = 0; i < n; i++) {
      const cx = Math.round(x0 + i * 24);
      miniMaki(c, cx, 114, j.receta[i], i < j.idx);
      if (i === j.idx) {
        c.fillStyle = Math.floor(s.t * 8) % 2 ? COLOR.Y : COLOR.W;
        c.fillRect(cx - 4, 126, 8, 3);
      }
    }
    textoCentrado(c, 'Repite el pedido con los platos', ANCHO / 2, 142, COLOR.E, 10);
  } else if (j.sub === 'lanza' || j.sub === 'vuelo') {
    // el maki en la mano, listo para tirarlo
    const cx = ANCHO / 2;
    const l = j.lanzado;
    if (l && j.sub === 'vuelo' && j.res === null) {
      const p = Math.min(1, j.subT / VUELO);
      const q = posMaki(l.dest, p);
      c.save();
      c.translate(Math.round(q.x), Math.round(q.y));
      c.rotate(p * Math.PI * 4);
      miniMaki(c, 0, 0, j.receta[0], false, 10 - Math.round(p * 3));
      c.restore();
    } else if (!l) {
      const flota = Math.round(Math.sin(s.t * 5) * 2);
      c.fillStyle = Math.floor(s.t * 6) % 2 ? COLOR.Y : COLOR.W;
      for (const [dx, dy] of [[-18, -6], [18, -10], [0, -20]]) c.fillRect(cx + dx, 200 + dy + flota, 2, 2);
      miniMaki(c, cx, 200 + flota, j.receta[0], false, 10);
    }
    // mira: línea punteada y retícula a la altura del caballero
    const mx = Math.round(l ? l.dest : j.mira);
    if (j.sub === 'lanza' || (l && j.res === null)) {
      c.fillStyle = COLOR.Y;
      for (let y = 112; y < 190; y += 8) c.fillRect(mx - 1, y, 2, 4);
      const lat = Math.floor(s.t * 6) % 2 ? 0 : 1;
      c.fillStyle = COLOR.N;
      c.fillRect(mx - 12 - lat, 56 - lat, 24 + lat * 2, 24 + lat * 2);
      c.fillStyle = COLOR.Y;
      c.fillRect(mx - 10 - lat, 58 - lat, 20 + lat * 2, 2);
      c.fillRect(mx - 10 - lat, 76 + lat, 20 + lat * 2, 2);
      c.fillRect(mx - 10 - lat, 58 - lat, 2, 20 + lat * 2);
      c.fillRect(mx + 8 + lat, 58 - lat, 2, 20 + lat * 2);
      c.fillStyle = COLOR.N;
      c.fillRect(mx - 8, 62, 16, 12);
      c.fillStyle = COLOR.R;
      c.fillRect(mx - 1, 64, 2, 8);
      c.fillRect(mx - 4, 67, 8, 2);
    }
    c.fillStyle = COLOR.N;
    c.fillRect(cx - 30, 214, 60, 4);
    if (j.sub === 'lanza') {
      const q = Math.max(0, 1 - j.subT / LIMITE_LANZA);
      c.fillStyle = COLOR.N;
      c.fillRect(19, 232, 282, 6);
      c.fillStyle = q < 0.3 && Math.floor(s.t * 8) % 2 ? COLOR.R : COLOR.Y;
      c.fillRect(20, 233, Math.round(280 * q), 4);
      textoCentrado(c, 'Apunta adelante de él: toca ahí, o ← → y espacio', ANCHO / 2, 226, COLOR.W, 10);
    } else if (j.res && j.nota) textoCentrado(c, j.nota.texto, ANCHO / 2, 150, j.nota.color, 18);
  } else if (j.sub === 'fuego') {
    for (let i = 0; i < 3; i++) {
      const x = CARRILES[i];
      // carril con rayitas, línea de peligro y tecla
      c.fillStyle = COLOR.B;
      for (let y = FUEGO.ini + 4; y < 205; y += 8) {
        c.fillRect(x - 26, y, 2, 4);
        c.fillRect(x + 24, y, 2, 4);
      }
      if (j.fuegos.some((f) => f.carril === i)) {
        c.save();
        c.globalAlpha = 0.14;
        c.fillStyle = COLOR.R;
        c.fillRect(x - 24, FUEGO.ini, 48, 102);
        c.restore();
      }
      c.fillStyle = COLOR.R;
      for (let dx = -26; dx < 26; dx += 8) c.fillRect(x + dx, FUEGO.suelo + 6, 4, 2);
      const lista = j.enfria[i] <= 0;
      c.fillStyle = COLOR.N;
      c.fillRect(x - 14, 212, 28, 22);
      c.fillStyle = j.escudo[i] > 0 ? COLOR.W : lista ? COLOR.C : COLOR.B;
      c.fillRect(x - 12, 214, 24, 18);
      c.font = '14px "Pixelify Sans", monospace';
      c.textAlign = 'center';
      c.fillStyle = COLOR.N;
      c.fillText('ASD'[i], x, 228);
      if (j.escudo[i] > 0) {
        // escudo activo
        c.fillStyle = COLOR.N;
        c.fillRect(x - 25, 170, 50, 12);
        c.fillRect(x - 19, 164, 38, 8);
        c.fillStyle = COLOR.C;
        c.fillRect(x - 23, 172, 46, 8);
        c.fillRect(x - 17, 166, 34, 6);
        c.fillStyle = COLOR.W;
        c.fillRect(x - 15, 168, 14, 2);
      }
    }
    for (const f of j.fuegos) bolaFuego(c, CARRILES[f.carril], Math.round(f.y), s.t);
  } else {
    // cae vencido: rayos que giran y estrellitas
    const cx = 38;
    c.save();
    c.globalAlpha = 0.18;
    c.fillStyle = COLOR.Y;
    c.translate(cx, 90);
    for (let k = 0; k < 8; k++) {
      c.save();
      c.rotate(s.t * 0.8 + (k * Math.PI) / 4);
      c.fillRect(10, -3, 90, 6);
      c.restore();
    }
    c.restore();
    c.fillStyle = Math.floor(s.t * 6) % 2 ? COLOR.Y : COLOR.W;
    for (const [dx, dy] of [[-22, -8], [22, -6], [0, -22]]) c.fillRect(cx + dx, 80 + dy, 3, 3);
  }
}
