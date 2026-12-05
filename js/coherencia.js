// Tanteo · coherencia.js
// Reglas para que las situaciones de «Un día cualquiera» no se contradigan entre sí.
// Cada situación trae unas etiquetas (todas opcionales):
//   productos: claves de los productos que salen («cafe», «pan»…); no se repiten en el día.
//   comida:    'cena' si la situación es la cena del día (cocinarla, o cenar fuera); solo hay una.
//   fuera:     [desde, hasta] en minutos: vas de viaje y no estás en tu ciudad.
//   ocupado:   [desde, hasta]: estás en otro sitio (en la estación, llevando a alguien al colegio…).
//   dias:      'lectivos' (colegio: de lunes a viernes, fuera de fiestas y vacaciones escolares)
//              o 'laborables' (trabajo: de lunes a viernes, fuera de fiestas)
//              o 'comercio' (una tienda normal: cerrada los domingos y fiestas).
//   horario:   [desde, hasta]: solo puede pasar a esas horas (una tienda, en horario comercial).
// Ninguna otra situación del día puede caer dentro de un tramo «fuera» u «ocupado».

const dentro = (h, tramo) => Array.isArray(tramo) && h >= tramo[0] && h <= tramo[1];

// Lo que falla entre dos situaciones (lista vacía si encajan).
// Una «situación» puede ser solo { hora } (una que aún no se ha generado).
export function problemas(a, b) {
  const ea = a.etiquetas || {};
  const eb = b.etiquetas || {};
  const out = [];
  const repetidos = (ea.productos || []).filter((p) => (eb.productos || []).includes(p));
  if (repetidos.length) out.push('producto repetido: ' + repetidos.join(', '));
  if (ea.comida && ea.comida === eb.comida) out.push('dos veces ' + ea.comida);
  for (const [x, y] of [
    [a, b],
    [b, a],
  ]) {
    const e = x.etiquetas || {};
    if (dentro(y.hora, e.fuera)) out.push(`a las ${y.hora} estás de viaje`);
    if (dentro(y.hora, e.ocupado)) out.push(`a las ${y.hora} estás en otro sitio`);
  }
  return out;
}

// Lo que falla en una situación sola, según el día (cal: ver calendario en azar.js) y su hora.
export function problemasDelMomento(r, cal) {
  const e = r.etiquetas || {};
  const out = [];
  if (cal && e.dias === 'lectivos' && !cal.lectivo) out.push('colegio en un día sin clase');
  if (cal && e.dias === 'laborables' && !cal.laborable) out.push('trabajo en un día de fiesta');
  if (cal && e.dias === 'comercio' && cal.cierranTiendas) out.push('tienda abierta en domingo o fiesta');
  if (e.horario && r.hora != null && !dentro(r.hora, e.horario)) out.push(`a las ${r.hora} está cerrado`);
  return out;
}

// Todos los problemas de un día ya hecho.
export function problemasDelDia(rondas, cal = null) {
  const out = [];
  for (const r of rondas) for (const p of problemasDelMomento(r, cal)) out.push(`${r.id}: ${p}`);
  for (let i = 0; i < rondas.length; i++) for (let j = i + 1; j < rondas.length; j++) for (const p of problemas(rondas[i], rondas[j])) out.push(`${rondas[i].id} / ${rondas[j].id}: ${p}`);
  return out;
}
