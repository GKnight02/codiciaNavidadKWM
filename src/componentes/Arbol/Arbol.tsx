import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Sprite } from '../../sprites/Sprite';
import { generarArbolCapas } from '../../sprites/dibujos/codicias';
import { CajaRegalo } from '../CajaRegalo/CajaRegalo';
import { Caballero } from '../Caballero/Caballero';
import type { DiaResumen } from '../../tipos';
import { TOTAL_REGALOS } from '../../fechas';
import estilos from './Arbol.module.css';

type Props = {
  dias: DiaResumen[];
  completados: number;
  manana: string;
  onAbrir: (n: number) => void;
  onBloqueada: (d: DiaResumen) => void;
};

/** Forma de cada regalo al pie del árbol (diseños de sprites/dibujos/regalos3d.ts): 10, que no se repiten en fila. */
const FORMAS = ['clasica', 'alta', 'sombrerera', 'chata', 'pila', 'bolsa', 'sombrerera', 'larga', 'clasica', 'alta'];

/** Las bolas que cuelgan delante de la copa: una por regalo, se prenden con la codicia ganada. */
const COLGANTES = [
  { sprite: 'bola_roja', x: 138, y: 150, hilo: 18 },
  { sprite: 'bola_azul', x: 282, y: 196, hilo: 22 },
  { sprite: 'bola_dorada', x: 116, y: 262, hilo: 16 },
  { sprite: 'bola_rosa', x: 304, y: 306, hilo: 20 },
  { sprite: 'bola_hueso', x: 210, y: 236, hilo: 24 },
  { sprite: 'bola_dorada', x: 232, y: 112, hilo: 14 },
  { sprite: 'bola_rosa', x: 172, y: 196, hilo: 18 },
  { sprite: 'bola_roja', x: 252, y: 268, hilo: 16 },
  { sprite: 'bola_azul', x: 148, y: 332, hilo: 20 },
  { sprite: 'bola_hueso', x: 276, y: 352, hilo: 14 },
];

/** Copos que caen por delante del árbol, a distintas profundidades. */
const COPOS = Array.from({ length: 18 }, (_, i) => ({
  x: (i * 37 + 11) % 100,
  z: ((i * 53) % 120) - 40,
  dur: 6 + ((i * 7) % 6),
  retraso: -((i * 13) % 11),
  tam: i % 4 === 0 ? 5 : 3,
}));

/** Ancho natural de la escena, en px (Ajustar la encoge o agranda para que quepa). */
export const ANCHO_ARBOL = 420;

function sinMovimiento() {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/**
 * El árbol de las 10 codicias, armado como cartas paradas en un mundo con profundidad: una capa
 * oscura al fondo, el cuerpo, las guirnaldas y luces al frente, la estrella que gira y las bolas que
 * se mecen. Sigue al puntero (o se mece solo). Sus luces se prenden con cada regalo superado y la
 * estrella con el último. Al pie, en dos arcos sobre la nieve (los 5 de esta semana adelante y los 5 de Navidad atrás),
 * los 10 regalos; y el caballero patrulla cerca.
 */
export function Arbol({ dias, completados, manana, onAbrir, onBloqueada }: Props) {
  const [destello, setDestello] = useState<0 | 1>(0);
  const giro = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (sinMovimiento()) return;
    const id = window.setInterval(() => setDestello((d) => (d ? 0 : 1)), 520);
    return () => window.clearInterval(id);
  }, []);

  const capas = useMemo(() => generarArbolCapas(completados, destello), [completados, destello]);

  function seguir(ev: React.PointerEvent<HTMLDivElement>) {
    if (sinMovimiento() || ev.pointerType === 'touch' || !giro.current) return;
    const r = ev.currentTarget.getBoundingClientRect();
    const x = ((ev.clientX - r.left) / r.width - 0.5) * 2;
    const y = ((ev.clientY - r.top) / r.height - 0.5) * 2;
    giro.current.style.setProperty('--ry', `${(x * 11).toFixed(2)}deg`);
    giro.current.style.setProperty('--rx', `${(-y * 5).toFixed(2)}deg`);
  }

  function soltar() {
    giro.current?.style.setProperty('--ry', '0deg');
    giro.current?.style.setProperty('--rx', '0deg');
  }

  return (
    <div
      className={`${estilos.escena} ${completados >= TOTAL_REGALOS ? estilos.completo : ''}`}
      style={{ width: ANCHO_ARBOL } as CSSProperties}
      onPointerMove={seguir}
      onPointerLeave={soltar}
    >
      <span className={estilos.halo} aria-hidden="true" />
      <div ref={giro} className={estilos.giro}>
        <div className={estilos.vaiven}>
          <span className={estilos.suelo} aria-hidden="true" />
          <Sprite dibujo={capas.fondo} escala={5} className={`${estilos.capa} ${estilos.fondo}`} />
          <Sprite dibujo={capas.cuerpo} escala={5} className={`${estilos.capa} ${estilos.cuerpo}`} titulo={`Árbol con ${completados} de 10 luces encendidas`} />
          <Sprite dibujo={capas.frente} escala={5} className={`${estilos.capa} ${estilos.frente}`} />
          <span className={estilos.laEstrella}>
            <Sprite dibujo={capas.estrella} escala={5} className={estilos.estrella} />
          </span>

          {COLGANTES.map((c, i) => (
            <span
              key={i}
              className={`${estilos.colgante} ${completados > i ? estilos.prendida : ''}`}
              style={{ left: c.x, top: c.y, '--hilo': `${c.hilo}px`, '--i': i } as CSSProperties}
              aria-hidden="true"
            >
              <Sprite dibujo={c.sprite} escala={2} />
            </span>
          ))}

          <span className={estilos.guardia}>
            <span className={estilos.patrulla}>
              <Caballero escala={3} interactivo />
            </span>
          </span>

          {[dias.slice(0, 5), dias.slice(5, 10)].map((fila, f) => (
            <ol key={f} className={`${estilos.regalos} ${f === 0 ? estilos.delante : estilos.detras}`} aria-label={f === 0 ? 'Regalos del 16 al 20 de diciembre' : 'Regalos del 21 al 25 de diciembre'}>
              {fila.map((d, i) => (
                <li key={d.dia} className={estilos.hueco} style={{ '--i': i + f * 5 } as CSSProperties}>
                  <CajaRegalo dia={d} manana={manana} onAbrir={onAbrir} onBloqueada={onBloqueada} diseno={FORMAS[(i + f * 5) % FORMAS.length]} />
                </li>
              ))}
            </ol>
          ))}

          <span className={estilos.nieve} aria-hidden="true">
            {COPOS.map((c, i) => (
              <i key={i} style={{ '--x': `${c.x}%`, '--z': `${c.z}px`, '--dur': `${c.dur}s`, '--ret': `${c.retraso}s`, '--tam': `${c.tam}px` } as CSSProperties} />
            ))}
          </span>
        </div>
      </div>
    </div>
  );
}
