# Tanteo

**Matemáticas cotidianas.** Un juego diario para el móvil sobre echar cuentas a ojo en situaciones reales: la estantería del súper, un ticket, el horario del autobús, la cuenta del bar.

No hay fórmulas, ni cronómetro, ni hace falta calculadora. Eliges la respuesta tanteando y, al contestar, el juego te enseña la cuenta paso a paso y un truco para la próxima vez.

## Cómo se juega

- Cada partida tiene **8 situaciones** de 8 tipos distintos, elegidos entre 13.
- La **partida del día** es igual para todo el mundo en la misma fecha. Los tipos rotan: ninguno se queda fuera más de dos días seguidos.
- **Un día cualquiera**: las 8 situaciones son un mismo día, de la mañana a la noche. Cada tipo tiene su franja (el autobús al salir de casa, el súper a mediodía, el gimnasio por la tarde, la cena con amigos por la noche…, ver `MOMENTOS` en `js/generadores.js`) y una hora sorteada dentro de ella. Arriba, una línea de tiempo con la hora de cada situación; en las de horas, «ahora» y la salida del tren cuadran con ella.
- **El día tiene que encajar** (`js/coherencia.js`). Cada situación lleva etiquetas: los productos que salen, si es la cena, si te saca de la ciudad (`fuera`) o te tiene en otro sitio (`ocupado`) y cuánto tiempo, en qué días puede pasar (`dias`: `lectivos` para el colegio, `laborables` para el trabajo) y a qué horas (`horario`: las tiendas, de 9:00 a 21:30). No se repite producto en el día (ni el café dos veces), hay una sola cena (si cocinas «antes de cenar», no hay cena fuera) y nada pasa mientras vas en el tren o esperas en la estación. Si sales en tren y no da tiempo a llegar antes de la siguiente situación, el tren pasa a ser el de alguien que viene a verte. Si una situación choca con otra, se genera con otra semilla (`crearRondas`).
- **El calendario cuenta** (`calendario` en `js/azar.js`). El colegio solo sale de lunes a viernes con clase: nunca en fin de semana, en las fiestas nacionales ni en las vacaciones típicas (del 23 de diciembre al 7 de enero, del viernes de Dolores al lunes de Pascua y del 24 de junio al 7 de septiembre). Esos días, la misma cuenta va al campamento urbano (vacaciones), a un partido (sábado) o a una excursión (domingo o fiesta). Las partidas libres usan la fecha de hoy.
- **Domingos y fiestas, el súper está cerrado**: la compra pasa a una tienda de 24 horas (con su ticket y su rótulo), las ofertas y los plazos se miran en internet y la gasolinera, de vuelta en coche (`MOMENTO_CERRADO` y `tiendasCerradas`). Las tiendas normales llevan la etiqueta de días `comercio`.
- **El rótulo de la hora describe lo que pasa**: algunas variantes llevan el suyo (`MOMENTO_VARIANTE`: «Por la noche, echando cuentas del viaje»), las de «De viaje» se piensan desde el sofá (preparas el viaje, no estás en Londres) y las que pasan en una tienda solo caen en horario comercial (`EN_TIENDA`).
- **Una misma variante nunca sale dos días seguidos**: los días pares usan unas variantes de cada tipo y los impares otras (`segunGrupo` en `js/comun.js`).
- **Pregunta del revés**, en 4 de cada 10 partidas: en una situación se da primero el truco del cuaderno y se pide que se aplique, o (en «Para seis» y «A escote») se da el resultado y se pregunta por la situación de partida.
- El **primer domingo de cada mes es «Día de pesetas»**: 2 o 3 situaciones van en pesetas (1 € = 166,386 pta).
- Al terminarla puedes jugar **partidas libres**, con situaciones y orden al azar.
- Si aciertas, lo que había en juego se suma a **«Ahorrado»**. Si fallas, va a **«Se te escapa»**.
- En cada situación hay **entre 2 y 10 €** en juego, para que ninguna decida sola la partida. Si la cantidad real pasa de 10 €, se juega el tope y se dice cuánto era («10,00 € de los 41,26 € de recargo»); si no llega a 2 €, se juegan 2 € sin más explicación («En juego: 2,00 €», sin el motivo, que ya no sería verdad).
- Las preguntas de «¿sí o no?» tienen **tres franjas** («con margen», «muy justo», «no»), con la respuesta siempre lejos de las fronteras, para que no se acierte por chiripa.
- Cuando la buena es **«Da casi igual»** (gimnasio, «20 % más gratis»), elegir la opción que de verdad sale mejor por poco vale **medio acierto**.
- En **2 de las 8 situaciones** se responde con un **deslizador**. Hay que moverlo antes de poder responder (su pulgar no se ve hasta entonces): dentro del 5 % te llevas todo lo que había en juego («¡Clavado!»), dentro del 15 %, la mitad («Muy cerca»); más lejos, se escapa («Lejos»). El rango va de más o menos el 40 % al 160 % de la respuesta (nunca desde 0 €), en pasos cómodos, con la respuesta lejos del centro y de los extremos.
- Las opciones incorrectas son **errores de verdad** (sumar personas, olvidar la propina, contar un plazo de más…) y están entre la mitad y el triple de la buena; en las loterías y los grados, donde los órdenes de magnitud son la lección, no.
- **Dos opciones nunca están a menos de un 20 %** una de otra (la mayor, al menos 1,2 veces la menor), para que no se acierte o se falle por redondeo. En las horas se mide sobre el tiempo que se calcula (lo que dura el viaje, lo que se tarda en llegar) y en los grados, 6 grados como poco (`opciones` en `js/comun.js`).
- Si fallas, **«¿Lo vemos juntos?»** te lleva a la respuesta con 2 o 3 preguntas más pequeñas. Es opcional y no cambia la puntuación.
- **La dificultad cambia con el día de la semana** (parámetro `dificultad` 1–7 de los generadores): los lunes, números redondos y una sola promoción; los domingos, más trampas, más decimales y márgenes más estrechos. La cabecera lo dice («Domingo: con trampa»). Todas las variantes la usan: los días fáciles traen números redondos, recetas para 2 o 3, libras y dólares, 100 pesetas justas…; los difíciles, céntimos, recetas para 4 u 8, coronas y yenes, más plazos y ofertas que ganan por poco.
- Desde la cabecera:
  - **Cuaderno**: cada truco que sale se apunta en el cuaderno, ordenado por tipo («12 de 40»); los que faltan salen como «???». Con la estrella se marcan los favoritos, y la pantalla final recuerda uno al azar («¿Te acuerdas?…»).
  - **Tus cuentas**: la **hucha** (se llena por tramos de 10, 50, 100, 250, 500… €, con una pequeña celebración al pasar cada uno, sin animación si el sistema pide menos movimiento), la racha y el **porcentaje de aciertos por tipo**, con tu punto fuerte y lo que hay que mejorar. Un deslizador «muy cerca» cuenta como medio acierto.
  - **Días pasados**: las partidas de los últimos 30 días, para jugar las atrasadas. Cuentan para estadísticas y cuaderno, pero no para la racha.
