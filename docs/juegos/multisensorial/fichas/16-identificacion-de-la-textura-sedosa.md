# Identificación de la Textura Sedosa (seda) — El Taller de la Seda (4 niveles, 5-6 años)

> Ficha movida desde `docs/juegos/polimotor/estructura.md` § 16 (2026-12-10). La estructura común de todos los juegos está en ese archivo; aquí solo va lo propio de este juego. Las referencias «§ N» del texto apuntan a la numeración vieja.

> **Estado (2026-12-04):** implementado y probado en el navegador en los 4 niveles completos. En cada nivel se probaron 4 aciertos (luz verde y voz de Zoe), un error con gemelo visual (luz amarilla y «Se parece por fuera, pero no es sedoso.») y otro error (luz naranja); los errores los dice Zeus. También se probaron las 4 demos (doble toque, tirones, río y lupa), la escena final con las cortinas y la consola, sin errores salvo los 404 de `/juegos/tts`. `node docs/reglas.test.js` → 16 000 retos sorteados sin errores. Se borraron `logica.js`, `sfx.js` e `img/`. Se hizo el `UPDATE` de `descripcion` e `imagen` (`textura-sedosa.svg`) en la BD local y en la misma línea de `database/ambientes.sql`.

Vive en `public/catalogo_juegos/Multisensorial/RelacionaIguales/IdentificacionDeLaTexturaSedosaSeda/`; la fila de `juegos` es `identificacion-de-la-textura-sedosa-seda` (`descripcion` e `imagen` en `NULL`). Es el tercero de la serie «Identificación de la Textura…» de 5-6 años. Copia el motor del § 15 (Lija) y sigue `docs/juegos/guia-ampliar-juegos.md`, incluida la § 6 (escenarios con fondo vivo).

**Foco pedagógico.** Abstraer la propiedad táctil **sedosa** (delicada, fluida: se desliza sin raspar) sin guiarse por la forma. Los **gemelos visuales** tienen forma de tela u hoja delgada pero no son sedosos: el saco de yute (tela áspera) y el papel periódico (hoja delgada).

### 16.1 Gestos

Este juego no repite ningún gesto de los hermanos:
- los de los § 10 a § 13;
- los del Muelle: arrastrar a la placa, jalar el resorte, rodear con un lazo y deslizar la cápsula;
- los de la Lija: frotar, mantener presionado, cortar el hilo y la honda.

| # | Nivel | Gesto que elige | Exploración | Qué muestra la textura |
|---|---|---|---|---|
| 1 | **El Escáner de Ondas** (original) | **Doble toque** sobre un objeto de la bandeja: dos toques en menos de 0,45 s; el objeto vuela a la placa del escáner | Un toque: el objeto hace su gesto y sale un aro «1» que espera el segundo toque | El escáner barre y el monitor dibuja la onda del objeto: fluida y larga en lo sedoso, crestas en lo áspero, línea quebrada en el papel, picos en lo punzante, un brillo en lo pulido |
| 2 | **Las Banderas del Viento** | **Izar con la cuerda a tirones:** jalar hacia abajo la cuerda del mástil varias veces (cada tirón sube a lo sumo 0,45 del mástil; 3 tirones lo llevan arriba). Si se deja de jalar 2,5 s, el objeto baja solo | Tocar el objeto: hace su gesto | Arriba, el viento lo mueve junto a la bandera de seda del modelo: lo sedoso ondea fluido, el papel aletea y cruje, lo áspero cuelga tieso, lo punzante tintinea |
| 3 | **El Río de Seda** | **Conducir el barquito** con el dedo por el río, de la laguna al pabellón, sin salirse del agua. Si el dedo se aleja más de 70 px del cauce, el barco vuelve a su muelle sin error | Tocar un barquito: el objeto hace su gesto | En el pabellón, la corriente pasa por los dos: la seda se desliza y brilla; lo demás frena el agua |
| 4 | **La Lupa de Ondas** | **Llevar la lupa** encima de un objeto y **soltarla** allí | Mientras la lupa pasa sobre un objeto, el monitor muestra su onda en vivo | Al soltar, la lupa se posa y compara la onda con la del modelo |

En los cuatro niveles está el mismo **monitor de ondas**. Arriba muestra la onda del modelo y abajo la del objeto. Al acertar, las dos se vuelven ondas verdes que fluyen juntas.

### 16.2 Reglas

