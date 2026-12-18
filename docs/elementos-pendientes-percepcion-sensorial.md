# Elementos por diseñar — eje Percepción Sensorial (Multisensorial)

Documento para el diseñador. Reúne lo que los juegos del eje **todavía dibujan con código** o tienen en una versión **plana/provisional**, y que conviene reemplazar por arte del diseñador. Cubre las 5 temáticas:

| Temática | Juegos |
|---|---|
| Clasifica por los sentidos | 6 |
| Encuentra la pareja | 8 (4 de 3-4 años, 4 de 5-6 años) |
| Explora y descubre | 8 |
| Observa y recuerda | 5 |
| ¿Qué cambió? | 6 |

Fecha: 2026-12-18. Se elaboró leyendo el código de los juegos y el tamaño de los SVG existentes; donde algo se dedujo y no se vio en pantalla se marca **(por confirmar)**.

---

## 1. Cómo entregar el arte (formato)

- **Objetos sueltos:** SVG, `viewBox="0 0 500 500"`, fondo transparente, objeto centrado con ~8 % de aire a cada lado, apoyado sobre su base. Sombra de piso opcional **en una capa aparte**.
- **Estilo de referencia:** el de `campana`, `tambor`, `carro`, `pelota de playa`, `estrella` y `teléfono` (contorno suave, volumen, brillos). Están en `Multisensorial/EncuentraElSonido/DondeEstaElPajaro/img/` y `Multisensorial/ClasificaPorLosSentidos/comun/img/`. Las versiones planas de menos de 2 KB (ej. `boca`, `queso`, `limón`) son las que NO deben imitarse.
- **Piezas que se mueven:** cada parte animada va en su propio SVG con el mismo `viewBox` (ej. badajo de la campana, iris del ojo, tapa del frasco), para que quede alineada al apilarlas.
- **Fondos:** SVG de 1280×720 (o 1920×1080), sin personajes ni elementos que el juego anima (esos van aparte). Dejar libre la franja inferior para botones.
- **Nombres:** minúsculas, sin tildes ni espacios (`platano.svg`, `fresa_crema.svg`).
- **Un mismo objeto = un mismo dibujo en todos los juegos.** Hoy `campana`, `tambor`, `sol`, `flor`, `helado`, `pelota`, `lija` y `libro` existen en 3 a 7 versiones distintas según el juego; al entregar la versión definitiva se copiará a todos.

---

## 2. Resumen ejecutivo

| Bloque | Cantidad aprox. | Prioridad |
|---|---:|---|
| Objetos que no tienen ningún SVG | 9 | Alta |
| Objetos con versión plana por rehacer | ~35 | Alta |
| Órganos de los sentidos (hoy dibujados con Canvas) | 5 (con partes) | Alta |
| Objetos de ¿Qué cambió? que cambian de color (8 colores) | 12 | Alta |
| Animales y personajes menores | 6 | Media |
| Piezas de escenario y utilería por juego | ~120 (ver §5) | Media |
| Banco ampliado de objetos nuevos | ~90 | Baja |

---

## 3. Catálogo común de objetos

### 3.1 No existe ningún SVG (se dibujan con código o faltan)

| Objeto | Dónde se usa | Nota |
|---|---|---|
| `uvas` | Clasifica (gusto) | Hoy es un PNG de baja calidad. |
| `mango` | El alimento congelado (fruta que se mezcla) | Dibujado con código. |
| `mora` | El alimento congelado | Dibujada con código. |
| `platillos` | Instrumento de percusión | Carta e instrumento. |
| `globo` | ¿Qué cambió? (objeto que cambia de color) | Dibujado con código. |
| `casita` | El cambio de color de la pelota | Dibujada con código. |
| `barquito` | El cambio de color de la pelota | Dibujado con código. |
| `cometa` en colores | ¿Qué cambió? | Existe uno (grande); faltan variantes de color. |
| `termometro` | Alimento congelado | Hay `term-calor` y `term-frio` en el diseño; confirmar si bastan. |

### 3.2 Existe, pero es plano o geométrico: rehacer al estilo de `campana`/`tambor`

