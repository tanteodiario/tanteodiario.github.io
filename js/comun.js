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
// Para que no se pueda acertar sin hacer la cuenta, primero se sortea si la buena será la menor,
// la del medio o la mayor de las tres (entre lo que permitan las trampas), y luego se eligen.
const reservaDe = (b) => (Number.isInteger(b) ? [Math.round(b * 1.5), Math.round(b / 1.5), b * 2, Math.round(b / 2)] : [b * 1.5, b / 1.5, b * 2, b / 2]);

export function opciones(R, buena, otras, f, reserva = reservaDe(buena)) {
  const vistos = new Set([f(buena)]);
  const debajo = [];
  const encima = [];
  const candidatas = [...otras.map((x) => [x, true]), ...reserva.map((x) => [x, false])];
  for (const [x, propia] of candidatas) {
    if (typeof x !== 'number' || !Number.isFinite(x) || x < 0 || (x === 0 && !propia)) continue;
    const t = f(x);
    if (vistos.has(t)) continue;
    vistos.add(t);
    (x < buena ? debajo : encima).push(x);
  }
  const puestos = [];
  if (encima.length >= 2) puestos.push(0);
  if (debajo.length && encima.length) puestos.push(1);
  if (debajo.length >= 2) puestos.push(2);
  if (!puestos.length) throw new Error('opciones: faltan trampas para ' + f(buena));
  const puesto = pick(R, puestos);
  const trampas = puesto === 0 ? encima.slice(0, 2) : puesto === 1 ? [debajo[0], encima[0]] : debajo.slice(0, 2);
  const vals = [buena, ...trampas];
  return mezclar(R, vals.map(f), vals, 0);
}

// Medio acierto en las preguntas con «Da casi igual»: si la buena es esa, la opción que
// de verdad sale mejor (por poco) vale la mitad. `mejor`: su clave, o null si empatan.
export const medioDe = (r, mejor) => (r.valores[r.ok] === 'igual' && mejor ? r.valores.indexOf(mejor) : -1);

// Un paso de la ayuda: una pregunta con sus opciones (como las de arriba) y su explicación.
export const paso = (R, q, buena, otras, f, exp, reserva) => ({ q, ...opciones(R, buena, otras, f, reserva), exp });

// El último paso repite la pregunta de la situación, ya con las cuentas hechas.
export const pasoFinal = (q, r, exp) => ({ q, opts: r.opts, valores: r.valores, ok: r.ok, exp });

/* ---------- Deslizador ---------- */

// Rango cómodo para estimar `valor`: la respuesta no cae ni en el centro ni en un extremo,
// y el punto de partida (el centro) está lejos de ella para que no puntúe sin moverlo.
// `base` es la cantidad sobre la que se mide el error (el propio valor, o la duración del viaje).
export function rangoDeslizador(R, valor, base, paso, { anchoRel = [1.2, 1.6], minimo = 0, maximo = Infinity } = {}) {
  const lado = R() < 0.5;
  return hastaQue((k) => {
    const ancho = Math.max(paso * 10, Math.round((base * (anchoRel[0] + R() * (anchoRel[1] - anchoRel[0]))) / paso) * paso);
    // El lado (respuesta a la izquierda o a la derecha) se sortea una vez: si se volviera a
    // sortear en cada intento, ganaría el lado que choca menos con los límites.
    // Si en ese lado no cabe, se prueba el otro.
    const izquierda = k < 200 ? lado : !lado;
    const f = pick(R, izquierda ? [0.2, 0.25, 0.3] : [0.7, 0.75, 0.8]) + (R() - 0.5) * 0.06;
    const min = Math.round((valor - f * ancho) / paso) * paso;
    const max = min + ancho;
    const inicio = min + Math.round(ancho / 2 / paso) * paso;
    if (min < minimo || max > maximo) return null;
    if (valor < min + 2 * paso || valor > max - 2 * paso) return null;
    if (Math.abs(inicio - valor) < 0.2 * base) return null;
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
