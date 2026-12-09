# Identificación de la Textura Porosa y Flexible (esponja) — El Taller de las Burbujas (4 niveles, 5-6 años)

> Ficha movida desde `docs/juegos/polimotor/estructura.md` § 18 (2026-12-10). La estructura común de todos los juegos está en ese archivo; aquí solo va lo propio de este juego. Las referencias «§ N» del texto apuntan a la numeración vieja.

> **Estado (2026-12-05):** implementado y probado en el navegador. En los 4 niveles se probaron aciertos (luz verde, «¡Squeeze-bounce!» y voz de Zoe), errores con gemelo visual (luz amarilla, voz de Zeus) y otros errores (luz naranja); el nivel 1 se jugó completo hasta pasar al columpio. Las 4 demos prueban primero un objeto que no es y después aciertan. Se probaron la escena final y la consola, sin errores salvo los 404 de `/juegos/tts`. `node docs/reglas.test.js` → 16 000 retos sorteados sin errores. Se borraron `logica.js`, `sfx.js` e `img/`. Se hizo el `UPDATE` de `descripcion` e `imagen` (`textura-porosa.svg`) en la BD local y en la misma línea de `database/ambientes.sql`.

Vive en `public/catalogo_juegos/Multisensorial/RelacionaIguales/IdentificacionDeLaTexturaPorosaYFlexibleEsponja/`; la fila de `juegos` es `identificacion-de-la-textura-porosa-y-flexible-esponja`. Es el quinto y último de la serie «Identificación de la Textura…» de 5-6 años. Copia el motor del § 17 (Vidrio) con gestos nuevos y sigue `docs/juegos/guia-ampliar-juegos.md`, incluida la § 6.

**Foco pedagógico.** Abstraer la **porosidad flexible**: blando, lleno de huequitos y que recupera su forma al apretarlo. Los **gemelos visuales** tienen poros o el color de la esponja, pero son duros y no se aprietan: el bloque de madera, la piedra pómez, el ladrillo, el cemento, el coco o la canica.

### 18.1 Gestos

No repite ningún gesto de los hermanos (§ 10 a § 17).

| # | Nivel | Gesto que elige | Exploración | Qué muestra la textura |
|---|---|---|---|---|
| 1 | **El Escáner de Esponjas** (original) | **Reventar las 3 pompas** que flotan encima de un objeto de la bandeja. Si se revienta una de otro objeto, las del primero vuelven a crecer. El objeto sube en una pompa grande a la placa del escáner | Tocar el objeto: hace su gesto | La prensa del arco lo aprieta: lo poroso se hunde y rebota; lo duro no cede y tiembla |
| 2 | **El Cubo Columpio** | **Tocar en el momento justo** (o la barra espaciadora): el cubo que se columpia sobre la piscina baja y pesca el objeto que tiene debajo; si no hay ninguno, chapotea y sube vacío, sin error | — | El objeto vuela junto al modelo de la torre del salvavidas y la prensa lo aprieta |
| 3 | **La Ducha de Burbujas** | Los objetos caen de las regaderas uno a uno: **arrastrar la tina** (o ← →) y atrapar el que se parece. Lo que no se atrapa se va por el desagüe y vuelve a su regadera. La tina empieza apartada, para que no atrape nada sola | Tocar un objeto en su pompa | En la repisa del modelo, la prensa lo aprieta |
| 4 | **El Estanque de los Nenúfares** | **Tocar nenúfares seguidos**: cada uno en la fila siguiente y a lo sumo una columna al lado. Esponjín salta por ellos y, al llegar a la tercera fila, cruza al objeto de la orilla de enfrente. Tocar uno ya pisado recorta el camino; uno que no está delante solo se sacude | Tocar un objeto de la orilla | En el muelle del modelo, la prensa lo aprieta |

En los cuatro niveles está el mismo **monitor de rebotes**:

| Grupo | Onda |
|---|---|
| poroso | baja y rebota |
| rígido | escalones planos |
| áspero | crestas en diente de sierra |
| liso | línea recta con un destello |
| ligero | ondita leve que flota |

Al acertar, las dos ondas se vuelven verdes y los dos objetos se aprietan y rebotan juntos tres veces al ritmo de una pulsación azul, con «¡Squeeze-bounce!» (`squeezeBounce`).

### 18.2 Reglas

