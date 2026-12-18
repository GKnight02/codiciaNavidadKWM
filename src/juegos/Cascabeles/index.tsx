import { useCallback, useEffect, useRef, useState } from 'react';
import { aleatorio } from '../azar';
import { COLOR, Marcador, pintar, Portada, puntoEnLienzo, textoDerrota, useBucle, usePartida, estilosConsola as e } from '../consola';
import { pintarCopos, pintarRotulo } from '../escenario';
import { avanzar, CONFETI, lanzar, pintarParticulas, rnd, type Particula } from '../particulas';
import { tocar, tono } from '../../hooks/useSonido';
import { useSinMusica } from '../../hooks/useMusica';
import { recolorear } from '../../sprites/paleta';
import { campana } from '../../sprites/dibujos/navidad';
import type { PropsJuego } from '../../tipos';

type Config = { enunciado: string; duracion_seg: number; notas: number; meta?: number };

const ANCHO = 320;
const ALTO = 240;
const CARRIL = 72;
const X0 = (ANCHO - CARRIL * 4) / 2;
const LINEA = 196;
const CAIDA = 1.5; // segundos que tarda una campana en llegar a la línea
const VENTANA = 0.15; // acierto: ±150 ms
const CASI = 0.38; // dentro de esto, un toque falla la campana pero no cuenta como toque en vacío
const PULSO = 0.5; // un pulso cada medio segundo (120 por minuto)
const PULSOS = 76;
const ENTRADA = 2; // segundos antes de la primera campana
const TECLAS = ['d', 'f', 'j', 'k'];
/** Escala pentatónica: suena bien se toque lo que se toque. */
const FRECUENCIAS = [523.25, 659.25, 783.99, 880];
const COLORES = [COLOR.R, COLOR.Y, COLOR.C, COLOR.H];
const LETRAS_CARRIL = ['D', 'F', 'J', 'K'];
const CAMPANAS = [
  recolorear(campana, { Y: 'R', O: 'M', R: 'W' }),
  recolorear(campana, { R: 'W' }),
  recolorear(campana, { Y: 'C', O: 'B', R: 'W' }),
  recolorear(campana, { Y: 'H', O: 'A', R: 'W' }),
];

type Campana = { t: number; carril: number; estado: 'espera' | 'acierto' | 'fallo' };
type Aviso = { texto: string; x: number; t: number; color: string };
type Onda = { x: number; t: number; color: string; grande: boolean };
type Estado = {
  inicio: number;
  now: number;
  campanas: Campana[];
  aciertos: number;
  vacios: number;
  combo: number;
  mejorCombo: number;
  avisos: Aviso[];
  brillo: number[];
  mal: number[];
  ondas: Onda[];
  particulas: Particula[];
  ultimoPulso: number;
  rotulo: { texto: string; t: number; color: string } | null;
  fin: boolean;
  cierre: number;
  total: number;
};

/** Genera las campanas: `n` de los 76 pulsos, un carril cada una, sin repetir el mismo carril más de dos veces seguidas. */
function crearCampanas(azar: () => number, n: number): Campana[] {
  const pulsos = Array.from({ length: PULSOS }, (_, i) => i);
  for (let i = pulsos.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [pulsos[i], pulsos[j]] = [pulsos[j], pulsos[i]];
  }
  const elegidos = pulsos.slice(0, n).sort((a, b) => a - b);
  let previo = -1;
  let repetido = 0;
  return elegidos.map((p) => {
    let c = Math.floor(azar() * 4);
    if (c === previo && repetido >= 1) c = (c + 1 + Math.floor(azar() * 3)) % 4;
    repetido = c === previo ? repetido + 1 : 0;
    previo = c;
    return { t: ENTRADA + p * PULSO, carril: c, estado: 'espera' };
  });
}

/**
 * «Ritmo de cascabeles»: cuatro carriles de campanas que bajan. Toca el carril (D F J K o con el dedo) cuando
 * la campana llegue a la línea. Cada acierto suena en una escala pentatónica, así que tocando bien se arma una
 * melodía. Los toques en vacío restan: no sirve apretar todo. Gana quien acierte `meta` campanas.
 */
