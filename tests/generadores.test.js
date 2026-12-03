// Tanteo · tests de los generadores.
// Uso: node tests/generadores.test.js   (o npm test)
// Genera miles de situaciones por tipo y comprueba que son correctas,
// recalculando la respuesta buena a partir de los números de cada partida.

import { TYPES, crearRondas, ordenDeTipos, CONSUMO } from '../js/generadores.js';
import { rngDe, eur, hm, fN, pc, claveDeFecha, numeroDeDia, fechaLarga } from '../js/azar.js';

const POR_TIPO = Number(process.argv[2]) || 5000;
let fallos = 0;
let comprobaciones = 0;
const vistos = {};

function falla(msg, ctx) {
  fallos++;
  if (fallos <= 40) console.error('✗', msg, ctx ? JSON.stringify(ctx).slice(0, 400) : '');
}

function ok(cond, msg, ctx) {
  comprobaciones++;
  if (!cond) falla(msg, ctx);
}

const casi = (a, b, tol = 0.005) => Math.abs(a - b) <= tol;
const texto = (html) => String(html).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const MALO = /NaN|undefined|null|Infinity|\[object/;

/* ---------- Recalcular la respuesta correcta, sin usar el código del juego ---------- */

const argmin = (xs) => xs.indexOf(Math.min(...xs));

const CORRECTA = {
  barato: (d) => {
    const effs = d.ofertas.map((o) => (o.shown * o.f) / o.s);
    return effs[argmin(effs)];
  },
  encadenados: (d) => d.O * (1 - d.a / 100) * (1 - d.b / 100),
  subebaja: (d) => d.X * (1 + d.a / 100) * (1 - d.a / 100),
  reduflacion: (d) => (d.Gb / d.Ga - 1) * 100,
  masgratis: (d) => d.P2 / (d.S * 1.2) < d.P / d.S,
  cubero: (d) => d.precios.reduce((s, x) => s + Math.round(x * 100), 0) <= d.B * 100,
  propina: (d) => (d.T * 1.1) / d.N,
  viaje: (d) => d.X - (d.X + d.Y) / 3,
  seis: (d) => (d.a * 6) / d.b,
  autobus: (d) => d.now + d.w + d.c <= d.bus,
  tren: (d) => d.dep + d.H * 60 + d.M,
  gimnasio: (d) => (d.M < d.v * d.E ? 'cuota' : 'sueltas'),
  metro: (d) => {
    const cs = [d.s * d.n, Math.ceil(d.n / 10) * d.b, d.A];
    return ['sencillo', 'bono', 'abono'][argmin(cs)];
  },
  gasolinera: (d) => d.L * d.D > 2 * d.d * CONSUMO * (d.p1 - d.D),
  plazos: (d) => Math.round(d.n * d.q * 100) / 100 - d.C,
};

const igual = (a, b) => (typeof a === 'number' && typeof b === 'number' ? casi(a, b) : a === b);

/* ---------- Reglas de cada variante: que el tanteo lleve a la respuesta ---------- */

const REGLAS = {
  barato: (d) => {
    const e = d.ofertas.map((o) => (o.shown * o.f) / o.s).sort((a, b) => a - b);
    ok(e[1] / e[0] >= 1.045 - 1e-9, 'barato: el mejor no gana por un 4,5 %', d);
    ok(new Set(d.ofertas.map((o) => o.s)).size === 3, 'barato: tamaños repetidos', d);
  },
  cubero: (d) => {
    const T = d.precios.reduce((s, x) => s + x, 0);
    const dif = Math.abs(d.B - T);
    ok(dif >= 1.2 - 1e-9 && dif <= 3.6 + 1e-9, 'cubero: margen fuera de 1,2–3,6 €', { ...d, dif });
    const rd = d.precios.reduce((s, x) => s + Math.round(x * 2) / 2, 0);
    ok(Math.sign(rd - d.B) === Math.sign(T - d.B), 'cubero: redondear a medio euro engaña', d);
    ok(d.precios.length >= 5 && d.precios.length <= 6, 'cubero: no hay 5–6 productos', d);
  },
  seis: (d) => {
    if (d.contable) ok(Number.isInteger((d.a * 6) / d.b), 'seis: cantidad contable no entera', d);
  },
  autobus: (d) => {
    const m = Math.abs(d.bus - (d.now + d.w + d.c));
    ok(m >= 2 && m <= 5, 'autobús: margen fuera de 2–5 min', d);
  },
  tren: (d) => ok((d.dep % 60) + d.M > 60, 'tren: no cruza la hora en punto', d),
  gimnasio: (d) => ok(Math.abs(d.M - d.v * d.E) >= 4, 'gimnasio: diferencia poco clara', d),
  metro: (d) => {
    const cs = [d.s * d.n, Math.ceil(d.n / 10) * d.b, d.A].sort((a, b) => a - b);
    ok(cs[1] - cs[0] >= 1.5 - 1e-9, 'metro: diferencia poco clara', d);
  },
  gasolinera: (d) => {
    const sv = d.L * d.D;
    const ex = 2 * d.d * CONSUMO * (d.p1 - d.D);
    ok(Math.abs(sv - ex) >= 0.6, 'gasolinera: diferencia poco clara', d);
    ok(Math.sign(sv - 0.2 * d.d) === Math.sign(sv - ex), 'gasolinera: el truco de 10 céntimos/km engaña', d);
  },
  masgratis: (d) => {
    const r = d.P2 / (d.S * 1.2) / (d.P / d.S);
    ok(Math.abs(r - 1) >= 0.03 - 1e-9, 'más gratis: diferencia poco clara', d);
  },
};

/* ---------- Comprobación de una ronda ---------- */

function comprobar(r, tipo, semilla) {
  const ctx = { tipo, semilla, variante: r.datos && r.datos.variante };
  for (const campo of ['lead', 'q', 'exp', 'truco', 'motivo']) {
    ok(typeof r[campo] === 'string' && r[campo].length > 0, `${tipo}: falta «${campo}»`, ctx);
  }
  const todo = [r.lead, r.extra || '', r.q, r.exp, r.truco, r.motivo, ...(r.opts || [])].join(' | ');
  ok(!MALO.test(todo), `${tipo}: texto con NaN/undefined/null`, { ...ctx, todo: todo.match(/.{0,40}(NaN|undefined|null|Infinity|\[object).{0,40}/)?.[0] });
  ok(!/\d\.\d/.test(texto(todo).replace(/\d\.\d+ ?ud\./g, '')), `${tipo}: número con punto decimal`, { ...ctx, t: texto(todo).match(/.{0,30}\d\.\d.{0,30}/)?.[0] });

  ok(Array.isArray(r.opts) && r.opts.length >= 2 && r.opts.length <= 3, `${tipo}: no hay 2–3 opciones`, ctx);
  const textos = r.opts.map(texto);
  ok(new Set(textos).size === textos.length, `${tipo}: opciones repetidas`, { ...ctx, textos });
  ok(Number.isInteger(r.ok) && r.ok >= 0 && r.ok < r.opts.length, `${tipo}: índice correcto inválido`, { ...ctx, ok: r.ok });
  ok(typeof r.stake === 'number' && Number.isFinite(r.stake) && r.stake > 0, `${tipo}: importe en juego no positivo`, { ...ctx, stake: r.stake });
  ok(Array.isArray(r.valores) && r.valores.length === r.opts.length, `${tipo}: valores no cuadran con las opciones`, ctx);

  const v = r.datos && r.datos.variante;
  vistos[v] = (vistos[v] || 0) + 1;
  const calc = CORRECTA[v];
  ok(Boolean(calc), `${tipo}: variante desconocida «${v}»`, ctx);
  if (!calc) return;

  const buena = calc(r.datos);
  ok(igual(r.valores[r.ok], buena), `${tipo}/${v}: la opción marcada no es la correcta`, { ...ctx, marcada: r.valores[r.ok], buena, datos: r.datos });
  r.valores.forEach((x, i) => {
    if (i !== r.ok) ok(!igual(x, buena), `${tipo}/${v}: otra opción también es correcta`, { ...ctx, x, buena });
  });

  // Sí/No: sin barajar, el «Sí» siempre primero.
  if (typeof r.valores[0] === 'boolean') ok(/^Sí/.test(textos[0]), `${tipo}/${v}: «Sí» no va primero`, { ...ctx, textos });

  if (REGLAS[v]) REGLAS[v](r.datos);
}

/* ---------- 1. Miles de rondas por tipo ---------- */

for (const [id, , gen] of TYPES) {
  for (let k = 0; k < POR_TIPO; k++) {
    const semilla = `test-${id}-${k}`;
    let r;
    try {
      r = gen(rngDe(semilla));
    } catch (e) {
      falla(`${id}: error al generar: ${e.message}`, { semilla });
      continue;
    }
    if (!r) {
      falla(`${id}: el generador no devuelve nada`, { semilla });
      continue;
    }
    comprobar(r, id, semilla);
  }
}

/* ---------- 2. Partidas completas ---------- */

for (let dia = 20000; dia < 20400; dia++) {
  const a = crearRondas({ diaria: true, dia });
  const b = crearRondas({ diaria: true, dia });
  ok(a.length === 8, 'partida: no tiene 8 situaciones', { dia });
  ok(new Set(a.map((r) => r.id)).size === 8, 'partida: tipos repetidos', { dia });
  ok(a[0].id === TYPES[dia % 8][0], 'partida del día: no empieza por el tipo n mod 8', { dia, primero: a[0].id });
  ok(JSON.stringify(a) === JSON.stringify(b), 'partida del día: no es la misma para todos', { dia });
}

const ordenes = new Set();
for (let k = 0; k < 300; k++) {
  const r = crearRondas({ diaria: false, semilla: 'libre-' + k });
  ok(new Set(r.map((x) => x.id)).size === 8, 'partida libre: tipos repetidos', { k });
  ordenes.add(r.map((x) => x.id).join(','));
}
ok(ordenes.size > 50, 'partida libre: el orden apenas cambia', { distintos: ordenes.size });
ok(ordenDeTipos({ diaria: true, dia: -3 }).length === 8, 'orden: falla con días negativos');

/* ---------- 3. Formato español ---------- */

const NB = ' ';
ok(eur(23.4) === `23,40${NB}€`, 'eur(23.4)', { r: eur(23.4) });
ok(eur(0.1 + 0.2) === `0,30${NB}€`, 'eur(0.1+0.2)', { r: eur(0.1 + 0.2) });
ok(eur(1.005) === `1,01${NB}€`, 'eur(1.005) redondea mal', { r: eur(1.005) });
ok(hm(9 * 60 + 5) === '9:05', 'hm 9:05', { r: hm(545) });
ok(hm(24 * 60 + 10) === '0:10', 'hm pasa de medianoche', { r: hm(1450) });
ok(fN(1.5) === '1,5' && fN(0.25) === '0,25' && fN(3) === '3', 'fN', { r: [fN(1.5), fN(0.25), fN(3)] });
ok(pc(33.333) === `33,3${NB}%` && pc(25) === `25${NB}%`, 'pc', { r: [pc(33.333), pc(25)] });

// Fecha local: a las 00:30 del 3 de diciembre sigue siendo 3 de diciembre, aunque en UTC sea otro día.
const tarde = new Date(2026, 11, 3, 0, 30);
ok(claveDeFecha(tarde) === '2026-12-03', 'claveDeFecha usa la fecha local', { r: claveDeFecha(tarde) });
ok(fechaLarga(tarde) === '3 de diciembre', 'fechaLarga', { r: fechaLarga(tarde) });
ok(numeroDeDia(new Date(2026, 11, 3, 23, 59)) === numeroDeDia(new Date(2026, 11, 3, 0, 1)), 'numeroDeDia cambia dentro del mismo día local');
ok(numeroDeDia(new Date(2026, 11, 4, 0, 1)) - numeroDeDia(new Date(2026, 11, 3, 23, 59)) === 1, 'numeroDeDia no avanza a medianoche local');

/* ---------- Resumen ---------- */

console.log(`Variantes generadas: ${Object.entries(vistos).map(([k, v]) => `${k} ${v}`).join(', ')}`);
const variantes = Object.keys(CORRECTA);
for (const v of variantes) ok(vistos[v] > 0, `la variante «${v}» no ha salido nunca`);

if (fallos) {
  console.error(`\n${fallos} fallos en ${comprobaciones} comprobaciones.`);
  process.exit(1);
}
console.log(`✓ ${comprobaciones} comprobaciones correctas (${POR_TIPO} rondas por tipo).`);
