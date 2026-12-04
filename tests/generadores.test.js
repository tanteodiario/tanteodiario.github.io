// Tanteo · tests de los generadores.
// Uso: node tests/generadores.test.js   (o npm test)
// Genera miles de situaciones por tipo y comprueba que son correctas,
// recalculando la respuesta buena a partir de los números de cada partida.

import { TYPES, crearRondas, ordenDeTipos, CONSUMO, CON_DESLIZADOR, puntuarDeslizador, textoDeslizador } from '../js/generadores.js';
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
const igual = (a, b) => (typeof a === 'number' && typeof b === 'number' ? casi(a, b) : a === b);
const argmin = (xs) => xs.indexOf(Math.min(...xs));

/* ---------- Recalcular la respuesta correcta, sin usar el código del juego ---------- */

// Franjas, escritas aquí otra vez a mano.
const fr3 = (x, alto, bajo, kAlto, kMedio, kBajo) => (x >= alto ? kAlto : x >= bajo ? kMedio : kBajo);

const CORRECTA = {
  barato: (d) => {
    const effs = d.ofertas.map((o) => (o.shown * o.f) / o.s);
    return effs[argmin(effs)];
  },
  encadenados: (d) => d.O * (1 - d.a / 100) * (1 - d.b / 100),
  subebaja: (d) => d.X * (1 + d.a / 100) * (1 - d.a / 100),
  reduflacion: (d) => (d.Gb / d.Ga - 1) * 100,
  masgratis: (d) => {
    const r = d.P2 / (d.S * 1.2) / (d.P / d.S);
    return r <= 0.97 ? 'si' : r >= 1.03 ? 'no' : 'igual';
  },
  cubero: (d) => {
    const m = d.B - d.precios.reduce((s, x) => s + Math.round(x * 100), 0) / 100;
    return fr3(m + 1e-9, 2, 0, 'sobra', 'justo', 'falta');
  },
  'cubero-suma': (d) => d.precios.reduce((s, x) => s + Math.round(x * 100), 0) / 100,
  propina: (d) => (d.T * 1.1) / d.N,
  'propina-desl': (d) => (d.T * 1.1) / d.N,
  viaje: (d) => d.X - (d.X + d.Y) / 3,
  seis: (d) => (d.a * 6) / d.b,
  autobus: (d) => fr3(d.bus - (d.now + d.w + d.c), 5, 0, 'sobra', 'justo', 'falta'),
  tren: (d) => d.dep + d.H * 60 + d.M,
  'tren-desl': (d) => d.dep + d.H * 60 + d.M,
  gimnasio: (d) => {
    const dif = d.v * d.E - d.M;
    return dif >= 3 ? 'cuota' : dif <= -3 ? 'sueltas' : 'igual';
  },
  metro: (d) => {
    const cs = [d.s * d.n, Math.ceil(d.n / 10) * d.b, d.A];
    return ['sencillo', 'bono', 'abono'][argmin(cs)];
  },
  gasolinera: (d) => {
    const neto = d.L * d.D - 2 * d.d * CONSUMO * (d.p1 - d.D);
    return neto >= 1 ? 'ahorro' : neto <= -1 ? 'pierdo' : 'igual';
  },
  plazos: (d) => Math.round(d.n * d.q * 100) / 100 - d.C,
  'plazos-desl': (d) => Math.round(d.n * d.q * 100) / 100 - d.C,
};

// Orden fijo de las preguntas de tres franjas (de la más favorable a la menos).
const ORDEN_FRANJAS = {
  masgratis: ['si', 'igual', 'no'],
  cubero: ['sobra', 'justo', 'falta'],
  autobus: ['sobra', 'justo', 'falta'],
  gimnasio: ['cuota', 'igual', 'sueltas'],
  gasolinera: ['ahorro', 'igual', 'pierdo'],
};

/* ---------- Reglas de cada variante: respuestas claras y que el tanteo lleve a ellas ---------- */

const lejosDe = (x, fronteras, umbral) => fronteras.every((f) => Math.abs(x - f) >= 0.15 * umbral - 1e-9);

