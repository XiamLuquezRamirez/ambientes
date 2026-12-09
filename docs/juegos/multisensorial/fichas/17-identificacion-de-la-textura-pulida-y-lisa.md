# Identificación de la Textura Pulida y Lisa (vidrio) — El Taller del Cristal (4 niveles, 5-6 años)

> Ficha movida desde `docs/juegos/polimotor/estructura.md` § 17 (2026-12-10). La estructura común de todos los juegos está en ese archivo; aquí solo va lo propio de este juego. Las referencias «§ N» del texto apuntan a la numeración vieja.

> **Estado (2026-12-05):** implementado y probado en el navegador en los 4 niveles completos. En cada nivel se probaron 4 aciertos (luz verde, destello de prisma y voz de Zeus), un error con gemelo visual (luz amarilla y voz de Zoe) y otro error (luz naranja). También se probaron las 4 demos: en la grúa, la demo para justo sobre su objeto (`M.meta`), porque mantener la flecha un tiempo fijo hacía que el carro se pasara. Se probaron además la escena final y la consola, sin errores salvo los 404 de `/juegos/tts`. `node docs/reglas.test.js` → 16 000 retos sorteados sin errores. Se borraron `logica.js`, `sfx.js` e `img/`. Se hizo el `UPDATE` de `descripcion` e `imagen` (`textura-pulida.svg`) en la BD local y en la misma línea de `database/ambientes.sql`.

Vive en `public/catalogo_juegos/Multisensorial/RelacionaIguales/IdentificacionDeLaTexturaPulidaYLisaVidrio/`; la fila de `juegos` es `identificacion-de-la-textura-pulida-y-lisa-vidrio` (`descripcion` e `imagen` en `NULL`). Es el cuarto de la serie «Identificación de la Textura…» de 5-6 años. Copia el motor del § 16 (Seda) y sigue `docs/juegos/guia-ampliar-juegos.md`, incluida la § 6 (escenarios con fondo vivo).

**Foco pedagógico.** Abstraer la propiedad táctil **pulida y rígida** (plana, firme y lisa, que brilla y no se deforma) sin guiarse por el brillo o la transparencia. Los **gemelos visuales** brillan o son transparentes como el vidrio, pero no son firmes: el cubito de hielo (liso, pero húmedo y se derrite) y la gelatina (brilla, pero se hunde). En las piedras, el gemelo es la piedra rugosa, de la misma forma pero áspera.

### 17.1 Gestos

Este juego no repite ningún gesto de los hermanos:
- los de los § 10 a § 13;
- los del Muelle: arrastrar a la placa, jalar el resorte, rodear con un lazo y deslizar la cápsula;
- los de la Lija: frotar, mantener presionado, cortar el hilo y la honda;
- los de la Seda: doble toque, izar a tirones, conducir el barquito y soltar la lupa.

| # | Nivel | Gesto que elige | Exploración | Qué muestra la textura |
|---|---|---|---|---|
| 1 | **El Escáner de Prisma** (original) | **Trazar un visto ✓** encima de un objeto de la bandeja: un trazo que baja y vuelve a subir más alto hacia la derecha. El objeto vuela a la placa del escáner | Un toque: el objeto hace su gesto y suena | El escáner barre y el monitor de reflejos dibuja la onda del objeto |
| 2 | **La Grúa de Cristal** | **Manejar la grúa con botones**: ◀ y ▶ (se mantienen) llevan el carro por el riel; ⬇ baja la ventosa. Si está sobre un objeto, lo levanta y lo lleva a la caja de luz del modelo. Si no, sube vacía, sin error. En PC también sirven ← → y la barra espaciadora | Tocar un objeto: hace su gesto | En la caja de luz, un rayo atraviesa los dos: lo pulido lo refleja recto, lo frío gotea, lo blando se hunde, lo crujiente se quiebra y lo áspero raspa |
| 3 | **El Carrusel de Vitrinas** | **Girar el carrusel arrastrando de lado** (con inercia; se detiene con una vitrina al frente) y **tocar la campana de cristal** para comparar la vitrina del frente | Tocar el objeto del frente: hace su gesto | La campana baja sobre la vitrina y la compara con el pedestal del modelo |
| 4 | **El Hockey de Cristal** | **Golpear un disco con el mazo**: arrastrar el mazo y chocar con fuerza el disco de un objeto. El disco se desliza por la mesa de cristal hasta la portería del modelo | Tocar un disco: el objeto hace su gesto | En la portería, la luz pasa por los dos y se comparan |

En los cuatro niveles está el mismo **monitor de reflejos**. Arriba muestra la onda del modelo y abajo la del objeto:

| Grupo | Onda del objeto |
|---|---|
| pulido | línea recta con un destello que la recorre |
| frío | onda que baja y gotea |
| blando | onda suave que se hunde |
| crujiente | línea quebrada |
| áspero | crestas en diente de sierra |

Al acertar, las dos ondas se vuelven verdes y rectas, y el escenario lanza un **destello de prisma** con arcoíris y el sonido cristalino «¡Chime-glimmer!» (`chimeGlimmer`).

### 17.2 Reglas

