import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { api, fechaLarga } from '../api/cliente';
import { Ajustar } from '../componentes/Ajustar/Ajustar';
import { Arbol, ANCHO_ARBOL } from '../componentes/Arbol/Arbol';
import { Sprite } from '../sprites/Sprite';
import { BotonPixel } from '../componentes/BotonPixel/BotonPixel';
import { Dialogo } from '../componentes/Dialogo/Dialogo';
import { Trasfondo } from '../componentes/Trasfondo/Trasfondo';
import { NotasCaballero, type Nota } from '../componentes/NotasCaballero/NotasCaballero';
import { usePuntero } from '../hooks/usePuntero';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { TOTAL_REGALOS } from '../fechas';
import type { DiaResumen, Estado } from '../tipos';
import comun from './vistas.module.css';
import estilos from './Calendario.module.css';

type Props = {
  estado: Estado;
  onAbrir: (n: number) => void;
  onVales: () => void;
};

function sumarUnDia(iso: string) {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + 1)).toISOString().slice(0, 10);
}

/** El árbol con los 10 regalos, las codicias ganadas y lo que se le escapó al caballero. */
export function Calendario({ estado, onAbrir, onVales }: Props) {
  const [aviso, setAviso] = useState<{ texto: string; id: number } | null>(null);
  const [notas, setNotas] = useState<Nota[]>([]);
  const [verNotas, setVerNotas] = useState(false);
  const compacto = !useMediaQuery('(min-width: 900px) and (min-height: 620px)');
  const tamano = compacto ? 'chico' : 'normal';
  const temporizador = useRef(0);
  const raiz = useRef<HTMLElement>(null);
  usePuntero(raiz);
  const manana = sumarUnDia(estado.hoy);
  // con los 5 primeros ganados y los 5 difíciles por delante, el caballero lo recuerda junto al árbol
  const venganzaCerca =
    estado.completados < TOTAL_REGALOS &&
    estado.dias.filter((d) => d.dia <= 5).every((d) => d.estado === 'completado');
  const porAbrir = estado.dias.filter((d) => d.estado === 'disponible').length;

  useEffect(() => () => window.clearTimeout(temporizador.current), []);

  useEffect(() => {
    if (!verNotas) return;
    const cerrar = (e: KeyboardEvent) => e.key === 'Escape' && setVerNotas(false);
    window.addEventListener('keydown', cerrar);
    return () => window.removeEventListener('keydown', cerrar);
  }, [verNotas]);

  // los mensajes del caballero llegan con las codicias ganadas; se recargan al superar un día
  useEffect(() => {
    let vivo = true;
    api
      .vales()
      .then(({ vales }) => vivo && setNotas(vales.map((v) => ({ dia: v.dia, mensaje: v.mensaje }))))
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [estado.completados]);

  function avisar(texto: string) {
    window.clearTimeout(temporizador.current);
    setAviso({ texto, id: Date.now() });
    temporizador.current = window.setTimeout(() => setAviso(null), 4200);
  }

  function bloqueada(d: DiaResumen) {
    avisar(
      d.abre === manana
        ? 'Ese regalo se abre mañana a medianoche. Ni sacudiéndolo van a ver qué hay.'
        : `Ese regalo se abre el ${fechaLarga(d.abre)}. Paciencia, codiciosas.`,
    );
  }

  const subtitulo =
    estado.completados >= TOTAL_REGALOS
      ? 'Ganaron las 10 codicias. El árbol brilla (no se emocionen).'
      : porAbrir === 0
        ? estado.completados === 0
          ? 'Los regalos se abren del 16 al 25 de diciembre.'
          : 'Por hoy no hay más. Mañana se abre otro.'
        : porAbrir === 1
          ? 'Tienen 1 regalo por abrir'
          : `Tienen ${porAbrir} regalos por abrir`;

  return (
    <main ref={raiz} className={estilos.pantalla}>
      <header className={estilos.cabecera}>
        <div className={comun.bloque}>
          <h1 className={comun.titulo}>
            Las 10 codicias <em>bajo el árbol</em>
          </h1>
          <p className={comun.subtitulo}>
            La codicia de la loquita Kinm, Miriam y Wendy · {fechaLarga(estado.hoy)} · {subtitulo}
          </p>
        </div>
      </header>

      <div className={estilos.escena}>
        <section className={estilos.arbolZona} aria-label="Árbol con 10 regalos">
          <Trasfondo />
          {venganzaCerca && (
            <aside className={estilos.venganza} role="note">
              <div className={estilos.llamas} aria-hidden="true">
                {Array.from({ length: 8 }, (_, i) => (
                  <span key={i} className={estilos.llama} style={{ '--i': i } as CSSProperties} />
                ))}
                {Array.from({ length: 6 }, (_, i) => (
                  <span key={i} className={estilos.brasa} style={{ '--i': i } as CSSProperties} />
                ))}
              </div>
              <Sprite dibujo="caballero_cruzado_mira" className={estilos.venganzaCaballero} />
              <p>
                <strong>Venganza del caballero oscuro</strong>
                Del 21 al 25: dificilísimos. Culpa tuya, por tratarlo mal.
              </p>
            </aside>
          )}
          <Ajustar ancho={ANCHO_ARBOL}>
            <Arbol dias={estado.dias} completados={estado.completados} manana={manana} onAbrir={onAbrir} onBloqueada={bloqueada} />
          </Ajustar>
        </section>

        <aside className={estilos.lado}>
          <p className={estilos.cuenta} aria-label={`${estado.completados} de ${TOTAL_REGALOS} codicias ganadas`}>
            {Array.from({ length: TOTAL_REGALOS }, (_, i) => (
              <span key={i} className={i < estado.completados ? estilos.luzPrendida : estilos.luz} />
            ))}
            <span>{estado.completados}/{TOTAL_REGALOS}</span>
          </p>
          <div className={estilos.botones}>
            <BotonPixel icono="vale" variante="secundario" tamano={tamano} onClick={onVales} ancho>
              Mis codicias
              {estado.valesSinPedir > 0 && <span className={estilos.contador}>{estado.valesSinPedir}</span>}
            </BotonPixel>
            <BotonPixel icono="sobre" variante="noche" tamano={tamano} onClick={() => setVerNotas(true)} ancho className={estilos.soloCompacto}>
              Lo que dijo
              {notas.length > 0 && <span className={estilos.contador}>{notas.length}</span>}
            </BotonPixel>
          </div>
          <div className={estilos.notasLado}>
            <NotasCaballero notas={notas} ajustada />
          </div>
        </aside>
      </div>

      {verNotas && (
        <div className={estilos.velo} onClick={() => setVerNotas(false)}>
          <div className={estilos.hoja} role="dialog" aria-modal="true" aria-label="Mensajes del caballero oscuro" onClick={(e) => e.stopPropagation()}>
            <NotasCaballero notas={notas} ajustada />
            <BotonPixel variante="secundario" onClick={() => setVerNotas(false)} ancho>
              Cerrar
            </BotonPixel>
          </div>
        </div>
      )}

      {aviso && (
        <div className={estilos.aviso} key={aviso.id} onClick={() => setAviso(null)}>
          <Dialogo texto={aviso.texto} personaje="caballero_cruzado_mira" nombre="Caballero oscuro" />
        </div>
      )}
    </main>
  );
}
