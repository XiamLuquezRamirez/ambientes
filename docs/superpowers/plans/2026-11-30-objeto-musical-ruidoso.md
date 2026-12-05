# El Objeto Musical Ruidoso «Construir y tocar» — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rehacer el aspecto y la jugabilidad del taller de instrumentos: instrumento grande en primer plano, gestos que ya suenan y un tramo de ritmo con la banda; 4 niveles.

**Architecture:** Se parte `taller.js` (900 líneas) en tres archivos: `taller-musica.js` (sintetizador `Mus`, que se conserva y amplía), `taller-arte.js` (texturas Canvas 2D del patio, el banco y los instrumentos grandes) y `taller.js` (escena Phaser: construir, tocar, desfile). Se usa el motor `PedniaParejaBase.crearMotor` con `extras:true`, igual que ahora.

**Tech Stack:** Phaser 4 (`assets/vendor/phaser`), Canvas 2D, WebAudio, `EncuentraLaPareja/comun/{base,laboratorio,extras,arte}.js`, `AsociaPj3D` (personajes 3D).

**Spec:** `docs/superpowers/specs/2026-11-30-objeto-musical-ruidoso-design.md`

Carpeta del juego (abreviada `J/`): `public/catalogo_juegos/Multisensorial/ExploraYDescubre/ElObjetoMusicalRuidoso/`

## Global Constraints

- Juego de 3-4 años: el primer toque llega en menos de 8 s después de cerrar la intro (`cerrar_anuncio`).
- Sin opciones ni preguntas. El error nunca resta ni reinicia: un golpe fuera de compás suena igual, pero no suma.
- Ventana de acierto del aro: ±0,22 s alrededor del pulso. La velocidad empieza a 1 pulso cada 2 compases de corchea (lento) y sube como máximo a 1 por compás.
- Cada acierto llena 1/8 del medidor. Cada 3 aciertos se suma un bailarín o una luz. Con el medidor lleno, el instrumento pasa a la banda y su capa queda en `Mus.capas`.
- Mínimo 4 niveles: 3 instrumentos y el desfile. `ganarNivel(i)` se llama al cerrar cada uno (i = 0..3).
- Variedad por partida: `orden`, `tercero` (guacha|claves), `hora` (manana|tarde|noche), `ritmo` (0..2), madera y semilla. Todo se puede fijar por URL: `?orden=&tercero=&hora=&ritmo=`.
- Instrumento en construcción: alto ≥ 45 % de la pantalla, centrado en el banco.
- Sin pared rosada plana. Fondo: patio exterior con capas animadas.
- Español en textos y nombres. Subir `?v=20261130x` en cada script tocado de `index.html`. No tocar Polimotor ni `comun/` compartido.
- Sin commit salvo que el usuario lo pida.

## Review Focus

1. Panel del navegador oculto: `requestAnimationFrame` se detiene. El aro de ritmo debe medir el tiempo con `Mus.ctx.currentTime`, no con frames, y los tests deben correr con el panel visible.
2. Toques múltiples o muy rápidos durante el tramo de ritmo: un mismo pulso solo puede contar una vez.
3. Pantallas estrechas (< 900 px de ancho): sin bailarines 3D (como hoy), y el instrumento y el banco deben seguir cabiendo. Revisar `resize`.
4. El niño no hace nada: la mano-pista aparece a los 2,5 s en construir. En tocar, el aro sigue sonando y al rato baja la exigencia (el siguiente toque cuenta sin compás tras 3 pulsos perdidos seguidos).
5. Salir a mitad (shutdown/destroy): `Mus.parar()` y los bailarines ocultos, sin intervalos vivos.

---

### Task 1: Separar la música y ampliarla

**Files:**
- Create: `J/taller-musica.js`
- Modify: `J/taller.js:41-126` (se quita `Mus` de aquí)
- Modify: `J/index.html:222` (cargar `taller-musica.js` antes de `taller.js`)

**Interfaces:**
- Produces: `window.PedniaTallerMusica` = el objeto `Mus` actual (`iniciar, tambor(vel,tono,borde,t), maraca(vel,f,t), guacha(vel,t), clave(vel,alta,t), tallar(), empezar(ritmo), fase(), parar(), capas, ctx`) más:
  - `estirar(k)`: chirrido de cuerda tensándose; `k` de 0 a 1 sube el tono de 180 a 420 Hz.
  - `semilla(f)`: tintineo corto de una semilla al caer (bandpass `f`, 0,04 s).
  - `lija()`: frote suave de lija (ruido bandpass 1800 Hz, 0,08 s).
  - `pulsoSiguiente(cada)`: devuelve el tiempo de audio (s) del próximo pulso múltiplo de `cada` corcheas. Lo usa el aro.
  - `bajo`: capa nueva de acompañamiento (tono sine grave en los pasos 0 y 4) que se enciende desde el nivel 1 para que la cumbia suene siempre.
  - `RITMOS`: se exportan los 3 patrones actuales y se añade `bajo: [1,0,0,0,0.8,0,0,0]` a cada uno.

