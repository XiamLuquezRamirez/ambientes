# Guía para ampliar un juego existente

Las reglas que valen para todos los juegos (niveles, ítems, sorteo, personajes, demo, escenario, final, base de datos, ícono y comprobación) están reunidas en [`docs/juegos/polimotor/estructura.md`](polimotor/estructura.md). Esta guía solo da el orden de trabajo cuando se pide **ampliar o rehacer** un juego que ya existe, en cualquier ambiente.

1. **Ficha primero.** Se escribe o se amplía la ficha del juego en `docs/juegos/<ambiente>/…`: la mecánica de cada nivel y por qué es distinta de los hermanos (estructura § 7), el sorteo (§ 8), los objetos, las voces, la demo, el escenario y el cierre.
2. **Se edita el paquete que ya existe** en `public/catalogo_juegos/<Ambiente>/[<Temática>/]<Juego>/`; no se crea un juego aparte. Si hay un hermano reciente, se copia su motor (§ 6).
3. **Se conserva el nivel original** (contenido, textos, voces) y se rehace su escena; se suman niveles hasta tener al menos 4, con 4 ítems sorteados cada uno (§ 7 y § 8).
4. **`reglas.js` y `docs/reglas.test.js`** antes que la escena, con 0 fallos en miles de partidas.
5. **Escena, flujo y demo** según los § 9 a § 13.
6. **Ícono y base de datos** (§ 17).
7. **Prueba en el navegador** (§ 19) y, cuando ya funcione, se borran los archivos viejos sin uso.
8. **Línea de estado** en la ficha (§ 18).
