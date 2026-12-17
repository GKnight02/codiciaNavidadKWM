import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { api, ErrorApi, fechaLarga, mensajeDeError, type Modo } from '../api/cliente';
import { BotonPixel } from '../componentes/BotonPixel/BotonPixel';
import { Confeti } from '../componentes/Confeti/Confeti';
import { Dialogo } from '../componentes/Dialogo/Dialogo';
import { Caballero } from '../componentes/Caballero/Caballero';
import { Cargando, ErrorPixel } from '../componentes/Estados/Estados';
import { NivelSuperado } from '../componentes/NivelSuperado/NivelSuperado';
import { TarjetaVale } from '../componentes/TarjetaVale/TarjetaVale';
import { JUEGOS } from '../juegos/registro';
import { ContextoJuego } from '../juegos/comun';
import { MediaPremio } from '../componentes/MediaPremio/MediaPremio';
import { tocar } from '../hooks/useSonido';
import type { DiaDetalle, Partida, RespuestaRonda, Resultado, Vale } from '../tipos';
import comun from './vistas.module.css';
import estilos from './Dia.module.css';

type Props = {
  n: number;
  modo: Modo;
  onVolver: () => void;
  onVales: () => void;
  onCompletado: () => void;
  onSinSesion: () => void;
};

/** "2026-12-21" del día n (el 1 es el 21 de diciembre). */
const fechaDelDia = (n: number) => `2026-12-${20 + n}`;

