# El Objeto Musical Ruidoso — rediseño «Construir y tocar»

Juego: `public/catalogo_juegos/Multisensorial/ExploraYDescubre/ElObjetoMusicalRuidoso` (3-4 años).

## Por qué
La idea de construir instrumentos se mantiene. Falla cómo se ve y cómo se juega (`taller.js`, 27-nov):
un cuarto rosado plano, una mesa larga vacía, el instrumento pequeño, unos 35 s de voz antes del primer toque,
pasos de un solo toque («pon / aprieta / pinta») que parecen una lista, y casi nada de música hasta el final.

## Metas
- Que el instrumento sea el protagonista: banco de trabajo en primer plano, con el instrumento ocupando cerca de media pantalla.
- Que construir sea un **gesto físico que ya suena**, no un toque para pasar de paso.
- Que la cumbia suene desde el principio y crezca con cada instrumento terminado.
- Que el niño toque **de verdad**: un tramo de ritmo al compás de la cumbia.
- 4 niveles. Que el primer toque llegue en menos de 8 s después de la intro.
- Que cada partida sea distinta.

## Lo que no se busca
- Opciones para elegir ni preguntas (sería un cuestionario).
- Castigos: fallar el compás no reinicia nada; ese golpe simplemente no suma.
- Que el ritmo exija precisión: la ventana para acertar es amplia, porque son niños de 3-4 años.

## Enfoques considerados
1. **Construir y tocar** (elegido): construir con gestos sonoros y después tocar con la banda.
2. Banda que crece: casi sin construir, todo es tocar en capas. Se descarta porque pierde la parte de construir, que el usuario quiere conservar.
3. Carnaval en la plaza: recorrer puestos, recoger materiales y armar. Se descarta porque es más largo y más disperso para 3-4 años.

## Cómo se juega
Cada nivel tiene dos tramos:

**A. Construir** (2-3 gestos, cada uno con sonido y una respuesta visible):
- Tambor: arrastrar el cuero sobre el tronco → **estirar** las cuerdas hacia abajo con el dedo (el parche suena más agudo con cada tirón) → pintar **frotando** la madera.
- Maracas: **echar** semillas arrastrando puñados desde la bolsa (tintinean al caer y se ve cómo se llenan) → encajar el mango → **sacudir** de un lado a otro.
- Guacharaca: **tallar** las rayitas deslizando el dedo sobre la caña → **raspar** con el trinche.
  Claves: **lijar** frotando → **chocar** los dos palitos, uno con cada mano o tocando.

**B. Toca con la banda** (unos 20-30 s): la cumbia suena en un bucle. Un aro de luz se cierra sobre el instrumento al compás.
Cuando el aro llega, el niño hace el gesto del instrumento: golpear, sacudir o raspar.
Cada acierto suena fuerte, saca notas y llena un medidor. Cada 3-4 aciertos se suma un bailarín o una luz a la tarima.
Al llenarse el medidor, el instrumento pasa a la banda, en un estante o en la tarima, y su capa queda sonando en la cumbia.

**Nivel 4 — Desfile final:** los tres instrumentos quedan en primer plano. El aro va saltando de uno a otro,
el niño toca el que se ilumina, y Zeus y Zoe bailan en 3D (`AsociaPj3D`, clip 'Bailar'). Termina con confeti y el álbum.

## Mundo
- Banco de trabajo grande en primer plano, con herramientas y virutas. Detrás, el patio del taller con
  banderines, guirnaldas que se mecen y pájaros. La tarima se va llenando a medida que avanza el juego.
- El fondo reacciona: los banderines saltan con cada golpe y las luces laten al compás.
- Pintado en Canvas 2D o Phaser, a pantalla completa. Nada de pared rosada plana.

## Variedad por partida
Se sortean el orden de los instrumentos, el tercer instrumento (guacharaca o claves), la paleta y la hora del patio
(mañana, tarde o noche con farolitos), el ritmo (3 patrones) y la madera y la semilla.
Parámetros de prueba por URL: `?orden=&tercero=&hora=&ritmo=`.

## Qué se reutiliza
Del `taller.js` actual: el sintetizador `Mus` (tambor, maraca, guacha, clave, empezar/fase/parar), los bailarines 3D y el armazón
`PedniaParejaBase.crearMotor`. Las escenas, los dibujos y los pasos se rehacen.

## A criterio de quien lo construya
Las coordenadas, la paleta exacta y los tiempos del aro (se empieza lento y se acelera un poco). Hay que verificarlo con capturas, mirándolo como jugador.