- **4 niveles × 4 ítems**, 5 opciones y una sola respuesta `poroso`.
- **Ítem 1 del nivel 1 = el original, fijo** (solo se barajan las posiciones): la **esponja de baño** como modelo; opciones bloque de espuma (**correcta**), bloque de madera (gemelo: poros visibles pero rígido), piedra pómez (gemelo: porosa pero dura), vidrio y pluma.
  - Zoe presenta: «Llegamos al último análisis. La esponja es blanda, llena de diminutos orificios y recupera su forma. Encuentra el objeto que tiene una textura parecida a esponja.»
  - Al acertar, Zoe: «¡Muy bien! Esponja y Espuma tienen texturas semejantes.»
  - Con cualquier error, Zeus: «La esponja se puede apretar y es blanda. observa nuevamente. ¡Inténtalo otra vez!» (`errorFijo`).
- **Demás ítems:** modelo y pareja sorteados del grupo `poroso`; hasta 2 gemelos visuales y el resto de grupos distintos; sin repetir objetos, conjunto ni posición del ítem anterior; cada ítem tiene `respaldo`.
- **Voces en todos los niveles:** presenta y acierta **Zoe**; el error lo dice **Zeus** («{El modelo} se puede apretar y es bland{a|o}. Observa nuevamente. ¡Inténtalo otra vez!»).
- **Respuestas:** acierto con luz verde e insignia (pompa con esponjita); gemelo visual con luz amarilla y «Se parece por fuera, pero es dur{a|o}: no se aprieta.»; otro error con luz naranja y la frase del grupo. El objeto vuelve a su sitio. No hay vidas, puntos ni tiempo.
- **Personajes:** Zoe y Zeus en 3D solo en el ítem 1 de cada nivel; el globo de los ítems 2 a 4 va en un hueco propio de cada nivel (`GLOBO_FUERA` de `script.js`).

### 18.3 Escenarios y fondo vivo (guía § 6)

| Nivel | Escenario | Qué se mueve y cómo reacciona |
|---|---|---|
| 1 | Laboratorio de burbujas: azulejos verde agua, cartel «POROS», repisa de jabones, máquina de burbujas, mesa del escáner | La máquina echa pompas que se dejan llevar hacia el dedo y revientan al tocarlas; la espuma crece en los frascos; un brillo recorre los azulejos |
| 2 | Parque acuático: toboganes, palmeras, pórtico del columpio, piscina, torre del salvavidas | El sol gira; las palmeras se mecen; olas en la piscina; el chorro de la fuente salta más alto al tocar; una gaviota cruza |
| 3 | Baño gigante: azulejos, cortina, tubo con cinco regaderas, repisa con jabón y patito | Chorritos de agua (más fuertes en la regadera que suelta); vapor que sube y se agita al mover la tina; el patito se mece |
| 4 | Estanque del jardín al atardecer: sauce, juncos, otra orilla de césped, muelle | Ondas en el agua y donde toca el dedo; dos libélulas siguen al dedo; un pez salta; luciérnagas; croar de ranas |

### 18.4 Objetos

| Grupo | Objetos (gemelos visuales entre corchetes) |
|---|---|
| `poroso` | esponja de baño [bloque de madera, piedra pómez], bloque de espuma [cemento, ladrillo], pelota de espuma [canica, coco], colchón de espuma [bloque de madera, ladrillo], esponja de mar [piedra pómez, coco], esponja de maquillaje [ladrillo, cemento], ponqué (solo como pareja) |
| `rigido` | bloque de madera, bloque de cemento, coco, nuez |
| `aspero` | piedra pómez, lija, ladrillo, corteza, piedra rugosa |
| `liso` | vidrio, canica, espejo, plato, taza, piedra lisa, canto blanco |
| `ligero` | pluma, hoja seca, papel periódico, pañuelo de seda |

- **Dibujos propios** en `graficos.js` (esponja, espuma, esponja de mar, esponja de maquillaje, bloque de madera, vidrio, piedra lisa, hoja seca, papel periódico); lo demás sale del inventario común. Nuevos: la mascota **Esponjín** (una esponja amarilla con gafas, clave `mota`) y la insignia.
- **Demo:** objetos de práctica que no salen en la partida: modelo **cojín**, pareja **almohada**, distractores **cuchara** y **ramita**. Primero prueba uno incorrecto.

### 18.5 Cierre y comprobación

- **Cierre:** escena breve sin resumen: fiesta de burbujas con pompas gigantes, el monitor gigante con ondas verdes que rebotan, Esponjín rebotando y apretándose, las insignias y lluvia de pompas y confeti; Zoe dice «¡Excelente! Encontraste todas las texturas porosas y flexibles, como la esponja.». Después vienen las cortinas compartidas.
- **Comprobación:** las de la guía § 10.

