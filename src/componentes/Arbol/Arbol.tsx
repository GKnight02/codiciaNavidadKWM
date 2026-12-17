import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Sprite } from '../../sprites/Sprite';
import { generarArbol } from '../../sprites/dibujos/sacrificios';
import { CajaRegalo } from '../CajaRegalo/CajaRegalo';
import { Caballero } from '../Caballero/Caballero';
import type { DiaResumen } from '../../tipos';
import estilos from './Arbol.module.css';

type Props = {
  dias: DiaResumen[];
  completados: number;
  manana: string;
  onAbrir: (n: number) => void;
  onBloqueada: (d: DiaResumen) => void;
};

/** Forma de cada regalo al pie del árbol (diseños de sprites/dibujos/regalos3d.ts). */
const FORMAS = ['clasica', 'alta', 'sombrerera', 'chata', 'pila'];

/** Ancho natural de la escena, en px (Ajustar la encoge o agranda para que quepa). */
export const ANCHO_ARBOL = 420;

function sinMovimiento() {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/**
 * El árbol de los 5 sacrificios: sus luces se encienden con cada regalo superado y la estrella
 * se prende con el último. Al pie, los 5 regalos (21 al 25 de diciembre) y el caballero oscuro de guardia.
 */
export function Arbol({ dias, completados, manana, onAbrir, onBloqueada }: Props) {
  const [destello, setDestello] = useState<0 | 1>(0);

  useEffect(() => {
    if (sinMovimiento() || completados === 0) return;
    const id = window.setInterval(() => setDestello((d) => (d ? 0 : 1)), 700);
    return () => window.clearInterval(id);
  }, [completados]);

  const dibujo = useMemo(() => generarArbol(completados, destello), [completados, destello]);

  return (
    <div className={`${estilos.escena} ${completados >= 5 ? estilos.completo : ''}`} style={{ width: ANCHO_ARBOL } as CSSProperties}>
      <span className={estilos.halo} aria-hidden="true" />
      <Sprite dibujo={dibujo} escala={6} className={estilos.arbol} titulo={`Árbol con ${completados} de 5 luces encendidas`} />
      <span className={estilos.guardia}>
        <Caballero escala={3} interactivo />
      </span>
      <ol className={estilos.regalos} aria-label="Los 5 regalos">
        {dias.map((d, i) => (
          <li key={d.dia} className={estilos.hueco} style={{ '--i': i } as CSSProperties}>
            <CajaRegalo dia={d} manana={manana} onAbrir={onAbrir} onBloqueada={onBloqueada} diseno={FORMAS[i % FORMAS.length]} />
          </li>
        ))}
      </ol>
    </div>
  );
}
