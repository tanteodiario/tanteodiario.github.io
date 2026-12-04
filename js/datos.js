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
//   tanteo.stats = { v: 2, ...lo de antes }  (los campos nuevos se añaden con valores por defecto)

import { TYPES } from './generadores.js';

export const VERSION_DATOS = 2;

export const CLAVES = {
  dia: 'tanteo.dia',
  stats: 'tanteo.stats',
  bienvenida: 'tanteo.bienvenida',
  letra: 'tanteo.letra',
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
  return out;
}

// Suma una partida terminada a las estadísticas. Devuelve unas estadísticas nuevas.
export function sumarPartida(st0, { res, diaria, dia }) {
  const st = migrarStats(st0);
  st.jugadas += 1;
  st.aciertos = Math.round((st.aciertos + res.reduce((s, r) => s + puntoDe(r), 0)) * 2) / 2;
  st.ahorrado = Math.round((st.ahorrado + res.reduce((s, r) => s + ganadoDe(r), 0)) * 100) / 100;
  if (diaria && st.ultimoDia !== dia) {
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
