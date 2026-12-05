// Tanteo · tests de los datos guardados y su migración.
// Uso: node tests/datos.test.js

import { migrarDia, migrarStats, sumarPartida, rachaVigente, rondasConGuardadas, puntoDe, ganadoDe, escapadoDe, porcentajes, extremos, tipoAReforzar, migrarPasadas, recortarPasadas, tramoDe, tramoPasado, migrarTrucos, anotarTruco, migrarFavoritos, alternarFavorito, CLAVES, DIAS_ARCHIVO } from '../js/datos.js';
import { TYPES } from '../js/generadores.js';
import { crearRondas } from '../js/generadores.js';

let fallos = 0;
let comprobaciones = 0;
function ok(cond, msg, ctx) {
  comprobaciones++;
  if (!cond) {
    fallos++;
    console.error('✗', msg, ctx ? JSON.stringify(ctx).slice(0, 400) : '');
  }
}

/* ---------- Formato 1 (primera versión) → formato 2 ---------- */

const DIA = 20791; // 4 de diciembre de 2026
const v1Stats = { jugadas: 7, aciertos: 41, ahorrado: 123.45, racha: 5, mejorRacha: 6, ultimoDia: DIA };
const v1Dia = {
  dia: DIA,
  res: [
    { ok: true, stake: 3.2, j: 0 },
    { ok: false, stake: 1.5, j: 2 },
    { ok: true, stake: 12, j: 1 },
  ],
  terminada: false,
};

const st = migrarStats(JSON.parse(JSON.stringify(v1Stats)));
for (const k of Object.keys(v1Stats)) ok(st[k] === v1Stats[k], `migrarStats pierde «${k}»`, { antes: v1Stats[k], despues: st[k] });
ok(st.v === 2, 'migrarStats: no marca la versión');
ok(JSON.stringify(migrarStats(st)) === JSON.stringify(st), 'migrarStats no es idempotente');
ok(migrarStats(null).jugadas === 0 && migrarStats('basura').racha === 0, 'migrarStats con datos rotos');
ok(rachaVigente(st, DIA) === 5 && rachaVigente(st, DIA + 1) === 5 && rachaVigente(st, DIA + 2) === 0, 'racha vigente tras migrar');

const d = migrarDia(JSON.parse(JSON.stringify(v1Dia)));
ok(d && d.v === 2 && d.dia === DIA && d.res.length === 3 && d.terminada === false, 'migrarDia: estructura', d);
// En la primera versión, el día n empezaba por el tipo n mod 8.
const ORDEN_V1 = ['barato', 'chollo', 'cubero', 'escote', 'seis', 'llego', 'cuota', 'pena'];
d.res.forEach((r, j) => {
  ok(r.id === ORDEN_V1[(DIA + j) % 8], 'migrarDia: tipo mal reconstruido', { j, id: r.id });
  ok(typeof r.name === 'string' && r.name.length > 0, 'migrarDia: sin nombre de tipo', r);
  ok(r.ok === v1Dia.res[j].ok && r.stake === v1Dia.res[j].stake && r.j === v1Dia.res[j].j, 'migrarDia: cambia el resultado', { r, antes: v1Dia.res[j] });
  ok(r.punto === (r.ok ? 1 : 0) && r.gana === (r.ok ? r.stake : 0), 'migrarDia: puntos o ganancia mal', r);
});
ok(JSON.stringify(migrarDia(d)) === JSON.stringify(d), 'migrarDia no es idempotente');
ok(migrarDia(null) === null && migrarDia({ dia: 'x' }) === null && migrarDia({ dia: 1, res: 'x' }) === null, 'migrarDia con datos rotos');
ok(migrarDia({ ...v1Dia, terminada: true }).terminada, 'migrarDia pierde «terminada»');
ok(migrarDia({ dia: DIA, res: Array.from({ length: 8 }, () => ({ ok: true, stake: 1 })) }).terminada, 'migrarDia: 8 respuestas es partida terminada');

