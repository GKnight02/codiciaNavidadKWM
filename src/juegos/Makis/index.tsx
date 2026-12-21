import { useCallback, useEffect, useRef, useState } from 'react';
import { COLOR, Marcador, pintar, Portada, puntoEnLienzo, textoDerrota, useBucle, usePartida, estilosConsola as e } from '../consola';
import { avanzar, CONFETI, lanzar, pintarParticulas, rnd, type Particula } from '../particulas';
import { tocar, type NombreSonido } from '../../hooks/useSonido';
import type { PropsJuego } from '../../tipos';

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
const NOMBRES_ETAPA = ['Memoria', 'Pedidos al vuelo', 'Enrollar a tiempo', 'Hora pico', 'Jefe: el caballero'];
/** Pelea final: makis que hay que acertarle al caballero para vencerlo. */
const GOLPES = 5;
/** Carriles de las bolas de fuego (teclas A, S, D) y alturas clave. */
const CARRILES = [70, 160, 250];
const FUEGO = { ini: 104, bloqueo: 150, suelo: 190 };
const LIMITE_LANZA = 7;
const VUELO = 0.2;
const ACIERTO_LANZA = 34;
const VIDAS = 3;
const ETAPAS = 5;
/** Segundos sin tocar nada en la memoria antes de contar un error. */
const PACIENCIA = 6;
const CLIENTES = ['gata', 'perro', 'perro_claro', 'perro_oscuro'];
const SLOT = { y: 102, w: 98, h: 44, x0: 6, paso: 104 };
/** Cuadro grande del único cliente de la etapa 2. */
const TICKET = { x: 50, y: 102, w: 220, h: 44 };
const BARRA = { x: 40, y: 118, w: 240, h: 14 };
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
type Evento = { k: 'ing'; i: number } | { k: 'cliente'; i: number } | { k: 'caballero' } | { k: 'accion' } | { k: 'carril'; i: number };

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
  r: { n: number; total: number; pos: number; ts: number; zc: number; hw: number; periodo: number; limite: number; resT: number; res: null | 'ok' | 'mal'; asco: number };
  // etapa 5: pelea contra el caballero
  j: Jefe;
  /** Congelado breve al impactar (da peso al golpe). */
  congela: number;
  textos: Flotante[];
  ondas: Onda[];
};

type Flotante = { x: number; y: number; t: number; txt: string; color: string };
type Onda = { x: number; y: number; t: number; max: number; color: string };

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
  kx: number;
  lanzado: { dest: number } | null;
  res: null | 'ok' | 'mal';
  fuegos: Bola[];
  faltan: number;
  sigue: number;
  pausa: number;
  escudo: number[];
  enfria: number[];
};

function recetaJefe(golpes: number): number[] {
  const largo = golpes >= 4 ? 5 : golpes >= 2 ? 4 : 3;
  return Array.from({ length: largo }, () => Math.floor(Math.random() * 4));
}

function nuevoJefe(): Jefe {
  return { sub: 'pedido', receta: recetaJefe(0), idx: 0, subT: 0, golpes: 0, ronda: 0, mov: 0, kx: 38, lanzado: null, res: null, fuegos: [], faltan: 0, sigue: 0, pausa: 0, escudo: [0, 0, 0], enfria: [0, 0, 0] };
}

const omega = (j: Jefe) => 1.4 + 0.22 * j.golpes;

