// Tanteo · datos.js
// Formato de lo que se guarda en localStorage y migración desde versiones anteriores.
// Sin DOM: se prueba en Node (tests/datos.test.js).
//
// Formato 1 (primera versión publicada):
//   tanteo.dia   = { dia, res: [{ ok, stake, j }], terminada }
//   tanteo.stats = { jugadas, aciertos, ahorrado, racha, mejorRacha, ultimoDia }
// Formato 2:
//   tanteo.dia   = { v: 2, dia, res: [Resultado], terminada }
//   Resultado    = { id, tipo, name, ok, punto (1 | 0,5 | 0), gana (euros), stake, j? | x? }
//                  (id es único en la partida; tipo agrupa, p. ej. «pesetas-1» y «pesetas-2» son del tipo «pesetas»)
//   tanteo.stats = { v: 2, ...lo de antes, porTipo: { tipo: { n, p } } }
//                  (n respuestas y p puntos por tipo; los campos nuevos se añaden con valores por defecto)
//   tanteo.trucos  = [ids del catálogo de js/trucos.js ya vistos]
//   tanteo.pasadas = { dia: { res, terminada } }  partidas del día de los últimos días (para el archivo)
//   tanteo.favoritos = [ids de trucos marcados con estrella]
//   tanteo.vibrar    = true | false  (vibrar al acertar; por defecto, sí)
//   tanteo.pruebas   = true  solo para probar: deja forzar la fecha con #fecha-AAAA-MM-DD

import { TYPES } from './generadores.js';

export const VERSION_DATOS = 2;

export const CLAVES = {
  dia: 'tanteo.dia',
  stats: 'tanteo.stats',
  bienvenida: 'tanteo.bienvenida',
  letra: 'tanteo.letra',
  trucos: 'tanteo.trucos',
  pasadas: 'tanteo.pasadas',
  favoritos: 'tanteo.favoritos',
  vibrar: 'tanteo.vibrar',
  pruebas: 'tanteo.pruebas',
};

export const STATS0 = { jugadas: 0, aciertos: 0, ahorrado: 0, racha: 0, mejorRacha: 0, ultimoDia: null };

const num = (x, d = 0) => (typeof x === 'number' && Number.isFinite(x) ? x : d);

// Lo que vale un resultado, sea del formato que sea.
export const puntoDe = (r) => (r ? num(r.punto, r.ok ? 1 : 0) : 0);
export const ganadoDe = (r) => (r ? num(r.gana, r.ok ? num(r.stake) : 0) : 0);
export const escapadoDe = (r) => (r ? Math.max(0, num(r.stake) - ganadoDe(r)) : 0);

// Orden de tipos de la primera versión: el día n empezaba por el tipo n mod 8.
const ORDEN_V1 = ['barato', 'chollo', 'cubero', 'escote', 'seis', 'llego', 'cuota', 'pena'];
const NOMBRE = Object.fromEntries(TYPES.map(([id, name]) => [id, name]));
function tipoV1(dia, j) {
  const id = ORDEN_V1[(((dia + j) % 8) + 8) % 8];
  return { id, name: NOMBRE[id] || id };
}

// Un resultado de cualquier versión → formato 2.
function resultado(r, dia, j, v) {
  const base = v >= 2 ? { id: r.id, name: r.name } : tipoV1(dia, j);
  base.tipo = v >= 2 && typeof r.tipo === 'string' ? r.tipo : base.id;
  const stake = num(r.stake);
  const punto = num(r.punto, r.ok ? 1 : 0);
  const out = { ...base, ok: punto === 1, punto, gana: num(r.gana, r.ok ? stake : 0), stake };
  if (typeof r.j === 'number') out.j = r.j;
  if (typeof r.x === 'number') out.x = r.x;
  return out;
}

// Partida del día guardada → formato 2, o null si no vale.
export function migrarDia(g) {
  if (!g || typeof g !== 'object' || typeof g.dia !== 'number' || !Array.isArray(g.res)) return null;
  const v = num(g.v, 1);
  const res = g.res.slice(0, 8).filter((r) => r && typeof r === 'object').map((r, j) => resultado(r, g.dia, j, v));
  return { v: VERSION_DATOS, dia: g.dia, res, terminada: Boolean(g.terminada) || res.length === 8 };
}

// Estadísticas guardadas → formato 2 (conserva todo lo que hubiera).
export function migrarStats(st) {
  const s = st && typeof st === 'object' ? st : {};
  const out = { ...STATS0, ...s, v: VERSION_DATOS };
  for (const k of ['jugadas', 'aciertos', 'ahorrado', 'racha', 'mejorRacha']) out[k] = num(out[k]);
  if (typeof out.ultimoDia !== 'number') out.ultimoDia = null;
  const pt = {};
  if (out.porTipo && typeof out.porTipo === 'object') {
    for (const [k, x] of Object.entries(out.porTipo)) if (x && num(x.n) > 0) pt[k] = { n: num(x.n), p: num(x.p) };
  }
  out.porTipo = pt;
  return out;
}

