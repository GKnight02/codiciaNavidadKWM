import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Sprite } from '../../sprites/Sprite';
import { Caballero } from '../Caballero/Caballero';
import type { Vale } from '../../tipos';
import { diaDelMes } from '../../fechas';
import estilos from './TarjetaVale.module.css';

type Props = {
  vale: Pick<Vale, 'dia' | 'premio' | 'premio_sprite' | 'mensaje' | 'estado'>;
  /** Oculta el mensaje (lista compacta). */
  compacta?: boolean;
  /** Animación de entrada al ganarlo: la tarjeta llega y la nota se escribe sola. */
  nueva?: boolean;
  children?: ReactNode;
};

/**
 * Cada día tiene su propio vale, un pergamino de ritual navideño (modelo), una paleta, una textura,
 * un adorno y un rótulo. Ningún par de días repite la combinación.
 * Para cambiar uno: edita su fila. Para un modelo o textura nuevos, defínelos también en el CSS.
 */
type Modelo = 'pergamino' | 'rollo' | 'lacre' | 'quemado' | 'estandarte';
type Textura = 'ninguna' | 'puntos' | 'cuadros' | 'rayas' | 'diagonal' | 'olas' | 'ladrillos' | 'estrellas' | 'cruces';

type Diseno = {
  modelo: Modelo;
  rotulo: string;
  papel: string;
  talon: string;
  acento: string;
  cinta: string;
  textura: Textura;
  adorno: string;
};

const mezcla = (color: string, pct: number) => `color-mix(in srgb, ${color} ${pct}%, var(--hueso))`;
const HUESO = 'var(--hueso)';
const CREMA = 'var(--crema)';

export const DISENOS_VALE: Diseno[] = [
  // regalos 1 a 5 (16 al 20 de dic): los fáciles y medios
  { modelo: 'estandarte', rotulo: 'Tributo de la guerra de nieve', papel: mezcla('var(--fresa)', 14), talon: 'var(--fresa)', acento: 'var(--hoja)', cinta: 'var(--girasol)', textura: 'puntos', adorno: 'bola_roja' },
  { modelo: 'lacre', rotulo: 'Pacto de la caja fuerte', papel: mezcla('var(--azul-claro)', 28), talon: 'var(--azul)', acento: 'var(--fresa)', cinta: 'var(--girasol)', textura: 'cuadros', adorno: 'corazon' },
  { modelo: 'rollo', rotulo: 'Cuota del trineo', papel: HUESO, talon: 'var(--azul-noche)', acento: 'var(--azul)', cinta: 'var(--fresa)', textura: 'olas', adorno: 'trineo' },
  { modelo: 'pergamino', rotulo: 'Cuota del horno', papel: CREMA, talon: 'var(--hoja)', acento: 'var(--hoja)', cinta: 'var(--fresa)', textura: 'ladrillos', adorno: 'arbolito' },
  { modelo: 'quemado', rotulo: 'Concierto de cascabeles', papel: mezcla('var(--azul-claro)', 18), talon: 'var(--girasol)', acento: 'var(--azul-noche)', cinta: 'var(--azul)', textura: 'cruces', adorno: 'campana' },
  // regalos 6 a 10 (21 al 25 de dic): los difíciles
  { modelo: 'pergamino', rotulo: 'Ritual del penal sagrado', papel: CREMA, talon: 'var(--fresa)', acento: 'var(--fresa)', cinta: 'var(--girasol)', textura: 'diagonal', adorno: 'pelota' },
  { modelo: 'rollo', rotulo: 'Pacto de la michi', papel: mezcla('var(--hoja)', 18), talon: 'var(--hoja)', acento: 'var(--hoja)', cinta: 'var(--fresa)', textura: 'cruces', adorno: 'campana' },
  { modelo: 'lacre', rotulo: 'Rito del escudo', papel: HUESO, talon: 'var(--azul)', acento: 'var(--azul)', cinta: 'var(--fresa)', textura: 'estrellas', adorno: 'estrella' },
  { modelo: 'quemado', rotulo: "Brindis de la Mike's", papel: mezcla('var(--girasol)', 28), talon: 'var(--girasol-oscuro)', acento: 'var(--madera)', cinta: 'var(--girasol)', textura: 'puntos', adorno: 'luna' },
  { modelo: 'estandarte', rotulo: 'Banquete del solsticio', papel: CREMA, talon: 'var(--azul-noche)', acento: 'var(--fresa)', cinta: 'var(--hoja)', textura: 'rayas', adorno: 'baston' },
];