/** Carga el juego del día y maneja partidas, pistas y el sacrificio ganado. */
export function Dia({ n, modo, onVolver, onVales, onCompletado, onSinSesion }: Props) {
  const [detalle, setDetalle] = useState<DiaDetalle | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [pistas, setPistas] = useState<string[]>([]);
  const [vale, setVale] = useState<Vale | null>(null);
  const [nuevo, setNuevo] = useState(false);
  const [jugarOtraVez, setJugarOtraVez] = useState(false);
  const [partida, setPartida] = useState(0);
  /** sprite del premio mientras se muestra "nivel superado" */
  const [celebrando, setCelebrando] = useState<string | null>(null);
  const fallos = useRef(0);
  const temporizador = useRef(0);

  useEffect(() => () => window.clearTimeout(temporizador.current), []);
  const avisos = useRef({ onCompletado, onSinSesion });
  avisos.current = { onCompletado, onSinSesion };

  const cargar = useCallback(async () => {
    setError(null);
    try {
      const d = await api.dia(n, modo);
      setDetalle(d);
      setPistas(d.pistas);
      setVale(d.vale);
    } catch (e) {
      if (e instanceof ErrorApi && e.estado === 401) avisos.current.onSinSesion();
      else setError(e);
    }
  }, [n, modo]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const manejar = useCallback((r: Resultado) => {
    if (r.pistas?.length) setPistas(r.pistas);
    if (!r.correcto) {
      fallos.current++;
      return;
    }
    if (r.vale) {
      const ganado = r.vale;
      if (!r.prueba && !r.yaCompletado) avisos.current.onCompletado();
      window.clearTimeout(temporizador.current);
      // Primero la pantalla de "nivel superado"; después, el sacrificio.
      setCelebrando(ganado.premio_sprite);
      tocar('nivel');
      temporizador.current = window.setTimeout(() => {
        tocar('premio');
        setCelebrando(null);
        setVale(ganado);
        setNuevo(!r.yaCompletado);
        setJugarOtraVez(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }, 2600);
    }
  }, []);

  const fallar = useCallback((e: unknown) => {
    if (e instanceof ErrorApi && e.estado === 401) avisos.current.onSinSesion();
    return mensajeDeError(e);
  }, []);

  const iniciarPartida = useCallback(async (): Promise<Partida | { error: string }> => {
    try {
      return await api.partida(n, modo);
    } catch (e) {
      return { error: fallar(e) };
    }
  }, [n, modo, fallar]);

  const enviarPuntaje = useCallback(
    async (p: number, id: string): Promise<Resultado> => {
      try {
        const r = await api.puntaje(n, p, id, modo, fallos.current);
        manejar(r);
        return r;
      } catch (e) {
        return { correcto: false, intentos: 0, pistas: [], vale: null, error: fallar(e) };
      }
    },
    [n, modo, manejar, fallar],
  );

  const responderRonda = useCallback(
    async (id: string, respuesta: string): Promise<RespuestaRonda> => {
      try {
        const r = await api.ronda(n, id, respuesta, modo, fallos.current);
        if (r.resultado) manejar(r.resultado);
        return r;
      } catch (e) {
        return { correcto: false, tarde: false, aciertos: 0, errores: 0, fin: null, error: fallar(e) };
      }
    },
    [n, modo, manejar, fallar],
  );

  const prueba = modo !== 'ella';
  const encabezado = (
    <header className={comun.encabezado}>
      <BotonPixel variante="noche" tamano="chico" onClick={onVolver} className={comun.volver}>
        ◀ {prueba ? 'Panel' : 'Al árbol'}
      </BotonPixel>
      <div className={comun.bloque}>
        <p className={estilos.numero}>
          Regalo {n} · {fechaLarga(fechaDelDia(n))} {prueba && <span className={comun.insignia}>Vista previa</span>}
        </p>
        {detalle && <h1 className={estilos.titulo}>{detalle.titulo}</h1>}
      </div>
    </header>
  );

  if (error) {
    const aunNo = error instanceof ErrorApi && error.codigo === 'aun_no';
    if (aunNo && modo === 'ella') {
      return (
        <main className={`${comun.pagina} ${comun.angosta}`}>
          {encabezado}
          <section className={estilos.trampa} role="alert">
            <Caballero guion="niega" escala={6} />
            <h2 className={estilos.trampaTitulo}>Ni lo intentes.</h2>
            <p>Este regalo se abre el {fechaLarga(fechaDelDia(n))}. El caballero oscuro lo está vigilando.</p>
            <BotonPixel onClick={onVolver}>Volver al árbol</BotonPixel>
          </section>
        </main>
      );
    }
    return (
      <main className={`${comun.pagina} ${comun.angosta}`}>
        {encabezado}
        <ErrorPixel mensaje={mensajeDeError(error)} onReintentar={aunNo ? undefined : cargar} />
      </main>
    );
  }

  if (!detalle) {
    return (
      <main className={`${comun.pagina} ${comun.angosta}`}>
        {encabezado}
        <Cargando texto="Desenvolviendo el regalo" />
      </main>
    );
  }

  const Juego = JUEGOS[detalle.tipo];
  const mostrarPremio = vale && !jugarOtraVez;
  const contexto = { dificultad: 'dificil' as const, ambiente: null };

  return (
    <main className={`${comun.pagina} ${comun.angosta}`}>
      {encabezado}

      {mostrarPremio ? (
        <section className={`${comun.pila} aparecer`}>
          {nuevo && <Confeti />}
          <Dialogo
            texto={nuevo ? 'Hmph. Lo lograste. Toma, tu sacrificio:' : 'Este ya me lo ganaste. No me lo recuerdes.'}
            personaje="caballero_cruzado_sonrojo"
            nombre="Caballero oscuro"
          />
          {vale.media_premio && <MediaPremio src={vale.media_premio} />}
          <TarjetaVale vale={vale} nueva={nuevo} />
          <div className={comun.acciones}>
            {!prueba && (
              <BotonPixel icono="vale" onClick={onVales}>
                Mis sacrificios
              </BotonPixel>
            )}
            <BotonPixel variante="secundario" onClick={onVolver}>
              {prueba ? 'Volver al panel' : 'Al árbol'}
            </BotonPixel>
            <BotonPixel
              variante="noche"
              onClick={() => {
                setJugarOtraVez(true);
                setNuevo(false);
                setPartida((p) => p + 1);
              }}
            >
              Jugar otra vez
            </BotonPixel>
          </div>
        </section>
      ) : (
        <section className={comun.pila}>
          {celebrando && <NivelSuperado dia={n} premio={celebrando} />}
          <div className={estilos.juego}>
            {Juego ? (
              <ContextoJuego.Provider value={contexto}>
                <Suspense fallback={<Cargando />}>
                  <Juego
                    key={partida}
                    config={detalle.config}
                    dia={n}
                    iniciarPartida={iniciarPartida}
                    enviarPuntaje={enviarPuntaje}
                    responderRonda={responderRonda}
                    pista={pistas[pistas.length - 1]}
                  />
                </Suspense>
              </ContextoJuego.Provider>
            ) : (
              <p className={estilos.sinJuego}>TODO: el tipo de juego “{detalle.tipo}” no existe en juegos/registro.ts</p>
            )}
          </div>

          {pistas.length > 0 && (
            <div className={estilos.pistas}>
              <Dialogo
                key={pistas.length}
                texto={pistas[pistas.length - 1]}
                personaje="caballero_cruzado_mira"
                nombre={pistas.length > 1 ? `Pista ${pistas.length} (no te acostumbres)` : 'Una pista (solo porque das pena)'}
              />
              {pistas.length > 1 && (
                <ul className={estilos.anteriores}>
                  {pistas.slice(0, -1).map((p, i) => (
                    <li key={i}>
                      Pista {i + 1}: {p}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>
      )}
    </main>
  );
}
