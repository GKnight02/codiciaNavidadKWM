import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { BotonPixel } from '../../componentes/BotonPixel/BotonPixel';
import { Sprite } from '../../sprites/Sprite';
import { Marcador, Portada, Reloj, textoDerrota, usePartida, useReloj, estilosConsola as e } from '../consola';
import { tocar } from '../../hooks/useSonido';
import type { PropsJuego, Reglas, Ronda } from '../../tipos';
import estilos from './Engano.module.css';

type Config = { enunciado: string; meta?: number; latas?: number; segundos?: number };
/** Separación entre vasos, en px. */
const PASO = 96;

/**
 * Detecta el engaño: frases de verdad o mentira y, en medio, el trilero que esconde la lata.
 * Cada error es una lata de Mike's: la pantalla se mece, se nubla y los botones se cambian de lugar.
 */
export default function Engano({ config, iniciarPartida, responderRonda }: PropsJuego<Config>) {
  const { partida, empezar, pidiendo, error } = usePartida(iniciarPartida);
  const [ronda, setRonda] = useState<Ronda | null>(null);
  const [reglas, setReglas] = useState<Reglas | null>(null);
  const [marcas, setMarcas] = useState({ aciertos: 0, errores: 0 });
  const [ocupado, setOcupado] = useState(false);
  const [veredicto, setVeredicto] = useState<string | null>(null);
  const [revelar, setRevelar] = useState<number | null>(null);
  const [mezclando, setMezclando] = useState(false);
  const [anterior, setAnterior] = useState<{ titulo: string; detalle?: string } | null>(null);
  /** Trile: posición (0..2) de cada vaso. */
  const [posiciones, setPosiciones] = useState([0, 1, 2]);
  const [mostrarLata, setMostrarLata] = useState<number | null>(null);

  const comenzar = useCallback(async () => {
    const p = await empezar();
    if (!p?.ronda) return;
    setReglas(p.reglas ?? null);
    setMarcas({ aciertos: 0, errores: 0 });
    setVeredicto(null);
    setRevelar(null);
    setOcupado(false);
    setRonda(p.ronda);
  }, [empezar]);

  // animación del trilero: muestra la lata, la tapa y mezcla los vasos
  const trile = ronda?.tipo === 'trile' ? ronda : null;
  useEffect(() => {
    if (!trile) return;
    let vivo = true;
    const pos = [0, 1, 2];
    setPosiciones([...pos]);
    setMostrarLata(trile.inicio);
    setMezclando(true);
    const timers: number[] = [];
    timers.push(window.setTimeout(() => vivo && setMostrarLata(null), 1000));
    trile.cambios.forEach(([a, b], i) => {
      timers.push(
        window.setTimeout(() => {
          if (!vivo) return;
          const va = pos.indexOf(a);
          const vb = pos.indexOf(b);
          pos[va] = b;
          pos[vb] = a;
          setPosiciones([...pos]);
          tocar('raspar');
        }, 1200 + i * trile.ms),
      );
    });
    timers.push(window.setTimeout(() => vivo && setMezclando(false), 1200 + trile.cambios.length * trile.ms));
    return () => {
      vivo = false;
      timers.forEach(clearTimeout);
    };
  }, [trile]);

  const responder = useCallback(
    async (respuesta: string) => {
      if (!partida || !ronda || ocupado) return;
      setOcupado(true);
      const r = await responderRonda(partida.id, respuesta);
      if (r.error) {
        setRonda(null);
        setAnterior({ titulo: 'Algo falló', detalle: r.error });
        return;
      }
      setMarcas({ aciertos: r.aciertos, errores: r.errores });
      if (r.revelar !== undefined) setRevelar(r.revelar);
      setVeredicto(r.correcto ? 'No te la creíste.' : r.tarde ? 'Muy lenta. Toma, otra lata.' : 'Te engañé. Toma, otra lata.');
      tocar(r.correcto ? 'moneda' : 'trago');
      await new Promise((ok) => setTimeout(ok, r.revelar !== undefined ? 1500 : r.correcto ? 700 : 1200));
      setRevelar(null);
      setVeredicto(null);
      if (r.fin) {
        setRonda(null);
        if (r.fin === 'perdida' || !r.resultado?.correcto)
          setAnterior(textoDerrota(r.resultado ?? null, `Cuatro latas de Mike's y ${r.aciertos} aciertos. Ya no distingues nada.`));
        return;
      }
      setOcupado(false);
      if (r.siguiente) setRonda(r.siguiente);
    },
    [partida, ronda, ocupado, responderRonda],
  );

  const segundos = ronda?.segundos ?? config.segundos ?? 15;
  const corre = !!ronda && !ocupado && !mezclando;
  const queda = useReloj(segundos, ronda?.numero, corre, () => void responder(''));

  // con 2 latas o más, Verdad y Engaño a veces se cambian de lado
  const invertidos = useMemo(() => marcas.errores >= 2 && ((ronda?.numero ?? 0) * 7 + marcas.errores) % 3 !== 0, [marcas.errores, ronda?.numero]);
  const raiz = useRef<HTMLElement>(null);

  if (!ronda) {
    return (
      <section className={e.consola}>
        <Portada
          enunciado={config.enunciado}
          reglas={[
            `Junta ${config.meta ?? 8} aciertos: frases (¿verdad o engaño?) y el trilero de la lata.`,
            `Cada error es una lata de Mike's. Con ${config.latas ?? 4} pierdes.`,
            'Mientras más latas, más difícil ver bien.',
          ]}
          boton="Salud"
          pidiendo={pidiendo}
          error={error}
          onEmpezar={comenzar}
          anterior={anterior}
        />
      </section>
    );
  }

  const latas = config.latas ?? 4;
  const estiloMareo = { '--mareo': marcas.errores } as CSSProperties;
  const botones = [
    <BotonPixel key="v" variante="hoja" onClick={() => void responder('verdad')} disabled={ocupado} sonido={false} ancho>
      Verdad
    </BotonPixel>,
    <BotonPixel key="e" variante="fresa" onClick={() => void responder('engano')} disabled={ocupado} sonido={false} ancho>
      Engaño
    </BotonPixel>,
  ];

  return (
    <section ref={raiz} className={`${e.consola} ${estilos.bar}`} style={estiloMareo} data-mareo={marcas.errores}>
      <Marcador>
        <span>
          Aciertos <b>{marcas.aciertos}</b>/{reglas?.meta ?? 8}
        </span>
        <span className={estilos.latas} aria-label={`${marcas.errores} de ${latas} latas`}>
          {Array.from({ length: latas }, (_, i) => (
            <Sprite key={i} dibujo="lata" escala={2} className={i < marcas.errores ? estilos.vacia : estilos.llena} />
          ))}
        </span>
      </Marcador>
      <Reloj queda={corre ? queda : ocupado ? 0 : 1} segundos={segundos} />

      <div className={estilos.mareado}>
        {ronda.tipo === 'frase' && (
          <>
            <p className={estilos.etiqueta}>¿Verdad o engaño?</p>
            <p className={estilos.frase} key={ronda.numero}>
              {ronda.texto}
            </p>
            <div className={estilos.botones}>{invertidos ? [...botones].reverse() : botones}</div>
          </>
        )}
        {ronda.tipo === 'trile' && (
          <>
            <p className={estilos.etiqueta}>{mezclando ? 'Mira bien la lata…' : '¿Bajo qué vaso está?'}</p>
            <div className={estilos.mesa} style={{ '--ms': `${trile?.ms ?? 300}ms` } as CSSProperties}>
              {posiciones.map((p, vaso) => {
                const levantado = revelar === p || (mostrarLata !== null && mostrarLata === p);
                return (
                  <button
                    key={vaso}
                    type="button"
                    className={`${estilos.vaso} ${levantado ? estilos.levantado : ''}`}
                    style={{ transform: `translateX(${(p - 1) * PASO}px)` }}
                    disabled={mezclando || ocupado}
                    onClick={() => void responder(String(p))}
                    aria-label={`Vaso ${p + 1}`}
                  >
                    <Sprite dibujo="vaso" escala={4} className={estilos.taza} />
                  </button>
                );
              })}
              {(mostrarLata !== null || revelar !== null) && (
                <Sprite dibujo="lata" escala={3} className={estilos.lataMesa} style={{ transform: `translateX(${((revelar ?? mostrarLata ?? 1) - 1) * PASO}px)` }} />
              )}
            </div>
          </>
        )}
      </div>
      <p className={estilos.veredicto} role="status">
        {veredicto ?? ' '}
      </p>
    </section>
  );
}