// Suma una partida terminada a las estadísticas. Devuelve unas estadísticas nuevas.
// `racha`: si cuenta para la racha (la partida del día jugada ese mismo día; las atrasadas, no).
export function sumarPartida(st0, { res, diaria, dia, racha = diaria }) {
  const st = migrarStats(st0);
  for (const r of res) {
    if (!r) continue;
    const t = r.tipo || r.id;
    const x = st.porTipo[t] || { n: 0, p: 0 };
    st.porTipo[t] = { n: x.n + 1, p: x.p + puntoDe(r) };
  }
  st.jugadas += 1;
  st.aciertos = Math.round((st.aciertos + res.reduce((s, r) => s + puntoDe(r), 0)) * 2) / 2;
  st.ahorrado = Math.round((st.ahorrado + res.reduce((s, r) => s + ganadoDe(r), 0)) * 100) / 100;
  if (racha && st.ultimoDia !== dia) {
    st.racha = st.ultimoDia === dia - 1 ? st.racha + 1 : 1;
    st.mejorRacha = Math.max(st.mejorRacha, st.racha);
    st.ultimoDia = dia;
  }
  return st;
}

// Racha que se enseña hoy: si ayer no se jugó, ya se ha roto.
export const rachaVigente = (st, hoy) => (st.ultimoDia !== null && st.ultimoDia >= hoy - 1 ? st.racha : 0);

// Rondas de una partida del día ya empezada: las jugadas se respetan (aunque el juego
// haya cambiado desde entonces) y el resto sale de la partida de hoy, sin repetir tipo.
export function rondasConGuardadas(nuevas, res) {
  const jugadas = res.map((r, k) => {
    const misma = nuevas[k] && nuevas[k].id === r.id ? nuevas[k] : nuevas.find((n) => n.id === r.id);
    return misma || { id: r.id, name: r.name, antigua: true };
  });
  const ids = new Set(res.map((r) => r.id));
  const resto = nuevas.filter((n) => !ids.has(n.id) && !jugadas.includes(n));
  return [...jugadas, ...resto].slice(0, nuevas.length);
}

/* ---------- Estadísticas por tipo ---------- */

export const MINIMO_POR_TIPO = 3;

// [{ tipo, n, pct }] de los tipos con alguna respuesta, de mejor a peor.
export function porcentajes(st) {
  return Object.entries(migrarStats(st).porTipo)
    .map(([tipo, x]) => ({ tipo, n: x.n, pct: (x.p / x.n) * 100 }))
    .sort((a, b) => b.pct - a.pct || b.n - a.n);
}

// Punto fuerte y punto flojo, entre los tipos con al menos 3 respuestas.
export function extremos(st) {
  const xs = porcentajes(st).filter((x) => x.n >= MINIMO_POR_TIPO && x.tipo !== 'pesetas');
  if (xs.length < 2) return null;
  const fuerte = xs[0];
  const flojo = xs[xs.length - 1];
  return fuerte.pct > flojo.pct ? { fuerte, flojo } : null;
}

// Tipo a reforzar en la partida libre: solo si todos los tipos tienen ya 3 respuestas.
export function tipoAReforzar(st, tipos) {
  const pt = migrarStats(st).porTipo;
  if (!tipos.every((t) => pt[t] && pt[t].n >= MINIMO_POR_TIPO)) return null;
  return tipos.map((t) => ({ t, pct: pt[t].p / pt[t].n })).sort((a, b) => a.pct - b.pct)[0].t;
}

/* ---------- Cuaderno de trucos ---------- */

export const migrarTrucos = (x) => (Array.isArray(x) ? [...new Set(x.filter((id) => typeof id === 'string'))] : []);
export const anotarTruco = (lista, id) => (lista.includes(id) ? lista : [...lista, id]);
// Trucos favoritos (la estrella del cuaderno): misma forma que los trucos vistos.
export const migrarFavoritos = migrarTrucos;
export const alternarFavorito = (lista, id) => (lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id]);

/* ---------- Partidas pasadas ---------- */

export const DIAS_ARCHIVO = 30;

// Deja solo los días que caben en el archivo (y hoy).
export function recortarPasadas(pasadas, hoy) {
  const out = {};
  for (const [k, x] of Object.entries(pasadas || {})) {
    const d = Number(k);
    if (Number.isInteger(d) && d <= hoy && d > hoy - DIAS_ARCHIVO - 1 && x && typeof x === 'object') out[d] = x;
  }
  return out;
}

// La primera vez, el archivo se rellena con lo que ya se sabía: la partida del día
// guardada y los días de la racha (jugados, aunque sin el detalle de las respuestas).
export function migrarPasadas(pasadas, st0, diaGuardado, hoy) {
  if (pasadas && typeof pasadas === 'object' && !Array.isArray(pasadas)) return recortarPasadas(pasadas, hoy);
  const out = {};
  const st = migrarStats(st0);
  if (st.ultimoDia !== null && st.racha > 0) {
    for (let d = st.ultimoDia - st.racha + 1; d <= st.ultimoDia; d++) out[d] = { res: [], terminada: true, sinDetalle: true };
  }
  const g = migrarDia(diaGuardado);
  if (g && g.res.length) out[g.dia] = { res: g.res, terminada: g.terminada || Boolean(out[g.dia]) };
  return recortarPasadas(out, hoy);
}

/* ---------- Hucha ---------- */

export const TRAMOS = [10, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000];

// En qué tramo va la hucha y cuánto le falta para el siguiente.
export function tramoDe(total) {
  const t = Math.max(0, num(total));
  const k = TRAMOS.findIndex((x) => t < x);
  const i = k === -1 ? TRAMOS.length : k;
  const desde = i === 0 ? 0 : TRAMOS[i - 1];
  const hasta = TRAMOS[i] ?? null;
  return { i, desde, hasta, llenado: hasta === null ? 1 : (t - desde) / (hasta - desde) };
}

// Tramo que se acaba de pasar al sumar una partida (o null).
export function tramoPasado(antes, despues) {
  const a = tramoDe(antes).i;
  const b = tramoDe(despues).i;
  return b > a ? TRAMOS[b - 1] : null;
}