export default function Cascabeles({ config, iniciarPartida, enviarPuntaje }: PropsJuego<Config>) {
  const meta = config.meta ?? 40;
  const { partida, empezar, pidiendo, error } = usePartida(iniciarPartida);
  const [jugando, setJugando] = useState(false);
  const [hud, setHud] = useState({ aciertos: 0, combo: 0, restantes: config.notas });
  const [anterior, setAnterior] = useState<{ titulo: string; detalle?: string } | null>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const est = useRef<Estado | null>(null);

  // la música de fondo se calla: el juego toca su propia melodía
  useSinMusica('cascabeles', jugando);

  const comenzar = useCallback(async () => {
    const p = await empezar();
    if (!p) return;
    const campanas = crearCampanas(aleatorio(p.semilla), config.notas);
    const ultima = campanas[campanas.length - 1]?.t ?? ENTRADA;
    est.current = {
      inicio: performance.now(), now: 0, campanas, aciertos: 0, vacios: 0, combo: 0, mejorCombo: 0, avisos: [],
      brillo: [0, 0, 0, 0], mal: [0, 0, 0, 0], ondas: [], particulas: [], ultimoPulso: -1, rotulo: null, fin: false, cierre: 0,
      total: Math.max(config.duracion_seg + 1, ultima + 1.3),
    };
    setHud({ aciertos: 0, combo: 0, restantes: config.notas });
    setJugando(true);
  }, [empezar, config.notas, config.duracion_seg]);

  const terminar = useCallback(
    async (s: Estado) => {
      if (!partida) return;
      const puntos = Math.max(0, s.aciertos - s.vacios);
      const r = await enviarPuntaje(puntos, partida.id);
      setJugando(false);
      if (!r.correcto) setAnterior(textoDerrota(r, `Acertaste ${s.aciertos} de ${config.notas}${s.vacios ? ` y tocaste ${s.vacios} en vacío` : ''}. Necesitas ${meta}.`));
    },
    [partida, enviarPuntaje, config.notas, meta],
  );

  const tocarCarril = useCallback((carril: number) => {
    const s = est.current;
    if (!s || s.fin) return;
    const ahora = (performance.now() - s.inicio) / 1000;
    s.brillo[carril] = 1;
    // la campana pendiente más cercana de ese carril
    let mejor: Campana | null = null;
    for (const cm of s.campanas) {
      if (cm.carril !== carril || cm.estado !== 'espera') continue;
      if (Math.abs(cm.t - ahora) <= CASI && (!mejor || Math.abs(cm.t - ahora) < Math.abs(mejor.t - ahora))) mejor = cm;
    }
    const x = X0 + carril * CARRIL + CARRIL / 2;
    if (mejor && Math.abs(mejor.t - ahora) <= VENTANA) {
      mejor.estado = 'acierto';
      s.aciertos++;
      s.combo++;
      s.mejorCombo = Math.max(s.mejorCombo, s.combo);
      const perfecto = Math.abs(mejor.t - ahora) <= VENTANA * 0.45;
      s.avisos.push({ texto: perfecto ? '¡PERFECTO!' : '¡BIEN!', x, t: 0, color: perfecto ? COLOR.Y : COLOR.W });
      lanzar(s.particulas, x, LINEA, perfecto ? 14 : 8, [COLORES[carril], COLOR.W, COLOR.Y], { v: 90, arriba: 60, g: 200, vida: 0.6 });
      s.ondas.push({ x, t: 0, color: COLORES[carril], grande: perfecto });
      tono(FRECUENCIAS[carril], 0.3, 'triangle', 0.12);
      tono(FRECUENCIAS[carril] * 2, 0.15, 'sine', 0.04);
      if (s.combo > 0 && s.combo % 10 === 0) {
        s.rotulo = { texto: `¡COMBO ${s.combo}!`, t: 0, color: COLOR.Y };
        tocar('combo');
      }
    } else if (mejor) {
      // casi: fuera del tiempo, la campana se pierde pero no se castiga el toque
      mejor.estado = 'fallo';
      s.combo = 0;
      s.avisos.push({ texto: ahora < mejor.t ? 'TEMPRANO' : 'TARDE', x, t: 0, color: COLOR.C });
      s.mal[carril] = 1;
      tono(196, 0.12, 'square', 0.04);
    } else {
      s.vacios++;
      s.combo = 0;
      s.avisos.push({ texto: '-1', x, t: 0, color: COLOR.R });
      s.mal[carril] = 1;
      tono(130, 0.14, 'square', 0.05);
    }
  }, []);

  useEffect(() => {
    if (!jugando) return;
    const dn = (ev: KeyboardEvent) => {
      if (ev.repeat) return;
      const i = TECLAS.indexOf(ev.key.toLowerCase());
      if (i >= 0) {
        ev.preventDefault();
        tocarCarril(i);
      }
    };
    window.addEventListener('keydown', dn);
    return () => window.removeEventListener('keydown', dn);
  }, [jugando, tocarCarril]);

  useBucle((dt) => {
    const s = est.current;
    const c = lienzo.current?.getContext('2d');
    if (!s || !c) return;
    s.now = (performance.now() - s.inicio) / 1000;
    if (!s.fin) {
      // campanas que pasaron la línea sin tocarse
      for (const cm of s.campanas) {
        if (cm.estado === 'espera' && s.now - cm.t > CASI) {
          cm.estado = 'fallo';
          s.combo = 0;
          s.mal[cm.carril] = 1;
          s.avisos.push({ texto: 'FALLÓ', x: X0 + cm.carril * CARRIL + CARRIL / 2, t: 0, color: COLOR.R });
        }
      }
      // un golpecito suave en cada pulso, para llevar el compás
      const pulso = Math.floor((s.now - ENTRADA) / PULSO);
      if (pulso > s.ultimoPulso && s.now >= ENTRADA - PULSO * 2) {
        s.ultimoPulso = pulso;
        tono(pulso % 4 === 0 ? 98 : 131, 0.12, 'triangle', pulso % 4 === 0 ? 0.07 : 0.035);
      }
      if (s.rotulo) {
        s.rotulo.t += dt;
        if (s.rotulo.t > 1) s.rotulo = null;
      }
      if (s.now >= s.total) s.fin = true;
    }
    for (let k = 0; k < 4; k++) {
      s.brillo[k] = Math.max(0, s.brillo[k] - dt * 5);
      s.mal[k] = Math.max(0, s.mal[k] - dt * 4);
    }
    for (const o of s.ondas) o.t += dt;
    s.ondas = s.ondas.filter((o) => o.t < 0.5);
    for (const a of s.avisos) a.t += dt;
    s.avisos = s.avisos.filter((a) => a.t < 0.7);
    s.particulas = avanzar(s.particulas, dt);
    dibujar(c, s, meta);
    if (s.fin) {
      if (s.cierre === 0) {
        const bien = s.aciertos - s.vacios >= meta;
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
    setHud((h) => (h.aciertos === s.aciertos && h.combo === s.combo ? h : { aciertos: s.aciertos, combo: s.combo, restantes: s.campanas.filter((cm) => cm.estado === 'espera').length }));
  }, jugando);

  if (!jugando) {
    return (
      <section className={e.consola}>
        <Portada
          enunciado={config.enunciado}
          reglas={[
            'Teclas D, F, J, K; en el celular, toca cada carril.',
            `Toca la campana justo cuando llegue a la línea. Necesitas ${meta} de ${config.notas}.`,
            'Un toque en vacío resta uno: no sirve apretar todo.',
            'Cada acierto suena en la escala y arma la canción.',
          ]}
          boton="Tocar"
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
          Aciertos <b>{hud.aciertos}</b>/{meta}
        </span>
        <span>
          Racha <b>{hud.combo}</b>
        </span>
        <span>
          Faltan <b>{hud.restantes}</b>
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
          const { x } = puntoEnLienzo(lienzo.current, ev);
          const carril = Math.floor((x - X0) / CARRIL);
          if (carril >= 0 && carril < 4) tocarCarril(carril);
        }}
        aria-label="Cuatro carriles de campanas: toca el carril cuando la campana llegue a la línea"
      />
      <p className={e.ayudita}>D F J K o toca el carril cuando la campana llegue a la línea.</p>
    </section>
  );
}

const rect = (c: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number) => {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};

/** Una notita musical de píxeles. */
function notita(c: CanvasRenderingContext2D, x: number, y: number, color: string) {
  rect(c, color, x, y + 6, 5, 4);
  rect(c, color, x + 4, y, 2, 9);
  rect(c, color, x + 4, y, 6, 2);
}

function dibujar(c: CanvasRenderingContext2D, s: Estado, meta: number) {
  c.imageSmoothingEnabled = false;
  const fase = (((s.now - ENTRADA) / PULSO) % 1 + 1) % 1;
  const latido = s.now > ENTRADA - 0.5 ? Math.max(0, 1 - fase * 3) : 0;
  const neto = Math.max(0, s.aciertos - s.vacios);
  const encendidas = Math.min(10, Math.floor((neto / meta) * 10));

  // cielo con bandas, estrellas y luna
  rect(c, COLOR.N, 0, 0, ANCHO, 60);
  rect(c, COLOR.A, 0, 60, ANCHO, 90);
  rect(c, COLOR.B, 0, 150, ANCHO, 90);
  for (let i = 0; i < 20; i++) {
    c.fillStyle = Math.floor(s.now * 2 + i) % 3 ? COLOR.E : COLOR.W;
    c.fillRect((i * 59) % ANCHO, 30 + ((i * 37) % 130), 2, 2);
  }
  rect(c, COLOR.W, 14, 34, 14, 14);
  rect(c, COLOR.A, 20, 34, 10, 10);

  // el árbol grande del fondo: sus luces se prenden con tus aciertos y bailan con el compás
  const cx = ANCHO / 2;
  for (let piso = 0; piso < 5; piso++) {
    const y = 36 + piso * 30;
    const w = 54 + piso * 36;
    rect(c, COLOR.N, cx - w / 2 - 2, y - 2, w + 4, 34);
    rect(c, COLOR.H, cx - w / 2, y, w, 30);
    rect(c, COLOR.A, cx - w / 2, y + 18, w, 12);
  }
  rect(c, COLOR.M, cx - 9, 186, 18, 30);
  const lucecitas = [COLOR.R, COLOR.Y, COLOR.C, COLOR.W];
  for (let i = 0; i < 24; i++) {
    const prendida = i < Math.round((encendidas / 10) * 24);
    c.fillStyle = prendida ? lucecitas[(i + Math.floor(s.now * 4)) % 4] : COLOR.A;
    const y = 44 + ((i * 29) % 140);
    const ancho = 30 + (y - 40) * 0.45;
    c.fillRect(Math.round(cx - ancho / 2 + ((i * 47) % Math.round(ancho))), y, 3, 3);
  }
  rect(c, COLOR.Y, cx - 5, 22 - Math.round(latido * 2), 10, 12);
  rect(c, COLOR.W, cx - 2, 24 - Math.round(latido * 2), 4, 4);

  // carriles translúcidos sobre el árbol
  c.save();
  for (let k = 0; k < 4; k++) {
    const x = X0 + k * CARRIL;
    c.globalAlpha = 0.82;
    rect(c, k % 2 ? COLOR.A : COLOR.N, x, 26, CARRIL, ALTO - 26);
    c.globalAlpha = 1;
    rect(c, COLOR.B, x, 26, 1, ALTO - 26);
    // luz de carril: se enciende al tocar (color) o parpadea en rojo si fallaste
    if (s.brillo[k] > 0) {
      c.globalAlpha = s.brillo[k] * 0.6;
      rect(c, COLORES[k], x + 1, LINEA - 70 * s.brillo[k], CARRIL - 2, 70 * s.brillo[k] + 20);
    }
    if (s.mal[k] > 0) {
      c.globalAlpha = s.mal[k] * 0.35;
      rect(c, COLOR.R, x + 1, 26, CARRIL - 2, ALTO - 26);
    }
    c.globalAlpha = 1;
  }
  rect(c, COLOR.B, X0 + CARRIL * 4 - 1, 26, 1, ALTO - 26);
  c.restore();

  // guirnalda de progreso (las bombillas se prenden con los aciertos)
  c.fillStyle = COLOR.N;
  for (let x = 0; x < ANCHO; x += 2) c.fillRect(x, 8 + Math.round(Math.sin(x / 22) * 3), 2, 2);
  for (let i = 0; i < 10; i++) {
    const x = 16 + i * 30;
    const y = 12 + Math.round(Math.sin(x / 22) * 3);
    const prendida = i < encendidas;
    rect(c, COLOR.N, x - 1, y - 1, 8, 9);
    rect(c, prendida ? [COLOR.R, COLOR.Y, COLOR.C, COLOR.H][(i + Math.floor(s.now * 3)) % 4] : COLOR.B, x, y, 6, 7);
    if (prendida) {
      c.save();
      c.globalAlpha = 0.25;
      rect(c, COLOR.W, x - 3, y - 3, 12, 13);
      c.restore();
    }
  }

  // la línea de golpe con latido y las campanitas receptoras
  rect(c, COLOR.N, X0, LINEA + 12, CARRIL * 4, 6);
  rect(c, COLOR.W, X0, LINEA + 14 - Math.round(latido * 2), CARRIL * 4, 2 + Math.round(latido * 2));
  for (let k = 0; k < 4; k++) {
    const x0 = X0 + k * CARRIL + CARRIL / 2;
    const fuerza = s.brillo[k];
    rect(c, COLORES[k], x0 - 24, LINEA + 14, 48, 2);
    // marco de acierto (se agranda al tocar)
    const m = 16 + Math.round(fuerza * 3);
    c.strokeStyle = COLORES[k];
    c.lineWidth = 2;
    c.strokeRect(x0 - m, LINEA - m, m * 2, m * 2);
    c.save();
    c.globalAlpha = 0.28 + fuerza * 0.4 + latido * 0.1;
    pintar(c, CAMPANAS[k], x0 - 16 + Math.round(Math.sin(s.now * 30) * fuerza * 2), LINEA - 16 - Math.round(fuerza * 3), 2);
    c.restore();
    c.fillStyle = fuerza > 0.3 ? COLOR.W : COLOR.C;
    c.font = 'bold 14px "Pixelify Sans", monospace';
    c.textAlign = 'center';
    c.fillText(LETRAS_CARRIL[k], x0, LINEA + 34);
  }

  // campanas que bajan: con estela, balanceo y aviso al acercarse
  const recorrido = LINEA + 20;
  for (const cm of s.campanas) {
    const falta = cm.t - s.now;
    if (falta > CAIDA + 0.1 || falta < -0.6 || cm.estado === 'acierto') continue;
    const y = LINEA - (falta / CAIDA) * recorrido;
    const x0 = X0 + cm.carril * CARRIL + CARRIL / 2;
    const apagada = cm.estado === 'fallo';
    const columpio = apagada ? 0 : Math.sin(s.now * 9 + cm.carril * 1.7) * 0.18;
    if (!apagada) {
      for (let i = 3; i >= 1; i--) {
        c.save();
        c.globalAlpha = 0.07 * (4 - i);
        rect(c, COLORES[cm.carril], x0 - 10, y - 14 - i * 9, 20, 18);
        c.restore();
      }
      // anillo que se cierra: sirve de pista de cuándo tocar
      if (falta > 0 && falta < 0.4) {
        const r = 16 + (falta / 0.4) * 12;
        c.strokeStyle = COLORES[cm.carril];
        c.lineWidth = 1;
        c.strokeRect(x0 - r, LINEA - r, r * 2, r * 2);
      }
    }
    c.save();
    c.translate(Math.round(x0), Math.round(y - 12));
    c.rotate(columpio);
    pintar(c, apagada ? recolorear(CAMPANAS[cm.carril], { R: 'B', Y: 'B', O: 'A', C: 'B', H: 'B', W: 'C', M: 'A' }) : CAMPANAS[cm.carril], -16, -4, 2);
    c.restore();
  }

  // ondas de acierto
  for (const o of s.ondas) {
    const k = o.t / 0.5;
    const r = 14 + k * (o.grande ? 46 : 30);
    c.save();
    c.globalAlpha = 1 - k;
    c.strokeStyle = o.grande ? COLOR.W : o.color;
    c.lineWidth = o.grande ? 3 : 2;
    c.strokeRect(Math.round(o.x - r), Math.round(LINEA - r), Math.round(r * 2), Math.round(r * 2));
    c.restore();
    if (o.grande) {
      c.save();
      c.globalAlpha = 1 - k;
      notita(c, o.x - 4 + Math.round(Math.sin(o.t * 12) * 5), LINEA - 24 - k * 40, COLOR.Y);
      c.restore();
    }
  }

  pintarParticulas(c, s.particulas);
  // avisos de acierto flotando
  c.font = 'bold 12px "Pixelify Sans", monospace';
  c.textAlign = 'center';
  for (const a of s.avisos) {
    c.fillStyle = COLOR.N;
    c.fillText(a.texto, a.x + 1, LINEA - 26 - a.t * 28 + 1);
    c.fillStyle = a.color;
    c.fillText(a.texto, a.x, LINEA - 26 - a.t * 28);
  }
  pintarCopos(c, s.now, ANCHO, ALTO);

  // racha en grande
  if (s.combo >= 5) {
    c.font = `bold ${14 + Math.min(8, Math.floor(s.combo / 10) * 2)}px "Pixelify Sans", monospace`;
    c.textAlign = 'center';
    c.fillStyle = COLOR.N;
    c.fillText(`x${s.combo}`, ANCHO / 2 + 1, 52 + 1 - Math.round(latido * 2));
    c.fillStyle = s.combo >= 20 ? COLOR.Y : COLOR.W;
    c.fillText(`x${s.combo}`, ANCHO / 2, 52 - Math.round(latido * 2));
  }

  // progreso de la canción
  c.fillStyle = COLOR.N;
  c.fillRect(0, 0, ANCHO, 3);
  c.fillStyle = COLOR.Y;
  c.fillRect(0, 0, Math.round(ANCHO * Math.min(1, s.now / s.total)), 2);

  const rot = s.fin
    ? { texto: neto >= meta ? '¡QUÉ OÍDO!' : '¡DESAFINASTE!', t: s.cierre, color: neto >= meta ? COLOR.Y : COLOR.R }
    : s.rotulo;
  if (rot) pintarRotulo(c, rot.texto, rot.t, ANCHO, 100, rot.color);
}
