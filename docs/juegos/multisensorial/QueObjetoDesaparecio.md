# ¿Qué Objeto Desapareció? — «El gran truco del mago» (Multisensorial · Qué cambió · solo 5-6 años)

Rediseño (2026-12-18) de `public/catalogo_juegos/Multisensorial/QueCambio/QueObjetoDesaparecio`. Phaser 4, mundo 1600×900. Solo un nivel («5»).

## Idea
Los objetos salen de la chistera y se posan en pedestales (barra de observación). Una capa, humo o un apagón lo tapan todo: el mago hace desaparecer 1-2 objetos y queda un «?». Llegan objetos **en movimiento** y el niño toca los que desaparecieron:
- `chistera`: el mago los lanza en arco y se pasean/saltan por el suelo.
- `globos`: suben atados a globos.
- `lluvia`: bajan en paracaídas.

Los que sobran son «presente» (seguía en el escenario: su gemelo se ilumina con una palomita) o «ajeno» (nunca estuvo). Sin castigo. El acertado vuela al hueco. Final «La gran función».

## Variación (para que no se lo aprendan)
Semilla por partida sortea teatro (gran teatro, carpa, azotea nocturna), 10 objetos y su color, patrón de puestos (fila/arco/valle/zigzag/escalera, espejo), truco, salida y entrada (ninguno repetido seguido), qué desaparece (no el mismo dos veces), distractores presentes/ajenos, carriles y fases. `node scripts/probar-mago.js` → 300/300 partidas distintas.

## Archivos
`reglas.js` (puro), `graficos.js`, `escena.js`, `sonidos.js`, `demo.js`, `script.js`, `config.json`, `personajes-3d.js`.

## Parámetros de URL
`semilla, n, teatro, truco, salida, entrada, patron, obras, faltan, final, sindemo`. Consola: `__mago`, `EscenaMago.probar.{elegir,candidatos,tocar,info}`.

## Notas
- En el panel del navegador el bucle de Phaser va muy lento: para probar, avanzar con `EscenaMago.probar.escena().update(0,16)`.
- Probado solo en horizontal (1280×720). Pendiente: tableta táctil, imagen del catálogo (`icono.svg`) en `database/ambientes.sql`, demo con mano no revisada en vivo.
