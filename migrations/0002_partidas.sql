-- migrations/0002_partidas.sql
-- Cada juego se juega dentro de una "partida" que abre el servidor: así sabe cuándo empezó
-- (los juegos de habilidad exigen un tiempo mínimo real) y, en trivia y engaño, guarda la
-- pregunta en curso y su respuesta, que nunca salen al navegador.
CREATE TABLE partidas (
  id         TEXT PRIMARY KEY,
  dia        INTEGER NOT NULL REFERENCES dias(dia),
  prueba     INTEGER NOT NULL DEFAULT 0,  -- 1 = vista previa del admin (no cuenta)
  semilla    INTEGER NOT NULL,
  inicio_ms  INTEGER NOT NULL,
  estado     TEXT NOT NULL DEFAULT 'jugando'
             CHECK (estado IN ('jugando', 'ganada', 'perdida', 'usada')),
  datos      TEXT NOT NULL DEFAULT '{}',  -- JSON privado: rondas, aciertos, errores, respuesta en curso
  creado_en  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX partidas_dia ON partidas (dia, creado_en);