/** El diseño de un día (si el día no existe, rota entre los que hay). */
export const disenoDe = (dia: number): Diseno => DISENOS_VALE[(Math.max(1, dia) - 1) % DISENOS_VALE.length];

const SELLOS: Record<Vale['estado'], string> = {
  disponible: 'Listo para cobrar',
  pedido: 'Cobrándose',
  canjeado: 'Cumplido',
};

function sinMovimiento() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** Devuelve cuántas letras mostrar: todas de golpe, o una por una si `activo`. */
function useEscribir(texto: string, activo: boolean) {
  const [letras, setLetras] = useState(() => (activo && !sinMovimiento() ? 0 : texto.length));

  useEffect(() => {
    if (!activo || sinMovimiento()) {
      setLetras(texto.length);
      return;
    }
    setLetras(0);
    let intervalo = 0;
    // espera a que la tarjeta termine de llegar
    const inicio = window.setTimeout(() => {
      intervalo = window.setInterval(() => {
        setLetras((n) => {
          if (n >= texto.length) {
            window.clearInterval(intervalo);
            return n;
          }
          return n + 1;
        });
      }, 32);
    }, 950);
    return () => {
      window.clearTimeout(inicio);
      window.clearInterval(intervalo);
    };
  }, [texto, activo]);

  return [letras, () => setLetras(texto.length)] as const;
}

/** Vale de papel: el premio, su modelo según el día y una notita con el mensaje. */
export function TarjetaVale({ vale, compacta, nueva, children }: Props) {
  const mensaje = vale.mensaje?.trim() || 'TODO: tu mensaje';
  const esTodo = mensaje.startsWith('TODO');
  const diseno = disenoDe(vale.dia);
  const [letras, completar] = useEscribir(mensaje, !!nueva && !compacta);
  const escribiendo = letras < mensaje.length;

  return (
    <article
      className={`${estilos.tarjeta} ${estilos[diseno.modelo]} ${estilos[`t_${diseno.textura}`]} ${estilos[vale.estado]} ${nueva ? estilos.nueva : ''}`}
      style={
        {
          '--inclinacion': `${((vale.dia * 7) % 5) - 2}deg`,
          '--papel': diseno.papel,
          '--talon': diseno.talon,
          '--acento': diseno.acento,
          '--cinta': diseno.cinta,
        } as CSSProperties
      }
    >
      <div className={estilos.talon}>
        <span className={estilos.marcoSprite}>
          <Sprite dibujo={vale.premio_sprite} titulo={vale.premio} className={estilos.sprite} />
        </span>
        <span className={estilos.dia}>Dic {diaDelMes(vale.dia)}</span>
      </div>

      <div className={estilos.cuerpo}>
        <p className={estilos.rotulo}>
          <span className={estilos.titulillo}>
            <Sprite dibujo={diseno.adorno} escala={1} className={estilos.adorno} />
            {diseno.rotulo}
          </span>
          <span className={estilos.numero} aria-hidden="true">
            N.º {String(vale.dia).padStart(2, '0')}
          </span>
        </p>
        <h3 className={estilos.premio}>{vale.premio}</h3>

        {!compacta && (
          <div className={estilos.dedicatoria}>
            <Caballero guion={nueva ? 'entrada' : 'reposo'} escala={2} interactivo className={estilos.caballero} />
            <figure className={`${estilos.nota} ${esTodo ? estilos.todo : ''}`} onClick={completar}>
              <span className={estilos.cinta} aria-hidden="true" />
              <blockquote className={estilos.texto}>
                <span className={estilos.oculto}>{mensaje}</span>
                <span aria-hidden="true">
                  {mensaje.slice(0, letras)}
                  {escribiendo && <span className={estilos.cursor} />}
                  <span className={estilos.resto}>{mensaje.slice(letras)}</span>
                </span>
              </blockquote>
              <figcaption className={estilos.dedicado}>— El caballero oscuro</figcaption>
              <Sprite dibujo="corazon" escala={1} className={estilos.firma} />
            </figure>
          </div>
        )}

        <div className={estilos.pie}>
          {vale.estado === 'disponible' && <span className={estilos.chip}>{SELLOS.disponible}</span>}
          {children}
        </div>
      </div>

      {vale.estado !== 'disponible' && (
        <span className={estilos.sello}>
          {SELLOS[vale.estado]}
        </span>
      )}
    </article>
  );
}