- Con al menos 3 respuestas de cada tipo, **la partida libre insiste en tu punto flojo**: trae 2 situaciones del tipo con peor porcentaje.
- Al acertar, el móvil vibra un momento (si puede; se desactiva en el pie, «Vibrar al acertar»). En el pie también está el enlace a Almanaque.
- Al final puedes compartir el resultado:

  ```
  Tanteo · 3 de diciembre
  🟦🟦🟥🟦🟨🟦🟥🟦
  Ahorrado: 23,40 €
  ```

### Los 13 tipos de situación

| # | Tipo | De qué va |
|---|---|---|
| 1 | El más barato | Tres formatos con promociones: ¿cuál sale más barato por kilo, litro o unidad? (con barras en la explicación) |
| 2 | ¿Chollo o timo? | Descuentos encadenados, subir y bajar el mismo porcentaje, reduflación y «20 % más gratis» |
| 3 | Ojo de buen cubero | ¿Te llega lo del monedero para la cesta? ¿Cuánto te devuelven del billete? |
| 4 | A escote | Repartir la cena o las copas con propina, los gastos de un viaje (los dos que pagaron ponen más de su parte, así que nadie debe cantidades negativas) o el bote de un regalo |
| 5 | Para seis | Adaptar una receta a 6 personas |
| 6 | ¿Llego? | Llegar al autobús, a qué hora llega el tren, a qué hora salir para llegar al colegio |
| 7 | Cuota o por uso | Gimnasio, bonos de metro y abonos |
| 8 | ¿Merece la pena? | Desviarse a una gasolinera más barata, pagar a plazos o sacarse la tarjeta del súper |
| 9 | Ticket con trampa | ¿Te han cobrado bien, de más o de menos? Errores de los que pasan: una línea cobrada dos veces, un 3x2 o un descuento que no aparece, un 3x2 descontado dos veces, un descuento mal calculado o un total que no cuadra por una cantidad nada redonda (y tickets que están bien). Las tres respuestas salen por igual, y la introducción solo explica lo que lleva ese ticket |
| 10 | La factura | Lo que cuesta usar un aparato: vatios ÷ 1.000 × horas = kWh |
| 11 | De viaje | Cambio de moneda, Fahrenheit, millas, millas por hora, pulgadas, libras y la propina en Estados Unidos |
| 12 | Las etiquetas del súper | Por ración frente a por 100 g, raciones de verdad, qué yogur lleva menos azúcar |
| 13 | ¿Me la juego? | Loterías con sus probabilidades reales (Primitiva 1 entre 13.983.816, Gordo 1 entre 100.000…), sin animar a apostar |

