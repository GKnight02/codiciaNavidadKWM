import { useEffect } from 'react';
import { audio, estaEnSilencio, suscribir } from './useSonido';

/**
 * Música de fondo navideña y alocada: "Jingle Bells" (dominio público) en chiptune rápido,
 * sintetizada con Web Audio, sin archivos. Cada vuelta sube medio tono y acelera un poco,
 * hasta que se cansa y vuelve a empezar. Se calla mientras suene algún audio/video de la página.
 * Respeta el botón de silencio. Nada se guarda en el navegador.
 */

const SEMITONO: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** "F#5" → frecuencia en Hz, subida `sube` semitonos. */
function hz(nota: string, sube = 0): number {
  const m = nota.match(/^([A-G])(#?)(\d)$/)!;
  const midi = 12 * (Number(m[3]) + 1) + SEMITONO[m[1]] + (m[2] ? 1 : 0) + sube;
  return 440 * 2 ** ((midi - 69) / 12);
}

const NEGRA = 0.2; // segundos por negra en la primera vuelta: rápido
/** Estribillo, 16 compases de 4/4. [nota, negras] */
const MELODIA: [string, number][][] = [
  [['B4', 1], ['B4', 1], ['B4', 2]], [['B4', 1], ['B4', 1], ['B4', 2]],
  [['B4', 1], ['D5', 1], ['G4', 1.5], ['A4', 0.5]], [['B4', 4]],
  [['C5', 1], ['C5', 1], ['C5', 1.5], ['C5', 0.5]], [['C5', 1], ['B4', 1], ['B4', 1], ['B4', 0.5], ['B4', 0.5]],
  [['B4', 1], ['A4', 1], ['A4', 1], ['B4', 1]], [['A4', 2], ['D5', 2]],
  [['B4', 1], ['B4', 1], ['B4', 2]], [['B4', 1], ['B4', 1], ['B4', 2]],
  [['B4', 1], ['D5', 1], ['G4', 1.5], ['A4', 0.5]], [['B4', 4]],
  [['C5', 1], ['C5', 1], ['C5', 1.5], ['C5', 0.5]], [['C5', 1], ['B4', 1], ['B4', 1], ['B4', 0.5], ['B4', 0.5]],
  [['D5', 1], ['D5', 1], ['C5', 1], ['A4', 1]], [['G4', 4]],
];
/** Bajo "umpa": raíz y quinta alternadas en corcheas. */
const BAJO: [string, string][] = [
  ['G2', 'D3'], ['G2', 'D3'], ['G2', 'D3'], ['G2', 'D3'], ['C3', 'G3'], ['G2', 'D3'], ['A2', 'E3'], ['D3', 'A3'],
  ['G2', 'D3'], ['G2', 'D3'], ['G2', 'D3'], ['G2', 'D3'], ['C3', 'G3'], ['G2', 'D3'], ['D3', 'A3'], ['G2', 'D3'],
];
const VUELTAS = 5; // tras 5 vueltas vuelve al tono y velocidad de inicio
const ADELANTO = 1.2; // cuántos segundos por delante se programan las notas
const VOLUMEN = 0.22;

type Sesion = { salida: GainNode; temporizador: number; compas: number; proximo: number; ctx: AudioContext; ruido: AudioBuffer };
let sesion: Sesion | null = null;

/** Una nota de 8 bits con caída rápida. */
function nota(s: Sesion, frec: number, t: number, dur: number, vol: number, tipo: OscillatorType) {
  const osc = s.ctx.createOscillator();
  const gan = s.ctx.createGain();
  osc.type = tipo;
  osc.frequency.setValueAtTime(frec, t);
  gan.gain.setValueAtTime(vol, t);
  gan.gain.exponentialRampToValueAtTime(vol * 0.5, t + dur * 0.6);
  gan.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gan).connect(s.salida);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

/** Cascabeles: un golpecito de ruido agudo. */
function cascabel(s: Sesion, t: number, vol: number) {
  const fuente = s.ctx.createBufferSource();
  fuente.buffer = s.ruido;
  const filtro = s.ctx.createBiquadFilter();
  filtro.type = 'highpass';
  filtro.frequency.value = 6000;
  const gan = s.ctx.createGain();
  gan.gain.setValueAtTime(vol, t);
  gan.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
  fuente.connect(filtro).connect(gan).connect(s.salida);
  fuente.start(t);
  fuente.stop(t + 0.07);
}

function programar(s: Sesion) {
  while (s.proximo < s.ctx.currentTime + ADELANTO) {
    const i = s.compas % MELODIA.length;
    const vuelta = Math.floor(s.compas / MELODIA.length) % VUELTAS;
    const negra = NEGRA * (1 - vuelta * 0.06);
    let t = s.proximo;
    for (const [n, d] of MELODIA[i]) {
      nota(s, hz(n, vuelta), t, Math.max(0.08, d * negra * 0.9), 0.07, 'square');
      t += d * negra;
    }
    for (let k = 0; k < 8; k++) {
      const tk = s.proximo + (k * negra) / 2;
      nota(s, hz(BAJO[i][k % 2], vuelta), tk, negra * 0.4, 0.09, 'triangle');
      cascabel(s, tk, k % 2 ? 0.05 : 0.025);
    }
    s.proximo += 4 * negra;
    s.compas += 1;
  }
}

function arrancar() {
  if (sesion) return;
  const ctx = audio();
  if (!ctx) return;
  const salida = ctx.createGain();
  salida.gain.setValueAtTime(0.0001, ctx.currentTime);
  salida.gain.linearRampToValueAtTime(VOLUMEN, ctx.currentTime + 0.8);
  salida.connect(ctx.destination);
  const ruido = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.1), ctx.sampleRate);
  const datos = ruido.getChannelData(0);
  for (let k = 0; k < datos.length; k++) datos[k] = Math.random() * 2 - 1;

  const s: Sesion = { salida, temporizador: 0, compas: 0, proximo: ctx.currentTime + 0.3, ctx, ruido };
  s.temporizador = window.setInterval(() => programar(s), 200);
  programar(s);
  sesion = s;
}