// Lo que se ve tras migrar es lo mismo que antes: ahorrado y escapado.
const ah1 = v1Dia.res.reduce((s, r) => s + (r.ok ? r.stake : 0), 0);
const es1 = v1Dia.res.reduce((s, r) => s + (r.ok ? 0 : r.stake), 0);
ok(Math.abs(d.res.reduce((s, r) => s + ganadoDe(r), 0) - ah1) < 1e-9, 'ahorrado cambia al migrar');
ok(Math.abs(d.res.reduce((s, r) => s + escapadoDe(r), 0) - es1) < 1e-9, 'escapado cambia al migrar');
// Y las funciones aceptan también resultados sin migrar.
ok(ganadoDe(v1Dia.res[0]) === 3.2 && escapadoDe(v1Dia.res[1]) === 1.5 && puntoDe(v1Dia.res[2]) === 1, 'funciones con resultados del formato 1');

/* ---------- Partida del día a medias tras una actualización ---------- */

const nuevas = crearRondas({ diaria: true, dia: DIA });
const mezcla = rondasConGuardadas(nuevas, d.res);
ok(mezcla.length === 8, 'partida retomada: no tiene 8 rondas', mezcla.map((r) => r.id));
ok(new Set(mezcla.map((r) => r.id)).size === 8, 'partida retomada: tipos repetidos', mezcla.map((r) => r.id));
d.res.forEach((r, j) => ok(mezcla[j].id === r.id, 'partida retomada: las jugadas cambian de sitio', { j }));
ok(mezcla.slice(3).every((r) => !r.antigua && r.q), 'partida retomada: el resto no son rondas jugables');
// Si nada ha cambiado, la partida es exactamente la de hoy.
const hoyV2 = nuevas.slice(0, 4).map((r) => ({ id: r.id, name: r.name, ok: true, punto: 1, gana: 1, stake: 1 }));
ok(rondasConGuardadas(nuevas, hoyV2).every((r, j) => r === nuevas[j]), 'partida retomada: cambia una partida que no hacía falta tocar');

/* ---------- Sumar partidas ---------- */

const res = [
  { ok: true, punto: 1, gana: 4, stake: 4 },
  { ok: false, punto: 0.5, gana: 1.25, stake: 2.5 },
  { ok: false, punto: 0, gana: 0, stake: 3 },
];
const s1 = sumarPartida(v1Stats, { res, diaria: true, dia: DIA + 1 });
ok(s1.jugadas === 8 && s1.aciertos === 42.5 && Math.abs(s1.ahorrado - 128.7) < 1e-9, 'sumarPartida: totales', s1);
ok(s1.racha === 6 && s1.mejorRacha === 6 && s1.ultimoDia === DIA + 1, 'sumarPartida: racha al día siguiente', s1);
const s2 = sumarPartida(s1, { res, diaria: true, dia: DIA + 3 });
ok(s2.racha === 1 && s2.mejorRacha === 6, 'sumarPartida: la racha se rompe tras un día sin jugar', s2);
const s3 = sumarPartida(s2, { res, diaria: false });
ok(s3.racha === 1 && s3.ultimoDia === DIA + 3 && s3.jugadas === s2.jugadas + 1, 'sumarPartida: la partida libre no toca la racha', s3);

/* ---------- Estadísticas por tipo ---------- */

ok(JSON.stringify(migrarStats(v1Stats).porTipo) === '{}', 'stats v1: porTipo vacío al migrar');
const r3 = (tipo, punto) => ({ id: tipo, tipo, ok: punto === 1, punto, gana: punto, stake: 1 });
let sT = migrarStats(v1Stats);
sT = sumarPartida(sT, { res: [r3('seis', 1), r3('seis', 1), r3('seis', 0.5), r3('barato', 0), r3('barato', 1), r3('barato', 0)], diaria: false });
ok(sT.porTipo.seis.n === 3 && sT.porTipo.seis.p === 2.5 && sT.porTipo.barato.n === 3 && sT.porTipo.barato.p === 1, 'porTipo: cuentas por tipo (medio acierto = 0,5)', sT.porTipo);
const pcs = porcentajes(sT);
ok(pcs[0].tipo === 'seis' && Math.abs(pcs[0].pct - 83.333) < 0.01 && pcs[1].tipo === 'barato', 'porcentajes ordenados', pcs);
const ex = extremos(sT);
ok(ex && ex.fuerte.tipo === 'seis' && ex.flojo.tipo === 'barato', 'punto fuerte y punto flojo', ex);
ok(extremos(sumarPartida(migrarStats({}), { res: [r3('seis', 1), r3('barato', 0)], diaria: false })) === null, 'extremos: hacen falta 3 respuestas por tipo');
const tipos = TYPES.map((t) => t[0]);
ok(tipoAReforzar(sT, tipos) === null, 'refuerzo: no hasta tener 3 respuestas en todos los tipos');
let sTodos = migrarStats({});
for (const t of tipos) sTodos = sumarPartida(sTodos, { res: [r3(t, 1), r3(t, 1), r3(t, t === 'factura' ? 0 : 1)], diaria: false });
ok(tipoAReforzar(sTodos, tipos) === 'factura', 'refuerzo: elige el tipo con peor porcentaje', tipoAReforzar(sTodos, tipos));
ok(sTodos.racha === 0 && sTodos.ultimoDia === null, 'las partidas libres no tocan la racha');