- [ ] Mover `Mus` y `RITMOS` a `taller-musica.js` envueltos en IIFE, igual que el resto. En `taller.js`: `var Mus = global.PedniaTallerMusica, RITMOS = Mus.RITMOS;`.
- [ ] Añadir `estirar`, `semilla`, `lija`, `pulsoSiguiente` y la capa `bajo` en el bucle de `empezar`.
- [ ] Verificar: abrir `index.html?n=t1` y, en la consola, `PedniaTallerMusica.iniciar(); PedniaTallerMusica.empezar(PedniaTallerMusica.RITMOS[0]); PedniaTallerMusica.capas={bajo:true,tambor:true}`. Debe oírse el ritmo, `fase()` debe avanzar de 0 a 8 y `pulsoSiguiente(4) > ctx.currentTime`. Luego `parar()`.

### Task 2: Arte del patio y del banco

**Files:**
- Create: `J/taller-arte.js`
- Modify: `J/taller.js:128-258` (se quitan `texFondo`, `texTambor`, `texParche`, `texTotumo`, `texMadera`, `texBambu` y `texGlowT`; pasan aquí, rehechos)
- Modify: `J/index.html` (cargar antes de `taller.js`)

**Interfaces:**
- Produces: `window.PedniaTallerArte` con:
  - `HORAS = { manana, tarde, noche }`: cada una con `cielo:[a,b]`, `luz`, `farolitos:boolean`.
  - `fondo(scene, w, h, v) -> clave`: patio exterior. Arriba el cielo según la hora, al fondo casas de colores con tejas, una tarima de madera con telón a un lado (donde se sumarán bailarines y luces) y, en primer plano, el banco de trabajo, que ocupa el 30 % inferior y todo el ancho, con virutas, un martillo, un tarro de pintura y una bolsa de semillas.
  - `tambor(scene, v) -> clave` (cuerpo 420×520, con aros para las cuerdas), `parche(scene, cuero)`, `totumo(scene)`, `mango(scene, v)`, `cana(scene)` (guacharaca), `trinche(scene)`, `clave(scene, v)` y `glow(scene, clave, color)`.
  - `capasVivas(scene, v) -> { update(s, pulso) }`: banderines (código actual de `update`, que se mueve aquí), pájaros que cruzan, farolitos que laten de noche y luces de la tarima que se encienden por número (`encender(n)`).
- [ ] Implementar las texturas con medidas en unidades del dibujo (`u = h/768`). El instrumento en construcción se dibuja grande: el tambor llega al 48 % de la altura de pantalla.
- [ ] Verificar con capturas a 1280×720 y 1024×768 para las 3 horas (`?hora=manana|tarde|noche`): el patio se lee como exterior, el banco está en primer plano, nada queda cortado y los banderines se mueven. Mirar la captura como jugador.

### Task 3: Escena base, sorteo y tramo «Toca con la banda»

**Files:**
- Modify: `J/taller.js` (`create`, `m`, `ubicar`, `update`; nuevo `tocarConBanda`)

**Interfaces:**
- Consumes: `PedniaTallerMusica` (Task 1), `PedniaTallerArte` (Task 2).
- Produces: `scene.tocarConBanda(inst) -> Promise`. `inst = { x, y, r, gesto: 'golpe'|'sacudir'|'raspar'|'chocar', sonar(vel), animar(), capa: 'tambor'|'maraca'|'guacha'|'clave' }`. Se resuelve con el medidor lleno (8 aciertos).
  - `gesto 'golpe'|'chocar'`: un `pointerdown` dentro de `r`.
  - `'sacudir'|'raspar'`: arrastre de ≥ 40·u px dentro de `r` (un vaivén o un trazo cuenta como un golpe).
  - Aro: círculo que se cierra desde 2,2·r hasta r y llega justo en `Mus.pulsoSiguiente(cada)`. El tiempo se mide con `Mus.ctx.currentTime`.
  - Acierto (±0,22 s): `sonar(1)`, notas, flash, banderines saltan y el medidor sube 1/8. Fuera de compás: `sonar(0.6)` sin sumar. Un solo acierto por pulso. Tras 3 pulsos perdidos seguidos, el siguiente toque cuenta aunque no esté en compás.
  - `scene.estado()` devuelve `{ modo, orden, hora, aciertos, medidor, capas }`.