Archivos de menos de ~2 KB (siluetas simples, sin volumen). Ordenados de más a menos urgente por uso.

| Grupo | Objetos |
|---|---|
| Comida y gusto | `limon`, `queso`, `platano`, `pera`, `fresa`, `manzana`, `chocolate`, `banano`, `helado`, `hielo` |
| Olfato | `rosa`, `flor`, `jabon`, `vela` |
| Tacto | `almohada`, `peluche`, `seda`, `vidrio` |
| Sonido | `sirena`, `pelota` (pasar a la de playa en todos) |
| Objetos de ¿Qué cambió? / Observa | `baul`, `lupa`, `sombrero`, `zapato`, `regalo`, `libro`, `llave`, `corona`, `pez`, `taza`, `gota`, `oso` |
| Cuerpo (íconos de sentido) | `boca`, `ojo`, `mano`, `nariz` (la versión actual mide ~2 KB; ver §3.3) |

Los siguientes ya tienen buen detalle y solo hay que **unificar** (que exista una sola versión): `campana`, `tambor`, `carro`, `estrella`, `sol`, `luna`, `nube`, `arcoiris`, `bombillo`, `perfume`, `lija`, `esponja`, `algodon`, `piedra`, `reloj`, `paraguas`, `telefono`, `pandereta`, `maracas`, `triangulo`, `trompeta`, `xilofono`, `flauta`, `silbato`.

### 3.3 Los órganos de los sentidos

Hoy son 5 «personajes» dibujados con Canvas en `EncuentraLaPareja/comun` (8 juegos) y además hay íconos SVG sueltos en Clasifica. Conviene una única familia con partes separadas:

| Órgano | Partes a entregar por separado |
|---|---|
| Ojo | globo ocular, iris + pupila (se mueve siguiendo el dedo), párpado superior, párpado inferior, pestañas, gafas de sol |
| Oreja (oído) | pabellón, conducto interior, ondas de sonido (3 tamaños) |
| Nariz | nariz entera, fosas nasales abiertas, líneas de aroma |
| Boca / lengua | labios cerrados, boca abierta, lengua (se mueve), dientes |
| Mano | mano abierta, mano cerrada, dedo señalando, mano tocando |

Cada uno en 3 estados de expresión: neutro, feliz (acierto), «no» (error), y un estado «dormido» (para el sol y la noche).

### 3.4 Animales y personajes menores

Ya se reemplazaron por SVG existentes: pollito, pato, gallo, rana, vaca, caballo, elefante, león, pájaro, búho, mariquita y caracol. **Faltan**:

| Animal | Dónde | Nota |
|---|---|---|
| `conejo` de cuerpo completo | Colores en el cielo, Panadería (opcional) | El existente en `BuscaLaSombra` es solo cabeza y de otro estilo. |
| `erizo` | Colores en el cielo | No existe. |
| `osito` (de peluche) | 8 juegos de Encuentra la pareja (los «estímulos») | Hoy dibujado con código; el `oso.svg` existente es un círculo. |
| `mono`, `tigre`, `loro` | Banda de la selva (opcional) | Se sustituyeron por elefante, león, pájaro y rana. |
| `ardilla`, `zorro`, `tortuga` | Solo si se quiere ampliar el elenco | `BuscaLaSombra` y `RepiteLaSecuencia` ya tienen versiones. |

Para los animales «clientes» (Panadería y Heladería): una variante **con la boca abierta** de cada uno, para la animación de comer.

### 3.5 Objetos que cambian de color (¿Qué cambió?)

`El cambio de color de la pelota` y `¿Qué cambió en la escena?` dibujan 12 objetos con código en **cualquier color**: pelota, manzana, flor, carro, globo, sombrero, taza, paraguas, cometa, casita, regalo, barquito.

Pedido: cada objeto en **dos capas**: (a) la parte que cambia de color, en **gris claro neutro** para que el juego la tiñe, y (b) los detalles fijos (contornos, brillos, ruedas, tallo) encima. Así basta una versión por objeto. Si prefieren pintarlos ustedes, son **8 colores**: rojo, naranja, amarillo, verde, celeste, azul, morado, rosado (12 objetos × 8 = 96 archivos). Hoy solo existen 4 pelotas (roja, azul, amarilla, multicolor).