const REGLAS = {
  barato: (d) => {
    const e = d.ofertas.map((o) => (o.shown * o.f) / o.s).sort((a, b) => a - b);
    ok(e[1] / e[0] >= 1.045 - 1e-9, 'barato: el mejor no gana por un 4,5 %', d);
    ok(new Set(d.ofertas.map((o) => o.s)).size === 3, 'barato: tamaños repetidos', d);
  },
  cubero: (d) => {
    const T = d.precios.reduce((s, x) => s + x, 0);
    const m = d.B - T;
    ok(lejosDe(m, [0, 2], 2), 'cubero: margen cerca de una frontera (0 o 2 €)', { ...d, m });
    const rd = d.precios.reduce((s, x) => s + Math.round(x * 2) / 2, 0);
    ok(CORRECTA.cubero(d) === fr3(d.B - rd, 2, 0, 'sobra', 'justo', 'falta'), 'cubero: redondear a medio euro engaña', d);
    ok(d.precios.length >= 5 && d.precios.length <= 6, 'cubero: no hay 5–6 productos', d);
  },
  'cubero-suma': (d) => {
    const T = d.precios.reduce((s, x) => s + x, 0);
    const rd = d.precios.reduce((s, x) => s + Math.round(x * 2) / 2, 0);
    ok(Math.abs(rd - T) <= 0.05 * T, 'cubero (deslizador): redondear a medio euro no da «clavado»', d);
  },
  seis: (d) => {
    if (d.contable) ok(Number.isInteger((d.a * 6) / d.b), 'seis: cantidad contable no entera', d);
  },
  autobus: (d) => {
    const m = d.bus - (d.now + d.w + d.c);
    ok(lejosDe(m, [0, 5], 5), 'autobús: margen cerca de una frontera (0 o 5 min)', d);
    ok(Math.abs(m) <= 10, 'autobús: margen exagerado', d);
  },
  tren: (d) => ok((d.dep % 60) + d.M > 60, 'tren: no cruza la hora en punto', d),
  'tren-desl': (d) => ok((d.dep % 60) + d.M > 60, 'tren: no cruza la hora en punto', d),
  gimnasio: (d) => ok(lejosDe(d.v * d.E - d.M, [-3, 3], 3), 'gimnasio: diferencia cerca de 3 €', d),
  metro: (d) => {
    const cs = [d.s * d.n, Math.ceil(d.n / 10) * d.b, d.A].sort((a, b) => a - b);
    ok(cs[1] - cs[0] >= 1.5 - 1e-9, 'metro: diferencia poco clara', d);
  },
  gasolinera: (d) => {
    const sv = d.L * d.D;
    const neto = sv - 2 * d.d * CONSUMO * (d.p1 - d.D);
    ok(lejosDe(neto, [-1, 1], 1), 'gasolinera: diferencia cerca de 1 €', { ...d, neto });
    const tanteo = sv - 0.2 * d.d;
    ok(CORRECTA.gasolinera(d) === (tanteo >= 1 ? 'ahorro' : tanteo <= -1 ? 'pierdo' : 'igual'), 'gasolinera: el truco de 10 céntimos/km engaña', d);
  },
  masgratis: (d) => {
    const r = d.P2 / (d.S * 1.2) / (d.P / d.S);
    ok(lejosDe(r, [0.97, 1.03], 0.03), 'más gratis: diferencia cerca del 3 %', { ...d, r });
  },
};

/* ---------- Comprobaciones comunes ---------- */

