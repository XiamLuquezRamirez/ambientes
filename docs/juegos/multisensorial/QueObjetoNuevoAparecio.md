# ¿Qué Objeto Nuevo Apareció? — «La repisa del detective»

Rediseño (2026-12-18) de `public/catalogo_juegos/Multisensorial/QueCambio/QueObjetoNuevoAparecio`. Phaser 4, mundo 1600×900. **Solo 5-6 años** (un único nivel «5»; no hay versión 3-4).

## Idea
Se observan 4-5 objetos en una repisa de dos tablas (despacho del detective, juguetería de noche o casa del árbol). Todo se oculta (apagón con ojos que cruzan, telón o humo): los objetos se **reacomodan** y se cuela un visitante (1 o 2, o la estrella dorada). El niño dibuja con el dedo un **lazo de tiza** (círculo cerrado) alrededor del que cree nuevo.
- Nuevo → «¡NUEVO!», brillo y chispas. Ya estaba → palomita «igual» (sin castigo). Trazo abierto / vacío / con varios → aviso amable.
- 4 rondas (4→5 objetos, 1→2 visitantes, reacomodo, objetos que «pasean», visitante *parecido* = mismo objeto otro color). Estrellas 1-3 por ronda.
- Final «La vitrina del detective»: los visitantes descubiertos saltan a una vitrina; la linterna mágica sigue al dedo; insignia «Detective de Mirada Veloz».

## Variación (no se lo aprenden)
Semilla por partida: escenario, objetos y colores distintos, patrón de puestos por ronda (abajo/arriba/dos/zigzag), ocultamiento, reacomodo, paseo, visitante parecido, ronda de la estrella, color del lazo. `node scripts/probar-nuevo.js` → 400/400 partidas distintas, 0 inválidas, y casos del lazo.

## Archivos
`reglas.js` (puro), `arte.js` (fondos y estrella), `graficos.js` (objetos recoloreables, copiado del hermano), `escena.js`, `sonidos.js`, `demo.js`, `script.js`, `config.json`, `personajes-3d.js`.

## URL de prueba
`?semilla=7&n=1..4&escenario=0|1|2&oculta=&patron=&obras=&nuevos=1|2&mov=pasea&reordena=1&estrella=1..4&final=1&sindemo=1`; `window.__nuevo`, `EscenaNuevo.probar.{lazo,lazoMalo,info}`.

## Pendiente
Probar en tableta táctil; `icono.svg` del catálogo en `database/ambientes.sql`; los archivos viejos (`img/*.svg` salvo la insignia) quedan sin uso.