---

## 4. Por temática

### 4.1 Clasifica por los sentidos (6 juegos)

Escenarios y canastos ya son del diseñador (árbol, río, salón, fábrica, laboratorio, paisaje de tuberías). **Lo que falta son los objetos que se clasifican** (34 en total):

- **Vista:** arcoíris, sol, estrella, bombillo, nube.
- **Oído:** campana, tambor, trompeta, maracas, pandereta, triángulo, teléfono, sirena.
- **Olfato:** perfume, flor, rosa, chocolate.
- **Gusto:** helado, limón, fresa, manzana, uvas, plátano, queso, pera.
- **Tacto:** lija, piedra, almohada, algodón, peluche, esponja, seda, pelota.

Para rehacer o crear: ver §3.1 y §3.2. Añadir además **«lo que NO pertenece»** (distractores): ver §6.

Pendiente de revisar con el diseñador **(por confirmar)**: hojas que caen del árbol, hojas del río, la escoba/cepillo y los efectos de cada sentido (puff de brillo, ding-dong, bloom de aroma, salpicón de sabor, textura al tocar).

### 4.2 Encuentra la pareja (8 juegos)

Mayormente con arte (camión de helados, amanecer, parque con glorieta, jardín, heladería retro, observatorio, taller de Sensi, perfumería). Falta o está por código:

| Elemento | Detalle |
|---|---|
| Los 5 órganos como personajes | Ver §3.3. Se usan en los 8 juegos (clientes, burbujas, sellos, piezas del robot). |
| `osito` | Estímulo en los juegos de 5-6 años y en el «¿Qué se come?». Ver §3.4. |
| Frascos de la perfumería de distinto tamaño | **(por confirmar)** cuatro frascos cerrados distintos para «Aroma escondido». |
| Cucharitas de la cata | Tres cucharitas (dulce, ácido, chocolate) con el contenido visible. |
| Comanda / tarjeta de pedido | Hoja de pedido con sello y marcos para el sello de cada sentido (5 sellos de madera, uno por órgano). |
| Hojas de pedido | Hoja en blanco + hoja sellada (con y sin sello). |
| Letrero de neón del cierre | Con campana, flor, helado y sol encendidos y apagados. |
| Certificado «Ingeniero de Conexiones Sensoriales» | Diploma con 4 casillas de sello. |
| Silueta del cuerpo (tablero de control humano) | Cuerpo transparente con 5 puntos de conexión y cerebro. |
| Antena de Sensi y tablero de cartuchos | Cartuchos de los 5 órganos (cerrado/insertado). |
| Lente del ojo y espejos giratorios del observatorio | Espejo (2 estados), lente, rayo de luz en 3 colores. |

### 4.3 Explora y descubre (8 juegos)

| Juego | Elementos que faltan o siguen dibujados |
|---|---|
| **El objeto de colores en el cielo** (3-4) | `conejo` y `erizo` (§3.4). Flor nº 3 (existen `flor1, 2, 4, 5`). Charcos de lluvia. Fuegos artificiales (3 estallidos de colores). Casita del valle con luz encendida/apagada. |
| **El objeto musical ruidoso** (3-4) | Banderines, farolitos, pájaros de la plaza, luciérnagas, tarima con telón, banco de trabajo (virutas, martillo, tarro de pintura, bolsa de semillas). Tambor, maraca, guacharaca, claves y piedras ya están. **(por confirmar)**: ver estado actual del fondo, que se está rehaciendo. |
| **El objeto dulce y frío** (heladería) | Cubo de hielo, copos de nieve, cuchara de helado, manivela del congelador, puerta del congelador abierta/cerrada, estrellita de frío. Objetos «no comestibles» (lija, tambor, libro) → versión definitiva. |
| **El alimento congelado** (fábrica polar) | `fresa`, `plátano`, `mango`, `mora` (frutas); helado ya hecho; cuba, cámara de congelar, botón grande, manivela, escáner. Cartas: helado, lija, tambor, libro, hielo. |
| **El objeto de aroma dulce** (panadería) | Velas (3 tamaños, apagada/encendida con llama), rebanada de pastel, plato, cuchillo. Adornos: fresa, arándano, coco ya están. |
| **La esencia concentrada** (taller del perfumista) | Tarjetas de distractores (campana, carro, algodón, jabón), escáner, marca de ✓, líquido (de varios colores), pizarra. |
| **El espectro de luz** (laboratorio) | Gotero, gota, grifo, llave de rueda, perilla (el diseño trae `boton`), espejo, escáner, 7 bloques de color (rojo, naranja, amarillo, verde, azul, añil, violeta). Cartas: arcoíris, sol, campana, flor, bombillo. Medallas «luz», «gotas», «colores». |
| **El instrumento de percusión** (banda de la selva) | Tornillos y llave, mano, escáner, pizarra, `platillos`, cartas (pelota, perfume, helado, pandereta, platillos). |

