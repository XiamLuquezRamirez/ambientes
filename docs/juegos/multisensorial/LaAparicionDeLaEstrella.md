# Multisensorial / ¿Qué cambió? / La Aparición de la Estrella (rediseño «El estudio de fotos mágico»)

Carpeta: `public/catalogo_juegos/Multisensorial/QueCambio/LaAparicionDeLaEstrella/`. Solo 3-4 años (nivel "3"; el usuario aclaró que no hay 5-6). Prueba de node: `node scripts/probar-estrella.js`.

Mecánica: foto con objetos (barra de observación) → flash o apagón: llega un visitante a un puesto libre → la foto sale cubierta de niebla que se BORRA frotando con el dedo → se arrastra el sello «¡NUEVO!» (o se toca) hasta lo que no estaba. Si no era, el objeto queda con una palomita; sin castigo. 4 rondas, 1-3 estrellas.
Variación por partida (reglas.js): escenario (estudio/cielo/detective), objetos y visitante del catálogo de 24 (la estrella es visitante en UNA ronda al azar y a veces ya estaba en la foto como señuelo), 2-3 puestos libres, patrón (fila/zigzag/arco/dos filas), marco (4), niebla (vapor/escarcha/papel/purpurina), flash/apagón, lado del sello y la cámara. 400/400 partidas distintas por nivel. 3-4: miniatura de la foto original que brilla como ayuda; 5-6: sin miniatura, visitantes parecidos desde la ronda 2.
URL de prueba: `?semilla=7&escenario=0|1|2&camara=&revelado=&marco=&patron=&lado=&obras=&visitante=&n=&final=1&sindemo=1`; `window.__estrella`, `EscenaEstrella.probar.{frotar,sellar,info}`.
Pendiente: demo con mano (presentación completa) y 3-4 completo con bot sin probar en navegador; tableta táctil sin probar.
