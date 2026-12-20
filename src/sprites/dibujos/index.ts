import type { Dibujo } from '../paleta';
import { cajaAbierta, cajaCerrada, candado } from './caja';
import { buho, gota, luna, sonidoNo, sonidoSi } from './iconos';
import { corazon, estrella, nota, pelicula, sobre, vale } from './premios';
import { boleto, palomitas } from './cine';
import { arbolito, arbolitoB, baston, calcetin, campana, muneco, nieve, reno, trineo } from './navidad';
import { CUADROS_CABALLERO } from './caballero';
import { canasta, carbon, roca } from './juegosNavidad';
import { anticuchos, camara, chicles, chifles, cena, galletas_rellenas, gomitas, helado, microfono, osito, pizza, pollo, postre, tulipan } from './premios';
import { banderaTregua, bolaNieve, estandarteCaballero, estandarteKinm, munecaKinm, munecaMiriam, munecaWendy, munecoCaballero } from './batalla';
import {
  blanco,
  bolsaBodega,
  confesion,
  favor,
  gata,
  gataPaso,
  lata,
  makis,
  pelota,
  perro,
  perroClaro,
  perroClaroPaso,
  perroOscuro,
  perroOscuroPaso,
  perroPaso,
  rehen,
  sardina,
  vaso,
  bolaRoja,
  bolaAzul,
  bolaDorada,
  bolaRosa,
  bolaHueso,
} from './codicias';

/** Sprites por nombre: así premio_sprite y las configs los piden como texto. */
export const SPRITES: Record<string, Dibujo> = {
  regalo: cajaCerrada,
  cajaAbierta,
  candado,
  corazon,
  estrella,
  nota,
  sobre,
  vale,
  pelicula,
  buho,
  gota,
  luna,
  sonidoSi,
  sonidoNo,
  palomitas,
  // las cinco codicias (premio_sprite de docs/CONTENIDO.md)
  favor,
  bolsa_bodega: bolsaBodega,
  entrada_cine: boleto,
  confesion,
  makis,
  // juegos
  pelota,
  gata,
  gata_paso: gataPaso,
  perro,
  perro_paso: perroPaso,
  perro_oscuro: perroOscuro,
  perro_oscuro_paso: perroOscuroPaso,
  perro_claro: perroClaro,
  perro_claro_paso: perroClaroPaso,
  sardina,
  lata,
  vaso,
  blanco,
  rehen,
  // el caballero oscuro (todas sus poses)
  ...CUADROS_CABALLERO,
  caballero: CUADROS_CABALLERO.caballero_a,
  // adornos navideños
  arbolito,
  arbolito_b: arbolitoB,
  reno,
  trineo,
  muneco,
  calcetin,
  baston,
  campana,
  nieve,
  bola_roja: bolaRoja,
  bola_azul: bolaAzul,
  bola_dorada: bolaDorada,
  bola_rosa: bolaRosa,
  bola_hueso: bolaHueso,
  // juegos navideños (días 1 a 5) y sus premios
  carbon,
  roca,
  canasta,
  tulipan,
  osito,
  camara,
  cena,
  pollo,
  postre,
  gomitas,
  helado,
  chifles,
  microfono,
  pizza,
  anticuchos,
  chicles,
  galletas_rellenas,
  // la guerra de nieve del fondo
  bola_nieve: bolaNieve,
  muneco_caballero: munecoCaballero,
  muneca_kinm: munecaKinm,
  muneca_miriam: munecaMiriam,
  muneca_wendy: munecaWendy,
  bandera_tregua: banderaTregua,
  estandarte_caballero: estandarteCaballero,
  estandarte_kinm: estandarteKinm,
};

export function spritePorNombre(nombre: string): Dibujo {
  return SPRITES[nombre] ?? SPRITES.regalo;
}
