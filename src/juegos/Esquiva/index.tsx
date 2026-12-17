import { useCallback, useEffect, useRef, useState } from 'react';
import { aleatorio } from '../azar';
import { COLOR, Marcador, pintar, Portada, puntoEnLienzo, textoDerrota, useBucle, usePartida, estilosConsola as e } from '../consola';
import { avanzar, CONFETI, lanzar, pintarParticulas, rnd, type Particula } from '../particulas';
import { tocar } from '../../hooks/useSonido';
import type { PropsJuego } from '../../tipos';

type Config = { enunciado: string; duracion_seg: number; tragos?: number };

const ANCHO = 320;
const ALTO = 240;
const SUELO = 210;
const MARGEN = 18;
const VEL_MAX = 190;

type Lata = { x: number; y: number; vy: number; g: number; dur: number; t: number; giro: number; viva: boolean };
type Charco = { x: number; vida: number };
type Estado = {
  t: number;
  x: number;
  vx: number;
  objetivo: number | null;
  mira: -1 | 0 | 1;
  cara: 1 | -1;
  tragos: number;
  inmune: number;
  latas: Lata[];
  charcos: Charco[];
  proxima: number;
  oleadas: number;
  caballero: { x: number; destino: number; lanza: number };
  agua: { x: number; y: number; vida: number } | null;
  proximaAgua: number;
  partículas: Particula[];
  temblor: number;
  fin: null | 'borracha' | 'ganada';
  cierre: number;
  rotulo: { texto: string; t: number } | null;
  duracion: number;
  maxTragos: number;
};

/**
 * «Ni una Mike's»: el caballero oscuro lanza latas de mango desde arriba. Una sombra avisa dónde van a
 * caer; si te pegan es un trago. Con tres tragos quedas fuera. Aguanta `duracion_seg` segundos.
 * Un vaso de agua (cada tanto) te quita un trago.
 */
