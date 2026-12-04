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

// Un paso con tres opciones: la buena y dos de las otras que se lean distinto.
export function paso(R, q, buena, otras, f, exp) {
  const vistos = new Set([f(buena)]);
  const vals = [buena];
  const reserva = typeof buena === 'number' ? [buena * 2, buena / 2, buena * 1.5, buena + 1, buena + 3] : [];
  for (const x of [...otras, ...reserva]) {
    if (vals.length === 3) break;
    if (typeof x !== 'number' || !Number.isFinite(x) || x <= 0) continue;
    const t = f(x);
    if (vistos.has(t)) continue;
    vistos.add(t);
    vals.push(x);
  }
  return { q, ...mezclar(R, vals.map(f), vals, 0), exp };
}

// El último paso repite la pregunta de la situación, ya con las cuentas hechas.
export const pasoFinal = (q, r, exp) => ({ q, opts: r.opts, valores: r.valores, ok: r.ok, exp });

/* ---------- Deslizador ---------- */

// Rango cómodo para estimar `valor`: la respuesta no cae ni en el centro ni en un extremo,
// y el punto de partida (el centro) está lejos de ella para que no puntúe sin moverlo.
// `base` es la cantidad sobre la que se mide el error (el propio valor, o la duración del viaje).
export function rangoDeslizador(R, valor, base, paso, { anchoRel = [1.2, 1.6], minimo = 0, maximo = Infinity } = {}) {
  return hastaQue(() => {
    const ancho = Math.max(paso * 10, Math.round((base * (anchoRel[0] + R() * (anchoRel[1] - anchoRel[0]))) / paso) * paso);
    const f = pick(R, [0.2, 0.25, 0.3, 0.7, 0.75, 0.8]) + (R() - 0.5) * 0.06;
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