function parar() {
  const s = sesion;
  if (!s) return;
  sesion = null;
  window.clearInterval(s.temporizador);
  const t = s.ctx.currentTime;
  s.salida.gain.cancelScheduledValues(t);
  s.salida.gain.setValueAtTime(Math.max(s.salida.gain.value, 0.0001), t);
  s.salida.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
  // Al cortar la salida se callan también las notas que ya estaban programadas.
  window.setTimeout(() => s.salida.disconnect(), 900);
}

/* ---- Quién pide silencio ---- */
const motivos = new Set<string>();
const medios = new Set<HTMLMediaElement>();
let iniciada = false; // el navegador exige un toque de ella antes de dejar sonar algo

function actualizar() {
  const debe = iniciada && !estaEnSilencio() && motivos.size === 0 && medios.size === 0 && !document.hidden;
  if (debe) arrancar();
  else parar();
}

/** Pide silencio de música mientras el componente esté montado (o `activo` sea true). */
export function useSinMusica(motivo: string, activo = true) {
  useEffect(() => {
    if (!activo) return;
    motivos.add(motivo);
    actualizar();
    return () => {
      motivos.delete(motivo);
      actualizar();
    };
  }, [motivo, activo]);
}

/** Se usa una sola vez, en App: engancha la música a la página. */
export function useMusica() {
  useEffect(() => {
    const alToque = () => {
      iniciada = true;
      audio();
      actualizar();
    };
    const alMedio = (e: Event) => {
      if (!(e.target instanceof HTMLMediaElement)) return;
      if (e.type === 'play' || e.type === 'playing') medios.add(e.target);
      else medios.delete(e.target);
      actualizar();
    };
    const eventos = ['play', 'playing', 'pause', 'ended', 'emptied'] as const;
    window.addEventListener('pointerdown', alToque);
    window.addEventListener('keydown', alToque);
    document.addEventListener('visibilitychange', actualizar);
    eventos.forEach((e) => document.addEventListener(e, alMedio, true));
    const desuscribir = suscribir(actualizar);
    return () => {
      window.removeEventListener('pointerdown', alToque);
      window.removeEventListener('keydown', alToque);
      document.removeEventListener('visibilitychange', actualizar);
      eventos.forEach((e) => document.removeEventListener(e, alMedio, true));
      desuscribir();
      parar();
    };
  }, []);
}