- [ ] Sorteo en `create` con los parámetros de URL de las Global Constraints. Se quitan `pared` y `PAREDES`.
- [ ] `ubicar`: banco, instrumento centrado en `cx = w*0.5` y medidor vertical a la izquierda. Los slots del álbum se quedan a la derecha.
- [ ] Verificar con un bot en consola: forzar `?orden=tambor,maracas,guacha`, llamar a `tocarConBanda` con un tambor de prueba y disparar `MouseEvent('mousedown')` en el centro al ritmo de `pulsoSiguiente`. El medidor debe llegar a 8 y la promesa resolverse. Con toques fuera de compás, `aciertos` no debe subir salvo por la regla de los 3 pulsos perdidos.

### Task 4: Los tres instrumentos con gestos sonoros

**Files:**
- Modify: `J/taller.js` (se reescriben `construirTambor`, `construirMaracas`, `construirGuacha` y `construirClaves`; se conservan `arrastrar` y `tocar` como utilidades y se añade `frotar(zona, total, alPaso) -> Promise`)

**Interfaces:**
- Consumes: `tocarConBanda` (Task 3) y los sonidos `estirar`, `semilla`, `lija` y `tallar` (Task 1).
- Produces: cada `construirX()` termina llamando a `tocarConBanda` y después pone la capa en `Mus.capas`.
  - `frotar(zona {x,y,w,h}, total px, alPaso(k 0..1))`: acumula la distancia arrastrada dentro de la zona y se resuelve al llegar a `total`.
- Pasos, con una frase de voz corta (≤ 8 palabras) por paso, sin bloquear:
  - Tambor: arrastrar el cuero a la boca → estirar 4 cuerdas tirando hacia abajo (`Mus.estirar(k)`; el parche se ve más tenso) → pintar frotando la madera con `frotar`, mientras las franjas de color aparecen → banda (golpe).
  - Maracas: arrastrar 3 puñados de semillas de la bolsa a los totumos (`Mus.semilla`, se ve cómo se llenan) → arrastrar el mango → banda (sacudir).
  - Guacharaca: `frotar` a lo largo de la caña para tallar las rayitas (`Mus.tallar`; las rayitas aparecen bajo el dedo) → banda (raspar con el trinche).
  - Claves: `frotar` los palitos para lijarlos (`Mus.lija`) → banda (chocar).
- Desde que empieza el nivel 1, `Mus.capas.bajo = true` y la cumbia suena siempre.
- [ ] Implementar. Recortar `presentacion` y `demo` para que el primer toque llegue en menos de 8 s: la bienvenida se reduce a una frase.
- [ ] Verificar: con bot y capturas, recorrer los 3 instrumentos con `?tercero=guacha` y con `?tercero=claves`. Cada gesto suena y deja huella visible. Medir el tiempo desde `cerrar_anuncio` hasta el primer objetivo interactivo: debe ser menos de 8 s.

### Task 5: Desfile final, álbum, config y limpieza

**Files:**
- Modify: `J/taller.js` (`rondaCumbia` → `desfile`, `jugar`, `fiestaFinal`, `albumFinal`)
- Modify: `J/config.json` (textos de la demo y presentación corta)
- Modify: `J/index.html` (versiones `?v=`)

**Interfaces:**
- Consumes: todo lo anterior.
- `desfile()`: los 3 instrumentos terminados quedan grandes en fila sobre el banco y todas las capas suenan. El aro salta al instrumento del siguiente golpe fuerte del patrón. 12 aciertos, con la misma regla de tolerancia. Zeus y Zoe bailan (`bailar(3)`). En la tarima se encienden las luces por aciertos. Al final, `ganarNivel(3)`, `fiestaFinal()` con fuegos, el álbum de 4 medallas (los 3 instrumentos y la cumbia) y el título «¡Músico de la tierra!».
- [ ] Implementar y borrar el código muerto del taller viejo (`dibujaMini` si ya no se usa, la mesa, la pared).
- [ ] Verificar la partida completa con el bot en 2 sorteos distintos más `?hora=noche`. Capturas de cada nivel y del final, a 1280×720 y 1024×768. Sin errores en la consola. Salir a mitad no deja audio sonando.
