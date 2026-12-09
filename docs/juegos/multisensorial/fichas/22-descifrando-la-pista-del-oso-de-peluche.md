# Descifrando la Pista del Oso de Peluche — El Radar del Detective Sensorial (4 niveles, 5-6 años, escena 3D)

> Ficha movida desde `docs/juegos/polimotor/estructura.md` § 22 (2026-12-10). La estructura común de todos los juegos está en ese archivo; aquí solo va lo propio de este juego. Las referencias «§ N» del texto apuntan a la numeración vieja.

> **Estado (2026-12-09):** implementado. Probado en el navegador a 1280×720: los 4 niveles montan sin errores de consola (solo los 404 de `/juegos/tts`); nivel 1 con gestos reales (lanzar el algodón → «¡Cerca!…» de Zeus; lanzar el oso → 3 luces verdes, abrazo a la pantalla y voz de Zoe); niveles 2-4 resueltos y con errores vía `EscenaRadar.probar`; demo del nivel 4 (Rastro sigue primero un camino que no es); escena final. `node docs/reglas.test.js` → 48 000 retos sin fallos. Globales `ReglasRadar`, `EscenaRadar`, `SonidosRadar`, `PjRadar`; pruebas con `?nivel=N`, `?sindemo=1`, `?final=1`. Se borraron `logica.js`, `sfx.js`, `img/` y `docs/requerimientos.md`. `UPDATE` de `descripcion` e `imagen` (`radar-detective.svg`) en la BD local y en `database/ambientes.sql`. **Falta probar** en tableta real (tacto y rendimiento WebGL), la perilla, la garra y las huellas con el dedo, las demos de los niveles 1-3 y una partida completa de 16 casos.

Vive en `public/catalogo_juegos/Multisensorial/DescubreElObjeto/DescifrandoLaPistaDelOsoDePeluche/` (fila `descifrando-la-pista-del-oso-de-peluche`). Cuarto de la serie «Descubre el objeto». Copia el cascarón three.js del Cofre de Cristal (`DescubreElObjetoEscondidoVidrio`: `escena3d.js`, `mundos3d.js`, `modelos3d.js`, `objetos3d.js`, kit low-poly de `public/assets/modelos`), pero **no hay cofre**: el centro es un **radar de detective** con 3 luces. El usuario pidió que «parezca juego real», que simule 3D, sea divertido y no se parezca a los cofres. Sigue `docs/juegos/guia-ampliar-juegos.md`.

**Foco pedagógico.** Descomponer una pista en 3 partes (textura + propiedad/origen + uso/función) y **verificar la pista completa** antes de responder.

### 22.1 Lo común a los 4 niveles

- **Radar de Pistas (3D por código):** consola con pantalla redonda verde (barrido, anillos, ecos), antena pequeña que gira y **3 domos-luz** con pictograma (mano, hoja, engranaje) y rótulo del valor dicho. Cada luz se enciende cuando se lee su trozo de la pista (`EscenaRadar.pista(k)`).
- **Opciones:** 4 objetos 3D (`objetos3d.js`) con nombre; tocar solo explora.
- **Voces:** presenta y acierta Zoe; errores Zeus. Zoe y Zeus en 3D solo en el ítem 1 de cada nivel.
- **Resultados:** acierto → 3 luces verdes, estrellas verdes, el objeto abraza la pantalla, tono triunfal, «¡Excelente! Descubriste {el oso de peluche}.»; casi → 2 verdes y 1 amarilla, «¡Cerca! {Es suave y esponjoso}, pero recuerda la {primera|segunda|última} pista: ¡{…}! Escucha u observa nuevamente. ¡Inténtalo otra vez!»; otro → naranja, estática y «bip-bup», «Este no parece ser {suave} y {esponjoso}, sigue buscando.» (o «…ser {áspero}, ni es una fruta…» si la parte 2 no es adjetivo). La escena se tiñe 2-3 s.
- **Mascota:** Rastro, perrito robot detective con sombrero y lupa.

### 22.2 Gestos (nuevos en la serie)

| # | Clave | Nivel | Gesto |
|---|---|---|---|
| 1 | `lanzar` | La Central del Detective (original) | Deslizar rápido hacia arriba sobre una tarjeta la lanza al radar |
| 2 | `perilla` | La Azotea de la Antena | Girar la perilla en círculo apunta la antena gigante; ESCANEAR atrae el objeto apuntado |
| 3 | `garra` | La Sala de Pruebas | Botones ◀ ▶ y BAJAR de una máquina de garra; bajar vacía no es error |
| 4 | `huellas` | El Parque de las Huellas | Seguir con el dedo un camino de huellas de color hasta el objeto (≥ 75 % de huellas) |

Demos con objetos de práctica (cojín; cuchara, cepillo, nuez), primero uno que no es, sin revelar.

### 22.3 Reglas

- 4 niveles × 4 ítems, 4 opciones: correcta + 1 «casi» (cumple 2 de 3) + 2 lejanos, en todos los ítems. Sorteo en `reglas.js` + `docs/reglas.test.js`.
- Ítem 1 del nivel 1 fijo: oso de peluche; copo de algodón (casi), piedra y lija, con los textos exactos del enunciado.
- Pista: «¡Atención, Detective! {Primera|Segunda|Tercera|Cuarta} pista: Es {p1}, {p2} y {p3}. ¿Qué objeto es?»

### 22.4 Escenarios

Central del Detective de noche (corcho con hilo rojo, archivadores, perchero, ventana con lluvia y ciudad, ventilador); Azotea de la antena (antena parabólica gigante, ciudad, luna, faros); Sala de pruebas (vitrina de garra con bombillos de feria, estanterías, lupas gigantes, tubo neumático); Parque de las huellas al atardecer (árboles, farolas, fuente, banca, luciérnagas). Capa viva y reacción al dedo y al resultado (guía § 6).

### 22.5 Objetos

21 escondidos en `config.json` → `catalogo` (oso, oveja, gorro, pantuflas, pluma, pollito, almohada, esponja, lija, ladrillo, piña, tortuga, sapo, brócoli, vidrio, taza, manzana, patito, canica, globo, huevo), cada uno con su lista de «casi» validada por la prueba.

### 22.6 Cierre

Cámara alrededor del radar con 3 luces verdes, surtidor de estrellas y confeti, Rastro baila. Zoe: «¡Excelente, Detective! Usaste las tres pistas para descubrir todos los objetos.» Después, cortinas compartidas.

