# Inventario común de texturas (Suave o áspero)

Archivo: `public/catalogo_juegos/Multisensorial/SuaveOAspero/comun/inventario-texturas.js` (`window.InventarioTexturas`).

Reemplaza las 6 copias de `objetos.js` que tenían los juegos de la carpeta. Cada objeto tiene en un solo lugar su
dibujo SVG (240 × 240), nombre, cualidad, color y frase. Lo usan:

| Juego | Modo | Cómo elige objetos |
|---|---|---|
| ElCopoDeAlgodon | 5 cualidades, 5-6 años | `banco` de cada reto |
| ElOsoDePeluche | 5 cualidades, 5-6 años | `todos: true` (todo el inventario) |
| LaHojaDeLija | 5 cualidades, 5-6 años | `todos: true` (todo el inventario) |
| LaCortezaDeArbol | suave/áspero, 5-6 años | `banco` de cada reto |
| ElPelucheEsponjoso | suave/áspero, 3-4 años | `suaves` / `asperos` de cada reto |
| LaHojaDeLijaRugosa | suave/áspero, 3-4 años | `suaves` / `asperos` de cada reto |
| ElCopoDeAlgodonMagico | DOM | `material(id)` cae al inventario si el id no está en `materiales` |

## Cualidades

Cada objeto tiene una cualidad principal: `suave`, `aspero`, `liso`, `rugoso`, `esponjoso`.
En los juegos de solo dos categorías (`binario: true`) se agrupan: rugoso → áspero, esponjoso → suave; los lisos no entran.
Así un objeto nunca cambia de lado entre juegos (la nuez es «rugosa» en los de 5 cualidades y «áspera» en los de 2).

## API

- `combinar(config, { binario, edad, todos })` → objetos del juego: ficha del inventario + lo que cambie `config.objetos`
  (nombre, frase, `dibujo`, `especial`, `soloDemo`…). Sin `todos`, entran solo los ids nombrados en el config.
- `dibujos(ids, escala, salvo)` → `[["obj-<id>", svg, escala]]` para rasterizar (si el juego ya dibuja ese objeto a su manera, manda el propio).
- `dataUri(id)`, `svgDe(id)`, `ficha(id)`, `ids({ cualidad, binario, edad })`.
- `window.ObjetosTextura.lista()` sigue existiendo por compatibilidad.

## Sumar un objeto

1. Dibujarlo en `inventario-texturas.js`: textura exagerada y fácil de reconocer (pelos y flecos = suave, granos y fibras tiesas = áspero, brillo = liso, bultos y surcos = rugoso, poros = esponjoso).
2. Darle su ficha en `FICHAS` (con `edad: 5` si un niño de 3-4 quizá no lo conoce).
3. Nombrarlo en el `banco` / `suaves` / `asperos` de los retos donde tenga sentido. El Oso y la Lija lo toman solos.

Solo entran objetos de textura clara. Se descartaron por ambiguos: esponja de cocina (dos caras), cactus/erizo
(«pinchudo» y peligro), hielo, y toalla vieja.

## Objetos (58)

- **Suave (17):** pluma, seda, pompón, conejito, lana, toalla, algodón, gorro, pollito, musgo, *cobija, cojín, ovejita, muñeca de trapo, pantuflas, guante de lana, plumero*
- **Áspero (11):** lija, estropajo, rallador, piedra pómez, ladrillo, cepillo, piedra rugosa, *felpudo, bloque de cemento, ramita seca, lima de uñas (5+)*
- **Liso (12):** piedra de río, cuchara, globo, manzana, *botón, canica, taza*, **patito de hule, huevo, plato, espejo, banano**
- **Rugoso (10):** corteza, piña, nuez, coco, *caparazón de tortuga, maní*, **almendra, aguacate, brócoli, sapito**
- **Esponjoso (8):** esponja, malvavisco, almohada, *tajada de pan*, **ponqué, colchón, mantecada, pelota de espuma**

En cursiva, la primera tanda (2026-12-02); en negrilla, la segunda (más lisos, rugosos y esponjosos, el mismo día).
Las uvas pasas se probaron y se cambiaron por el brócoli: en dibujo no se reconocían.
En los clasificadores de 3-4 años de la segunda tanda solo entran colchón y pelota de espuma (suaves) y aguacate (áspero):
un sapo o un brócoli no son claramente «ásperos» para un niño pequeño.

Muestrario visual: `comun/muestrario.html` (servidor `juegos-inventario`, puerto 8069).
