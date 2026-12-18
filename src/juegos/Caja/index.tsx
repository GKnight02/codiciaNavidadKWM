import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Sprite } from '../../sprites/Sprite';
import { Marcador, Portada, textoDerrota, usePartida, estilosConsola as e } from '../consola';
import { aleatorio, barajar } from '../azar';
import { useEnvio } from '../comun';
import { Confeti } from '../../componentes/Confeti/Confeti';
import { tocar, tono } from '../../hooks/useSonido';
import type { PropsJuego } from '../../tipos';
import estilos from './Caja.module.css';

type Config = { enunciado: string; intentos: number; posiciones?: number; minimo_seg: number };
type Intento = { simbolos: number[]; fijos: number; sueltos: number; ausentes: number };

/** Los 6 símbolos de la caja fuerte. */
const SIMBOLOS = ['estrella', 'corazon', 'campana', 'baston', 'arbolito', 'bola_roja'];
const NOMBRES = ['estrella', 'corazón', 'campana', 'bastón', 'arbolito', 'bola'];
/** Las notas de la libreta: ? (sin idea), está en el código, no va. */
const ESTADOS_NOTA = ['', 'esta', 'no'] as const;
const pausa = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

/**
 * «La caja fuerte»: el código tiene 4 símbolos distintos de 6 posibles. Cada intento dice cuántos están en su lugar,
 * cuántos están en el código pero mal puestos y cuántos no van; pero no cuáles: a deducirlo. Hay una libreta para anotar.
 */
