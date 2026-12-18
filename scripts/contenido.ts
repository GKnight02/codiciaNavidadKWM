/**
 * Lee docs/CONTENIDO.md, revisa cada día y escribe la migración SQL con los 10 días.
 *
 *   npm run contenido                                  → migrations/0004_dias.sql
 *   npm run contenido -- migrations/0005_cambios.sql   → otro archivo (para contenido ya publicado)
 *
 * Son UPSERT: si el día ya existe se actualiza y el progreso y los vales se mantienen.
 * Corre con Node 23+ (entiende TypeScript sin compilar).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const TOTAL = 10;

export type DiaContenido = {
  dia: number;
  titulo: string;
  tipo: string;
  config: Record<string, unknown>;
  /** trivia: preguntas {texto, opciones, correcta}; engano: frases {texto, correcta}; habilidad: null. */
  respuestas: unknown[] | null;
  pistas: string[] | null;
  puntaje_min: number | null;
  premio: string;
  premio_sprite: string;
  media_premio: string | null;
  mensaje: string | null;
};

type Campos = { obligatorios: string[]; opcionales: string[]; habilidad: boolean };

const COMUNES = ['dificultad'];

/** Contrato de cada juego: los campos de config que lee su componente (src/juegos/<Tipo>/index.tsx). */
export const CAMPOS: Record<string, Campos> = {
  penales: { obligatorios: ['enunciado'], opcionales: ['tiros'], habilidad: true },
  michi: { obligatorios: ['enunciado', 'duracion_seg'], opcionales: [], habilidad: true },
  esquiva: { obligatorios: ['enunciado', 'duracion_seg'], opcionales: ['tragos'], habilidad: true },
  makis: { obligatorios: ['enunciado', 'duracion_seg'], opcionales: ['secuencias', 'frases'], habilidad: true },
  trivia: { obligatorios: ['enunciado'], opcionales: ['preguntas', 'segundos', 'fallos_max'], habilidad: false },
  engano: { obligatorios: ['enunciado'], opcionales: ['meta', 'latas', 'segundos'], habilidad: false },
  shooter: { obligatorios: ['enunciado', 'duracion_seg'], opcionales: ['precision_min'], habilidad: true },
  nieve: { obligatorios: ['enunciado', 'duracion_seg'], opcionales: ['vidas'], habilidad: true },
  caja: { obligatorios: ['enunciado', 'intentos', 'minimo_seg'], opcionales: ['posiciones'], habilidad: true },
  escudo: { obligatorios: ['enunciado', 'duracion_seg'], opcionales: ['vidas'], habilidad: true },
  trineo: { obligatorios: ['enunciado', 'duracion_seg'], opcionales: ['vidas'], habilidad: true },
  galletas: { obligatorios: ['enunciado', 'rondas', 'minimo_seg'], opcionales: ['fallos_max'], habilidad: true },
  cascabeles: { obligatorios: ['enunciado', 'duracion_seg', 'notas'], opcionales: [], habilidad: true },
};

const DIFICULTADES = ['facil', 'medio', 'dificil'];

/** Saca los bloques ```json con "dia" del Markdown. */
export function leerContenido(markdown: string): DiaContenido[] {
  const bloques = [...markdown.matchAll(/```json\s*\n([\s\S]*?)```/g)].map((m) => m[1]);
  return bloques
    .map((b, i) => {
      try {
        return JSON.parse(b) as DiaContenido;
      } catch (e) {
        throw new Error(`El bloque JSON n.º ${i + 1} no es JSON válido: ${(e as Error).message}`);
      }
    })
    .filter((d) => typeof d.dia === 'number')
    .sort((a, b) => a.dia - b.dia);
}

function tieneTodo(valor: unknown): boolean {
  return JSON.stringify(valor ?? null).includes('TODO');
}

const comparable = (t: string) =>
  t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