export default function Esquiva({ config, iniciarPartida, enviarPuntaje }: PropsJuego<Config>) {
  const duracion = config.duracion_seg;
  const maxTragos = config.tragos ?? 3;
  const { partida, empezar, pidiendo, error } = usePartida(iniciarPartida);
  const [jugando, setJugando] = useState(false);
  const [hud, setHud] = useState({ t: 0, tragos: 0, agua: false });
  const [anterior, setAnterior] = useState<{ titulo: string; detalle?: string } | null>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const est = useRef<Estado | null>(null);
  const azar = useRef<() => number>(Math.random);
  const teclas = useRef({ izq: false, der: false });

  const comenzar = useCallback(async () => {
    const p = await empezar();
    if (!p) return;
    azar.current = aleatorio(p.semilla);
    teclas.current = { izq: false, der: false };
    est.current = {
      t: 0, x: ANCHO / 2, vx: 0, objetivo: null, mira: 0, cara: 1, tragos: 0, inmune: 0,
      latas: [], charcos: [], proxima: 1.2, oleadas: 0,
      caballero: { x: ANCHO / 2, destino: ANCHO / 2, lanza: 0 },
      agua: null, proximaAgua: 14, partículas: [], temblor: 0, fin: null, cierre: 0, rotulo: null,
      duracion, maxTragos,
    };
    setHud({ t: 0, tragos: 0, agua: false });
    setJugando(true);
  }, [empezar, duracion, maxTragos]);

  const terminar = useCallback(
    async (s: Estado) => {
      if (!partida) return;
      const segundos = Math.floor(s.t);
      const r = await enviarPuntaje(s.fin === 'ganada' ? duracion : segundos, partida.id);
      setJugando(false);
      if (!r.correcto) setAnterior(textoDerrota(r, `Te tomaste ${maxTragos} Mike's. Aguantaste ${segundos} de ${duracion} segundos.`));
    },
    [partida, enviarPuntaje, duracion, maxTragos],
  );

  useEffect(() => {
    if (!jugando) return;
    const cambiar = (ev: KeyboardEvent, abajo: boolean) => {
      const k = ev.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') teclas.current.izq = abajo;
      else if (k === 'arrowright' || k === 'd') teclas.current.der = abajo;
      else return;
      ev.preventDefault();
      if (est.current) est.current.objetivo = null;
    };
    const dn = (ev: KeyboardEvent) => cambiar(ev, true);
    const up = (ev: KeyboardEvent) => cambiar(ev, false);
    window.addEventListener('keydown', dn);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', dn);
      window.removeEventListener('keyup', up);
    };
  }, [jugando]);

  useBucle((dt) => {
    const s = est.current;
    const c = lienzo.current?.getContext('2d');
    if (!s || !c) return;
    if (!s.fin) actualizar(s, dt, azar.current, teclas.current);
    s.partículas = avanzar(s.partículas, dt);
    s.temblor = Math.max(0, s.temblor - dt);
    dibujar(c, s);
    if (s.fin) {
      if (s.cierre === 0) {
        tocar(s.fin === 'ganada' ? 'exito' : 'trago');
        s.temblor = s.fin === 'ganada' ? 0 : 0.4;
        if (s.fin === 'ganada') for (let i = 0; i < 4; i++) lanzar(s.partículas, rnd(40, 280), rnd(60, 140), 14, CONFETI, { v: 90, arriba: 90, g: 120, vida: 1.5 });
      }
      s.cierre += dt;
      if (s.cierre > 1) {
        est.current = null;
        void terminar(s);
      }
      return;
    }
    if (s.t >= duracion) s.fin = 'ganada';
    setHud((h) => (Math.floor(h.t) === Math.floor(s.t) && h.tragos === s.tragos && h.agua === !!s.agua ? h : { t: s.t, tragos: s.tragos, agua: !!s.agua }));
  }, jugando);

  if (!jugando) {
    return (
      <section className={e.consola}>
        <Portada
          enunciado={config.enunciado}
          reglas={[
            'Flechas o A / D; en el celular, toca o arrastra el dedo.',
            'Cada sombra en el piso es una lata que va a caer.',
            `Con ${maxTragos} tragos, quedas fuera.`,
            'El vaso de agua te quita un trago.',
          ]}
          boton="Esquivar"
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
          Tragos <b>{hud.tragos}</b>/{maxTragos}
        </span>
        <span>{hud.agua ? '¡Agua!' : ' '}</span>
      </Marcador>
      <canvas
        ref={lienzo}
        width={ANCHO}
        height={ALTO}
        className={e.lienzo}
        onPointerDown={(ev) => {
          ev.preventDefault();
          if (est.current && lienzo.current) est.current.objetivo = puntoEnLienzo(lienzo.current, ev).x;
          lienzo.current?.setPointerCapture(ev.pointerId);
        }}
        onPointerMove={(ev) => {
          if (ev.buttons === 0 && ev.pointerType === 'mouse') return;
          if (est.current && lienzo.current) est.current.objetivo = puntoEnLienzo(lienzo.current, ev).x;
        }}
        aria-label="Patio: mueve a la michi a los lados para esquivar las latas"
      />
      <p className={e.ayudita}>Flechas, A / D o arrastra el dedo.</p>
    </section>
  );
}

function soltar(s: Estado, x: number, caida: number) {
  const yFin = SUELO - 14;
  const y0 = -20;
  s.latas.push({ x, y: y0, vy: 0, g: (2 * (yFin - y0)) / (caida * caida), dur: caida, t: 0, giro: rnd(-3, 3), viva: true });
}

