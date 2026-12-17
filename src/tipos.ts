export type EstadoDia = 'bloqueado' | 'disponible' | 'completado';

export type DiaResumen = {
  dia: number;
  abre: string;
  estado: EstadoDia;
  titulo: string | null;
  tipo: string | null;
  premio_sprite: string | null;
};

export type Estado = {
  hoy: string;
  inicio: string;
  dias: DiaResumen[];
  completados: number;
  valesSinPedir: number;
};

export type EstadoVale = 'disponible' | 'pedido' | 'canjeado';

export type Vale = {
  dia: number;
  titulo: string;
  premio: string;
  premio_sprite: string;
  /** Video, audio o foto que llega solo con el vale ganado. */
  media_premio?: string | null;
  mensaje: string | null;
  estado: EstadoVale;
  ganado_en: string;
  pedido_en: string | null;
  canjeado_en: string | null;
};

export type DiaDetalle = {
  dia: number;
  titulo: string;
  tipo: string;
  config: Record<string, unknown>;
  completado: boolean;
  intentos: number;
  pistas: string[];
  vale: Vale | null;
  prueba?: boolean;
};

export type Resultado = {
  correcto: boolean;
  intentos: number;
  pistas: string[];
  vale: Vale | null;
  yaCompletado?: boolean;
  prueba?: boolean;
  /** Mensaje amable si algo falló (red, demasiados intentos, partida vencida). */
  error?: string;
};

/** Una ronda de trivia o engaño, tal como la manda el servidor (sin la respuesta). */
export type Ronda =
  | { tipo: 'pregunta'; numero: number; texto: string; opciones: string[]; segundos: number }
  | { tipo: 'frase'; numero: number; texto: string; segundos: number }
  | { tipo: 'trile'; numero: number; inicio: number; cambios: [number, number][]; ms: number; segundos: number };

export type Reglas = { meta: number; fallos_max: number; segundos: number };

/** Lo que devuelve el servidor al empezar: los de habilidad usan la semilla; trivia y engaño, la ronda. */
export type Partida = { id: string; semilla: number; reglas?: Reglas; ronda?: Ronda };

export type RespuestaRonda = {
  correcto: boolean;
  tarde: boolean;
  aciertos: number;
  errores: number;
  fin: 'ganada' | 'perdida' | null;
  siguiente?: Ronda;
  /** Trile: debajo de qué vaso estaba la lata. */
  revelar?: number;
  /** Al terminar la partida: el resultado del día (vale o pistas). */
  resultado?: Resultado;
  error?: string;
};

/** Contrato de cada minijuego: Dia.tsx no necesita saber qué juego muestra. */
export type PropsJuego<C> = {
  config: C;
  /** Pide una partida nueva al servidor. Cada intento empieza con una. */
  iniciarPartida: () => Promise<Partida | { error: string }>;
  /** Juegos de habilidad: el puntaje, con la partida en la que se hizo. */
  enviarPuntaje: (p: number, partida: string) => Promise<Resultado>;
  /** Trivia y engaño: responde la ronda en curso. */
  responderRonda: (partida: string, respuesta: string) => Promise<RespuestaRonda>;
  /** La última pista que haya ganado (tras 5 derrotas). */
  pista?: string;
  dia: number;
};

export type Vista =
  | { v: 'cargando' }
  | { v: 'entrada' }
  | { v: 'calendario' }
  | { v: 'dia'; n: number; prueba?: boolean }
  | { v: 'vales' }
  | { v: 'admin' }
  | { v: 'muestrario' };