export default function Caja({ config, iniciarPartida, enviarPuntaje }: PropsJuego<Config>) {
  const posiciones = config.posiciones ?? 4;
  const maxIntentos = config.intentos;
  const { partida, empezar, pidiendo, error } = usePartida(iniciarPartida);
  const [jugando, setJugando] = useState(false);
  const [codigo, setCodigo] = useState<number[]>([]);
  const [actual, setActual] = useState<(number | null)[]>([]);
  const [historial, setHistorial] = useState<Intento[]>([]);
  const [notas, setNotas] = useState<number[]>(Array(6).fill(0));
  const [frase, setFrase] = useState('');
  const [fin, setFin] = useState<null | 'abierta' | 'cerrada'>(null);
  const [giro, setGiro] = useState(0);
  const [saltito, setSaltito] = useState(-1);
  const [anterior, setAnterior] = useState<{ titulo: string; detalle?: string } | null>(null);
  const inicio = useRef(0);
  const lista = useRef<HTMLOListElement>(null);
  const { enviar } = useEnvio();

  useEffect(() => {
    if (lista.current) lista.current.scrollTop = lista.current.scrollHeight;
  }, [historial.length]);

  const comenzar = useCallback(async () => {
    const p = await empezar();
    if (!p) return;
    const azar = aleatorio(p.semilla);
    setCodigo(barajar([0, 1, 2, 3, 4, 5], azar).slice(0, posiciones));
    setActual(Array(posiciones).fill(null));
    setHistorial([]);
    setNotas(Array(6).fill(0));
    setFrase('Elige 4 símbolos y prueba.');
    setFin(null);
    setGiro(0);
    inicio.current = performance.now();
    setJugando(true);
  }, [empezar, posiciones]);

  const terminar = useCallback(
    async (abrio: boolean, intentos: number) => {
      if (!partida) return;
      const espera = Math.max(0, config.minimo_seg * 1000 + 700 - (performance.now() - inicio.current));
      await pausa(abrio ? Math.max(1800, espera) : 1600);
      const r = await enviar(() => enviarPuntaje(abrio ? 1 : 0, partida.id));
      if (r?.correcto) return;
      setJugando(false);
      setAnterior(textoDerrota(r, `La caja no se abrió en ${intentos} intentos.`));
    },
    [partida, enviar, enviarPuntaje, config.minimo_seg],
  );

  function poner(s: number) {
    if (fin) return;
    const i = actual.indexOf(null);
    if (i < 0 || actual.includes(s)) return; // los símbolos del código son distintos: no se repiten
    tono(330 + s * 70, 0.1, 'triangle', 0.08);
    setSaltito(i);
    setActual(actual.map((v, k) => (k === i ? s : v)));
  }

  function quitar(i: number) {
    if (fin || actual[i] === null) return;
    tocar('click');
    setActual(actual.map((v, k) => (k === i ? null : v)));
  }

  async function probar() {
    if (fin || actual.includes(null)) return;
    const simbolos = actual as number[];
    const fijos = simbolos.filter((s, i) => s === codigo[i]).length;
    const sueltos = simbolos.filter((s, i) => s !== codigo[i] && codigo.includes(s)).length;
    const nuevo = [...historial, { simbolos, fijos, sueltos, ausentes: posiciones - fijos - sueltos }];
    setGiro((g) => g + 1);
    setHistorial(nuevo);
    setActual(Array(posiciones).fill(null));
    // el dial gira y los pestillos "cliquean" uno por uno
    for (let k = 0; k < posiciones; k++) tono(500 + k * 110, 0.05, 'square', 0.04);
    if (fijos === posiciones) {
      setFin('abierta');
      setFrase('¡Clic! La caja se abrió.');
      await pausa(500);
      tocar('abrir');
      void terminar(true, nuevo.length);
    } else if (nuevo.length >= maxIntentos) {
      setFin('cerrada');
      setFrase('Se trabó para siempre.');
      await pausa(500);
      tocar('error');
      void terminar(false, nuevo.length);
    } else {
      await pausa(380);
      tocar(fijos > 0 ? 'moneda' : 'paso');
      setFrase(
        fijos === 0 && sueltos === 0
          ? 'Ninguno de esos va en el código.'
          : `${fijos} en su lugar, ${sueltos} mal puestos, ${posiciones - fijos - sueltos} no van.`,
      );
    }
  }

  function anotar(s: number) {
    tocar('click');
    setNotas(notas.map((n, k) => (k === s ? (n + 1) % 3 : n)));
  }

  if (!jugando) {
    return (
      <section className={e.consola}>
        <Portada
          enunciado={config.enunciado}
          reglas={[
            `El código tiene ${posiciones} símbolos distintos, elegidos entre 6.`,
            'Cada intento te dice cuántos están en su lugar, cuántos están en el código pero mal puestos y cuántos no van. Pero no cuáles: a deducirlo.',
            `Tienes ${maxIntentos} intentos y una libreta para anotar tus sospechas.`,
          ]}
          boton="Abrir caja"
          pidiendo={pidiendo}
          error={error}
          onEmpezar={comenzar}
          anterior={anterior}
        />
      </section>
    );
  }

  const quedan = maxIntentos - historial.length;
  return (
    <section className={e.consola}>
      <Marcador>
        <span>
          Intento <b>{Math.min(historial.length + 1, maxIntentos)}</b>/{maxIntentos}
        </span>
        <span>
          Quedan <b>{quedan}</b>
        </span>
      </Marcador>

      <div className={`${estilos.caja} ${fin === 'abierta' ? estilos.abierta : ''} ${fin === 'cerrada' ? estilos.trabada : ''}`}>
        {/* lo que hay dentro, que se ve al abrir */}
        <div className={estilos.interior} aria-hidden="true">
          <span className={estilos.resplandor} />
          <Sprite dibujo="regalo" escala={4} />
        </div>

        <div className={estilos.puerta}>
          <i className={`${estilos.remache} ${estilos.r1}`} />
          <i className={`${estilos.remache} ${estilos.r2}`} />
          <i className={`${estilos.remache} ${estilos.r3}`} />
          <i className={`${estilos.remache} ${estilos.r4}`} />

          <div className={estilos.testigos} aria-hidden="true">
            {Array.from({ length: maxIntentos }, (_, i) => (
              <i key={i} className={`${estilos.testigo} ${i < historial.length ? estilos.usado : ''} ${fin === 'cerrada' ? estilos.alarma : ''} ${fin === 'abierta' ? estilos.verde : ''}`} />
            ))}
          </div>

          <div className={estilos.cuerpo}>
            <ol ref={lista} className={estilos.registro} aria-label="Intentos anteriores">
              {historial.length === 0 && <li className={estilos.vacio}>Aquí aparecen tus intentos.</li>}
              {historial.map((h, n) => (
                <li key={n} className={estilos.fila}>
                  <span className={estilos.numero}>{n + 1}</span>
                  <span className={estilos.simbolos}>
                    {h.simbolos.map((s, k) => (
                      <Sprite key={k} dibujo={SIMBOLOS[s]} titulo={NOMBRES[s]} />
                    ))}
                  </span>
                  <span className={estilos.fichas} aria-label={`${h.fijos} en su lugar, ${h.sueltos} mal puestos, ${h.ausentes} no van`}>
                    <b className={`${estilos.ficha} ${estilos.fijo}`} style={{ '--d': 0 } as CSSProperties} title="En su lugar">
                      {h.fijos}
                    </b>
                    <b className={`${estilos.ficha} ${estilos.suelto}`} style={{ '--d': 1 } as CSSProperties} title="Están en el código pero mal puestos">
                      {h.sueltos}
                    </b>
                    <b className={`${estilos.ficha} ${estilos.ausente}`} style={{ '--d': 2 } as CSSProperties} title="No van en el código">
                      {h.ausentes}
                    </b>
                  </span>
                </li>
              ))}
            </ol>
            <p className={estilos.leyenda} aria-hidden="true">
              <span><i className={estilos.fijo} />en su lugar</span>
              <span><i className={estilos.suelto} />mal puestos</span>
              <span><i className={estilos.ausente} />no van</span>
            </p>
          </div>

          <div className={estilos.panel}>
            <div className={estilos.dial} style={{ transform: `rotate(${giro * 137}deg)` }} aria-hidden="true">
              <i />
            </div>
            <div className={estilos.actual} role="group" aria-label="Tu combinación">
              {actual.map((s, i) => (
                <button key={i} type="button" className={`${estilos.hueco} ${s !== null ? estilos.lleno : ''}`} onClick={() => quitar(i)} aria-label={s === null ? `Hueco ${i + 1} vacío` : `Quitar ${NOMBRES[s]}`}>
                  {s !== null && (
                    <span key={`${i}-${s}`} className={saltito === i ? estilos.pop : ''}>
                      <Sprite dibujo={SIMBOLOS[s]} />
                    </span>
                  )}
                </button>
              ))}
            </div>
            <div className={estilos.manija} aria-hidden="true">
              <i />
            </div>
          </div>
        </div>
      </div>

      <div className={estilos.paleta} role="group" aria-label="Símbolos">
        {SIMBOLOS.map((d, s) => (
          <button key={d} type="button" className={`${estilos.simbolo} ${actual.includes(s) ? estilos.puesto : ''}`} onClick={() => poner(s)} disabled={!!fin} aria-label={NOMBRES[s]}>
            <Sprite dibujo={d} />
          </button>
        ))}
      </div>
      <button type="button" className={estilos.probar} onClick={() => void probar()} disabled={!!fin || actual.includes(null)}>
        Probar combinación
      </button>

      <div className={estilos.libreta}>
        <p className={estilos.libretaTitulo}>Tu libreta (toca para anotar: ? → está → no va)</p>
        <div className={estilos.notas}>
          {SIMBOLOS.map((d, s) => (
            <button key={d} type="button" className={`${estilos.nota} ${estilos[ESTADOS_NOTA[notas[s]] || 'duda']}`} onClick={() => anotar(s)} aria-label={`${NOMBRES[s]}: ${['sin idea', 'está en el código', 'no va'][notas[s]]}`}>
              <Sprite dibujo={d} />
              <i className={estilos.marca} />
            </button>
          ))}
        </div>
      </div>

      <p className={estilos.frase} role="status">
        {frase}
      </p>
      {fin === 'abierta' && <Confeti cantidad={44} />}
    </section>
  );
}