Elementos que se repiten en la mayoría de los juegos de 5-6 años y sería bueno diseñar **una sola vez**: **escáner**, **pizarra**, **marca de acierto (✓)**, **medallas** y **la mano que guía** (cursor de la demostración).

### 4.4 Observa y recuerda (5 juegos)

Hoy los fondos se dibujan por código; los objetos (24) ya son SVG, aunque varios planos (§3.2).

| Juego | Escenarios y utilería a diseñar |
|---|---|
| **¿Cuál objeto es el intruso que no estaba antes?** (cazador con linterna) | 3 cuartos: desván con baúl, sótano del museo, cueva del pirata. Repisa de capturados, frasco, linterna (apagada/encendida y haz de luz), tapa del baúl, cortina de telarañas, brillos, goteras, antorchas. |
| **¿Cuál objeto se escondió y falta?** (escondites) | 3 escenarios: jardín, desván de juguetes, playa. **12 escondites** (4 por escenario), cada uno con **cuerpo y tapa separados**: arbusto, maceta, caseta, canasta; baúl, caja, biombo, sombrero; cubo, concha, toalla, barca (repartidos entre jardín, desván y playa; el reparto exacto por escenario no se verificó). Estante, cortina de terciopelo, humo mágico, niebla, signo `?`. |
| **Detección de cambio de posición** (carrusel) | Sala de museo en 3 temas (clásica, ciencias, juguetes). Alfombra, plataforma giratoria (lado y aro), pedestales, eje central, bombillas del borde, conos de luz, telón circular, niebla, hueco de linterna para el apagón. |
| **Detección del objeto intruso** (museo) | Sala del museo (pared con molduras, friso, pilastras, parquet), pedestales, cinta de la bodega, pinza, dron, cortina de terciopelo, niebla. |
| **Identificación del objeto faltante** (¿qué objeto falta?) | 4 lugares: museo, tienda, cocina, jardín. Peana/repisa/tocón bajo cada objeto, bandeja de piezas, 4 «traviesos»: fantasma, ratón, cuervo y viento. Hoy todo se dibuja con código. |

### 4.5 ¿Qué cambió? (6 juegos)

| Juego | Elementos que faltan o siguen dibujados |
|---|---|
| **La aparición de la estrella** (estudio de fotos) | 3 escenarios (estudio de fotos, estudio del cielo, habitación del detective). 4 marcos (polaroid, dorado, madera, tira de película). Papel de la foto, cámara con trípode, sello «¡NUEVO!» en 3 colores con tintero, 4 nieblas de revelado (vapor, escarcha, papel de estraza, purpurina), pincel. |
| **La desaparición de la campana** (fotógrafo mágico) | Estudio fotográfico en 3 paletas: papel de fondo, riel de focos, decorado lateral distinto por estudio, podios, softbox, trípode, visor de la cámara, polaroids, hueco con `?`, humo, rayos del flash, flecha. |
| **¿Qué cambió en la escena?** (duende travieso) | 3 escenarios (cuarto de juegos, jardín, playa), el **duende travieso** (personaje: neutro, travieso, escondido), 6 íconos de gesto, hueco con `?`, baúl del duende, telón de teatro, nubes. 12 objetos de color (§3.5). |
| **El cambio de color de la pelota** (pintor travieso) | 3 escenarios (estudio, taller del pintor, habitación del detective), 12 objetos de color (§3.5), **bote de pintura y pincel** en cada color, cortina de pintura que cae, álbum, fotos instantáneas. |
| **¿Qué objeto desapareció?** | **No tiene escenario**: fondo plano de dos colores. Necesita fondo (repisa o vitrina), repisa con 3 estantes, marcos de objeto y un personaje guía. |
| **¿Qué objeto nuevo apareció?** | Igual que el anterior (comparten código). Pedir aparte un fondo distinto para diferenciarlos. |

