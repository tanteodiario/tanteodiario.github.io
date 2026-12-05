// Tanteo · coherencia.js
// Reglas para que las situaciones de «Un día cualquiera» no se contradigan entre sí.
// Cada situación trae unas etiquetas (todas opcionales):
//   productos: claves de los productos que salen («cafe», «pan»…); no se repiten en el día.
//   comida:    'cena' si la situación es la cena del día (cocinarla, o cenar fuera); solo hay una.
//   fuera:     [desde, hasta] en minutos: vas de viaje y no estás en tu ciudad.
//   ocupado:   [desde, hasta]: estás en otro sitio (en la estación, llevando a alguien al colegio…).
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

// Todos los problemas de un día ya hecho.
export function problemasDelDia(rondas) {
  const out = [];
  for (let i = 0; i < rondas.length; i++) for (let j = i + 1; j < rondas.length; j++) for (const p of problemas(rondas[i], rondas[j])) out.push(`${rondas[i].id} / ${rondas[j].id}: ${p}`);
  return out;
}
