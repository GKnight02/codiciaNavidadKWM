-- Los vales ya ganados guardan una copia del premio (vales.premio).
-- La 0007 cambió los premios de los días 1, 3, 4 y 7: aquí se actualizan esas copias.
UPDATE vales SET premio = (SELECT premio FROM dias WHERE dias.dia = vales.dia) WHERE dia IN (1, 3, 4, 7);