export function revisar(dias: DiaContenido[]): { errores: string[]; avisos: string[] } {
  const errores: string[] = [];
  const avisos: string[] = [];
  const vistos = new Set<number>();

  for (const d of dias) {
    const e = (m: string) => errores.push(`Día ${d.dia}: ${m}`);
    if (!Number.isInteger(d.dia) || d.dia < 1 || d.dia > TOTAL) e(`el número de día debe ir de 1 a ${TOTAL}`);
    if (vistos.has(d.dia)) e('está repetido');
    vistos.add(d.dia);
    for (const k of ['titulo', 'tipo', 'premio', 'premio_sprite'] as const) if (!d[k]) e(`falta "${k}"`);

    const campos = CAMPOS[d.tipo];
    if (!campos) {
      e(`el tipo "${d.tipo}" no existe (usa uno de: ${Object.keys(CAMPOS).join(', ')})`);
      continue;
    }
    const config = d.config ?? {};
    for (const k of campos.obligatorios) if (!(k in config)) e(`a la config le falta "${k}"`);
    const permitidos = new Set([...campos.obligatorios, ...campos.opcionales, ...COMUNES]);
    for (const k of Object.keys(config)) if (!permitidos.has(k)) e(`la config tiene "${k}", que el juego ${d.tipo} no usa`);
    if (config.dificultad !== undefined && !DIFICULTADES.includes(config.dificultad as string)) {
      e(`"dificultad" debe ser ${DIFICULTADES.join(', ')}`);
    }

    if (campos.habilidad) {
      if (d.respuestas !== null) e(`${d.tipo} es de habilidad: "respuestas" debe ser null`);
      if (typeof d.puntaje_min !== 'number') e(`${d.tipo} es de habilidad: necesita "puntaje_min"`);
    } else {
      if (!Array.isArray(d.respuestas) || !d.respuestas.length) e(`${d.tipo} necesita su lista en "respuestas"`);
      if (d.puntaje_min !== null) e(`${d.tipo} se gana por rondas: "puntaje_min" debe ser null`);
    }

    if (d.tipo === 'trivia' && Array.isArray(d.respuestas)) {
      const necesarias = (config.preguntas as number | undefined) ?? 10;
      const fallos = (config.fallos_max as number | undefined) ?? 1;
      // con N preguntas y F errores se juegan hasta N + F rondas: no deben repetirse
      if (d.respuestas.length < necesarias + fallos) e(`hacen falta al menos ${necesarias + fallos} preguntas (hay ${d.respuestas.length})`);
      d.respuestas.forEach((p, i) => {
        const q = p as { texto?: unknown; opciones?: unknown; correcta?: unknown };
        if (typeof q.texto !== 'string' || !q.texto) e(`la pregunta ${i + 1} no tiene "texto"`);
        if (!Array.isArray(q.opciones) || q.opciones.length < 2) e(`la pregunta ${i + 1} necesita al menos 2 opciones`);
        else {
          const ops = (q.opciones as string[]).map(comparable);
          if (new Set(ops).size !== ops.length) e(`la pregunta ${i + 1} tiene opciones repetidas`);
          if (!Number.isInteger(q.correcta) || (q.correcta as number) < 0 || (q.correcta as number) >= ops.length) {
            e(`la pregunta ${i + 1}: "correcta" debe ser el índice de una opción (0 = la primera)`);
          }
        }
      });
      const textos = d.respuestas.map((p) => comparable(String((p as { texto?: unknown }).texto ?? '')));
      if (new Set(textos).size !== textos.length) e('hay preguntas repetidas');
    }

    if (d.tipo === 'engano' && Array.isArray(d.respuestas)) {
      const meta = (config.meta as number | undefined) ?? 8;
      // la mitad de las rondas son frases: con menos se repetirían en una misma partida
      if (d.respuestas.length < meta) e(`hacen falta al menos ${meta} frases (hay ${d.respuestas.length})`);
      d.respuestas.forEach((f, i) => {
        const x = f as { texto?: unknown; correcta?: unknown };
        if (typeof x.texto !== 'string' || !x.texto) e(`la frase ${i + 1} no tiene "texto"`);
        if (x.correcta !== 'verdad' && x.correcta !== 'engano') e(`la frase ${i + 1}: "correcta" debe ser "verdad" o "engano"`);
      });
      const tipos = new Set(d.respuestas.map((f) => (f as { correcta?: unknown }).correcta));
      if (tipos.size < 2) e('debe haber frases de verdad y de engaño');
    }

    const pendientes = (['config', 'respuestas', 'pistas', 'mensaje'] as const).filter((k) => tieneTodo(d[k]));
    if (pendientes.length) avisos.push(`Día ${d.dia} (${d.tipo}): TODO en ${pendientes.join(', ')}`);
  }
  for (let n = 1; n <= TOTAL; n++) if (!vistos.has(n)) errores.push(`Falta el día ${n}`);
  return { errores, avisos };
}

function sql(valor: unknown): string {
  if (valor === null || valor === undefined) return 'NULL';
  if (typeof valor === 'number') return String(valor);
  const texto = typeof valor === 'string' ? valor : JSON.stringify(valor);
  return `'${texto.replace(/'/g, "''")}'`;
}

export function aSql(dias: DiaContenido[]): string {
  const filas = dias.map(
    (d) =>
      `(${[
        d.dia,
        sql(d.titulo),
        sql(d.tipo),
        sql(d.config),
        sql(d.respuestas),
        sql(d.puntaje_min),
        sql(d.pistas?.length ? d.pistas : null),
        sql(d.premio),
        sql(d.premio_sprite),
        sql(d.media_premio),
        sql(d.mensaje),
      ].join(',\n ')})`,
  );
  return `-- Generado por scripts/contenido.ts desde docs/CONTENIDO.md. No lo edites a mano:
-- cambia CONTENIDO.md y corre \`npm run contenido\`.
-- Contiene RESPUESTAS: el repositorio debe ser privado.

INSERT INTO dias (dia, titulo, tipo, config, respuestas, puntaje_min, pistas, premio, premio_sprite, media_premio, mensaje) VALUES
${filas.join(',\n\n')}
ON CONFLICT(dia) DO UPDATE SET
  titulo = excluded.titulo,
  tipo = excluded.tipo,
  config = excluded.config,
  respuestas = excluded.respuestas,
  puntaje_min = excluded.puntaje_min,
  pistas = excluded.pistas,
  premio = excluded.premio,
  premio_sprite = excluded.premio_sprite,
  media_premio = excluded.media_premio,
  mensaje = excluded.mensaje;
`;
}

// --- Línea de comandos ---
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
  const salida = resolve(raiz, process.argv[2] ?? 'migrations/0004_dias.sql');
  const dias = leerContenido(readFileSync(join(raiz, 'docs/CONTENIDO.md'), 'utf8'));
  const { errores, avisos } = revisar(dias);
  if (errores.length) {
    console.error('No se generó la migración. Corrige esto en docs/CONTENIDO.md:\n' + errores.map((e) => `  - ${e}`).join('\n'));
    process.exit(1);
  }
  writeFileSync(salida, aSql(dias));
  console.log(`Listo: ${dias.length} días en ${salida}`);
  if (avisos.length) console.log(`\nPendientes (${avisos.length}):\n` + avisos.map((a) => `  - ${a}`).join('\n'));
}
