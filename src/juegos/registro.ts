import { lazy, type ComponentType } from 'react';
import type { PropsJuego } from '../tipos';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Juego = ComponentType<PropsJuego<any>>;

/** tipo (columna dias.tipo) → componente. Cada juego se descarga solo cuando se abre. */
export const JUEGOS: Record<string, Juego> = {
  penales: lazy(() => import('./Penales')),
  michi: lazy(() => import('./Michi')),
  trivia: lazy(() => import('./Trivia')),
  escudo: lazy(() => import('./Escudo')),
  engano: lazy(() => import('./Engano')),
  esquiva: lazy(() => import('./Esquiva')),
  makis: lazy(() => import('./Makis')),
  shooter: lazy(() => import('./Shooter')),
  nieve: lazy(() => import('./Nieve')),
  caja: lazy(() => import('./Caja')),
  trineo: lazy(() => import('./Trineo')),
  galletas: lazy(() => import('./Galletas')),
  cascabeles: lazy(() => import('./Cascabeles')),
};

export const NOMBRES_JUEGO: Record<string, string> = {
  penales: 'Penales',
  michi: 'La michi y los perros',
  trivia: 'Trivia Marvel',
  escudo: 'El escudo del héroe',
  engano: 'Detecta el engaño',
  esquiva: 'Ni una Mike\'s',
  makis: 'El pedido de makis',
  shooter: 'Puntería de agente',
  nieve: 'Guerra de nieve',
  caja: 'La caja fuerte',
  trineo: 'La carrera del trineo',
  galletas: 'El horno de galletas',
  cascabeles: 'Ritmo de cascabeles',
};

/** Sprite y color de cada tipo (panel). */
export const CARTUCHOS: Record<string, { icono: string; color: string }> = {
  penales: { icono: 'pelota', color: 'var(--hoja)' },
  michi: { icono: 'gata', color: 'var(--rosa)' },
  trivia: { icono: 'estrella', color: 'var(--fresa)' },
  escudo: { icono: 'blanco', color: 'var(--azul)' },
  engano: { icono: 'lata', color: 'var(--girasol-oscuro)' },
  esquiva: { icono: 'lata', color: 'var(--girasol-oscuro)' },
  makis: { icono: 'makis', color: 'var(--fresa)' },
  shooter: { icono: 'blanco', color: 'var(--azul-noche)' },
  nieve: { icono: 'bola_nieve', color: 'var(--azul)' },
  caja: { icono: 'candado', color: 'var(--girasol-oscuro)' },
  trineo: { icono: 'trineo', color: 'var(--hoja)' },
  galletas: { icono: 'postre', color: 'var(--caramelo)' },
  cascabeles: { icono: 'campana', color: 'var(--girasol-oscuro)' },
};