// Partidas atrasadas: cuentan para estadísticas, no para la racha.
const sA = sumarPartida(v1Stats, { res, diaria: true, dia: DIA - 10, racha: false });
ok(sA.jugadas === v1Stats.jugadas + 1 && sA.racha === v1Stats.racha && sA.ultimoDia === v1Stats.ultimoDia, 'partida atrasada: no toca la racha', sA);

/* ---------- Cuaderno ---------- */

ok(JSON.stringify(migrarTrucos(['a', 'b', 'a', 3])) === '["a","b"]' && migrarTrucos(null).length === 0, 'migrarTrucos');
ok(anotarTruco(['a'], 'a').length === 1 && anotarTruco(['a'], 'b').length === 2, 'anotarTruco no repite');

/* ---------- Trucos favoritos ---------- */

ok(migrarFavoritos(null).length === 0 && migrarFavoritos('x').length === 0 && JSON.stringify(migrarFavoritos(['a', 'a', 2, 'b'])) === '["a","b"]', 'migrarFavoritos');
ok(JSON.stringify(alternarFavorito(['a'], 'b')) === '["a","b"]' && JSON.stringify(alternarFavorito(['a', 'b'], 'a')) === '["b"]', 'alternarFavorito pone y quita');
// Las claves nuevas no pisan las de antes: lo guardado de los jugadores sigue donde estaba.
ok(CLAVES.dia === 'tanteo.dia' && CLAVES.stats === 'tanteo.stats' && CLAVES.trucos === 'tanteo.trucos' && CLAVES.pasadas === 'tanteo.pasadas', 'claves de siempre');
ok(new Set(Object.values(CLAVES)).size === Object.keys(CLAVES).length, 'claves repetidas');

/* ---------- Archivo de partidas pasadas ---------- */

const pas = migrarPasadas(null, v1Stats, v1Dia, DIA);
for (let d = DIA - 4; d <= DIA; d++) ok(pas[d] && pas[d].terminada, 'archivo: los días de la racha se marcan como jugados', { d, pas });
ok(!pas[DIA - 5], 'archivo: marca días de más');
ok(pas[DIA].res.length === 3 && !pas[DIA].sinDetalle, 'archivo: la partida guardada de hoy conserva sus respuestas', pas[DIA]);
ok(pas[DIA].terminada === true, 'archivo: hoy está en la racha, así que cuenta como jugado');
ok(JSON.stringify(migrarPasadas(pas, v1Stats, v1Dia, DIA)) === JSON.stringify(pas), 'migrarPasadas no es idempotente');
const viejas = recortarPasadas({ [DIA - DIAS_ARCHIVO - 5]: { res: [] }, [DIA - 3]: { res: [] }, [DIA + 2]: { res: [] }, x: 1 }, DIA);
ok(Object.keys(viejas).join() === String(DIA - 3), 'recortarPasadas', viejas);

/* ---------- Hucha ---------- */

ok(tramoDe(0).hasta === 10 && tramoDe(0).llenado === 0, 'hucha vacía');
ok(tramoDe(30).desde === 10 && tramoDe(30).hasta === 50 && Math.abs(tramoDe(30).llenado - 0.5) < 1e-9, 'hucha a medias', tramoDe(30));
ok(tramoDe(100).desde === 100 && tramoDe(100).hasta === 250, 'hucha justo en un tramo');
ok(tramoDe(1e9).hasta === null && tramoDe(1e9).llenado === 1, 'hucha llena');
ok(tramoPasado(48, 52) === 50 && tramoPasado(52, 60) === null && tramoPasado(9, 120) === 100, 'tramo pasado');

if (fallos) {
  console.error(`\n${fallos} fallos en ${comprobaciones} comprobaciones (datos).`);
  process.exit(1);
}
console.log(`✓ ${comprobaciones} comprobaciones de datos correctas.`);