## Estructura

```
index.html              Página del juego
manifest.webmanifest    Manifiesto de la PWA (instalable)
service-worker.js       Caché para jugar sin conexión
css/estilos.css         Estilos (modo claro y oscuro)
js/azar.js              Azar con semilla, formato español y fechas locales
js/comun.js             Piezas comunes: opciones, franjas, pasos, deslizador, variantes por día y productos del súper
js/coherencia.js        Reglas para que las situaciones de un mismo día no se contradigan
js/mas-situaciones.js   Tipos 9 a 13 y las situaciones del Día de pesetas
js/generadores.js       Un generador por tipo de situación (con su deslizador y su ayuda paso a paso)
js/datos.js             Formato de lo guardado, migración, estadísticas por tipo, archivo y hucha
js/trucos.js            Catálogo del cuaderno de trucos
js/juego.js             Estado, interfaz, puntuación, guardado y compartir
icons/                  Logo «Palotes» e iconos (ver icons/README.md)
tests/                  Tests de los generadores
```

Es HTML, CSS y JavaScript sin frameworks ni compilación. Todo vive dentro de esta carpeta, con su propio manifiesto, así que se puede enlazar desde otra web (por ejemplo, la portada de Almanaque) sin tocar nada.

## Probarlo en local

Los módulos de JavaScript y el service worker necesitan un servidor; abrir `index.html` con doble clic no basta:

```sh
python3 -m http.server 8000
```

y abre <http://localhost:8000>.

### Probar un día concreto

Para ver, por ejemplo, el Día de pesetas, abre el juego con la fecha en la dirección: <http://localhost:8000/#fecha-2027-01-03>. Solo funciona en local; en la web publicada hay que escribir antes en la consola `localStorage.setItem('tanteo.pruebas', 'true')`. La partida de prueba no guarda nada.

## Tests

Hace falta Node 18 o posterior. No hay dependencias que instalar:

```sh
node tests/generadores.test.js        # 5000 situaciones por tipo
node tests/generadores.test.js 20000  # o las que quieras
node tests/datos.test.js              # migración de lo guardado
node tests/web.test.js                # manifiesto, <head>, imagen para compartir y service worker
npm test                              # todo
```

Los tests generan miles de situaciones de cada tipo y comprueban que:

