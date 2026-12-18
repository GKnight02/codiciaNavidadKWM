import { BotonPixel } from '../componentes/BotonPixel/BotonPixel';
import { CajaRegalo } from '../componentes/CajaRegalo/CajaRegalo';
import { NotasCaballero } from '../componentes/NotasCaballero/NotasCaballero';
import { Dialogo } from '../componentes/Dialogo/Dialogo';
import { Cargando } from '../componentes/Estados/Estados';
import { Arbol } from '../componentes/Arbol/Arbol';
import { Caballero } from '../componentes/Caballero/Caballero';
import { MarcoPixel } from '../componentes/MarcoPixel/MarcoPixel';
import { TarjetaVale } from '../componentes/TarjetaVale/TarjetaVale';
import { Sprite } from '../sprites/Sprite';
import { SPRITES } from '../sprites/dibujos';
import { generarArbol } from '../sprites/dibujos/codicias';
import { PALETA } from '../sprites/paleta';
import { DISENOS_REGALO } from '../sprites/dibujos/caja';
import type { DiaResumen } from '../tipos';
import comun from './vistas.module.css';
import estilos from './Muestrario.module.css';

const NOMBRES_DISENO = Object.keys(DISENOS_REGALO);
const nada = () => {};

const PREMIOS = ['chicles', 'galletas_rellenas', 'gomitas', 'chifles', 'helado', 'anticuchos', 'regalo', 'pollo', 'pizza', 'makis'];
const ROTULOS = ['Codicia: 3 chicles', 'Codicia: 3 galletas rellenitas', 'Codicia: una bolsa de gomitas', 'Codicia: una bolsa grande de chifles', 'Codicia: 3 helados de menos de 5 soles', 'Codicia: 3 anticuchos', 'Codicia: una cosa a elección de la tienda', 'Codicia: 6 alitas', 'Codicia: una pizza', 'Codicia: un pedido de makis'];

/** 10 días de prueba: 2 ganados, 1 por abrir y 7 cerrados. */
const DIAS_PRUEBA: DiaResumen[] = Array.from({ length: 10 }, (_, i) => {
  const n = i + 1;
  return {
    dia: n,
    abre: `2026-12-${15 + n}`,
    estado: n <= 2 ? 'completado' : n === 3 ? 'disponible' : 'bloqueado',
    titulo: n <= 3 ? 'x' : null,
    tipo: n <= 3 ? 'penales' : null,
    premio_sprite: n <= 2 ? PREMIOS[i] : null,
  };
});

/** Página de revisión (/muestrario): sprites, árbol, caballero y componentes. */
export function Muestrario() {
  return (
    <main className={comun.pagina}>
      <header className={comun.encabezado}>
        <h1 className={comun.titulo}>Muestrario</h1>
      </header>

      <section className={estilos.seccion}>
        <h2>Paleta</h2>
        <div className={estilos.paleta}>
          {Object.entries(PALETA).map(([letra, color]) => (
            <div key={letra} className={estilos.color}>
              <span style={{ background: color }} />
              <code>
                {letra} {color}
              </code>
            </div>
          ))}
        </div>
      </section>

      <section className={estilos.seccion}>
        <h2>Sprites</h2>
        <div className={estilos.sprites}>
          {Object.keys(SPRITES).map((n) => (
            <figure key={n}>
              <Sprite dibujo={n} />
              <figcaption>{n}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className={estilos.seccion}>
        <h2>El árbol (2 codicias ganadas)</h2>
        <Arbol dias={DIAS_PRUEBA} completados={2} manana="2026-12-19" onAbrir={nada} onBloqueada={nada} />
      </section>

      <section className={estilos.seccion}>
        <h2>El árbol de 0 a 10 luces</h2>
        <div className={estilos.fila}>
          {[0, 2, 4, 6, 8, 10].map((n) => (
            <Sprite key={n} dibujo={generarArbol(n)} escala={2} titulo={`${n} luces`} />
          ))}
        </div>
      </section>

      <section className={estilos.seccion}>
        <h2>El caballero oscuro</h2>
        <div className={estilos.fila}>
          <Caballero escala={4} />
          <Caballero guion="entrada" escala={4} />
          <Caballero guion="niega" escala={4} />
          <Caballero guion="celebra" escala={4} interactivo />
        </div>
      </section>

      <section className={estilos.seccion}>
        <h2>Diseños de regalo</h2>
        <div className={estilos.cajas}>
          {NOMBRES_DISENO.map((d, i) => (
            <CajaRegalo key={d} dia={{ ...DIAS_PRUEBA[2], dia: (i % 10) + 1 }} manana="" onAbrir={nada} onBloqueada={nada} diseno={d} />
          ))}
        </div>
      </section>

      <section className={estilos.seccion}>
        <h2>Lo que dijo el caballero</h2>
        <NotasCaballero notas={[{ dia: 1, mensaje: 'Tch… lo metiste de pura suerte.' }, { dia: 2, mensaje: null }]} />
      </section>

      <section className={estilos.seccion}>
        <h2>Botones</h2>
        <div className={estilos.fila}>
          <BotonPixel>Abrir</BotonPixel>
          <BotonPixel variante="secundario">Jugar</BotonPixel>
          <BotonPixel variante="fresa" icono="corazon">
            Cobrar
          </BotonPixel>
          <BotonPixel variante="hoja">Patear</BotonPixel>
          <BotonPixel variante="noche" tamano="chico">
            ◀ Volver
          </BotonPixel>
          <BotonPixel disabled>Cerrado</BotonPixel>
        </div>
      </section>

      <section className={estilos.seccion}>
        <h2>Marcos y diálogo</h2>
        <div className={estilos.marcos}>
          <MarcoPixel variante="papel">Papel: aquí van los juegos.</MarcoPixel>
          <MarcoPixel variante="noche">Noche: paneles oscuros.</MarcoPixel>
          <MarcoPixel variante="madera">Madera.</MarcoPixel>
          <MarcoPixel variante="cielo">Cielo: para avisos.</MarcoPixel>
        </div>
        <Dialogo texto="No es que me importe, pero este texto aparece letra por letra." personaje="caballero_cruzado_mira" nombre="Caballero oscuro" />
        <Dialogo texto="Y esta es la versión en papel." variante="papel" />
      </section>

      <section className={estilos.seccion}>
        <h2>Codicias</h2>
        <div className={estilos.vales}>
          {PREMIOS.map((p, i) => (
            <TarjetaVale
              key={p}
              nueva={i === 4}
              vale={{ dia: i + 1, premio: ROTULOS[i], premio_sprite: p, mensaje: i === 2 ? 'TODO' : 'Texto de prueba para ver una nota de dos o tres renglones.', estado: i === 0 ? 'canjeado' : i === 1 ? 'pedido' : 'disponible' }}
            >
              {i === 3 && <BotonPixel tamano="chico">Cobrar</BotonPixel>}
            </TarjetaVale>
          ))}
        </div>
      </section>

      <section className={estilos.seccion}>
        <h2>Cargando</h2>
        <Cargando />
      </section>
    </main>
  );
}
