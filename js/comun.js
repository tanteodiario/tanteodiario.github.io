// Tanteo · comun.js
// Piezas que comparten todos los generadores: opciones, franjas, ayuda paso a paso y deslizador.

import { pick, shuf, r2, fmt, eur, hm, NBSP } from './azar.js';

export const ABC = 'ABC';

// Dificultad: 1 (lunes) … 7 (domingo). Fácil (1–2): números redondos y una sola trampa.
// Difícil (6–7): más trampas, más decimales y márgenes más estrechos.
export const nivel = (op) => {
  const d = Number(op && op.dificultad) || 4;
  return { d, facil: d <= 2, dificil: d >= 6 };
};
// Elige la lista según el nivel: segun(nv, fácil, normal, difícil).
export const segun = (nv, facil, normal, dificil = normal) => (nv.facil ? facil : nv.dificil ? dificil : normal);
export const E = NBSP + '€';

/* ---------- Variedad entre días y coherencia del día ---------- */

// Grupo de variantes del día: los días pares usan unas y los impares otras, así que una misma
// variante nunca sale dos días seguidos. En las partidas libres (sin grupo), todas.
export const grupoDe = (op) => (op && (op.grupo === 0 || op.grupo === 1) ? op.grupo : null);
export const segunGrupo = (op, g0, g1) => {
  const g = grupoDe(op);
  return g === 0 ? g0 : g === 1 ? g1 : [...g0, ...g1];
};

// Domingos y fiestas (op.calendario, ver calendario en azar.js): el súper y las tiendas están
// cerrados. Las situaciones de compras pasan a una tienda de 24 horas o a una tienda en internet.
export const tiendasCerradas = (op) => Boolean(op && op.calendario && op.calendario.cierranTiendas);

// Quita de la lista lo que ya ha salido hoy (op.evitar: claves de producto). Si no queda nada,
// devuelve la lista entera y la partida lo resuelve con otra semilla.
export function sinUsar(lista, clave, evitar) {
  if (!evitar || !evitar.size) return lista;
  const f = lista.filter((x) => ![].concat(clave(x)).some((k) => evitar.has(k)));
  return f.length ? f : lista;
}

// ¿Hay alguna otra situación del día entre esas dos horas? (op.horas: las horas de las demás)
export const hayHoraEntre = (horas, desde, hasta) => (horas || []).some((h) => h >= desde && h <= hasta);

// Productos del súper (cesta, ticket y cambio), con su clave para no repetir producto en el día.
export const PRODUCTOS_SUPER = [
  ['Barra de pan', 0.8, 1.4, 'pan'], ['Leche (1 l)', 0.9, 1.3, 'leche'], ['Docena de huevos', 2.2, 3.4, 'huevos'],
  ['Tomates (1 kg)', 1.8, 2.9, 'tomates'], ['Queso tierno', 3.5, 5.9, 'queso'], ['Café molido', 3.2, 4.9, 'cafe'],
  ['Aceite (1 l)', 7.5, 9.9, 'aceite'], ['Pollo entero', 4.5, 7.5, 'pollo'], ['Plátanos', 1.6, 2.6, 'platanos'],
  ['Galletas', 1.2, 2.4, 'galletas'], ['Detergente', 4.2, 7.9, 'detergente'], ['Yogures (6)', 1.4, 2.6, 'yogur'],
  ['Merluza', 5.5, 9.5, 'merluza'], ['Lechuga', 0.7, 1.3, 'lechuga'], ['Manzanas (1 kg)', 1.9, 2.9, 'manzanas'],
  ['Zumo de naranja', 1.5, 2.6, 'zumo'], ['Arroz (1 kg)', 1.1, 1.9, 'arroz'], ['Macarrones', 0.9, 1.6, 'pasta'],
  ['Atún (3 latas)', 2.8, 4.2, 'atun'], ['Jamón cocido', 2.2, 3.6, 'jamon'], ['Pan de molde', 1.3, 2.2, 'pan-molde'],
  ['Mantequilla', 1.9, 2.9, 'mantequilla'], ['Champú', 2.5, 4.5, 'champu'], ['Lomo de cerdo', 4.5, 7.9, 'lomo'],
  ['Naranjas (2 kg)', 2.4, 3.8, 'naranjas'], ['Pasta de dientes', 1.6, 2.9, 'pasta-dientes'], ['Cebollas (1 kg)', 1.2, 1.9, 'cebollas'],
  ['Papel de cocina', 1.5, 2.6, 'papel-cocina'],
];