- no hay errores, `NaN`, `undefined` ni números con punto decimal en los textos;
- hay 2 o 3 opciones, sin repetir, y el índice de la correcta es válido;
- el importe en juego es positivo;
- **la opción marcada como correcta lo es de verdad**: la recalculan a partir de los números de la situación y comprueban que ninguna otra opción también lo es;
- dos opciones numéricas no están nunca a menos de un 20 % una de otra;
- en «A escote» no hay cantidades negativas, y en el viaje lo que se debe a cada uno se recalcula aparte;
- en el ticket, el error anunciado es la diferencia real (y si el total no cuadra, la que hay entre las líneas y el total), y menos de un 30 % de los errores son redondos;
- tantear funciona: redondear a medio euro, contar 10 céntimos por kilómetro, etc. lleva a la respuesta correcta.

También comprueban, en tres años de partidas del día, que ninguna situación contradice a otra (`js/coherencia.js`, y a mano: cenas, café, tren), que no sale el colegio en un día sin clase (con un calendario escrito aparte en el test) y que las tiendas caen en horario comercial; que en un año de fechas ninguna variante se repite en días seguidos; que no hay trampas absurdas; los rangos del deslizador; que la partida del día es la misma para todo el mundo, que rota el tipo inicial, el formato español de euros y horas, y que la fecha es la local y no la UTC.

## Publicar cambios

El juego se publica con GitHub Pages desde la rama `main`, en la carpeta raíz.

Al cambiar cualquier archivo del juego, **sube `VERSION` en `service-worker.js`** (`tanteo-vN` → `tanteo-vN+1`) para que los móviles que ya lo tienen instalado descarguen la versión nueva. El service worker:

- descarga los archivos sin pasar por la caché HTTP (`cache: 'reload'`) y borra las cachés `tanteo-…` de versiones anteriores al activarse, y otra vez cada vez que se carga la página: un service worker viejo que aún atiende peticiones durante el relevo podía volver a crear su caché con `caches.open`. El actual solo guarda si su caché sigue existiendo;
- pide primero a la red la página, el código y los estilos (con 4 s de margen; sin conexión, usa lo guardado), para que nunca se mezclen archivos de dos versiones;
- la app busca versión nueva cada vez que vuelve a primer plano.

Si añades un archivo `.js` o `.css`, inclúyelo en `ARCHIVOS` (los tests lo comprueban).

La imagen para compartir en redes es `icons/og-tanteo.png` (1200×630). Se genera desde `icons/og-tanteo.html` con una captura de Chrome a ese tamaño.

## Datos guardados

Todo se guarda en el `localStorage` del navegador y no sale de él:

- `tanteo.dia`: las respuestas de la partida del día (`{ v: 2, dia, res, terminada }`; cada respuesta lleva el tipo, los puntos —1, ½ o 0— y lo ganado). Al volver ese día se ve el resumen, y una partida a medias continúa donde se dejó.
- `tanteo.stats`: partidas jugadas, aciertos, total ahorrado y racha de días seguidos jugando.

Si cambia el formato, `js/datos.js` migra lo guardado al arrancar sin perder nada (lo comprueba `tests/datos.test.js`). Si una partida del día se empezó con una versión anterior del juego, se respetan las respuestas dadas y el resto de situaciones sale de la partida nueva, sin repetir tipo.
- `tanteo.bienvenida`: si ya se ha visto la pantalla de bienvenida.
- `tanteo.trucos`: los trucos del cuaderno ya descubiertos (ids de `js/trucos.js`).
- `tanteo.pasadas`: las partidas del día de los últimos 30 días, para el archivo. La primera vez se rellena con la partida guardada y con los días de la racha que ya hubiera (marcados como jugados).
- `tanteo.stats` guarda también `porTipo`: respuestas y puntos de cada tipo de situación.
- `tanteo.favoritos`: los trucos marcados con estrella. `tanteo.vibrar`: si vibra al acertar (por defecto, sí).
- `tanteo.letra`: tamaño de letra elegido con el botón «A A» (1 normal, 2 grande, 3 muy grande). Se aplica con la variable CSS `--escala` en la raíz, antes de pintar.

Productos, precios y tiendas son inventados.
