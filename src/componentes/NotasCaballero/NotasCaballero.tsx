import { useState } from 'react';
import { Caballero } from '../Caballero/Caballero';
import { diaDelMes } from '../../fechas';
import estilos from './NotasCaballero.module.css';

export type Nota = { dia: number; mensaje: string | null };

type Props = {
  notas: Nota[];
  /** Ocupa todo el alto que le den (la lista se desliza dentro) en vez de un máximo fijo. */
  ajustada?: boolean;
};

/**
 * Los mensajes del caballero oscuro de los regalos ya superadas, del último al primero.
 * Cada nota aparece cuando se gana el vale de ese día; no revela nada de los días que faltan.
 */
export function NotasCaballero({ notas, ajustada }: Props) {
  const ordenadas = [...notas].sort((a, b) => b.dia - a.dia);
  // 0 = el más nuevo. Si llega un mensaje nuevo, vuelve a mostrarse ese.
  const [indice, setIndice] = useState(0);
  const [vistas, setVistas] = useState(ordenadas.length);
  if (vistas !== ordenadas.length) {
    setVistas(ordenadas.length);
    setIndice(0);
  }
  const ir = (i: number) => setIndice(Math.max(0, Math.min(ordenadas.length - 1, i)));
  const actual = ordenadas[Math.min(indice, ordenadas.length - 1)];
  return (
    <section className={`${estilos.panel} ${ajustada ? estilos.ajustada : ''}`} aria-label="Mensajes del caballero oscuro">
      <header className={estilos.cabecera}>
        <Caballero escala={2} />
        <div>
          <h2 className={estilos.titulo}>El caballero oscuro murmura</h2>
          <p className={estilos.cuenta}>
            {ordenadas.length === 0
              ? 'No tiene nada que decirles (todavía)'
              : ordenadas.length === 1
                ? '1 cosa que se le escapó'
                : `${ordenadas.length} cosas que se le escaparon`}
          </p>
        </div>
      </header>

      {ordenadas.length === 0 ? (
        <p className={estilos.vacio}>Ganen su primera codicia y quizá suelte algo. Quizá.</p>
      ) : (
        <>
          <article key={actual.dia} className={`${estilos.nota} ${indice === 0 ? estilos.reciente : ''}`} aria-live="polite">
            <span className={estilos.dia}>Dic {diaDelMes(actual.dia)}</span>
            <p className={estilos.texto}>{actual.mensaje?.trim() || `TODO: mensaje del día ${actual.dia}`}</p>
          </article>
          <nav className={estilos.paginas} aria-label="Elegir mensaje">
            <button type="button" className={estilos.flecha} onClick={() => ir(indice + 1)} disabled={indice >= ordenadas.length - 1} aria-label="Mensaje anterior">
              ‹
            </button>
            <ol className={estilos.puntos}>
              {[...ordenadas].reverse().map((n) => (
                <li key={n.dia}>
                  <button
                    type="button"
                    className={`${estilos.punto} ${n.dia === actual.dia ? estilos.activo : ''}`}
                    onClick={() => ir(ordenadas.findIndex((o) => o.dia === n.dia))}
                    aria-label={`Mensaje del ${diaDelMes(n.dia)} de diciembre`}
                    aria-current={n.dia === actual.dia ? 'true' : undefined}
                  >
                    {diaDelMes(n.dia)}
                  </button>
                </li>
              ))}
            </ol>
            <button type="button" className={estilos.flecha} onClick={() => ir(indice - 1)} disabled={indice <= 0} aria-label="Mensaje siguiente">
              ›
            </button>
          </nav>
        </>
      )}
    </section>
  );
}
