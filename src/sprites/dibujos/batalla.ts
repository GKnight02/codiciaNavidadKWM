// La guerra de nieve del fondo: dos fuertes que se pelean toda la noche y una bandera de tregua
// en medio (con corazón, porque igual se llevan bien). Todos 16x16.
import { recolorear } from '../paleta';

/** Bola de nieve; la sombra crema va abajo a la derecha. */
export const bolaNieve = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '......NNNN......',
  '.....NWWWWN.....',
  '....NWWWWWEN....',
  '....NWWWWWEN....',
  '....NWWWWWEN....',
  '....NEWWWEEN....',
  '.....NEEEEN.....',
  '......NNNN......',
  '................',
  '................',
  '................',
];

/** Muñeco de nieve del bando del caballero: yelmo cerrado con pluma, brazos de palito. */
export const munecoCaballero = [
  '................',
  '........RR......',
  '.......RR.......',
  '.....NNNNNN.....',
  '....NAAAAAAN....',
  '....NANNNNAN....',
  '....NANYNNAN....',
  '....NAAAAAAN....',
  '.....NNNNNN.....',
  'M..NWWWWWWWWN..M',
  '.MNWWWWNWWWWENM.',
  '..NWWWWWWWWWEN..',
  '..NWWWWNWWWWEN..',
  '..NWWWWWWWWEEN..',
  '...NWWWWWWEEN...',
  '....NNNNNNNN....',
];

/** Muñeca de nieve del bando de Kinm: moño rosa, lentes, chalina rosa y cachetes. */
export const munecaKinm = [
  '................',
  '.....PP.PP......',
  '.....PPPPP......',
  '......NNNN......',
  '.....NWWWWN.....',
  '....NNCNNCNN....',
  '....NPWOOWPN....',
  '.....NWWWWN.....',
  '....NPPPPPPN....',
  'M..NWWWWPPWWN..M',
  '.MNWWWWWWPPWWNM.',
  '..NWWNWWWWWWEN..',
  '..NWWWWWWWNWEN..',
  '..NWWNWWWWWEEN..',
  '...NWWWWWWEEN...',
  '....NNNNNNNN....',
];

/** Muñeca de nieve de Miriam (bando de Kinm): gorro de lana girasol con pompón y chalina girasol. */
export const munecaMiriam = [
  '................',
  '.......WW.......',
  '......NYYN......',
  '.....NYOYON.....',
  '....NOOOOOON....',
  '....NWNWWNWN....',
  '....NPWOOWPN....',
  '.....NWWWWN.....',
  '....NYYYYYYN....',
  'M..NWWWWYYWWN..M',
  '.MNWWWWWWYYWWNM.',
  '..NWWNWWWWWWEN..',
  '..NWWWWWWWNWEN..',
  '..NWWNWWWWWEEN..',
  '...NWWWWWWEEN...',
  '....NNNNNNNN....',
];

/** Muñeca de nieve de Wendy (bando de Kinm): orejeras azul claro con vincha y chalina verde. */
export const munecaWendy = [
  '................',
  '................',
  '......NNNN......',
  '.....NBBBBN.....',
  '...NCNWWWWNCN...',
  '....NWNWWNWN....',
  '....NPWOOWPN....',
  '.....NWWWWN.....',
  '....NHHHHHHN....',
  'M..NWWWWHHWWN..M',
  '.MNWWWWWWHHWWNM.',
  '..NWWNWWWWWWEN..',
  '..NWWWWWWWNWEN..',
  '..NWWNWWWWWEEN..',
  '...NWWWWWWEEN...',
  '....NNNNNNNN....',
];

/** Bandera blanca con corazón: la tregua. Asta a la izquierda, tela de 9 px. */
export const banderaTregua = [
  '.NN.............',
  'NYYNNNNNNNNNNNN.',
  '.NMNWWWWWWWWWEN.',
  '.NMNWWRRWRRWWEN.',
  '.NMNWRRRRRRRWEN.',
  '.NMNWRRRRRRRWEN.',
  '.NMNWWRRRRRWWEN.',
  '.NMNWWWRRRWWWEN.',
  '.NMNWWWWRWWWWEN.',
  '.NMNEEEEEEEEEEN.',
  '.NMNNNNNNNNNNNN.',
  '.NMN............',
  '.NMN............',
  '.NMN............',
  '.NMN............',
  '.NMN............',
];

/** Estandarte del caballero: azul noche con un corazón escondido (no lo admite). */
export const estandarteCaballero = recolorear(banderaTregua, { W: 'A', E: 'N', R: 'R' });

/** Estandarte de Kinm: rosa con corazón blanco. */
export const estandarteKinm = recolorear(banderaTregua, { W: 'P', E: 'R', R: 'W' });