// Baraja opciones y valores a la vez y devuelve el índice correcto ya barajado.
export function mezclar(R, opts, valores, ok) {
  const idx = shuf(R, opts.map((_, i) => i));
  return { opts: idx.map((i) => opts[i]), valores: idx.map((i) => valores[i]), ok: idx.indexOf(ok) };
}

// Repite un intento hasta que devuelva algo. Si no lo consigue, avisa (lo cazan los tests).
export function hastaQue(intento, max = 4000) {
  for (let k = 0; k < max; k++) {
    const r = intento(k);
    if (r) return r;
  }
  throw new Error('Generador sin solución tras ' + max + ' intentos');
}

/* ---------- Preguntas de tres franjas ---------- */

// Opciones en orden fijo (de la más favorable a la menos); valores = claves de franja.
export function franjas(lista, clave) {
  return { opts: lista.map((f) => f.t), valores: lista.map((f) => f.k), ok: lista.findIndex((f) => f.k === clave) };
}

/* ---------- Ayuda paso a paso ---------- */

// Tres opciones: la buena y dos trampas que se lean distinto.
// `otras`: las trampas, de la más a la menos creíble (el 0 vale si se da aquí, p. ej. «Nada, sale igual»).
// `reserva`: más candidatas por si faltan; por defecto, la buena × 1,5 y × 2, y entre 1,5 y entre 2
// (redondeadas si la buena es un número entero).
// `rango`: sin trampas absurdas. Se descarta cualquier candidata que no esté entre la mitad y el
// triple de la buena (o el rango que se pida; null, sin límite). El 0 propio («Nada…») sí vale.
// Para que no se pueda acertar sin hacer la cuenta, primero se sortea si la buena será la menor,
// la del medio o la mayor de las tres (entre lo que permitan las trampas), y luego se eligen.
const reservaDe = (b) => (Number.isInteger(b) ? [Math.round(b * 1.5), Math.round(b / 1.5), b * 2, Math.round(b / 2)] : [b * 1.5, b / 1.5, b * 2, b / 2]);
export const RANGO_TRAMPAS = [0.5, 3];
export const dentroDe = (x, buena, rango = RANGO_TRAMPAS) => !rango || (x >= buena * rango[0] - 1e-9 && x <= buena * rango[1] + 1e-9);

// Dos opciones nunca están a menos de un 20 % una de otra (la mayor, al menos 1,2 veces la menor):
// si no, se acierta o se falla por redondeo. El 0 («Nada…») siempre está lejos.
// `separadas` cambia la regla donde un cociente no tiene sentido (horas del reloj, grados).
export const SEPARACION = 1.2;
export const separadasPorCociente = (a, b) => {
  const [p, q] = [Math.abs(a), Math.abs(b)].sort((x, y) => x - y);
  return p === 0 ? q > 0 : q / p >= SEPARACION - 1e-9;
};

// En las horas del reloj, la separación se mide sobre el tiempo que se calcula: los minutos desde
// `ref` (o hasta `ref`, contando hacia atrás, con signo −1).
export const separadasDesde = (ref, signo = 1) => (a, b) => separadasPorCociente((a - ref) * signo, (b - ref) * signo);

export function opciones(R, buena, otras, f, reserva = reservaDe(buena), rango = RANGO_TRAMPAS, separadas = separadasPorCociente) {
  const vistos = new Set([f(buena)]);
  const debajo = [];
  const encima = [];
  const candidatas = [...otras.map((x) => [x, true]), ...reserva.map((x) => [x, false])];
  for (const [x, propia] of candidatas) {
    if (typeof x !== 'number' || !Number.isFinite(x) || x < 0 || (x === 0 && !propia)) continue;
    if (x !== 0 && !dentroDe(x, buena, rango)) continue;
    if (!separadas(x, buena)) continue;
    const t = f(x);
    if (vistos.has(t)) continue;
    vistos.add(t);
    (x < buena ? debajo : encima).push(x);
  }
  // Dos trampas del mismo lado: la primera y la siguiente que esté lejos de ella.
  const dos = (lista) => {
    const j = lista.findIndex((x, k) => k > 0 && separadas(x, lista[0]));
    return j > 0 ? [lista[0], lista[j]] : null;
  };
  const puestos = [];
  if (dos(encima)) puestos.push(0);
  if (debajo.length && encima.length) puestos.push(1);
  if (dos(debajo)) puestos.push(2);
  if (!puestos.length) throw new Error('opciones: faltan trampas para ' + f(buena));
  const puesto = pick(R, puestos);
  const trampas = puesto === 0 ? dos(encima) : puesto === 1 ? [debajo[0], encima[0]] : dos(debajo);
  const vals = [buena, ...trampas];
  return mezclar(R, vals.map(f), vals, 0);
}

