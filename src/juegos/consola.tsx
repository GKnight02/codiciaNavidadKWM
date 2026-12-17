import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { BotonPixel } from '../componentes/BotonPixel/BotonPixel';
import { Caballero } from '../componentes/Caballero/Caballero';
import { PALETA, type Dibujo } from '../sprites/paleta';
import { spritePorNombre } from '../sprites/dibujos';
import type { Partida, Resultado } from '../tipos';
import estilos from './consola.module.css';

/* ---------------- Partidas ---------------- */

/** Pide la partida al servidor al empezar cada intento. */
export function usePartida(iniciar: () => Promise<Partida | { error: string }>) {
  const [partida, setPartida] = useState<Partida | null>(null);
  const [pidiendo, setPidiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const empezar = useCallback(async (): Promise<Partida | null> => {
    setPidiendo(true);
    setError(null);
    const r = await iniciar();
    setPidiendo(false);
    if ('error' in r) {
      setError(r.error);
      return null;
    }
    setPartida(r);
    return r;
  }, [iniciar]);

  return { partida, empezar, pidiendo, error, setError };
}

/* ---------------- Portada y final ---------------- */

type PropsPortada = {
  enunciado: string;
  /** Reglas cortas, una por línea. */
  reglas: string[];
  boton?: string;
  pidiendo: boolean;
  error: string | null;
  onEmpezar: () => void;
  /** Lo que pasó en la partida anterior (si perdió). */
  anterior?: { titulo: string; detalle?: string } | null;
  children?: ReactNode;
};

/** Pantalla antes de cada partida: el caballero explica (de mala gana) y espera. */
export function Portada({ enunciado, reglas, boton = 'Empezar', pidiendo, error, onEmpezar, anterior, children }: PropsPortada) {
  return (
    <div className={estilos.portada}>
      <Caballero guion={anterior ? 'niega' : 'reposo'} escala={3} />
      {anterior ? (
        <div className={estilos.anterior} role="status">
          <p className={estilos.anteriorTitulo}>{anterior.titulo}</p>
          {anterior.detalle && <p>{anterior.detalle}</p>}
        </div>
      ) : (
        <p className={estilos.enunciado}>{enunciado}</p>
      )}
      <ul className={estilos.reglas}>
        {reglas.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
      {children}
      <BotonPixel tamano="grande" onClick={onEmpezar} disabled={pidiendo} sonido="abrir">
        {pidiendo ? '...' : anterior ? 'Otra vez' : boton}
      </BotonPixel>
      <p className={estilos.error} role="alert">
        {error ?? ''}
      </p>
    </div>
  );
}

/** Texto de una partida perdida según lo que respondió el servidor. */
export function textoDerrota(r: Resultado | null, porDefecto: string): { titulo: string; detalle?: string } {
  if (r?.error) return { titulo: 'Algo falló', detalle: r.error };
  return { titulo: porDefecto, detalle: r && r.intentos ? `Llevas ${r.intentos} ${r.intentos === 1 ? 'intento' : 'intentos'}. No es que esté contando.` : undefined };
}

/* ---------------- Marcador ---------------- */

export function Marcador({ children }: { children: ReactNode }) {
  return <div className={estilos.marcador}>{children}</div>;
}

/* ---------------- Lienzo ---------------- */

const cache = new Map<string, HTMLCanvasElement>();

/** Un sprite como canvas a tamaño nativo (con caché), listo para drawImage. */
export function spriteLienzo(dibujo: Dibujo | string): HTMLCanvasElement {
  const clave = typeof dibujo === 'string' ? dibujo : dibujo.join('\n');
  const hecho = cache.get(clave);
  if (hecho) return hecho;
  const matriz = typeof dibujo === 'string' ? spritePorNombre(dibujo) : dibujo;
  const c = document.createElement('canvas');
  c.width = matriz[0]?.length ?? 0;
  c.height = matriz.length;
  const ctx = c.getContext('2d')!;
  matriz.forEach((fila, y) => {
    for (let x = 0; x < fila.length; x++) {
      const color = PALETA[fila[x]];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  });
  cache.set(clave, c);
  return c;
}

/** Dibuja un sprite con esquina en (x, y) y escala entera (espejo opcional). */
export function pintar(ctx: CanvasRenderingContext2D, dibujo: Dibujo | string, x: number, y: number, escala = 1, espejo = false) {
  const s = spriteLienzo(dibujo);
  if (!espejo) {
    ctx.drawImage(s, Math.round(x), Math.round(y), s.width * escala, s.height * escala);
    return;
  }
  ctx.save();
  ctx.translate(Math.round(x) + s.width * escala, Math.round(y));
  ctx.scale(-1, 1);
  ctx.drawImage(s, 0, 0, s.width * escala, s.height * escala);
  ctx.restore();
}

export const COLOR = PALETA;

/** Bucle de animación: llama a `paso(dt en segundos, t total)` en cada cuadro mientras `activo`. */
export function useBucle(paso: (dt: number, t: number) => void, activo: boolean) {
  const ref = useRef(paso);
  ref.current = paso;
  useEffect(() => {
    if (!activo) return;
    let id = 0;
    let previo = performance.now();
    const inicio = previo;
    const cuadro = (ahora: number) => {
      const dt = Math.min(0.05, (ahora - previo) / 1000);
      previo = ahora;
      ref.current(dt, (ahora - inicio) / 1000);
      id = requestAnimationFrame(cuadro);
    };
    id = requestAnimationFrame(cuadro);
    return () => cancelAnimationFrame(id);
  }, [activo]);
}

/** Posición del puntero en coordenadas lógicas del canvas. */
export function puntoEnLienzo(canvas: HTMLCanvasElement, e: { clientX: number; clientY: number }) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * canvas.width, y: ((e.clientY - r.top) / r.height) * canvas.height };
}

export { estilos as estilosConsola };

/* ---------------- Rondas (trivia y engaño) ---------------- */

/** Cuenta atrás de una ronda: devuelve la fracción que queda (1 → 0) y avisa al llegar a 0. */
export function useReloj(segundos: number, clave: unknown, activo: boolean, alAcabar: () => void) {
  const [queda, setQueda] = useState(1);
  const fin = useRef(alAcabar);
  fin.current = alAcabar;
  useEffect(() => {
    if (!activo) return;
    const inicio = performance.now();
    setQueda(1);
    let id = 0;
    let avisado = false;
    const paso = () => {
      const f = Math.max(0, 1 - (performance.now() - inicio) / (segundos * 1000));
      setQueda(f);
      if (f <= 0 && !avisado) {
        avisado = true;
        fin.current();
        return;
      }
      id = requestAnimationFrame(paso);
    };
    id = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(id);
  }, [segundos, clave, activo]);
  return queda;
}

export function Reloj({ queda, segundos }: { queda: number; segundos: number }) {
  return (
    <div
      className={`${estilos.reloj} ${queda < 0.3 ? estilos.urgente : ''}`}
      role="timer"
      aria-label={`Quedan ${Math.ceil(queda * segundos)} segundos`}
    >
      <span style={{ transform: `scaleX(${queda})` }} />
    </div>
  );
}