---

## 5. Utilería común a varios juegos

Estas piezas aparecen en muchos juegos y conviene diseñarlas una sola vez:

- `cortina_terciopelo` (cerrada, entreabierta, abierta) · `niebla` (4 variantes) · `brillos` y `destellos` · `humo_magico` · signo `?` · hueco con `?` · flecha de aviso · estrellas del marcador (vacía y llena) · insignias de cierre (una por temática).
- Linterna con haz de luz (varias intensidades).
- Marcos: polaroid, dorado, madera, tira de película.
- Personajes guía de las demostraciones (ya hay Zoe y Zeus en 3D; no se pide rediseñarlos).

---

## 6. Banco ampliado de objetos nuevos (para tener más variedad)

Objetos útiles para que las partidas no se repitan y para usar de **distractores** (lo que NO pertenece al sentido). Un SVG por ítem en el estilo de §1.

| Categoría | Ideas |
|---|---|
| **Comida y gusto** | sandía, naranja, uvas, piña, cereza, zanahoria, pan, galleta, paleta, pastel, leche, huevo, maíz, tomate, aguacate |
| **Sonido** | guitarra, piano, silbato, cascabel, bocina, reloj despertador, timbre, radio, micrófono, audífonos, flauta, xilófono |
| **Vista y luz** | linterna, vela, espejo, gafas, binoculares, telescopio, cámara fotográfica, farol, luciérnaga, semáforo, prisma, fuegos artificiales |
| **Olfato** | jabón, café, canela, hierbabuena, lavanda, girasol, vela aromática, pan caliente, cebolla, ajo |
| **Tacto** | pluma, lana, cepillo, arena, hoja seca, cubo de hielo, cobija, guante, cinta pegajosa |
| **Juguetes** | muñeca, cubos, tren, trompo, patito de hule, balón, cohete, avión, barco, bicicleta, peluche (conejo, gato) |
| **Útiles y hogar** | crayones, tijeras, mochila, cuaderno, lápiz, vaso, plato, cuchara, tenedor, escoba, cepillo de dientes, candado |
| **Ropa** | gorra, calcetín, bufanda, zapatos, camiseta, abrigo |
| **Naturaleza** | árbol, hoja, concha, piedra, nube de lluvia, copo de nieve, gota, mariposa (ya existen 5) |

---

## 7. Orden sugerido de entrega

1. **Familia de órganos con partes** (§3.3), `osito` y objetos de §3.1.
2. **Objetos planos más usados** (§3.2): helado, flor, limón, fresa, manzana, plátano, queso, pera, rosa, almohada, peluche, pez, taza.
3. **Objetos de color** de ¿Qué cambió? (§3.5).
4. **Fondos y escondites** de Observa y recuerda (§4.4) y de ¿Qué cambió? (§4.5).
5. **Utilería común** (§5).
6. **Banco ampliado** (§6), por categorías.

---

## 8. Lo que ya está y no hay que rehacer

Fondos y piezas del diseñador de: Clasifica por los sentidos (6 escenarios + canastos), Encuentra la pareja (8 escenarios), Explora y descubre (fondos, tambor, tazón, heladera, abanico, cono, bolas, pastel, frascos, instrumentos de la selva), y los animales de granja y selva ya incorporados.
