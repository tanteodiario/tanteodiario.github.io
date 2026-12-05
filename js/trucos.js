// Tanteo · trucos.js
// Catálogo del «Cuaderno de trucos»: cada truco tiene un id fijo, su tipo y un texto general
// (los de las partidas llevan a veces los números de la situación; aquí van sin ellos).

export const TRUCOS = [
  ['barato-peso', 'barato', 'Pásalo todo a precio por kilo o por litro: primero aplica el descuento y luego divide el precio entre la cantidad.'],
  ['barato-ud', 'barato', 'Con paquetes de unidades, piensa en céntimos por unidad: aplica el descuento y divide entre las unidades del paquete.'],
  ['encadenados', 'chollo', 'Dos descuentos seguidos no se suman: el segundo se aplica sobre el precio que ya está rebajado.'],
  ['subebaja', 'chollo', 'Subir y bajar el mismo tanto por ciento nunca te deja donde estabas: te deja un poco por debajo.'],
  ['reduflacion', 'chollo', 'Si cambia el tamaño, compara el precio por kilo de antes y de ahora: pagar lo mismo por menos producto siempre encarece más de lo que parece.'],
  ['masgratis', 'chollo', 'Un «X % más gratis» solo es regalo si el precio ha subido menos que ese X %.'],
  ['cubero', 'cubero', 'Redondea cada precio al medio euro más cercano y suma: unos redondeos suben y otros bajan, y el error casi se compensa.'],
  ['cambio', 'cubero', 'Para saber la vuelta, redondea la cesta y cuenta hacia arriba hasta el billete, como en las tiendas.'],
  ['propina', 'escote', 'Para sacar el 10 %, corre la coma un lugar a la izquierda. Suma primero la propina y reparte después.'],
  ['viaje', 'escote', 'Calcula primero la parte de cada uno. Después mira quién puso de más y quién de menos.'],
  ['bote', 'escote', 'Para repartir algo con descuento, aplica el descuento al total y reparte después (o al revés), pero una sola vez.'],
  ['seis-2', 'seis', 'De 2 a 6 es hacer la receta tres veces.'],
  ['seis-3', 'seis', 'De 3 a 6 es hacer la receta dos veces.'],
  ['seis-4', 'seis', 'De 4 a 6 es «una receta y media»: a cada cantidad súmale su mitad.'],
  ['seis-8', 'seis', 'De 8 a 6 es quitar una cuarta parte de cada cantidad.'],
  ['autobus', 'llego', 'Con horas, cuenta primero hasta la hora en punto y después suma lo que te quede.'],
  ['tren', 'llego', 'Suma primero las horas y luego los minutos. Al pasar de 60 minutos, se suma una hora más.'],
  ['cole', 'llego', 'Para saber a qué hora salir, suma lo que vas a tardar y réstalo de la hora de llegada: primero hasta la hora en punto y luego el resto.'],
  ['gimnasio', 'cuota', 'Divide la cuota entre el precio de una entrada: si vas más veces que eso, compensa la cuota.'],
  ['metro', 'cuota', 'Calcula lo que pagarías en el mes con cada opción y quédate con la más baja. Los bonos se compran enteros.'],
  ['gasolinera', 'pena', 'Cada kilómetro en coche cuesta unos 10 céntimos de gasolina. Cuenta la ida y también la vuelta.'],
  ['plazos', 'pena', 'Multiplica la cuota por el número de plazos y compáralo con el precio al contado.'],
  ['tarjeta', 'pena', 'Una tarjeta con cuota compensa si el descuento de todo el año pasa de la cuota: lo que gastas a la semana × 52 × el descuento.'],
  ['ticket', 'ticket', 'Repasa el ticket antes de salir: líneas repetidas, ofertas que no aparecen y un total que no cuadra al redondear.'],
  ['factura', 'factura', 'Vatios ÷ 1.000 × horas = kWh. Y los kWh, por lo que cuesta cada uno.'],
  ['espera', 'factura', 'Un año tiene unas 8.760 horas: cada vatio siempre encendido son casi 9 kWh al año.'],
  ['lavadora', 'factura', 'Para comparar tarifas, multiplica los kWh por la diferencia de precio.'],
  ['moneda', 'viajar', 'Para pasar a euros, divide el precio entre lo que vale 1 € en esa moneda.'],
  ['grados', 'viajar', 'De Fahrenheit a Celsius, a ojo: resta 30 y divide entre 2.'],
  ['millas', 'viajar', 'De millas a kilómetros: suma la mitad y un poquito más (× 1,6).'],
  ['pulgadas', 'viajar', 'De pulgadas a centímetros: el doble, más la mitad de las pulgadas (× 2,5).'],
  ['libras', 'viajar', 'De libras a kilos: la mitad, y quítale un poco (× 0,45). 50 libras son unos 23 kilos.'],
  ['mph', 'viajar', 'Las millas por hora pasan a km/h como las millas: suma la mitad y un poco más. 60 mph son casi 100 km/h.'],
  ['propina-usa', 'viajar', 'Para el 20 %, saca el 10 % (corre la coma un lugar a la izquierda) y duplícalo.'],
  ['racion', 'etiquetas', 'Una ración pequeña hace que todo parezca poco: para comparar, mira la columna «por 100 g».'],
  ['raciones', 'etiquetas', 'Las raciones de la etiqueta suelen ser pequeñas: divide el peso del paquete entre lo que tú te sirves.'],
  ['yogur', 'etiquetas', 'Si los tamaños son distintos, compara por 100 g: divide entre el peso y multiplica por 100.'],
  ['juego', 'apuestas', 'En los juegos de azar gana a la larga quien organiza. Mira la probabilidad, no el bote.'],
  ['cifras', 'apuestas', 'Para comparar números muy grandes, cuenta las cifras: cada cifra de más es 10 veces más.'],
  ['pesetas', 'pesetas', 'Para ir a ojo, 1 € son unas 166 pesetas; 6 € son casi 1.000 pesetas.'],
].map(([id, tipo, texto]) => ({ id, tipo, texto }));

const MISMO = { 'cubero-suma': 'cubero', 'propina-desl': 'propina', 'propina-reves': 'propina', 'viaje-desl': 'viaje', 'bote-desl': 'bote', 'cambio-desl': 'cambio', 'tren-desl': 'tren', 'cole-desl': 'cole', 'plazos-desl': 'plazos', 'tarjeta-desl': 'tarjeta', equipaje: 'libras', aparato: 'factura', estufa: 'factura', semanas: 'juego', caras: 'juego', gordo: 'juego', gasto: 'juego', euromillones: 'cifras', 'pta-eur': 'pesetas', 'eur-pta': 'pesetas', 'pta-compara': 'pesetas' };

// Id del truco que enseña una ronda.
export function trucoDe(r) {
  const v = r.datos && r.datos.variante;
  if (v === 'barato') return /unidades del paquete/.test(r.truco) ? 'barato-ud' : 'barato-peso';
  if (v === 'seis' || v === 'seis-reves') return 'seis-' + r.datos.b;
  return MISMO[v] || v;
}