// Medio acierto en las preguntas con «Da casi igual»: si la buena es esa, la opción que
// de verdad sale mejor (por poco) vale la mitad. `mejor`: su clave, o null si empatan.
export const medioDe = (r, mejor) => (r.valores[r.ok] === 'igual' && mejor ? r.valores.indexOf(mejor) : -1);

// Un paso de la ayuda: una pregunta con sus opciones (como las de arriba) y su explicación.
export const paso = (R, q, buena, otras, f, exp, reserva, rango, separadas) => ({ q, ...opciones(R, buena, otras, f, reserva, rango, separadas), exp });

// El último paso repite la pregunta de la situación, ya con las cuentas hechas.
export const pasoFinal = (q, r, exp) => ({ q, opts: r.opts, valores: r.valores, ok: r.ok, exp });

/* ---------- Deslizador ---------- */

// Paso cómodo del deslizador: el mayor de la lista que deja «clavar» la respuesta (≤ 6 % de la base).
const PASOS = { eur: [0.1, 0.2, 0.5, 1, 2, 5, 10], hora: [1, 5, 10, 15] };
export function pasoComodo(base, tipo = 'eur') {
  const ps = PASOS[tipo].filter((p) => p <= 0.06 * base);
  return ps.length ? ps[ps.length - 1] : PASOS[tipo][0];
}

// Rango del deslizador: va de más o menos el 40 % al 160 % de la respuesta, medido desde `origen`
// (0 en los euros; la hora de salida en un viaje; la hora de llegada si se cuenta hacia atrás).
// `base` es la cantidad sobre la que se mide el error (el propio valor, o la duración del viaje).
// La respuesta no cae ni en el centro ni en un extremo, y el punto de partida (el centro) está
// lejos de ella, para que no puntúe sin moverlo.
export function rangoDeslizador(R, valor, base, paso, { origen = valor - base, minimo = 0, maximo = Infinity } = {}) {
  const tramo = valor - origen; // con signo: negativo si se cuenta hacia atrás
  const lado = R() < 0.5;
  return hastaQue((k) => {
    // El lado (respuesta a la izquierda o a la derecha del centro) se sortea una vez: si se volviera a
    // sortear en cada intento, ganaría el lado que choca menos con los límites. Si no cabe, el otro.
    const derecha = k < 200 ? lado : !lado;
    const a = derecha ? 0.3 + R() * 0.15 : 0.55 + R() * 0.2;
    const b = derecha ? 1.25 + R() * 0.2 : 1.55 + R() * 0.2;
    const [x1, x2] = [origen + a * tramo, origen + b * tramo].sort((p, q) => p - q);
    const min = Math.round(x1 / paso) * paso;
    const max = Math.round(x2 / paso) * paso;
    const inicio = min + Math.round((max - min) / 2 / paso) * paso;
    if (min < minimo || max > maximo) return null;
    if (valor < min + 2 * paso || valor > max - 2 * paso) return null;
    if (Math.abs(valor - (min + max) / 2) < 0.1 * (max - min)) return null;
    if (Math.abs(inicio - valor) < 0.16 * base) return null;
    return { min: r2(min), max: r2(max), paso, inicio: r2(inicio) };
  });
}

// Puntuación por cercanía: hasta un 5 % de error, todo; hasta un 15 %, la mitad; más, nada.
export function puntuarDeslizador(d, x) {
  const err = Math.abs(x - d.valor) / d.base;
  if (err <= 0.05 + 1e-9) return { nivel: 'clavado', factor: 1 };
  if (err <= 0.15 + 1e-9) return { nivel: 'cerca', factor: 0.5 };
  return { nivel: 'lejos', factor: 0 };
}

// Texto de un valor del deslizador, para verlo y para el lector de pantalla.
export function textoDeslizador(tipo, x) {
  if (tipo === 'hora') return { ver: hm(x), leer: 'las ' + hm(x) };
  return { ver: eur(x), leer: fmt(r2(x)).replace('−', 'menos ') + ' euros' };
}