- **4 niveles × 4 ítems**, 5 opciones siempre y una sola respuesta `pulido`.
- **Ítem 1 del nivel 1 = el original, fijo** (solo se barajan las posiciones):
  - El escáner analiza el **panel de vidrio**.
  - Opciones:

    | Objeto | Papel en el reto |
    |---|---|
    | piedra lisa de río | **correcta** (rígida y pulida) |
    | cubito de hielo | gemelo visual: liso, pero húmedo y se derrite |
    | copo de algodón | distractor blando |
    | hoja seca | distractor crujiente e irregular |
    | lija | distractor abrasivo |

  - Al presentar, Zeus dice: «El vidrio es totalmente plano, firme y deslumbrante. Encuentra el objeto que tiene una textura parecida a vidrio.»
  - Al acertar, el escáner lanza el destello de prisma con «¡Chime-glimmer!» y Zeus dice: «¡Muy bien! Vidrio y Piedra lisa tienen texturas semejantes.»
  - Con cualquier otra elección, Zoe dice: «Buscamos algo firme y pulido como el vidrio. ¡Inténtalo otra vez!» (`errorFijo`).
- **Demás ítems:**
  - Se sortean el modelo y la pareja del grupo `pulido`.
  - Los distractores son hasta 2 gemelos visuales y el resto de grupos distintos (`frio`, `blando`, `crujiente`, `aspero`).
  - No se repiten objetos ni el conjunto de opciones del ítem anterior, y la correcta no cae en la misma posición que en el anterior.
  - Cada ítem tiene un `respaldo`.
- **Voces en todos los niveles:** presenta y acierta **Zeus** («¡Muy bien! {Modelo} y {pareja} tienen texturas semejantes.»); el error lo dice **Zoe**.
- **Respuestas:**
  - **Acierto:** luz verde, destello de prisma con arcoíris y «¡Chime-glimmer!»; los dos objetos brillan juntos. La insignia es un prisma de cristal.
  - **Gemelo visual:** luz amarilla y Zoe dice «Se parece por fuera, pero no es firme y pulido/a. Buscamos algo firme y pulido como {el modelo}. ¡Inténtalo otra vez!» (el género sigue al objeto elegido).
  - **Otro error:** luz naranja; Zoe nombra la textura («Ese algodón es blando: se hunde.») y dice «Buscamos algo firme y pulido como {el modelo}. ¡Inténtalo otra vez!».
  - En el ítem original, cualquier error es solo la frase de Zoe del usuario.
  - El objeto vuelve a su sitio y sigue disponible. No hay vidas, puntos ni tiempo.
- **Personajes:** Zoe y Zeus en 3D entran solo en el ítem 1 de cada nivel. El globo de los ítems 2 a 4 va en un hueco propio de cada nivel.

### 17.3 Escenarios y fondo vivo (guía § 6)

| Nivel | Escenario | Qué se mueve y cómo reacciona |
|---|---|---|
| 1 | Laboratorio de óptica: pared azul noche, lentes y espejos colgados, cartel «ESPECTRO», repisa de prismas, telescopio, matraces | Arcoíris que barren la pared; el haz del prisma de la repisa sigue al dedo; burbujas en los matraces. El color del resultado tiñe el panel |
| 2 | Taller del vidriero: horno con fuego, cañas de soplar, repisas con botellas de colores, vitral en la ventana | El fuego crepita y se aviva cuando la grúa se mueve; las botellas destellan; una burbuja de vidrio se infla en la caña. Chispas al acertar |
| 3 | Galería de cristal: ventanal de vitral, columnas, cortinas de terciopelo, lámpara de araña, alfombra | Rayos de color del vitral que se mueven; la lámpara destella y sus prismas se mecen; el polvo flota en la luz y gira con el carrusel |
| 4 | Palacio de cristal de noche: aurora boreal, estrellas, torres de cristal al fondo, guirnaldas de luces | La aurora ondea; las estrellas titilan; las luces de la guirnalda corren más rápido al mover el mazo; caen destellos al acertar |

### 17.4 Objetos

| Grupo | Objetos (gemelos visuales entre corchetes) |
|---|---|
| `pulido` | panel de vidrio [cubito de hielo, gelatina], piedra lisa de río [piedra rugosa, nuez], bloque de vidrio [cubito de hielo, gelatina], canica [bola de nieve, pelota de espuma], espejo [paleta de hielo, gelatina], canto blanco [bola de nieve, malvavisco], piedra pulida [piedra pómez, nuez], taza y plato (solo como pareja) |
| `frio` | cubito de hielo, paleta de hielo, bola de nieve, muñeco de nieve |
| `blando` | copo de algodón, gelatina, malvavisco, pelota de espuma, pan |
| `crujiente` | hoja seca, ramita, nuez, papel periódico |
| `aspero` | lija, corteza, estropajo, piedra pómez, ladrillo, piedra rugosa |

- **Dibujos propios:** se copian de los hermanos el panel de vidrio, la piedra lisa, la piedra pulida, el bloque de vidrio y la gelatina (Pareja Pulida del Vidrio), el cubito de hielo, la paleta de hielo, la bola de nieve y el muñeco de nieve (Muelle), la hoja seca (Pareja Suave del Algodón) y el papel periódico (Seda). Lo demás sale del inventario común. Nuevos: la mascota **Prismita** (una gema de cristal con gafas, clave `mota`) y la insignia (un prisma con arcoíris).
- **Demo:** usa objetos de práctica que no salen en la partida. El modelo es la **cuchara**, la pareja es el **botón**, y la **esponja** y el **cepillo** son distractores. Primero prueba uno incorrecto.

### 17.5 Cierre y comprobación

- **Cierre:** escena breve sin resumen:
  - un cielo nocturno con aurora;
  - prismas que giran y lanzan arcoíris de lado a lado;
  - el monitor gigante con ondas verdes;
  - Prismita salta y caen destellos y confeti;
  - Zoe y Zeus celebran y Zeus dice «¡Excelente! Encontraste todas las texturas pulidas, como el vidrio.».

  Después vienen las cortinas compartidas.
- **Comprobación:** las de la guía § 10, que incluyen las capturas en reposo, con acierto y con error de cada escenario.

