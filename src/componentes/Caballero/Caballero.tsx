import { useEffect, useState, type CSSProperties } from 'react';
import { Sprite } from '../../sprites/Sprite';
import estilos from './Caballero.module.css';

/** Cada guion es una lista de [cuadro, milisegundos]. Se repite en bucle desde `desde`. */
type Paso = [string, number];
type Guion = { pasos: Paso[]; desde: number };

const REPOSO: Paso[] = [
  ['caballero_cruzado', 900],
  ['caballero_cruzado_b', 800],
  ['caballero_cruzado', 700],
  ['caballero_cruzado_mira', 900],
  ['caballero_cruzado', 600],
  ['caballero_a', 700],
  ['caballero_b', 600],
  ['caballero_parpadeo', 140],
  ['caballero_a', 500],
  ['caballero_espada', 700],
  ['caballero_a', 400],
];

const GUIONES = {
  /** Reposo tsundere: brazos cruzados, mira a otro lado, alza la espada como si nada. */
  reposo: { pasos: REPOSO, desde: 0 },
  /** Llega: reverencia a regañadientes, se cruza de brazos y se sonroja. */
  entrada: {
    pasos: [['caballero_reverencia', 700], ['caballero_cruzado', 500], ['caballero_cruzado_mira', 700], ['caballero_cruzado_sonrojo', 900], ['caballero_cruzado_mira', 600], ...REPOSO],
    desde: 5,
  },
  /** Celebra con la espada en alto (y lo niega después). */
  celebra: {
    pasos: [['caballero_espada', 420], ['caballero_feliz', 260], ['caballero_espada', 420], ['caballero_cruzado_sonrojo', 600]],
    desde: 0,
  },
  /** Niega con la cabeza: «no se hace trampa». */
  niega: {
    pasos: [
      ['caballero_niega_centro', 350],
      ['caballero_niega_izq1', 70],
      ['caballero_niega_izq', 220],
      ['caballero_niega_izq1', 70],
      ['caballero_niega_centro', 60],
      ['caballero_niega_der1', 70],
      ['caballero_niega_der', 220],
      ['caballero_niega_der1', 70],
      ['caballero_niega_centro', 60],
      ['caballero_niega_izq1', 70],
      ['caballero_niega_izq', 220],
      ['caballero_niega_izq1', 70],
      ['caballero_niega_centro', 60],
      ['caballero_niega_der1', 70],
      ['caballero_niega_der', 220],
      ['caballero_niega_der1', 70],
      ['caballero_cruzado', 700],
    ],
    desde: 0,
  },
} satisfies Record<string, Guion>;

export type GuionCaballero = keyof typeof GUIONES;

function sinMovimiento() {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

type Props = {
  guion?: GuionCaballero;
  escala?: number;
  className?: string;
  /** Si es true, un toque lo hace saltar y alzar la espada. */
  interactivo?: boolean;
};

/**
 * El caballero oscuro, vivo: cambia de pose en un bucle, sube y baja al respirar,
 * y al tocarlo salta. Con movimiento reducido se queda en su pose de reposo.
 */
export function Caballero({ guion = 'reposo', escala = 3, className, interactivo }: Props) {
  const [paso, setPaso] = useState(0);
  const [salto, setSalto] = useState(0);
  const [propio, setPropio] = useState<GuionCaballero | null>(null);
  const actual: Guion = GUIONES[propio ?? guion];

  // Al cambiar de guion se vuelve a empezar.
  useEffect(() => setPaso(0), [guion, propio]);

  useEffect(() => {
    if (sinMovimiento()) return;
    const [, ms] = actual.pasos[paso] ?? actual.pasos[0];
    const id = window.setTimeout(() => {
      const siguiente = paso + 1;
      if (siguiente >= actual.pasos.length) {
        if (propio) setPropio(null);
        else setPaso(actual.desde);
      } else setPaso(siguiente);
    }, ms);
    return () => window.clearTimeout(id);
  }, [paso, actual, propio]);

  const cuadro = sinMovimiento() ? 'caballero_cruzado' : (actual.pasos[paso] ?? actual.pasos[0])[0];

  function tocar() {
    if (!interactivo) return;
    setSalto((n) => n + 1);
    setPropio('celebra');
  }

  const cuerpo = (
    <span key={salto} className={`${estilos.cuerpo} ${salto ? estilos.salta : ''}`}>
      <Sprite dibujo={cuadro} escala={escala} titulo="El caballero oscuro" />
    </span>
  );

  return (
    <span className={`${estilos.caballero} ${className ?? ''}`} style={{ '--escala': escala } as CSSProperties}>
      {interactivo ? (
        <button type="button" className={estilos.boton} onClick={tocar} aria-label="Molestar al caballero oscuro">
          {cuerpo}
        </button>
      ) : (
        cuerpo
      )}
      <span className={estilos.sombra} aria-hidden="true" />
    </span>
  );
}