- **4 niveles × 4 ítems**, 5 opciones siempre y una sola respuesta `sedoso`.
- **Ítem 1 del nivel 1 = el original, fijo** (solo se barajan las posiciones):
  - El escáner analiza la **manta de seda**.
  - Opciones:

    | Objeto | Papel en el reto |
    |---|---|
    | tela suave (raso o microfibra) | **correcta** |
    | saco de yute | gemelo visual: tela, pero áspera |
    | papel periódico | gemelo visual: hoja delgada, pero no sedosa |
    | corteza | distractor áspero |
    | esponja de alambre | distractor punzante |

  - Al presentar, Zoe dice: «La seda se desliza suavemente sin raspar. Encuentra el objeto que tiene una textura parecida a seda.»
  - Al acertar, las telas se deslizan y Zoe dice: «¡Muy bien! Seda y Tela suave tienen texturas semejantes.»
  - Con cualquier otra elección, Zeus dice: «¡Inténtalo otra vez!» (`errorFijo`).
- **Demás ítems:**
  - Se sortean el modelo y la pareja del grupo `sedoso`.
  - Los distractores son hasta 2 gemelos visuales y el resto de grupos distintos (`aspero`, `papel`, `punzante`, `pulido`).
  - No se repiten objetos ni el conjunto de opciones del ítem anterior, y la correcta no cae en la misma posición que en el anterior.
  - Cada ítem tiene un `respaldo`.
- **Voces en todos los niveles:** el acierto lo dice **Zoe** («¡Muy bien! {Modelo} y {pareja} tienen texturas semejantes.») y el error lo dice **Zeus**.
- **Respuestas:**
  - **Acierto:** luz verde y las telas se deslizan una sobre otra entre destellos. La insignia es un carrete de hilo de seda.
  - **Gemelo visual:** luz amarilla y Zeus dice «Se parece por fuera, pero no es sedoso. ¡Inténtalo otra vez!».
  - **Otro error:** luz naranja, Zeus nombra la textura y repite la frase.
  - En el ítem original, cualquier error es solo «¡Inténtalo otra vez!».
- **Personajes:** Zoe y Zeus en 3D entran solo en el ítem 1 de cada nivel. El globo de los ítems 2 a 4 va en un hueco propio de cada nivel.

### 16.3 Escenarios y fondo vivo (guía § 6)

| Nivel | Escenario | Qué se mueve y cómo reacciona |
|---|---|---|
| 1 | Laboratorio de telas: rollos de tela en repisas, máquina de coser, maniquí, carretes, cortinas de seda colgando del techo | Las cortinas ondean y se agitan con cada toque. La aguja de la máquina cose cuando el escáner trabaja. Los carretes giran. El color del resultado tiñe el panel |
| 2 | Terraza en el cielo: nubes, colinas, baranda, macetas, molinete y cometas | Las nubes corren y el molinete gira; se aceleran con cada tirón. Las cometas se mecen. Al acertar salen cintas de colores |
| 3 | Jardín del río al atardecer: pabellón, puente, faroles, cerezos | Caen pétalos y más con el acierto. Ondas en el agua y peces koi que siguen al barquito. Luciérnagas. Los faroles toman el color del resultado |
| 4 | Taller de la modista: repisas de telas, ventana con cortinas, maniquí, cinta métrica, tijeras, lámparas colgantes | Las cortinas se mecen y las lámparas se balancean. Un haz de luz sigue a la lupa y flotan motas en la luz. Las lámparas toman el color del resultado |

### 16.4 Objetos

| Grupo | Objetos (gemelos visuales entre corchetes) |
|---|---|
| `sedoso` | manta de seda [saco de yute, papel periódico], tela suave [saco de yute, papel bond], cinta de raso [papel bond, saco de yute], pañuelo de seda [papel periódico, saco de yute], almohadilla de seda [saco de yute, estropajo], seda [papel kraft, saco de yute], corbata de seda [papel kraft, papel periódico] |
| `aspero` | saco de yute, corteza, lija, estropajo, felpudo |
| `papel` | papel periódico, papel bond, papel kraft |
| `punzante` | esponja de alambre, malla metálica, rallador, colador |
| `pulido` | canica, taza, manzana, espejo, cuchara |

- **Dibujos propios:**
  - objetos: manta de seda, tela suave, cinta de raso, pañuelo, corbata, saco de yute y papel periódico; se copian de los hermanos el papel bond, el papel kraft, la almohadilla de seda, la esponja de alambre, la malla metálica y el colador;
  - otros: la mascota **Sedita** (un gusano de seda con gafas) y la insignia (carrete de hilo).
- **Demo:** usa objetos de práctica que no salen en la partida. El modelo es la **pluma**; la pareja es el **guante de seda**; el **cepillo** y el **plato** son distractores. Primero prueba uno incorrecto.

### 16.5 Cierre y comprobación

- **Cierre:** escena breve sin resumen:
  - un cielo cálido;
  - cintas de seda que ondean de lado a lado;
  - el monitor gigante con ondas verdes;
  - Sedita salta y caen pétalos y confeti;
  - Zoe y Zeus celebran y Zeus dice «¡Excelente! Encontraste todas las texturas sedosas.».

  Después vienen las cortinas compartidas.
- **Comprobación:** las de la guía § 10, que incluyen las capturas en reposo, con acierto y con error de cada escenario.

