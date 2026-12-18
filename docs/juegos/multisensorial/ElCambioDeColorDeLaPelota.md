# Multisensorial / ¿Qué cambió? / El Cambio de Color de la Pelota («El pintor travieso»)

Carpeta: `public/catalogo_juegos/Multisensorial/QueCambio/ElCambioDeColorDeLaPelota/`. Solo edad 3-4 («El fotógrafo mágico»; el nivel 5-6 se quitó del config, el código de 5-6 queda inactivo). Solo horizontal.

## Pedido (2026-12-17)
Rehacer el cuestionario (siempre manzana/pelota azul/flor) como juego real que **no sea siempre igual**.

## Mecánica
Foto con 3-6 objetos de colores y barra de observación → se cubre (flash / apagón / cortina de pintura) → el pintor cambia el color de 1-2 objetos y aparecen botes de pintura → el niño arrastra (o toca bote y luego objeto) el bote con el **color original** sobre el objeto que cambió. Error: la pintura resbala, sin castigo. Estrellas por ronda y álbum final de polaroids.

## Variación
3 escenarios, 12 objetos, 8 colores (con parecidos), disposición fila/arco/zigzag, ocultamiento distinto, «trueque» en 5-6 R4. 4 rondas por nivel. URL: `?n=&escenario=&oculta=&disp=&trueque=&semilla=&sindemo=1&edad=`.

## Archivos
`reglas.js` (puro), `graficos.js`, `escena.js`, `sonidos.js`, `demo.js`, `personajes-3d.js`, `script.js`, `config.json`, `icono.svg`. Prueba: `node scripts/probar-pintor.js`.

## Pendientes
- Poner `descripcion` e `imagen = icono.svg` en `database/ambientes.sql` (línea de `el-cambio-de-color-de-la-pelota`) y en la BD local.
- Probar nivel 5-6 completo en 1024×768.

Estado: jugable y probado en horizontal (3-4 completo, 5-6 R4 con trueque).
