# ¿Qué Cambió en la Escena? — «La casita del duende travieso»

Rediseño (2026-12-18) de `public/catalogo_juegos/Multisensorial/QueCambio/QueCambioEnLaEscena`. Phaser 4, mundo 1600×900.

## Idea
El niño memoriza una escena (cuarto de juegos, jardín o playa). El duende la tapa (apagón, telón o nube mágica) y cambia algo. El niño toca los objetos: si no cambió, palomita «igual» (sin castigo); si cambió, se enciende con su ícono y debe **deshacer el cambio con un gesto propio de cada tipo**.

| Tipo | Gesto |
|------|-------|
| color | tocar para ciclar colores y esperar al de antes |
| tamano | estirar/encoger con el dedo y soltar |
| giro | girar con el dedo y soltar |
| lugar | arrastrar un objeto sobre su pareja |
| nuevo | sacarlo de la escena arrastrando |
| falta | arrastrar del baúl el objeto que faltaba al hueco «?» |

Solo para 5-6 años (un único nivel, «El detective de cambios»). Final distinto: «El desfile» (los objetos de la partida desfilan, fuegos, insignia).

## Variación (para que no se lo aprendan)
Semilla por partida sortea escenario, 12 objetos, 8 colores, ocultamiento, patrón de puestos (`libre|dos|arco|escalera`), orden y tipos de cambio (prefiere tipos aún no vistos), factores y ángulos. `node scripts/probar-escena.js` → 300/300 partidas distintas por nivel, 0 inválidas.

## Archivos
`reglas.js` (puro, determinista), `graficos.js`, `escena.js`, `sonidos.js`, `demo.js`, `script.js`, `config.json`, `personajes-3d.js` (Zeus/Zoe).

## Parámetros de URL (pruebas)
`semilla, n, escenario, oculta, patron, tipos, obras, final, sindemo, edad`. API de pruebas: `EscenaCambio.probar.{tocar,resolver,errar,errarFalta,info}`.

## Pendiente
Imagen del catálogo (`icono.svg`) en `database/ambientes.sql`; hermanos de QueCambio aún en versión cuestionario.
