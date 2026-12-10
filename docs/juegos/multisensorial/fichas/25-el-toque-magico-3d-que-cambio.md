# 25 · El Toque Mágico 3D — ¿Qué Cambió? (Multisensorial, Memoria visual, 3-4 años)

Paquete: `public/catalogo_juegos/Multisensorial/MemoriaVisual/ElToqueMagicoQueCambio/` (fila `el-toque-magico-que-cambio`, ambiente 9). El paquete viejo (imágenes PNG, una sola ronda) se rehízo desde cero en su sitio; se conservan carpeta y slug y cambia el nombre visible: antes «El Toque Mágico (¿Qué Cambió?)».

Habilidad: memoria visual inmediata y detección de cambios. En cada ítem el niño **observa** unos objetos, un **efecto mágico los tapa** unos 2 s, **uno cambia** y el niño debe encontrarlo. Las reglas comunes están en `docs/juegos/polimotor/estructura.md`.

## Referencia técnica (three.js)

- Polimotor: **El Tren de Colores** (`Polimotor/TrenColoresViasMagicas/escena-tren.js`): un solo `WebGLRenderer` con `setAnimationLoop` y respaldo por `setInterval`, calidad adaptable (pixel ratio ≤ 1,5 en PC y ≤ 1,25 en tableta, sin antialias en tableta, baja sola si faltan cuadros), kit low-poly de `public/assets/modelos` cargado una vez y dibujado con `InstancedMesh` por material, reservas fijas de partículas y confeti, rayo de la cámara para el puntero.
- Multisensorial: **El Cofre de Cristal** (cascarón, flujo de `script.js`, voces, menús, demo con `PedniaOmitirDemo` y mano de `PedniaTutorial`).
- Diferencia: Zoe y Zeus (`assets/modelos/nina.glb` y `nino.glb`, los livianos) van **dentro de la misma escena**, no en lienzos aparte: un solo renderer para todo.

## Niveles (mecánica distinta en cada uno)

Gestos ya usados por los hermanos de Memoria visual: tocar una tarjeta, levantar la servilleta, arrastrar a círculos, ordenar en ranuras (Picnic); tocar la hoja, sacudir el arbusto, llevar por el caminito, trazar la cinta (¿Quién se escondió?). El enunciado pedía «tocar el que cambió» en los 4 niveles; por la regla § 7 solo el nivel 1 (el original) conserva el toque y los otros tres cambian de gesto sin cambiar lo que se pide (encontrar el que cambió):

| Nivel | Escenario | Qué cambia | Gesto |
|---|---|---|---|
| 1 · Los Globos Mágicos de Zeus | parque mágico con pedestal | color de un globo (3 globos) | **tocar** el globo (original) |
| 2 · El Jardín de las Flores Cambiantes | jardín con riachuelo y fuente | color de una flor (3, 3, 3 y 4 flores) | **mantener pulsado**: la regadera de Zoe riega la flor mientras se sostiene |
| 3 · Los Animalitos Transformados | claro del bosque | sombrero o corona → bufanda o gafas → color del collar → manchas (3, 3, 3 y 4 animales) | **frotar** al animalito para quitarle la magia |
| 4 · La Máquina de las Formas Mágicas | taller con máquina de engranajes | forma → tamaño → color → tamaño (3, 3, 3 y 4 objetos) | **deslizar** el objeto hacia la boca de la máquina (o tocarlo y tocar la máquina) |

Dificultad dentro del nivel: solo sube **un** factor por paso (el cambio es más fino en el nivel 3 y 4, o hay 4 objetos en el ítem 4 con 1 s más de observación). La duración del ocultamiento es fija (≈2 s).

## Sorteo (`reglas.js`, `ReglasToque`)

- Todo se sortea en cada ítem: objetos, colores, cuál cambia, a qué cambia y la disposición (3 plantillas de posición por cantidad, con alturas distintas).
- Dentro de un nivel no se repiten objetos (animales, formas) mientras queden libres; un ítem no repite el conjunto ni la posición de la respuesta del anterior.
- El color nuevo nunca está entre los colores en escena y es muy distinto del original (tabla de contrastes).
- Los ejemplos del enunciado quedan como `respaldo` en `config.json`.
- Prueba: `node docs/reglas.test.js` (miles de partidas).

## Voces

Zoe presenta (nombra los colores u objetos), Zeus da la instrucción del ítem; el acierto nombra el cambio («Ese globo era amarillo y cambió a verde») y el error nombra lo que se tocó («Ese globo no cambió, sigue siendo rojo»). Plantillas `{antes}`, `{ahora}`, `{color}`, `{obj}`, `{Obj}`, `{lista}` en `config.json`.

## Demo

Al empezar cada nivel, con objetos de práctica que no salen en la partida (globos de colores turquesa, café y gris; flores celestes; animalitos de práctica: pollito, cerdito y oveja; formas: estrella, anillo y gema). La mano espera la nube, se equivoca una vez y después hace el gesto completo con el de práctica. Nunca muestra la respuesta de la partida.

## Escenario y reacción

Cada nivel tiene su mundo con planos (cielo, lejanos, suelo, utilería del kit) y capa viva (nubes, mariposas, partículas, engranajes). Al tocar, chispas en el punto; el acierto tiñe la luz de verde 2 s, el error de naranja suave; al cerrar el nivel todo se acelera.

## Final

Parque iluminado con la máquina al fondo, flores abiertas, globos que suben, animalitos saltando, Zoe y Zeus celebrando, lluvia de estrellas y confeti; luego las cortinas compartidas.

## Estado

Programado y probado (2026-12-10):

- `docs/reglas.test.js`: 4000 partidas, 0 fallos.
- Navegador a 1280×720: partida completa por los 4 niveles con cambio de nivel automático, las 4 insignias, la escena final y la victoria. Sin errores de JS; solo los 404 de `/juegos/tts` del servidor estático.
- Toques reales del ratón en el nivel 1: el error responde con la voz de Zoe y el acierto cierra el ítem.
- La demo del nivel 4 corre de punta a punta.
- Ganchos de prueba: `?nivel=N&sindemo=1`, `?final=1`, `window.__toque` y `EscenaToque.probar.diag()`. Cuidado: `EscenaToque.entrada()` sin argumento cierra la entrada.
- BD local y `database/ambientes.sql`: nombre, descripción e ícono `toque-magico-3d.svg`.

Ajustes del 2026-12-10, a pedido del usuario:
- El letrero de nivel va en color sólido, sin degradado.
- La nube de pared se cambió por una nubecita con carita sobre cada objeto.
- Se quitaron los rayos de sol del parque.
- Se llenaron los escenarios: flores, hongos y matas al frente. En el parque se agregaron bancas, faroles, cerca, conejos y pájaros; en el jardín, patos y girasoles; en el taller, alfombra, cajas, botes de pintura y engranajes.

Pendiente: probar en una tableta real los gestos mantener, frotar y deslizar con el dedo. En el PC se probaron por código.