function actualizar(s: Estado, dt: number, azar: () => number, teclas: { izq: boolean; der: boolean }) {
  s.t += dt;
  s.inmune = Math.max(0, s.inmune - dt);
  const prog = s.t / s.duracion;
  if (s.rotulo) {
    s.rotulo.t += dt;
    if (s.rotulo.t > 1.2) s.rotulo = null;
  }

  // --- la michi: aceleración e inercia (se desliza un poquito, se inclina al correr)
  let dir = 0;
  if (teclas.izq) dir -= 1;
  if (teclas.der) dir += 1;
  if (s.objetivo !== null && dir === 0) {
    const d = s.objetivo - s.x;
    dir = Math.abs(d) < 4 ? 0 : Math.sign(d);
  }
  const meta = dir * VEL_MAX;
  const acel = dir === 0 ? 1100 : Math.sign(meta) === Math.sign(s.vx) || s.vx === 0 ? 900 : 1500;
  s.vx += Math.max(-acel * dt, Math.min(acel * dt, meta - s.vx));
  s.x = Math.max(MARGEN, Math.min(ANCHO - MARGEN, s.x + s.vx * dt));
  if (s.x === MARGEN || s.x === ANCHO - MARGEN) s.vx = 0;
  if (Math.abs(s.vx) > 8) s.cara = s.vx > 0 ? 1 : -1;
  if (Math.abs(s.vx) > 60 && Math.random() < dt * 14) lanzar(s.partículas, s.x - s.cara * 8, SUELO - 2, 1, [COLOR.W, COLOR.C], { v: 14, arriba: 20, g: 40, vida: 0.4, tam: 2 });

  // --- el caballero se pasea por arriba y lanza latas
  const cab = s.caballero;
  cab.lanza = Math.max(0, cab.lanza - dt);
  const dx = cab.destino - cab.x;
  cab.x += Math.sign(dx) * Math.min(Math.abs(dx), 230 * dt);
  const ritmo = Math.max(0.42, 1.25 - prog * 0.8);
  const caida = Math.max(0.62, 0.95 - prog * 0.3);
  if (s.t >= s.proxima && Math.abs(dx) < 8) {
    // a veces apunta hacia donde está la michi, a veces a un lado
    const x = azar() < 0.45 ? s.x + (azar() - 0.5) * 50 : MARGEN + azar() * (ANCHO - MARGEN * 2);
    soltar(s, Math.max(MARGEN, Math.min(ANCHO - MARGEN, cab.x)), caida);
    cab.lanza = 0.25;
    tocar('tic');
    cab.destino = Math.max(MARGEN, Math.min(ANCHO - MARGEN, x));
    s.proxima = s.t + ritmo;
  } else if (s.t >= s.proxima + 0.5) {
    s.proxima = s.t + 0.05;
    cab.destino = MARGEN + azar() * (ANCHO - MARGEN * 2);
  }
  // oleadas: una hilera de latas con un hueco (a los 14 s y los 30 s, y una más al final)
  const horarios = [14, 28, 38];
  if (s.oleadas < horarios.length && s.t >= horarios[s.oleadas] && s.t < s.duracion - 1.5) {
    s.oleadas++;
    const hueco = MARGEN + 30 + azar() * (ANCHO - MARGEN * 2 - 60);
    for (let x = MARGEN + 6; x < ANCHO - MARGEN; x += 34) if (Math.abs(x - hueco) > 34) soltar(s, x, 1.15);
    s.rotulo = { texto: '¡LLUVIA!', t: 0 };
    s.proxima = Math.max(s.proxima, s.t + 1.6);
    tocar('combo');
  }

  // --- latas
  for (const l of s.latas) {
    if (!l.viva) continue;
    l.t += dt;
    l.vy += l.g * dt;
    l.y += l.vy * dt;
    const pegaX = Math.abs(l.x - s.x) < 17;
    const pegaY = l.y > SUELO - 46 && l.y < SUELO - 4;
    if (pegaX && pegaY && s.inmune <= 0) {
      l.viva = false;
      s.tragos++;
      s.inmune = 1.4;
      s.temblor = 0.3;
      s.rotulo = { texto: '¡TRAGO!', t: 0 };
      lanzar(s.partículas, l.x, l.y + 8, 26, [COLOR.Y, COLOR.O, COLOR.W], { v: 130, arriba: 40, g: 260, vida: 0.8 });
      tocar('trago');
      if (s.tragos >= s.maxTragos) s.fin = 'borracha';
    } else if (l.y >= SUELO - 14) {
      // revienta en el piso: charco de mango y gotitas
      l.viva = false;
      s.charcos.push({ x: l.x, vida: 2.2 });
      lanzar(s.partículas, l.x, SUELO - 4, 14, [COLOR.Y, COLOR.O, COLOR.W], { v: 80, arriba: 70, g: 300, vida: 0.6 });
      s.temblor = Math.max(s.temblor, 0.05);
    }
  }
  s.latas = s.latas.filter((l) => l.viva);
  for (const ch of s.charcos) ch.vida -= dt;
  s.charcos = s.charcos.filter((ch) => ch.vida > 0);

  // --- vaso de agua: aparece cada tanto si hay un trago encima
  if (s.agua) {
    s.agua.vida -= dt;
    s.agua.y = SUELO - 26 + Math.sin(s.t * 5) * 2;
    if (Math.abs(s.agua.x - s.x) < 18) {
      if (s.tragos > 0) s.tragos--;
      s.rotulo = { texto: '¡AGUA!', t: 0 };
      lanzar(s.partículas, s.agua.x, s.agua.y, 18, [COLOR.C, COLOR.W, COLOR.B], { v: 90, arriba: 60, g: 160, vida: 0.9 });
      s.agua = null;
      tocar('bonus');
    } else if (s.agua.vida <= 0) s.agua = null;
  } else if (s.t >= s.proximaAgua && s.t < s.duracion - 5) {
    s.agua = { x: MARGEN + 10 + azar() * (ANCHO - MARGEN * 2 - 20), y: SUELO - 26, vida: 6 };
    s.proximaAgua = s.t + 16;
  }
}

