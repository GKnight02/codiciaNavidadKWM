import { lazy, type ComponentType } from 'react';
import type { PropsJuego } from '../tipos';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Juego = ComponentType<PropsJuego<any>>;

/** tipo (columna dias.tipo) → componente. Cada juego se descarga solo cuando se abre. */
export const JUEGOS: Record<string, Juego> = {
  penales: lazy(() => import('./Penales')),
  michi: lazy(() => import('./Michi')),
  trivia: lazy(() => import('./Trivia')),
  engano: lazy(() => import('./Engano')),
  esquiva: lazy(() => import('./Esquiva')),
  makis: lazy(() => import('./Makis')),
  shooter: lazy(() => import('./Shooter')),
};

export const NOMBRES_JUEGO: Record<string, string> = {
  penales: 'Penales',
  michi: 'La michi y los perros',
  trivia: 'Trivia Marvel',
  engano: 'Detecta el engaño',
  esquiva: 'Ni una Mike\'s',
  makis: 'El pedido de makis',
  shooter: 'Puntería de agente',
};

/** Sprite y color de cada tipo (panel). */
export const CARTUCHOS: Record<string, { icono: string; color: string }> = {
  penales: { icono: 'pelota', color: 'var(--hoja)' },
  michi: { icono: 'gata', color: 'var(--rosa)' },
  trivia: { icono: 'estrella', color: 'var(--fresa)' },
  engano: { icono: 'lata', color: 'var(--girasol-oscuro)' },
  esquiva: { icono: 'lata', color: 'var(--girasol-oscuro)' },
  makis: { icono: 'makis', color: 'var(--fresa)' },
  shooter: { icono: 'blanco', color: 'var(--azul-noche)' },
};