/** El caballero se pasea de lado a lado; cada golpe lo vuelve más rápido. */
function paseo(j: Jefe) {
  return 160 + 105 * Math.sin(j.mov * omega(j) - Math.PI / 2);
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
    r: { n: 0, total: 5, pos: 0, ts: 0, zc: 0.5, hw: 0.13, periodo: 1.2, limite: 6, resT: 0, res: null, asco: 0 },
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

function iniciarRollo(s: Estado, total: number, hw: number, periodo: number) {
  s.r = { n: 0, total, pos: 0, ts: 0, zc: 0.3 + Math.random() * 0.4, hw, periodo, limite: 6, resT: 0, res: null, asco: 0 };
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
  if (etapa === 1) s.m = { ...s.m, ronda: 1, sec: Array.from({ length: 2 }, () => Math.floor(Math.random() * 4)), idx: 0, sigue: 0, sub: 'espera', subT: 0 };
  if (etapa === 2) {
    s.total = 5;
    s.proxLlegada = 0.5;
  }
  if (etapa === 3) iniciarRollo(s, 5, 0.13, 1.25);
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
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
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
      <canvas
        ref={lienzo}
        width={ANCHO * ESC}
        height={ALTO * ESC}
        className={e.lienzo}
        onPointerDown={(ev) => {
          ev.preventDefault();
          const s = est.current;
          if (!lienzo.current || !s) return;
          const bruto = puntoEnLienzo(lienzo.current, ev);
          const p = { x: bruto.x / ESC, y: bruto.y / ESC };
          if (s.fase === 'intro' || s.etapa === 3 || (s.etapa === 5 && s.j.sub === 'lanza')) return evento({ k: 'accion' });
          if (s.etapa === 5 && s.j.sub === 'fuego') return evento({ k: 'carril', i: p.x < ANCHO / 3 ? 0 : p.x < (ANCHO * 2) / 3 ? 1 : 2 });
          if (s.etapa === 5 && s.j.sub !== 'pedido') return;
          if (dentro(p, CABALLERO_ZONA)) return evento({ k: 'caballero' });
          if (s.etapa === 4 && p.y >= SLOT.y - 4 && p.y <= SLOT.y + SLOT.h + 4)
            for (let i = 0; i < 3; i++) if (p.x >= SLOT.x0 + i * SLOT.paso - 4 && p.x <= SLOT.x0 + i * SLOT.paso + SLOT.w + 4) return evento({ k: 'cliente', i });
          if (p.y >= PLATO.y - 10) for (let i = 0; i < 4; i++) if (p.x >= platoX(i) - 6 && p.x <= platoX(i) + PLATO.w + 6) evento({ k: 'ing', i });
        }}
        aria-label="Cocina de makis: toca los platos, al caballero o la barra según la etapa"
      />
      <p className={e.ayudita}>Toca los platos o las teclas 1 2 3 4. Espacio regaña al caballero, frena la barra o lanza el maki.</p>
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
  ['Mira y escucha: el caballero canta los makis uno por uno.', 'Cuando termine, repite la secuencia tocando los platos en el mismo orden.', 'Cada secuencia trae un maki más. Cada error cuesta una vida.'],
  ['Llega un cliente con su pedido: lo ves a color en el cuadro.', 'Toca los platos de lo que pide antes de que se acabe su paciencia.', 'Un plato que no pidió le quita paciencia. Si se va, pierdes una vida.'],
  ['Una barra va y viene sin parar.', 'Toca la pantalla (o espacio) cuando la línea blanca esté dentro de lo verde.', 'Si te sales de lo verde o tardas, se deshace el maki y pierdes una vida.'],
  ['Hay 3 mesas a la vez: toca una (o 1, 2, 3) para elegirla.', 'Toca los platos que pide la mesa elegida. Atiende primero a la que tenga menos paciencia.', 'Si el caballero levanta la mano, tócalo antes de que barra el pedido.'],
  [
    'El caballero pide una secuencia de makis: tócala en orden con los platos (o A S D F).',
    'Luego se pasea de lado a lado: toca o usa espacio para lanzarle el maki. 5 makis y cae.',
    'Después responde con bolas de fuego: A, S y D (o tocar el carril) levantan un escudo. Cada bola que cae es una vida.',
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
    if (s.etapa === 3) soltarRollo(s);
    else if (s.etapa === 5) lanzarMaki(s);
    return;
  }
  if (ev.k === 'carril') {
    escudar(s, ev.i);
    return;
  }
  const i = ev.i;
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

/** Tira el maki hacia donde está el caballero justo ahora; llega un instante después, y si se movió, falla. */
function lanzarMaki(s: Estado) {
  const j = s.j;
  if (j.sub !== 'lanza') return;
  j.lanzado = { dest: j.kx };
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

function soltarRollo(s: Estado) {
  const r = s.r;
  if (r.res || s.fase !== 'juega') return;
  if (Math.abs(r.pos - r.zc) <= r.hw) {
    r.res = 'ok';
    r.resT = 0;
    r.n++;
    r.asco++;
    tocar('premio');
    lanzar(s.partículas, 160, 190, 16, [COLOR.W, COLOR.Y, COLOR.R], { v: 90, arriba: 60, g: 220, vida: 0.8 });
    if (s.etapa === 3) {
      decir(s, frase(s.frases.asco, POR_DEFECTO.asco));
      poner(s, 'caballero_niega_centro', 1);
    }
  } else {
    r.res = 'mal';
    r.resT = 0;
    perderVida(s, 160, 120);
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
  else if (s.etapa === 3) etapaRollo(s, dt);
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
      m.sec.push(Math.floor(Math.random() * 4));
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
      const pac = (hora ? 10.5 : 8.4) * (1 - (hora ? 0.02 : 0.03) * s.llegados);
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

function etapaRollo(s: Estado, dt: number) {
  const r = s.r;
  r.ts += dt;
  if (r.res) {
    r.resT += dt;
    if (r.resT > 0.8 && !s.fin) {
      if (r.res === 'ok' && r.n >= r.total) {
        if (s.etapa === 3) terminarEtapa(s);
        return;
      }
      r.res = null;
      r.ts = 0;
      r.limite = 6;
      r.zc = 0.28 + Math.random() * 0.44;
      r.hw = Math.max(0.05, 0.13 - r.n * 0.012);
      r.periodo = Math.max(0.8, 1.25 - r.n * 0.1);
    }
    return;
  }
  r.pos = 0.5 + 0.5 * Math.sin((r.ts / r.periodo) * Math.PI * 2 - Math.PI / 2);
  r.limite -= dt;
  if (r.limite <= 0) {
    r.res = 'mal';
    r.resT = 0;
    perderVida(s, 160, 120);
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
    // si se les pasa el tiempo, el maki se cae solo (sin quitar vida)
    if (j.subT > LIMITE_LANZA) {
      j.res = 'mal';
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
      j.sigue = Math.max(0.5, 0.95 - 0.05 * j.ronda);
      lanzar(s.partículas, CARRILES[carril], FUEGO.ini, 8, [COLOR.R, COLOR.Y], { v: 50, g: -20, vida: 0.4, tam: 2 });
      onda(s, CARRILES[carril], FUEGO.ini, COLOR.O, 0.35);
    }
    const vel = 120 + 10 * j.ronda;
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
  if (Math.abs(j.kx - dest) <= ACIERTO_LANZA) {
    j.res = 'ok';
    j.golpes++;
    s.temblor = 0.3;
    s.destello = 0.12;
    s.congela = 0.09;
    tocar('golpe');
    lanzar(s.partículas, j.kx, 66, 34, [COLOR.R, COLOR.Y, COLOR.W, COLOR.E], { v: 150, arriba: 40, g: 200, vida: 0.9 });
    onda(s, j.kx, 66, COLOR.W, 0.45);
    onda(s, j.kx, 66, COLOR.Y, 0.6);
    texto(s, j.kx, 40, j.golpes >= GOLPES ? '¡K.O.!' : '¡GOLPE!', COLOR.Y);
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
    tocar('error');
    const d = j.lanzado?.dest ?? j.kx;
    lanzar(s.partículas, d, 70, 12, [COLOR.W, COLOR.C, COLOR.E], { v: 80, g: 160, vida: 0.5 });
    texto(s, d, 52, '¡FALLÓ!', COLOR.E);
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

/**
 * Maki chiquito: alga, arroz y relleno. `lleno` = ya está en la bandeja (se ve apagado con una
 * palomita); si no, se ve a todo color para que se lea qué hay que poner. `m` es la mitad del lado.
 */
function miniMaki(c: CanvasRenderingContext2D, cx: number, cy: number, i: number, lleno = false, m = 7) {
  const d = Math.round(m * 0.5);
  c.fillStyle = COLOR.N;
  c.fillRect(cx - m, cy - m, m * 2, m * 2);
  c.fillStyle = lleno ? COLOR.B : COLOR.W;
  c.fillRect(cx - m + 2, cy - m + 2, m * 2 - 4, m * 2 - 4);
  c.fillStyle = COLOR.N;
  c.fillRect(cx - d - 1, cy - d - 1, d * 2 + 2, d * 2 + 2);
  c.fillStyle = lleno ? COLOR.C : SABORES[i].relleno;
  c.fillRect(cx - d, cy - d, d * 2, d * 2);
  if (!lleno) {
    c.fillStyle = SABORES[i].sombra;
    c.fillRect(cx - d, cy + d - 2, d * 2, 2);
    c.fillStyle = COLOR.W;
    c.fillRect(cx - d, cy - d, 2, 2);
  } else {
    // palomita: ya está puesto
    c.fillStyle = COLOR.Y;
    c.fillRect(cx - 4, cy, 2, 2);
    c.fillRect(cx - 2, cy + 2, 2, 2);
    c.fillRect(cx, cy, 2, 2);
    c.fillRect(cx + 2, cy - 2, 2, 2);
    c.fillRect(cx + 4, cy - 4, 2, 2);
  }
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
  c.fillStyle = COLOR.N;
  c.fillRect(cx - 14, cy - 12, 28, 24);
  c.fillRect(cx - 11, cy - 15, 22, 30);
  c.fillRect(cx - 13, cy - 13, 26, 26);
  c.fillStyle = COLOR.W;
  c.fillRect(cx - 11, cy - 9, 22, 18);
  c.fillRect(cx - 9, cy - 11, 18, 22);
  c.fillRect(cx - 10, cy - 10, 20, 20);
  c.fillStyle = sab.relleno;
  c.fillRect(cx - 5, cy - 5, 10, 10);
  c.fillRect(cx - 3, cy - 7, 6, 14);
  c.fillRect(cx - 7, cy - 3, 14, 6);
  c.fillStyle = sab.sombra;
  c.fillRect(cx - 3, cy + 2, 6, 3);
  c.fillStyle = COLOR.W;
  c.fillRect(cx - 3, cy - 5, 3, 2);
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
    const dir = Math.sign(Math.cos(jefe.mov * omega(jefe) - Math.PI / 2)) || 1;
    c.fillStyle = COLOR.C;
    for (let k = 0; k < 4; k++) c.fillRect(Math.round(kx - dir * (30 + k * 7 + ((s.t * 90) % 6))), 44 + k * 14, 10 - k * 2, 2);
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
    for (let i = 0; i < s.r.total; i++) {
      c.fillStyle = i < s.r.asco ? COLOR.H : COLOR.B;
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
      c.fillRect(126 + i * 20, 5, 16, 10);
      if (viva) {
        c.fillStyle = COLOR.P;
        c.fillRect(128 + i * 20, 7, 4, 2);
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
    } else if (s.etapa === 3) dibujarRollo(c, s);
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
  if (s.etapa !== 3 && !(s.etapa === 5 && s.j.sub !== 'pedido')) for (let i = 0; i < 4; i++) plato(c, i, s);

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
  if (s.fase === 'intro') panelIndicaciones(c, s);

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

function dibujarRollo(c: CanvasRenderingContext2D, s: Estado) {
  const r = s.r;
  // barra con franja verde y marcador
  c.fillStyle = COLOR.N;
  c.fillRect(BARRA.x - 2, BARRA.y - 2, BARRA.w + 4, BARRA.h + 4);
  c.fillStyle = COLOR.B;
  c.fillRect(BARRA.x, BARRA.y, BARRA.w, BARRA.h);
  const zx = BARRA.x + (r.zc - r.hw) * BARRA.w;
  c.fillStyle = COLOR.H;
  c.fillRect(Math.round(zx), BARRA.y, Math.round(r.hw * 2 * BARRA.w), BARRA.h);
  c.fillStyle = COLOR.Y;
  c.fillRect(Math.round(zx), BARRA.y, 2, BARRA.h);
  c.fillRect(Math.round(zx + r.hw * 2 * BARRA.w) - 2, BARRA.y, 2, BARRA.h);
  const mx = Math.round(BARRA.x + r.pos * BARRA.w);
  const dentroZ = Math.abs(r.pos - r.zc) <= r.hw;
  c.fillStyle = r.res === 'mal' ? COLOR.R : dentroZ ? COLOR.Y : COLOR.W;
  c.fillRect(mx - 2, BARRA.y - 6, 4, BARRA.h + 12);
  c.fillRect(mx - 5, BARRA.y - 8, 10, 3);
  // tiempo
  c.fillStyle = COLOR.N;
  c.fillRect(BARRA.x - 2, BARRA.y + BARRA.h + 6, BARRA.w + 4, 6);
  const q = Math.max(0, r.limite / 6);
  c.fillStyle = q < 0.3 && Math.floor(s.t * 8) % 2 ? COLOR.R : COLOR.Y;
  c.fillRect(BARRA.x, BARRA.y + BARRA.h + 7, Math.round(BARRA.w * q), 4);
  // makis hechos y el que se está enrollando
  const total = r.total;
  const x0 = ANCHO / 2 - ((total - 1) * 34) / 2;
  for (let i = 0; i < total; i++) {
    const hecho = i < r.n;
    const cx = Math.round(x0 + i * 34);
    const cy = 176 + (i === r.n - 1 && r.res === 'ok' ? -Math.round(Math.sin(Math.min(1, r.resT / 0.5) * Math.PI) * 8) : 0);
    miniMaki(c, cx, cy, i % 4, hecho, 10);
    if (!hecho && i === r.n) {
      c.fillStyle = Math.floor(s.t * 4) % 2 ? COLOR.Y : COLOR.W;
      c.fillRect(cx - 10, cy + 14, 20, 2);
    }
  }
  c.font = '12px "Pixelify Sans", monospace';
  c.textAlign = 'center';
  c.fillStyle = r.res === 'mal' ? COLOR.R : COLOR.E;
  c.fillText(r.res === 'mal' ? '¡Se deshizo!' : r.res === 'ok' ? '¡Bien enrollado!' : 'Suelta en lo verde: toca o usa espacio', ANCHO / 2, 214);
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
    c.fillStyle = COLOR.N;
    c.fillRect(cx - 30, 214, 60, 4);
    if (j.sub === 'lanza') {
      const q = Math.max(0, 1 - j.subT / LIMITE_LANZA);
      c.fillStyle = COLOR.N;
      c.fillRect(19, 232, 282, 6);
      c.fillStyle = q < 0.3 && Math.floor(s.t * 8) % 2 ? COLOR.R : COLOR.Y;
      c.fillRect(20, 233, Math.round(280 * q), 4);
      textoCentrado(c, '¡Lánzalo! Toca o usa espacio', ANCHO / 2, 226, COLOR.W, 11);
    } else if (j.res) textoCentrado(c, j.res === 'ok' ? '¡Le diste!' : '¡Falló!', ANCHO / 2, 150, j.res === 'ok' ? COLOR.Y : COLOR.R, 18);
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

function panelIndicaciones(c: CanvasRenderingContext2D, s: Estado) {
  const x = 12;
  const y = 100;
  const w = ANCHO - 24;
  const h = 134;
  // entra con un saltito
  const k = Math.min(1, s.tf / 0.25);
  const dy = Math.round((1 - k) * 20);
  c.fillStyle = COLOR.N;
  c.fillRect(x - 3, y - 3 + dy, w + 6, h + 6);
  c.fillStyle = COLOR.Y;
  c.fillRect(x - 1, y - 1 + dy, w + 2, h + 2);
  c.fillStyle = COLOR.A;
  c.fillRect(x + 1, y + 1 + dy, w - 2, h - 2);
  c.font = '14px "Pixelify Sans", monospace';
  c.textAlign = 'center';
  c.fillStyle = COLOR.N;
  c.fillText(`ETAPA ${s.etapa}: ${NOMBRES_ETAPA[s.etapa - 1].toUpperCase()}`, ANCHO / 2 + 1, y + 20 + dy);
  c.fillStyle = COLOR.Y;
  c.fillText(`ETAPA ${s.etapa}: ${NOMBRES_ETAPA[s.etapa - 1].toUpperCase()}`, ANCHO / 2, y + 19 + dy);
  c.font = '11px "Pixelify Sans", monospace';
  c.textAlign = 'left';
  let ty = y + 38 + dy;
  for (const punto of INSTRUCCIONES[s.etapa - 1]) {
    const ls = lineas(c, punto, w - 36);
    c.fillStyle = COLOR.Y;
    c.fillRect(x + 10, ty - 7, 4, 4);
    c.fillStyle = COLOR.E;
    for (const l of ls) {
      c.fillText(l, x + 22, ty);
      ty += 12;
    }
    ty += 4;
  }
  if (s.tf > 0.8 && Math.floor(s.t * 2.5) % 2) {
    c.font = '12px "Pixelify Sans", monospace';
    c.textAlign = 'center';
    c.fillStyle = COLOR.W;
    c.fillText('Toca para empezar', ANCHO / 2, y + h - 8 + dy);
  }
}