function dibujar(c: CanvasRenderingContext2D, s: Estado) {
  c.imageSmoothingEnabled = false;
  c.save();
  const mareo = s.tragos > 0 ? Math.sin(s.t * 3) * s.tragos * 1.2 : 0;
  c.translate(Math.round(mareo + (s.temblor > 0 ? rnd(-1, 1) * s.temblor * 14 : 0)), s.temblor > 0 ? Math.round(rnd(-1, 1) * s.temblor * 14) : 0);

  // cielo nocturno con franjas duras y estrellas que titilan
  c.fillStyle = COLOR.N;
  c.fillRect(-8, -8, ANCHO + 16, 80);
  c.fillStyle = COLOR.A;
  c.fillRect(-8, 72, ANCHO + 16, SUELO);
  c.fillStyle = COLOR.B;
  c.fillRect(-8, 120, ANCHO + 16, 14);
  c.fillStyle = COLOR.A;
  c.fillRect(-8, 134, ANCHO + 16, 14);
  for (let i = 0; i < 18; i++) {
    c.fillStyle = Math.floor(s.t * 2 + i) % 3 ? COLOR.E : COLOR.W;
    c.fillRect((i * 53) % ANCHO, 6 + ((i * 29) % 90), 2, 2);
  }
  // casitas lejanas con ventanas
  for (let i = 0; i < 6; i++) {
    const x = i * 56 - 8;
    c.fillStyle = COLOR.N;
    c.fillRect(x, 150, 44, 60);
    c.fillStyle = [COLOR.M, COLOR.A, COLOR.B][i % 3];
    c.fillRect(x + 2, 152, 40, 58);
    c.fillStyle = COLOR.W;
    c.fillRect(x + 2, 152, 40, 4);
    for (let k = 0; k < 3; k++) {
      c.fillStyle = (i + k + Math.floor(s.t * 0.5)) % 3 ? COLOR.Y : COLOR.N;
      c.fillRect(x + 7 + k * 12, 168, 6, 8);
    }
  }
  // piso de nieve
  c.fillStyle = COLOR.E;
  c.fillRect(-8, SUELO, ANCHO + 16, ALTO - SUELO);
  c.fillStyle = COLOR.W;
  c.fillRect(-8, SUELO, ANCHO + 16, 4);
  c.fillStyle = COLOR.C;
  for (let x = 6; x < ANCHO; x += 22) c.fillRect(x, SUELO + 12 + (x % 3) * 4, 6, 2);

  // guirnalda de luces (el caballero la usa de riel)
  c.fillStyle = COLOR.N;
  for (let x = 0; x < ANCHO; x += 2) c.fillRect(x, 18 + Math.round(Math.sin(x / 26) * 5), 2, 2);
  for (let x = 6; x < ANCHO; x += 20) {
    c.fillStyle = [COLOR.R, COLOR.Y, COLOR.C, COLOR.H][(Math.floor(s.t * 2) + x / 20) % 4 | 0];
    c.fillRect(x, 22 + Math.round(Math.sin(x / 26) * 5), 4, 5);
  }

  // charcos y sombras de aviso
  for (const ch of s.charcos) {
    const w = 10 + Math.min(1, (2.2 - ch.vida) * 6) * 8;
    c.fillStyle = ch.vida < 0.5 && Math.floor(s.t * 14) % 2 ? COLOR.E : COLOR.O;
    c.fillRect(Math.round(ch.x - w / 2), SUELO + 2, Math.round(w), 3);
    c.fillStyle = COLOR.Y;
    c.fillRect(Math.round(ch.x - w / 2) + 2, SUELO + 2, Math.round(w) - 4, 1);
  }
  for (const l of s.latas) {
    const k = Math.min(1, l.t / l.dur);
    const w = 6 + Math.round(k * 22);
    c.fillStyle = k > 0.65 && Math.floor(s.t * 20) % 2 ? COLOR.R : COLOR.N;
    c.fillRect(Math.round(l.x - w / 2), SUELO + 6, w, 4);
    // marquitas a los lados que cierran
    c.fillStyle = COLOR.R;
    const e = Math.round(24 - k * 12);
    c.fillRect(Math.round(l.x - e), SUELO + 7, 3, 2);
    c.fillRect(Math.round(l.x + e - 3), SUELO + 7, 3, 2);
  }

  // caballero: se desliza por la guirnalda, se agacha al lanzar
  const cab = s.caballero;
  const cy = 28 + Math.round(Math.sin(cab.x / 26) * 5) + (cab.lanza > 0 ? 6 : 0) + Math.round(Math.sin(s.t * 6) * 1);
  c.save();
  c.translate(Math.round(cab.x), cy);
  c.rotate(Math.max(-0.2, Math.min(0.2, (cab.destino - cab.x) * 0.004)));
  pintar(c, cab.lanza > 0 ? 'caballero_espada' : 'caballero_saluda', -32, -8, 2);
  c.restore();

  // agua
  if (s.agua && (s.agua.vida > 1.5 || Math.floor(s.t * 8) % 2)) {
    const ax = Math.round(s.agua.x);
    const ay = Math.round(s.agua.y);
    c.fillStyle = COLOR.N;
    c.fillRect(ax - 7, ay - 10, 14, 20);
    c.fillStyle = COLOR.W;
    c.fillRect(ax - 5, ay - 8, 10, 16);
    c.fillStyle = COLOR.C;
    c.fillRect(ax - 5, ay - 2, 10, 10);
    c.fillStyle = COLOR.W;
    c.fillRect(ax - 3, ay, 2, 6);
    // destello
    c.fillStyle = Math.floor(s.t * 6) % 2 ? COLOR.W : COLOR.Y;
    c.fillRect(ax + 8, ay - 12, 2, 2);
    c.fillRect(ax - 11, ay - 6, 2, 2);
  }

  // latas cayendo
  for (const l of s.latas) {
    const k = Math.floor(l.t * 12 * Math.sign(l.giro || 1)) % 4;
    c.save();
    c.translate(Math.round(l.x), Math.round(l.y));
    c.rotate(((k + 4) % 4) * (Math.PI / 2) * 0.5);
    pintar(c, 'lata', -16, -16, 2);
    c.restore();
    // estela
    c.fillStyle = COLOR.Y;
    c.fillRect(Math.round(l.x) - 1, Math.round(l.y) - 22, 2, 5);
    c.fillStyle = COLOR.W;
    c.fillRect(Math.round(l.x) - 1, Math.round(l.y) - 30, 2, 3);
  }

  // michi: inclinación según la velocidad, sombra, parpadeo al ser golpeada y estrellitas de mareo
  const corre = Math.abs(s.vx) > 20;
  const salto = corre ? Math.round(Math.abs(Math.sin(s.t * 18)) * 3) : Math.round(Math.abs(Math.sin(s.t * 3)));
  const parpadea = s.inmune > 0 && Math.floor(s.t * 14) % 2;
  c.fillStyle = COLOR.A;
  c.fillRect(Math.round(s.x) - 12 + salto, SUELO + 1, 24 - salto * 2, 3);
  if (!parpadea) {
    c.save();
    c.translate(Math.round(s.x), SUELO - 4 - salto);
    c.rotate((s.vx / VEL_MAX) * 0.18);
    pintar(c, corre && Math.floor(s.t * 10) % 2 ? 'gata_paso' : 'gata', -16, -28, 2, s.cara < 0);
    c.restore();
  }
  if (s.tragos > 0 && !s.fin)
    for (let k = 0; k < s.tragos; k++) {
      const a = s.t * 4 + (k * Math.PI * 2) / Math.max(1, s.tragos);
      c.fillStyle = k % 2 ? COLOR.Y : COLOR.W;
      c.fillRect(Math.round(s.x + Math.cos(a) * 14), Math.round(SUELO - 40 + Math.sin(a) * 4), 3, 3);
    }

  pintarParticulas(c, s.partículas);

  // copos de nieve
  c.fillStyle = COLOR.W;
  for (let i = 0; i < 20; i++) {
    const nx = (i * 43 + Math.sin(s.t * 0.9 + i) * 8 + ANCHO * 4) % ANCHO;
    const ny = (s.t * (10 + (i % 4) * 5) + i * 31) % ALTO;
    c.fillRect(Math.round(nx), Math.round(ny), i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1);
  }

  // progreso arriba
  c.fillStyle = COLOR.N;
  c.fillRect(0, 0, ANCHO, 3);
  c.fillStyle = COLOR.Y;
  c.fillRect(0, 0, Math.round(ANCHO * Math.min(1, s.t / s.duracion)), 2);

  // corazones de tragos
  for (let i = 0; i < s.maxTragos; i++) {
    c.fillStyle = i < s.tragos ? COLOR.O : COLOR.B;
    c.fillRect(8 + i * 14, ALTO - 20, 10, 10);
    c.fillStyle = i < s.tragos ? COLOR.Y : COLOR.A;
    c.fillRect(10 + i * 14, ALTO - 18, 6, 2);
  }

  // marco rojo al estar al límite
  if (s.tragos >= s.maxTragos - 1 && s.tragos > 0 && Math.floor(s.t * 5) % 2) {
    c.fillStyle = COLOR.R;
    c.fillRect(0, 0, ANCHO, 3);
    c.fillRect(0, ALTO - 3, ANCHO, 3);
    c.fillRect(0, 0, 3, ALTO);
    c.fillRect(ANCHO - 3, 0, 3, ALTO);
  }

  // rótulo de aviso con rebote
  const rot = s.fin ? { texto: s.fin === 'ganada' ? '¡SOBRIA!' : '¡BRINDIS!', t: s.cierre } : s.rotulo;
  if (rot) {
    const k = Math.min(1, rot.t / 0.25);
    const esc = 0.3 + 0.7 * k + Math.sin(k * Math.PI) * 0.4;
    c.save();
    c.translate(ANCHO / 2, 104);
    c.scale(esc, esc);
    c.font = 'bold 26px "Pixelify Sans", monospace';
    c.textAlign = 'center';
    c.fillStyle = COLOR.N;
    c.fillText(rot.texto, 2, 10);
    c.fillStyle = s.fin === 'ganada' ? COLOR.Y : rot.texto === '¡AGUA!' ? COLOR.C : COLOR.R;
    c.fillText(rot.texto, 0, 8);
    c.restore();
  }
  c.restore();
}
