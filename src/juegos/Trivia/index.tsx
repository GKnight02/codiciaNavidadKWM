import { useCallback, useState } from 'react';
import { BotonPixel } from '../../componentes/BotonPixel/BotonPixel';
import { Marcador, Portada, Reloj, textoDerrota, usePartida, useReloj, estilosConsola as e } from '../consola';
import { tocar } from '../../hooks/useSonido';
import type { PropsJuego, Reglas, Ronda } from '../../tipos';
import estilos from './Trivia.module.css';

type Config = { enunciado: string; preguntas?: number; segundos?: number; fallos_max?: number };
type Pregunta = Extract<Ronda, { tipo: 'pregunta' }>;

/**
 * Trivia de Marvel contra reloj. El servidor manda una pregunta a la vez, con las opciones
 * barajadas, y es el único que sabe cuál es la correcta.
 */
export default function Trivia({ config, iniciarPartida, responderRonda }: PropsJuego<Config>) {
  const { partida, empezar, pidiendo, error } = usePartida(iniciarPartida);
  const [ronda, setRonda] = useState<Pregunta | null>(null);
  const [reglas, setReglas] = useState<Reglas | null>(null);
  const [marcas, setMarcas] = useState({ aciertos: 0, errores: 0 });
  const [elegida, setElegida] = useState<number | null>(null);
  const [veredicto, setVeredicto] = useState<'bien' | 'mal' | 'tarde' | null>(null);
  const [anterior, setAnterior] = useState<{ titulo: string; detalle?: string } | null>(null);

  const comenzar = useCallback(async () => {
    const p = await empezar();
    if (!p || p.ronda?.tipo !== 'pregunta') return;
    setReglas(p.reglas ?? null);
    setMarcas({ aciertos: 0, errores: 0 });
    setElegida(null);
    setVeredicto(null);
    setRonda(p.ronda);
  }, [empezar]);

  const responder = useCallback(
    async (i: number | null) => {
      if (!partida || !ronda || elegida !== null || veredicto) return;
      setElegida(i ?? -1);
      const r = await responderRonda(partida.id, i === null ? '' : String(i));
      if (r.error) {
        setRonda(null);
        setAnterior({ titulo: 'Algo falló', detalle: r.error });
        return;
      }
      setVeredicto(r.correcto ? 'bien' : r.tarde || i === null ? 'tarde' : 'mal');
      tocar(r.correcto ? 'moneda' : 'error');
      setMarcas({ aciertos: r.aciertos, errores: r.errores });
      await new Promise((ok) => setTimeout(ok, r.correcto ? 650 : 1100));
      if (r.fin) {
        setRonda(null);
        if (r.fin === 'perdida' || !r.resultado?.correcto)
          setAnterior(textoDerrota(r.resultado ?? null, `${r.aciertos} de ${reglas?.meta ?? 10}. Te faltó Marvel.`));
        return;
      }
      setElegida(null);
      setVeredicto(null);
      if (r.siguiente?.tipo === 'pregunta') setRonda(r.siguiente);
    },
    [partida, ronda, elegida, veredicto, responderRonda, reglas],
  );

  const segundos = ronda?.segundos ?? config.segundos ?? 12;
  const queda = useReloj(segundos, ronda?.numero, !!ronda && elegida === null, () => void responder(null));

  if (!ronda) {
    return (
      <section className={e.consola}>
        <Portada
          enunciado={config.enunciado}
          reglas={[
            `${config.preguntas ?? 10} preguntas, ${segundos} segundos cada una.`,
            `Solo se perdona ${config.fallos_max ?? 1} error. El segundo te saca.`,
            'Las preguntas y el orden cambian cada vez.',
          ]}
          boton="Que empiece"
          pidiendo={pidiendo}
          error={error}
          onEmpezar={comenzar}
          anterior={anterior}
        />
      </section>
    );
  }

  const meta = reglas?.meta ?? 10;
  const vidas = (reglas?.fallos_max ?? 1) + 1 - marcas.errores;
  return (
    <section className={e.consola}>
      <Marcador>
        <span>
          Pregunta <b>{marcas.aciertos + marcas.errores + 1}</b>
        </span>
        <span>
          Aciertos <b>{marcas.aciertos}</b>/{meta}
        </span>
        <span aria-label={`${vidas} vidas`}>{'♥'.repeat(Math.max(0, vidas))}</span>
      </Marcador>
      <Reloj queda={elegida === null ? queda : 0} segundos={segundos} />
      <p className={estilos.pregunta} key={ronda.numero}>
        {ronda.texto}
      </p>
      <div className={estilos.opciones}>
        {ronda.opciones.map((o, i) => (
          <BotonPixel
            key={`${ronda.numero}-${i}`}
            variante={elegida === i ? (veredicto === 'bien' ? 'hoja' : veredicto ? 'fresa' : 'secundario') : 'noche'}
            onClick={() => void responder(i)}
            disabled={elegida !== null}
            sonido={false}
            ancho
          >
            {o}
          </BotonPixel>
        ))}
      </div>
      <p className={estilos.veredicto} role="status">
        {veredicto === 'bien' ? 'Bien. Supongo.' : veredicto === 'mal' ? 'Nop.' : veredicto === 'tarde' ? 'Se acabó el tiempo.' : ' '}
      </p>
    </section>
  );
}
