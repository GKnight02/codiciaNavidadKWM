---
name: pixel-calendario
description: Reglas de arte pixel art del calendario. Úsala antes de crear o cambiar cualquier componente visual, sprite, animación o texto de interfaz.
---

# Dirección de arte: pixel moderno
Escena: noche nevada por capas, un árbol de Navidad (generarArbol en dibujos/codicias.ts) con 5 regalos
al pie y el caballero oscuro de guardia. Cada codicia ganada prende las luces de un día; con los 5 se
prende la estrella. Detrás, el fondo (componentes/Escena) es una guerra de nieve: el fuerte del caballero
contra el de Kinm, Miriam y Wendy (tres muñecas que se turnan para asomarse), bolas volando de lado a lado y una bandera de tregua con corazón en medio (se pelean pero
se quieren). No uses el taller de Santa ni renos: eso es del calendario de Milagros. Sensación: navideña, traviesa y viva. El píxel es nítido; el movimiento es suave, con rebote y luz.
Nada de "juego de 1990": piensa en indies modernos con sprites pixelados, iluminación y física.

## Paleta
Sprites: solo estos 12 colores más el rosa (src/estilos/tokens.css y src/sprites/paleta.ts).
--noche #14121a  --azul-noche #1f2a4d  --azul #3b5ba5  --azul-claro #7fa3d9
--madera #6b4226 --caramelo #a8703a    --crema #f2e6c9 --hueso #fff8ea
--girasol #f4c430 --girasol-oscuro #c98f1c --fresa #d94a5a --hoja #4f7a3a
--rosa #f29bb8 (excepción: solo para el moño de la michi y detalles rosas, como el sonrojo del caballero)

Letras de sprite: N noche, A azul-noche, B azul, C azul-claro, M madera, K caramelo,
E crema, W hueso, Y girasol, O girasol-oscuro, R fresa, H hoja, P rosa, '.' transparente.
Sin verde oscuro: las sombras del árbol se hacen tramando H con A.

Interfaz y ambiente pueden usar además: --cielo-alto, --cielo-medio, --violeta, --violeta-claro,
las luces (--luz-girasol, --luz-hueso, --luz-fresa) y los velos (--velo, --velo-fuerte).
Transparencias siempre con color-mix sobre colores de la paleta.

## Reglas de píxel
- Sprites de 16x16 o 32x32, escalados solo por enteros (x2, x3, x4). image-rendering: pixelated.
- Sin border-radius: esquinas "mordidas" con box-shadow escalonado (bordes de 2 o 4 px).
- Degradados solo en bandas con cortes duros (cielo, halos radiales), nunca lisos sobre piezas.
- Luz permitida: halos y drop-shadow con desenfoque solo para cosas que emiten luz
  (girasol, cajitas disponibles, luna, luciérnagas, botones). Sombras de profundidad tintadas.
- Velo con backdrop-filter: blur solo en paneles de noche y diálogos.

## 3D estilo portátil (sprites planos en un mundo con profundidad)
- El mundo es 3D con CSS (perspective, preserve-3d, rotateX/Y, translateZ); los sprites siguen planos
  y nítidos, como cartas paradas dentro: pueden girar en Y (moneda, columpio) y tener grosor con drop-shadow duro.
- El árbol vive en src/componentes/Arbol (sprite 48x64 a escala 6, luces que parpadean, caballero de guardia
  y los 5 CajaRegalo al pie con formas distintas). Para cambiar el dibujo edita generarArbol, no el CSS.
- Regalos: diseños en DISENOS_REGALO (src/sprites/dibujos/caja.ts), cada uno 16x16 apoyado en la fila 15
  con su fila de "corte" (tapa/cuerpo). La tapa y la caja abierta se generan solas; el premio va detrás del cuerpo.
- Revisa el árbol en /muestrario (5 días de prueba, y el árbol de 0 a 5 luces) en ancho de celular y de computadora.
- Animaciones de entrada pueden voltear en perspectiva: transform: perspective(...) rotateX/rotateY.

## Movimiento
- Curvas de tokens.css: --suave (entradas), --rebote (hover, clics), --elastico (íconos), --ola (bucles).
- Nada de steps() salvo un parpadeo que lo pida. Hover = subir 3-6 px con rebote, a veces rotar.
- Entradas escalonadas (animation-delay con --i), squash & stretch al abrir, partículas al celebrar.
- Fondo con paralaje por capas (--prof) que sigue al puntero o deriva sola en celular.
- Fuentes: Pixelify Sans para títulos y textos (dígitos de VT323). Autoalojadas en public/fuentes.
- Sin emojis en la interfaz: todo icono es un sprite (el juego "emojis" es contenido, no interfaz).
- Sin logos ni marcas reales: chocolates, pollo y flores dibujados de forma genérica.
- Respeta prefers-reduced-motion: sin animaciones ni paralaje, texto aparece de golpe.

## Textos
- Los textos personales los escribe él. Deja TODO visibles donde falten.
- Tono: cariñoso y casual, en español de Perú. Nada de "¡Felicidades! 🎉".
- Botones con verbos cortos: "Abrir", "Probar", "Canjear".

## Sprites
- Se definen como matrices de texto en src/sprites/dibujos/*.ts:
  cada letra es un color de paleta.ts y '.' es transparente.
- Sprite.tsx los pinta en <canvas> a tamaño nativo; el CSS los escala por enteros.
- Regístralos en src/sprites/dibujos/index.ts para poder usarlos por nombre (premio_sprite).

## Vales y cajitas que giran
- Cada codicia tiene su propio vale: DISENOS_VALE en TarjetaVale.tsx (5 diseños, ninguno repite modelo,
  lo comprueba vales.test.ts). El mensaje lo dice el caballero oscuro (componente Caballero, poses en
  dibujos/caballero.ts): armadura negra, yelmo cerrado que NUNCA muestra la cara (solo un brillo en la
  rendija), brazos cruzados de tsundere y sonrojo rosa en el yelmo cuando entrega un premio.
- Tono del caballero: tsundere, cariñoso sin decirlo, nunca explícito ni irrespetuoso, y siempre ligado a la actividad.
- En CajaRegalo, `.dibujo` es plano a propósito: cada pieza gira con su propio `perspective()`.
  Si vuelve a ser preserve-3d, el premio y el halo atraviesan la caja al girar.
- Nada de fundir sprites o chispas con opacidad intermedia (se ven grises): encogerlas o apagarlas de golpe.