function textosLimpios(partes, tipo, ctx) {
  const todo = partes.join(' | ');
  ok(!MALO.test(todo), `${tipo}: texto con NaN/undefined/null`, { ...ctx, todo: todo.match(/.{0,40}(NaN|undefined|null|Infinity|\[object).{0,40}/)?.[0] });
  ok(!/\d\.\d/.test(texto(todo).replace(/\d\.\d+ ?ud\./g, '')), `${tipo}: número con punto decimal`, { ...ctx, t: texto(todo).match(/.{0,30}\d\.\d.{0,30}/)?.[0] });
}

function opcionesBien(p, tipo, ctx) {
  ok(Array.isArray(p.opts) && p.opts.length >= 2 && p.opts.length <= 3, `${tipo}: no hay 2–3 opciones`, ctx);
  const textos = (p.opts || []).map(texto);
  ok(new Set(textos).size === textos.length, `${tipo}: opciones repetidas`, { ...ctx, textos });
  ok(Number.isInteger(p.ok) && p.ok >= 0 && p.ok < p.opts.length, `${tipo}: índice correcto inválido`, { ...ctx, ok: p.ok });
  ok(Array.isArray(p.valores) && p.valores.length === p.opts.length, `${tipo}: valores no cuadran con las opciones`, ctx);
  return textos;
}

/* ---------- Deslizador ---------- */

function comprobarDeslizador(r, tipo, ctx, buena) {
  const d = r.deslizador;
  ok(d && ['eur', 'hora'].includes(d.tipo) && d.etiqueta, `${tipo}: deslizador mal formado`, ctx);
  ok(igual(d.valor, buena), `${tipo}: el valor del deslizador no es la respuesta`, { ...ctx, valor: d.valor, buena });
  const n = (d.max - d.min) / d.paso;
  ok(casi(n, Math.round(n), 1e-6), `${tipo}: el rango no es múltiplo del paso`, { ...ctx, d });
  ok(d.min >= 0 && d.valor >= d.min + 2 * d.paso - 1e-9 && d.valor <= d.max - 2 * d.paso + 1e-9, `${tipo}: la respuesta está en un extremo o fuera del rango`, { ...ctx, d });
  const centro = (d.min + d.max) / 2;
  ok(Math.abs(d.valor - centro) >= 0.1 * (d.max - d.min), `${tipo}: la respuesta está en el centro`, { ...ctx, d });
  ok(d.inicio >= d.min && d.inicio <= d.max, `${tipo}: el punto de partida está fuera del rango`, { ...ctx, d });
  ok(puntuarDeslizador(d, d.inicio).nivel === 'lejos', `${tipo}: sin mover el deslizador ya puntúa`, { ...ctx, d });
  // Se puede clavar: hay algún punto del deslizador a menos de un 5 % de la respuesta.
  const cerca = Math.round((d.valor - d.min) / d.paso) * d.paso + d.min;
  ok(puntuarDeslizador(d, cerca).nivel === 'clavado', `${tipo}: ningún punto del deslizador da «clavado»`, { ...ctx, d });
  ok(d.tipo !== 'hora' || d.max <= 1439, `${tipo}: la hora pasa de medianoche`, { ...ctx, d });
}

/* ---------- Ayuda paso a paso ---------- */

function comprobarPasos(r, tipo, ctx) {
  ok(Array.isArray(r.pasos) && r.pasos.length >= 2 && r.pasos.length <= 3, `${tipo}: la ayuda no tiene 2 o 3 pasos`, ctx);
  if (!Array.isArray(r.pasos) || !r.pasos.length) return;
  r.pasos.forEach((p, i) => {
    const c = { ...ctx, paso: i };
    ok(typeof p.q === 'string' && p.q.length > 0, `${tipo}: paso sin pregunta`, c);
    opcionesBien(p, `${tipo} (paso ${i + 1})`, c);
    textosLimpios([p.q, p.exp || '', ...p.opts], `${tipo} (paso ${i + 1})`, c);
  });
  const ultimo = r.pasos[r.pasos.length - 1];
  const suValor = ultimo.valores[ultimo.ok];
  if (r.deslizador) {
    ok(puntuarDeslizador(r.deslizador, suValor).nivel === 'clavado', `${tipo}: el último paso no lleva a la respuesta del deslizador`, { ...ctx, suValor, valor: r.deslizador.valor });
  } else {
    ok(igual(suValor, r.valores[r.ok]), `${tipo}: el último paso no lleva a la misma respuesta`, { ...ctx, suValor, buena: r.valores[r.ok] });
  }
}

/* ---------- Comprobación de una ronda ---------- */

function comprobar(r, tipo, semilla) {
  const v = r.datos && r.datos.variante;
  const ctx = { tipo, semilla, variante: v };
  for (const campo of ['lead', 'q', 'exp', 'truco', 'motivo']) {
    ok(typeof r[campo] === 'string' && r[campo].length > 0, `${tipo}: falta «${campo}»`, ctx);
  }
  textosLimpios([r.lead, r.extra || '', r.q, r.exp, r.truco, r.motivo, ...(r.opts || [])], tipo, ctx);
  ok(typeof r.stake === 'number' && Number.isFinite(r.stake) && r.stake > 0, `${tipo}: importe en juego no positivo`, { ...ctx, stake: r.stake });

  vistos[v] = (vistos[v] || 0) + 1;
  const calc = CORRECTA[v];
  ok(Boolean(calc), `${tipo}: variante desconocida «${v}»`, ctx);
  if (!calc) return;
  const buena = calc(r.datos);

  if (r.deslizador) {
    ok(!r.opts, `${tipo}: un deslizador no lleva opciones`, ctx);
    comprobarDeslizador(r, tipo, ctx, buena);
  } else {
    const textos = opcionesBien(r, tipo, ctx);
    ok(igual(r.valores[r.ok], buena), `${tipo}/${v}: la opción marcada no es la correcta`, { ...ctx, marcada: r.valores[r.ok], buena, datos: r.datos });
    r.valores.forEach((x, i) => {
      if (i !== r.ok) ok(!igual(x, buena), `${tipo}/${v}: otra opción también es correcta`, { ...ctx, x, buena });
    });
    if (ORDEN_FRANJAS[v]) {
      ok(JSON.stringify(r.valores) === JSON.stringify(ORDEN_FRANJAS[v]), `${tipo}/${v}: franjas desordenadas`, { ...ctx, valores: r.valores });
      ok(r.opts.length === 3, `${tipo}/${v}: una pregunta de franjas no tiene 3 opciones`, ctx);
    }
    ok(!r.valores.some((x) => typeof x === 'boolean'), `${tipo}/${v}: quedan preguntas de Sí/No`, { ...ctx, textos });
  }

  comprobarPasos(r, tipo, ctx);
  if (REGLAS[v]) REGLAS[v](r.datos);
}

/* ---------- 1. Miles de rondas por tipo y formato ---------- */

const franjasVistas = {};
for (const [id, , gen] of TYPES) {
  const formatos = CON_DESLIZADOR.includes(id) ? ['opciones', 'deslizador'] : ['opciones'];
  for (const formato of formatos) {
    for (let k = 0; k < POR_TIPO; k++) {
      const semilla = `test-${id}-${formato}-${k}`;
      let r;
      try {
        r = gen(rngDe(semilla), { formato });
      } catch (e) {
        falla(`${id}: error al generar: ${e.message}`, { semilla });
        continue;
      }
      if (!r) {
        falla(`${id}: el generador no devuelve nada`, { semilla });
        continue;
      }
      ok(formato === 'deslizador' ? Boolean(r.deslizador) : !r.deslizador, `${id}: formato «${formato}» no respetado`, { semilla });
      comprobar(r, id, semilla);
      const v = r.datos.variante;
      if (ORDEN_FRANJAS[v]) {
        franjasVistas[v] = franjasVistas[v] || {};
        const k2 = r.valores[r.ok];
        franjasVistas[v][k2] = (franjasVistas[v][k2] || 0) + 1;
      }
    }
  }
}

// Cada franja sale con una frecuencia razonable (ni nunca ni casi siempre).
for (const [v, cuenta] of Object.entries(franjasVistas)) {
  const total = Object.values(cuenta).reduce((a, b) => a + b, 0);
  for (const k of ORDEN_FRANJAS[v]) {
    const p = (cuenta[k] || 0) / total;
    ok(p >= 0.15 && p <= 0.55, `${v}: la franja «${k}» sale un ${Math.round(p * 100)} % de las veces`, cuenta);
  }
}

/* ---------- 2. Puntuación del deslizador ---------- */

const dP = { valor: 20, base: 20 };
ok(puntuarDeslizador(dP, 20).nivel === 'clavado', 'deslizador: exacto no es clavado');
ok(puntuarDeslizador(dP, 21).nivel === 'clavado', 'deslizador: 5 % no es clavado');
ok(puntuarDeslizador(dP, 19).nivel === 'clavado', 'deslizador: −5 % no es clavado');
ok(puntuarDeslizador(dP, 21.5).nivel === 'cerca', 'deslizador: 7,5 % no es «muy cerca»');
ok(puntuarDeslizador(dP, 23).nivel === 'cerca', 'deslizador: 15 % no es «muy cerca»');
ok(puntuarDeslizador(dP, 23.5).nivel === 'lejos', 'deslizador: 17,5 % no es «lejos»');
ok(puntuarDeslizador(dP, 23).factor === 0.5 && puntuarDeslizador(dP, 20).factor === 1 && puntuarDeslizador(dP, 30).factor === 0, 'deslizador: factores 1 / 0,5 / 0');
// En las horas el error se mide sobre la duración del viaje, no sobre la hora del reloj.
const dH = { valor: 17 * 60 + 35, base: 160 };
ok(puntuarDeslizador(dH, 17 * 60 + 40).nivel === 'clavado', 'deslizador de hora: 5 min en 160 no es clavado');
ok(puntuarDeslizador(dH, 17 * 60 + 55).nivel === 'cerca', 'deslizador de hora: 20 min en 160 no es «muy cerca»');
ok(puntuarDeslizador(dH, 18 * 60 + 15).nivel === 'lejos', 'deslizador de hora: 40 min en 160 no es «lejos»');
ok(textoDeslizador('eur', 23.5).leer === '23,50 euros', 'deslizador: aria-valuetext en euros', textoDeslizador('eur', 23.5));
ok(textoDeslizador('hora', 545).leer === 'las 9:05', 'deslizador: aria-valuetext en horas', textoDeslizador('hora', 545));

/* ---------- 3. Partidas completas ---------- */

for (let dia = 20000; dia < 20400; dia++) {
  const a = crearRondas({ diaria: true, dia });
  const b = crearRondas({ diaria: true, dia });
  ok(a.length === 8, 'partida: no tiene 8 situaciones', { dia });
  ok(new Set(a.map((r) => r.id)).size === 8, 'partida: tipos repetidos', { dia });
  ok(a[0].id === TYPES[dia % 8][0], 'partida del día: no empieza por el tipo n mod 8', { dia, primero: a[0].id });
  ok(JSON.stringify(a) === JSON.stringify(b), 'partida del día: no es la misma para todos', { dia });
  ok(a.filter((r) => r.deslizador).length === 2, 'partida: no tiene 2 deslizadores', { dia });
}

const ordenes = new Set();
for (let k = 0; k < 300; k++) {
  const r = crearRondas({ diaria: false, semilla: 'libre-' + k });
  ok(new Set(r.map((x) => x.id)).size === 8, 'partida libre: tipos repetidos', { k });
  ok(r.filter((x) => x.deslizador).length === 2, 'partida libre: no tiene 2 deslizadores', { k });
  ordenes.add(r.map((x) => x.id).join(','));
}
ok(ordenes.size > 50, 'partida libre: el orden apenas cambia', { distintos: ordenes.size });
ok(ordenDeTipos({ diaria: true, dia: -3 }).length === 8, 'orden: falla con días negativos');

/* ---------- 4. Formato español ---------- */

const NB = '\u00a0';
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
for (const v of Object.keys(CORRECTA)) ok(vistos[v] > 0, `la variante «${v}» no ha salido nunca`);

if (fallos) {
  console.error(`\n${fallos} fallos en ${comprobaciones} comprobaciones.`);
  process.exit(1);
}
console.log(`✓ ${comprobaciones} comprobaciones correctas (${POR_TIPO} rondas por tipo y formato).`);
