// Tanteo · tests de los generadores.
// Uso: node tests/generadores.test.js   (o npm test)
// Genera miles de situaciones por tipo y comprueba que son correctas,
// recalculando la respuesta buena a partir de los números de cada partida.

import { TYPES, crearRondas, EN_JUEGO, MOMENTOS, MOMENTO_VARIANTE, MOMENTO_CERRADO, gChollo, gCubero, gBarato, gPena, EN_TIENDA, HORARIO_COMERCIAL, acotarEnJuego, tiposDelDia, tiposLibres, RUEDA, CONSUMO, CON_DESLIZADOR, puntuarDeslizador, textoDeslizador, dificultadDelDia, LEMA_DIA, claveDe, gLlego } from '../js/generadores.js';
import { problemasDelDia } from '../js/coherencia.js';
import { TRUCOS, trucoDe } from '../js/trucos.js';
import { gPesetas, gTicket, gEtiquetas } from '../js/mas-situaciones.js';
import { rngDe, eur, hm, fN, pc, miles, claveDeFecha, numeroDeDia, fechaLarga, esDiaDePesetas, diaDeLaSemana, calendario } from '../js/azar.js';

const POR_TIPO = Number(process.argv[2]) || 5000;
const D0_T = 20800;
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
// Combinaciones C(n, k), para recalcular las probabilidades de las loterías.
function comb(n, k) {
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return Math.round(r);
}
const PTA = 166.386; // cambio fijo oficial: 1 € = 166,386 pesetas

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
  'propina-reves': (d) => (d.P * d.N) / 1.1,
  viaje: (d) => d.X - (d.X + d.Y) / 3,
  'viaje-desl': (d) => d.X - (d.X + d.Y) / 3,
  bote: (d) => (d.X * (1 - d.dto / 100)) / d.N,
  'bote-desl': (d) => (d.X * (1 - d.dto / 100)) / d.N,
  cambio: (d) => d.B - d.precios.reduce((s, x) => s + Math.round(x * 100), 0) / 100,
  'cambio-desl': (d) => d.B - d.precios.reduce((s, x) => s + Math.round(x * 100), 0) / 100,
  seis: (d) => (d.a * 6) / d.b,
  'seis-reves': (d) => (d.usado * d.b) / 6,
  cole: (d) => d.T - d.w - d.p,
  'cole-desl': (d) => d.T - d.w - d.p,
  tarjeta: (d) => (d.W * 52 * d.dto) / 100 - d.X,
  'tarjeta-desl': (d) => (d.W * 52 * d.dto) / 100 - d.X,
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
  ticket: (d) => {
    const c = (x) => Math.round(x * 100);
    const debido = d.compra.reduce((s, p) => s + c(p.q * p.u) - (p.promo ? c(p.u) : 0) - (p.dto ? c((p.u * p.dto) / 100) : 0), 0);
    const err = c(d.total) - debido;
    return err === 0 ? 'bien' : err > 0 ? 'mas' : 'menos';
  },
  aparato: (d) => (d.P / 1000) * d.t * d.p,
  estufa: (d) => (d.P / 1000) * d.h * d.d * d.p,
  espera: (d) => ((d.P * 24 * 365) / 1000) * d.p,
  lavadora: (d) => (d.P / 1000) * d.t * d.n * 4 * (d.pp - d.pv),
  moneda: (d) => d.pr / d.tasa,
  grados: (d) => ((d.F - 32) * 5) / 9,
  millas: (d) => d.mi * 1.609344,
  pulgadas: (d) => d.pu * 2.54,
  equipaje: (d) => d.lb * 0.45359237,
  mph: (d) => d.mph * 1.609344,
  'propina-usa': (d) => d.B * 0.2,
  racion: (d) => (d.a * 100) / d.rac,
  raciones: (d) => d.P / d.s,
  yogur: (d) => Math.min(...d.az.map((a, j) => (a * 100) / d.tam[j])),
  semanas: () => comb(49, 6) / 52,
  caras: () => Math.round(Math.log2(comb(49, 6))),
  gordo: () => 100000,
  euromillones: () => (comb(50, 5) * comb(12, 2)) / comb(49, 6),
  gasto: (d) => d.w * 52 * d.Y,
  'pta-eur': (d) => d.P / PTA,
  'eur-pta': (d) => d.E * PTA,
  'pta-compara': (d) => d.E / (d.P / PTA),
};

// Orden fijo de las preguntas de tres franjas (de la más favorable a la menos).
const ORDEN_FRANJAS = {
  masgratis: ['si', 'igual', 'no'],
  cubero: ['sobra', 'justo', 'falta'],
  autobus: ['sobra', 'justo', 'falta'],
  gimnasio: ['cuota', 'igual', 'sueltas'],
  gasolinera: ['ahorro', 'igual', 'pierdo'],
  ticket: ['bien', 'mas', 'menos'],
};

/* ---------- Reglas de cada variante: respuestas claras y que el tanteo lleve a ellas ---------- */

const tickets = { conError: 0, redondos: 0 };
const lejosDe = (x, fronteras, umbral) => fronteras.every((f) => Math.abs(x - f) >= 0.15 * umbral - 1e-9);

const REGLAS = {
  barato: (d) => {
    const e = d.ofertas.map((o) => (o.shown * o.f) / o.s).sort((a, b) => a - b);
    const margen = d.dificultad >= 6 ? 1.03 : 1.045; // los fines de semana, más ajustado
    ok(e[1] / e[0] >= margen - 1e-9, 'barato: el mejor no gana con claridad', d);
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
  gimnasio: (d) => {
    ok(lejosDe(d.v * d.E - d.M, [-3, 3], 3), 'gimnasio: diferencia cerca de 3 €', d);
    ok(d.v * d.E !== d.M, 'gimnasio: empate exacto (sin opción más barata para el medio acierto)', d);
  },
  metro: (d) => {
    const cs = [d.s * d.n, Math.ceil(d.n / 10) * d.b, d.A].sort((a, b) => a - b);
    ok(cs[1] - cs[0] >= (d.dificultad >= 6 ? 1 : 1.5) - 1e-9, 'metro: diferencia poco clara', d);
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
  ticket: (d) => {
    ok(d.lineas.length >= 6 && d.lineas.length <= 9, 'ticket: no tiene 6–9 líneas', d);
    const debido = d.compra.reduce((s, p) => s + p.q * p.u - (p.promo ? p.u : 0) - (p.dto ? Math.round(p.u * p.dto) / 100 : 0), 0);
    const err = d.total - debido;
    if (d.error === 'bien') ok(Math.abs(err) < 0.005, 'ticket: el ticket «bien» tiene error', { ...d, err });
    else {
      ok(Math.abs(err) >= 0.5 - 1e-9, 'ticket: error demasiado pequeño', { ...d, err });
      ok(casi(d.X, Math.abs(err)), 'ticket: la cantidad de las opciones no es el error', { ...d, err });
    }
    const repetida = d.error === 'doble' || d.error === 'promodoble';
    if (repetida) ok(new Set(d.lineas.map((l) => l.n)).size === d.lineas.length - 1, 'ticket: no hay exactamente una línea repetida', d);
    if (d.error === 'promodoble') {
      const n = d.lineas.find((l, k) => d.lineas.findIndex((m) => m.n === l.n) !== k);
      ok(n && n.tipo === 'promo' && err < 0, 'ticket: la oferta repetida no cobra de menos', d);
      const ks = d.lineas.map((l, k) => (l.n === n.n ? k : -1)).filter((k) => k >= 0);
      ok(ks[1] - ks[0] >= 2, 'ticket: la oferta repetida va pegada a la original', d);
    }
    if (!repetida) ok(new Set(d.lineas.map((l) => l.n)).size === d.lineas.length, 'ticket: línea repetida sin querer', d);
    const suma = d.lineas.reduce((s, l) => s + l.imp, 0);
    ok(d.error === 'total' || casi(suma, d.total), 'ticket: el total no es la suma de las líneas', d);
    // Si el total no cuadra, lo que se anuncia es justo la diferencia entre la suma de las líneas y el total.
    if (d.error === 'total') ok(casi(Math.abs(d.total - suma), d.X), 'ticket: el error anunciado no es la diferencia entre las líneas y el total', { ...d, suma });
    if (d.error !== 'bien') {
      tickets.conError++;
      if (Math.round(d.X * 100) % 50 === 0) tickets.redondos++;
    }
  },
  grados: (d) => {
    const exacta = ((d.F - 32) * 5) / 9;
    ok(Math.abs((d.F - 30) / 2 - exacta) <= 3, 'grados: el truco de restar 30 y dividir entre 2 se aleja', d);
  },
  'pta-compara': (d) => {
    const v = d.E / (d.P / PTA);
    ok(Math.abs(v - Math.round(v * 2) / 2) <= 0.15, 'pesetas: la comparación no es clara', { ...d, v });
  },
  cambio: (d) => reglaCambio(d),
  'cambio-desl': (d) => reglaCambio(d),
  cole: (d) => reglaCole(d),
  'cole-desl': (d) => reglaCole(d),
  propina: (d) => reglaCuenta(d, d.T),
  'propina-desl': (d) => reglaCuenta(d, d.T),
  'propina-reves': (d) => reglaCuenta(d, (d.P * d.N) / 1.1),
  'seis-reves': (d) => ok(Number.isInteger(d.usado) && (!d.contable || Number.isInteger(d.a)), 'seis (revés): cantidades raras', d),
  tarjeta: (d) => ok(CORRECTA.tarjeta(d) >= 12, 'tarjeta: no ahorra lo bastante', d),
  viaje: (d) => reglaViaje(d),
  'viaje-desl': (d) => reglaViaje(d),
};

// La vuelta: el tanteo de medio euro lleva a ella (dentro del 4 %).
function reglaCambio(d) {
  const v = CORRECTA.cambio(d);
  const rd = d.precios.reduce((s, x) => s + Math.round(x * 2) / 2, 0);
  ok([20, 50].includes(d.B) && v >= 4, 'cambio: billete o vuelta raros', d);
  ok(Math.abs(d.B - rd - v) <= 0.04 * v + 1e-9, 'cambio: redondear a medio euro se aleja de la vuelta', d);
}
// El colegio: se sale después de «ahora» y la resta cruza la hora en punto.
function reglaCole(d) {
  const sal = d.T - d.w - d.p;
  ok(sal >= d.ahora + 5, 'cole: hay que salir antes de «ahora»', d);
  ok(Math.floor(sal / 60) < Math.floor(d.T / 60), 'cole: la resta no cruza la hora en punto', d);
}
// Cuentas de bar con pinta real: a la decena de céntimo y entre 8 y 25 € por cabeza.
function reglaCuenta(d, T) {
  ok(casi(T * 10, Math.round(T * 10), 1e-6), 'escote: la cuenta no va a la decena de céntimo', { ...d, T });
  ok(T / d.N >= 8 - 1e-9 && T / d.N <= 25 + 1e-9, 'escote: la cuenta por cabeza no es realista', { ...d, T });
}
// El viaje: el hotel cuesta más que la gasolina y los dos que pagaron ponen más de su parte,
// así que nadie debe nada a quien pagó la gasolina salvo el que no puso nada.
function reglaViaje(d) {
  const S = (d.X + d.Y) / 3;
  ok(S >= 60 - 1e-9 && S <= 110 + 1e-9 && d.X > d.Y, 'viaje: importes poco realistas', d);
  ok(d.X > S && d.Y > S, 'viaje: uno de los que pagaron puso menos de su parte (le debería al otro)', { ...d, S });
  ok(S / (d.X - S) >= 1.2 - 1e-9, 'viaje: darle su parte casi coincide con la buena', d);
}

/* ---------- Comprobaciones comunes ---------- */

function textosLimpios(partes, tipo, ctx) {
  const todo = partes.join(' | ');
  ok(!MALO.test(todo), `${tipo}: texto con NaN/undefined/null`, { ...ctx, todo: todo.match(/.{0,40}(NaN|undefined|null|Infinity|\[object).{0,40}/)?.[0] });
  // Los puntos de miles («13.983.816», «2.000 W») sí valen; un punto decimal, no.
  const t = texto(todo)
    .replace(/\d\.\d+ ?ud\./g, '')
    .replace(/\b\d{1,3}(?:\.\d{3})+(?![\d.]*\d)/g, (m) => m.replace(/\./g, ''));
  ok(!/\d\.\d/.test(t), `${tipo}: número con punto decimal`, { ...ctx, t: t.match(/.{0,30}\d\.\d.{0,30}/)?.[0] });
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
  // En euros, el rango va de más o menos el 40 % al 160 % de la respuesta: nunca desde 0 €.
  if (d.tipo === 'eur') ok(d.min > 0 && d.min >= 0.25 * d.valor - d.paso && d.max <= 1.85 * d.valor + d.paso && d.min <= 0.8 * d.valor && d.max >= 1.2 * d.valor, `${tipo}: el rango del deslizador no va del 40 % al 160 %`, { ...ctx, d });
  // Pasos cómodos: entre 10 y 60 marcas.
  const marcas = (d.max - d.min) / d.paso;
  ok(marcas >= 10 && marcas <= 160 && [0.1, 0.2, 0.5, 1, 2, 5, 10, 15].includes(d.paso), `${tipo}: pasos del deslizador incómodos`, { ...ctx, d, marcas });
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

/* ---------- Opciones separadas al menos un 20 % ---------- */

// Dos opciones numéricas nunca están a menos de un 20 % una de otra: la mayor es al menos
// 1,2 veces la menor (el 0 de «Nada…» siempre vale). En las horas se mide sobre el tiempo que
// se calcula (la duración del viaje, lo que se tarda en llegar); en los grados, 6 grados.
const SEP = 1.2;
const porCociente = (a, b) => {
  const [p, q] = [Math.abs(a), Math.abs(b)].sort((x, y) => x - y);
  return p === 0 ? q > 0 : q / p >= SEP - 1e-9;
};
const MEDIDA = {
  tren: (d) => (x) => x - d.dep,
  cole: (d) => (x) => d.T - x,
  'pta-compara': () => (x) => Math.round(x * 2) / 2, // como se ve: «unas 2,5 veces»
};
function comprobarSeparacion(valores, d, v, nombre, ctx) {
  if (!valores.every((x) => typeof x === 'number')) return;
  for (let i = 0; i < valores.length; i++)
    for (let j = i + 1; j < valores.length; j++) {
      const [a, b] = [valores[i], valores[j]];
      const bien = v === 'grados' ? Math.abs(Math.round(a) - Math.round(b)) >= 6 : MEDIDA[v] ? porCociente(MEDIDA[v](d)(a), MEDIDA[v](d)(b)) && (v !== 'pta-compara' || porCociente(a, b)) : porCociente(a, b);
      ok(bien, `${nombre}: dos opciones a menos de un 20 % una de otra`, { ...ctx, a, b, valores });
    }
}

/* ---------- A escote: nadie debe cantidades negativas ---------- */

function comprobarReparto(r, ctx) {
  const d = r.datos;
  const todo = texto([r.lead, r.q, r.exp, ...(r.opts || []), ...(r.pasos || []).flatMap((p) => [p.q, p.exp, ...p.opts])].join(' | '));
  // Un número negativo se escribe «−20,94» (pegado); las restas, «167,14 € − 73,10 €».
  ok(!/[−-]\d/.test(todo), 'escote: una cantidad negativa en los textos', { ...ctx, t: todo.match(/.{0,40}[−-]\d.{0,20}/)?.[0] });
  if (!d.variante.startsWith('viaje')) return;
  // Recalculado aparte: la parte de cada uno, lo que se le debe a cada uno y lo que pone el tercero.
  const total = d.X + d.Y;
  const parte = total / 3;
  const aA = d.X - parte;
  const aL = d.Y - parte;
  ok(aA > 0 && aL > 0 && parte > 0, 'escote (viaje): una cantidad «a recibir» negativa', { ...d, aA, aL });
  ok(casi(aA + aL, parte), 'escote (viaje): lo que pone el tercero no es lo que reciben los otros dos', { ...d, aA, aL, parte });
  const buena = r.deslizador ? r.deslizador.valor : r.valores[r.ok];
  ok(casi(buena, aA), 'escote (viaje): la respuesta no es lo que se le debe a quien pagó el hotel', { ...d, buena, aA });
  ok(r.exp.includes(eur(aL)) && r.exp.includes(eur(aA)), 'escote (viaje): la explicación no da lo que se le debe a cada uno', { ...ctx, exp: r.exp });
}

const OPCIONES_CON_NOMBRE = new Set(['barato', 'yogur', 'metro']);
const SIN_RANGO = new Set(['grados', 'tren', 'autobus', 'cole', 'barato', 'yogur', 'metro', 'semanas', 'caras', 'gordo', 'euromillones', 'gasto']);

/* ---------- Comprobación de una ronda ---------- */

function comprobar(r, tipo, semilla) {
  const v = r.datos && r.datos.variante;
  const ctx = { tipo, semilla, variante: v };
  for (const campo of ['lead', 'q', 'exp', 'truco']) {
    ok(typeof r[campo] === 'string' && r[campo].length > 0, `${tipo}: falta «${campo}»`, ctx);
  }
  // Sin motivo solo cuando se juega el mínimo porque no llegaba (el motivo ya no sería verdad).
  ok(typeof r.motivo === 'string' && (r.motivo.length > 0 || r.stake === EN_JUEGO.min), `${tipo}: falta «motivo»`, { ...ctx, stake: r.stake });
  textosLimpios([r.lead, r.extra || '', r.antes || '', r.q, r.exp, r.truco, r.motivo, ...(r.opts || [])], tipo, ctx);
  // Textos que despistaban.
  ok(!/€\/kWh/.test(r.lead), `${tipo}: «el kWh está a 0,22 €/kWh» repite la unidad`, { ...ctx, lead: r.lead });
  ok(!/quita el descuento/.test(r.truco), `${tipo}: el truco dice «quita el descuento»`, ctx);
  if (v === 'reduflacion') {
    const nombre = { 3: 'un tercio', 4: 'una cuarta parte', 5: 'una quinta parte' };
    const d = r.datos;
    ok(r.truco.includes(`quitar ${nombre[Math.round(d.Gb / (d.Gb - d.Ga))]}`) && r.truco.includes(`encarece ${nombre[Math.round(d.Ga / (d.Gb - d.Ga))]}`), 'reduflación: el truco no encaja con los números del caso', { ...ctx, d, truco: r.truco });
    ok(casi(d.Gb / d.Ga - 1, 1 / Math.round(d.Ga / (d.Gb - d.Ga)), 1e-9), 'reduflación: la subida no es una fracción sencilla', d);
  }
  ok(r.etiquetas === undefined || typeof r.etiquetas === 'object', `${tipo}: etiquetas mal formadas`, ctx);
  // Incisos con sus dos comas: «El router, que no se apaga nunca, gasta…».
  ok(!/\bUnas \S+ cuesta\b|\bUna [^.]* cuestan\b/.test(texto(r.lead)), `${tipo}: «Unas zapatillas cuesta»`, { ...ctx, lead: texto(r.lead) });
  ok(!/(^|\. )[A-ZÁÉÍÓÚ][^,.]*, que [^,.:;]*\b(gasta|cuesta|lleva|trae|sale)\b/.test(texto(r.lead)), `${tipo}: inciso sin cerrar con coma`, { ...ctx, lead: texto(r.lead) });
  if (tipo === 'escote') comprobarReparto(r, ctx);
  if (v === 'ticket') {
    // La introducción solo explica lo que sale en el ticket.
    const lineas = r.datos.lineas.map((l) => l.n).join(' | ');
    ok(/«3 ×»/.test(r.lead) === / × /.test(lineas), 'ticket: la introducción habla de «3 ×» sin que lo haya (o al revés)', { ...ctx, lead: r.lead, lineas });
    const ofertas = r.datos.compra.some((p) => p.promo || p.dto);
    ok(/línea aparte/.test(r.lead) === ofertas, 'ticket: la introducción habla de ofertas sin que las haya (o al revés)', { ...ctx, lead: r.lead, lineas });
  }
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
    if (!ORDEN_FRANJAS[v] && !OPCIONES_CON_NOMBRE.has(v)) comprobarSeparacion(r.valores, r.datos, v, `${tipo}/${v}`, ctx);
    if (ORDEN_FRANJAS[v]) {
      ok(JSON.stringify(r.valores) === JSON.stringify(ORDEN_FRANJAS[v]), `${tipo}/${v}: franjas desordenadas`, { ...ctx, valores: r.valores });
      ok(r.opts.length === 3, `${tipo}/${v}: una pregunta de franjas no tiene 3 opciones`, ctx);
    }
    ok(!r.valores.some((x) => typeof x === 'boolean'), `${tipo}/${v}: quedan preguntas de Sí/No`, { ...ctx, textos });
    // Sin trampas absurdas: entre la mitad y el triple de la buena (salvo «Nada…», los grados,
    // las horas y las loterías, donde los órdenes de magnitud son justo la lección).
    if (!ORDEN_FRANJAS[v] && !SIN_RANGO.has(v) && r.valores.every((x) => typeof x === 'number')) {
      for (const x of r.valores) if (x !== 0) ok(x >= buena / 2 - 1e-9 && x <= buena * 3 + 1e-9, `${tipo}/${v}: trampa absurda (fuera de la mitad al triple)`, { ...ctx, x, buena, textos });
    }
    // Medio acierto: solo cuando la buena es «Da casi igual», y en la opción que de verdad sale mejor.
    if (r.medio !== undefined && r.medio >= 0) {
      ok(r.valores[r.ok] === 'igual' && r.medio !== r.ok && r.valores[r.medio] !== 'igual', `${tipo}/${v}: medio acierto mal puesto`, { ...ctx, medio: r.medio, valores: r.valores });
      const mejor = v === 'gimnasio' ? (r.datos.v * r.datos.E > r.datos.M ? 'cuota' : 'sueltas') : v === 'masgratis' ? (r.datos.P2 / 1.2 < r.datos.P ? 'si' : 'no') : null;
      ok(r.valores[r.medio] === mejor, `${tipo}/${v}: el medio acierto no es la opción que sale mejor`, { ...ctx, medio: r.valores[r.medio], mejor });
    } else if (v === 'gimnasio' || v === 'masgratis') {
      ok(r.valores[r.ok] !== 'igual', `${tipo}/${v}: «casi igual» sin medio acierto`, ctx);
    }
    if (v === 'gimnasio') ok(r.q === '¿Qué te conviene?', 'gimnasio: con «casi igual», la pregunta no puede ser «¿qué sale más barato?»', ctx);
    if (v === 'gasolinera') ok(!r.opts.includes('No, pierdo dinero'), 'gasolinera: «pierdo dinero» también es verdad dentro de «casi igual»', ctx);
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
      // Sin grupo (partida libre) y con los grupos de los días pares e impares; de vez en cuando, al revés.
      const grupo = [null, 0, 1][k % 3];
      const reves = k % 5 === 0;
      let r;
      try {
        r = gen(rngDe(semilla), { formato, grupo, reves });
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

for (let variante = 0; variante < 3; variante++) {
  for (let k = 0; k < POR_TIPO; k++) {
    const semilla = `test-pesetas-${variante}-${k}`;
    try {
      comprobar(gPesetas(rngDe(semilla), { variante }), 'pesetas', semilla);
    } catch (e) {
      falla(`pesetas: error al generar: ${e.message}`, { semilla });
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

/* ---------- Dificultad (1 = lunes … 7 = domingo) ---------- */

const POR_DIF = Math.max(50, Math.round(POR_TIPO / 10));
const errores = { facil: new Set(), dificil: {} };
for (let dificultad = 1; dificultad <= 7; dificultad++) {
  for (const [id, , gen] of TYPES) {
    const formatos = CON_DESLIZADOR.includes(id) ? ['opciones', 'deslizador'] : ['opciones'];
    for (const formato of formatos) {
      for (let k = 0; k < POR_DIF; k++) {
        const semilla = `dif-${dificultad}-${id}-${formato}-${k}`;
        let r;
        try {
          r = gen(rngDe(semilla), { formato, dificultad });
        } catch (e) {
          falla(`${id} (dificultad ${dificultad}): error al generar: ${e.message}`, { semilla });
          continue;
        }
        comprobar(r, id, semilla);
        const d = r.datos;
        if (d.variante === 'barato' && dificultad <= 2) ok(d.ofertas.filter((o) => o.f !== 1).length === 1, 'barato fácil: más de una promoción', d);
        if ((d.variante === 'cubero' || d.variante === 'cubero-suma') && dificultad <= 2)
          ok(d.precios.every((x) => Math.round(x * 100) % 50 === 0), 'cubero fácil: precios no redondos', d);
        if (d.variante === 'encadenados' && dificultad <= 2) ok(d.O % 10 === 0, 'chollo fácil: precio no redondo', d);
        if (d.variante === 'propina' && dificultad <= 2) ok(d.T % 5 === 0, 'propina fácil: cuenta no redonda', d);
        const facil = dificultad <= 2;
        const dificil = dificultad >= 6;
        if (d.variante === 'seis') ok(facil ? [2, 3].includes(d.b) : dificil ? [4, 8].includes(d.b) : true, 'seis: receta fuera de su nivel', d);
        if (d.variante === 'viaje' && facil) ok(d.X % 5 === 0 && d.Y % 5 === 0, 'viaje fácil: importes no redondos', d);
        if (d.variante === 'viaje' && dificil) ok(!Number.isInteger(d.X) || !Number.isInteger(d.Y), 'viaje difícil: sin céntimos', d);
        if ((d.variante === 'tren' || d.variante === 'tren-desl') && facil) ok(d.M === 45 && d.H <= 2, 'tren fácil: duración rara', d);
        if (d.variante === 'metro' && facil) ok(d.A % 5 === 0 && (d.n % 10 === 0 || d.n <= 5), 'metro fácil: números raros', d);
        if ((d.variante === 'plazos' || d.variante === 'plazos-desl') && facil) ok(d.C % 50 === 0 && d.n <= 6, 'plazos fácil: números raros', d);
        if ((d.variante === 'plazos' || d.variante === 'plazos-desl') && dificil) ok(d.n >= 12, 'plazos difícil: pocos plazos', d);
        if (d.variante === 'subebaja' && facil) ok(d.X % 10 === 0 && [20, 50].includes(d.a), 'subebaja fácil: números raros', d);
        if ((d.variante === 'reduflacion' || d.variante === 'masgratis') && facil) ok(Number.isInteger(d.P), 'chollo fácil: precio con céntimos', d);
        if (d.variante === 'lavadora' && facil) ok(d.pp === 0.2 && d.pv === 0.1 && d.P === 2000, 'lavadora fácil: números raros', d);
        if (d.variante === 'grados' && facil) ok(d.F % 10 === 0, 'grados fácil: no es una decena', d);
        if (d.variante === 'moneda' && facil) ok(Number.isInteger(d.pr), 'moneda fácil: precio con decimales', d);
        if (d.variante === 'racion') ok(facil ? 100 % d.rac === 0 : dificil ? 100 % d.rac !== 0 : true, 'ración fuera de su nivel', d);
        if (d.variante === 'yogur' && facil) ok(d.az.every(Number.isInteger), 'yogur fácil: azúcar con decimales', d);
        if (d.variante === 'pta-eur') ok(facil ? d.P % 100 === 0 : dificil ? d.P % 100 !== 0 : true, 'pesetas fuera de su nivel', d);
        if (d.variante === 'eur-pta' && facil) ok([6, 12, 30, 60].includes(d.E), 'euros a pesetas fácil: importe raro', d);
        if (d.variante === 'caras' && facil) falla('apuestas fácil: sale la de las caras', d);
        if (d.variante === 'gordo' && dificil) falla('apuestas difícil: sale la del Gordo', d);
        if (dificultad === 7) ok(d.dificultad === 7, 'la variante no recibe la dificultad', d);
        if (d.variante === 'ticket') {
          if (dificultad <= 2) errores.facil.add(d.error);
          else if (dificultad >= 6) errores.dificil[d.error] = (errores.dificil[d.error] || 0) + 1;
        }
      }
    }
  }
}
ok([...errores.facil].every((e) => ['bien', 'doble', '3x2', 'promodoble'].includes(e)), 'ticket fácil: con errores difíciles', [...errores.facil]);
ok((errores.dificil.bien || 0) < (errores.dificil.descuento || 0) + (errores.dificil.total || 0), 'ticket difícil: no tiene más trampas', errores.dificil);
ok(dificultadDelDia(numeroDeDia(new Date(2026, 11, 7))) === 1 && dificultadDelDia(numeroDeDia(new Date(2026, 11, 6))) === 7 && dificultadDelDia(numeroDeDia(new Date(2026, 11, 12))) === 6, 'dificultad: lunes 1, sábado 6, domingo 7');
// El ticket: las tres respuestas salen a menudo cualquier día; «de menos» también los fáciles.
for (let dificultad = 1; dificultad <= 7; dificultad++) {
  const c = { bien: 0, mas: 0, menos: 0 };
  const N = 1500;
  for (let k = 0; k < N; k++) c[ORDEN_FRANJAS.ticket[gTicket(rngDe(`reparto-${dificultad}-${k}`), { dificultad }).ok]]++;
  const minimo = { bien: dificultad >= 6 ? 0.13 : 0.27, mas: 0.27, menos: 0.27 };
  for (const k of ORDEN_FRANJAS.ticket) ok(c[k] / N >= minimo[k], `ticket (dificultad ${dificultad}): «${k}» sale poco`, c);
}
/* ---------- Que no se pueda acertar sin hacer la cuenta ---------- */

// En las preguntas con números, la buena no es siempre la menor, la del medio o la mayor.
// (En «El más barato» y en el yogur las opciones son nombres: el valor no se ve.)
// Los deslizadores ponen la respuesta a los dos lados, y en el metro gana cada opción a menudo.
const reparto = {};
for (const [id, , gen] of [...TYPES, ['pesetas', '', gPesetas]]) {
  const formatos = CON_DESLIZADOR.includes(id) ? ['opciones', 'deslizador'] : ['opciones'];
  for (const formato of formatos) {
    for (let k = 0; k < 2100; k++) {
      const r = gen(rngDe(`trampas-${id}-${formato}-${k}`), { formato, dificultad: 1 + (k % 7) });
      const v = r.datos.variante;
      const e = (reparto[v] ??= { n: 0, min: 0, medio: 0, max: 0, izq: 0, metro: {} });
      e.n++;
      if (r.deslizador) {
        const d = r.deslizador;
        if (d.valor < (d.min + d.max) / 2) e.izq++;
      } else if (v === 'metro') e.metro[r.valores[r.ok]] = (e.metro[r.valores[r.ok]] || 0) + 1;
      else if (!ORDEN_FRANJAS[v] && !OPCIONES_CON_NOMBRE.has(v) && r.valores.every((x) => typeof x === 'number')) {
        const s = [...r.valores].sort((a, b) => a - b);
        const x = r.valores[r.ok];
        e[x === s[0] ? 'min' : x === s[s.length - 1] ? 'max' : 'medio']++;
      }
    }
  }
}
for (const [v, e] of Object.entries(reparto)) {
  const con = e.min + e.medio + e.max;
  if (con) for (const k of ['min', 'medio', 'max']) ok(e[k] / con <= 0.6, `${v}: la buena es casi siempre la ${{ min: 'menor', medio: 'del medio', max: 'mayor' }[k]}`, e);
  if (v.endsWith('-desl') || v === 'cubero-suma') ok(e.izq / e.n >= 0.35 && e.izq / e.n <= 0.65, `${v}: la respuesta del deslizador cae casi siempre del mismo lado`, e);
  if (v === 'metro') for (const c of ['sencillo', 'bono', 'abono']) ok((e.metro[c] || 0) / e.n >= 0.25, `metro: «${c}» conviene pocas veces`, e.metro);
}

ok(LEMA_DIA[0] === 'Domingo: con trampa' && LEMA_DIA.length === 7, 'lema del domingo');

/* ---------- Cuaderno de trucos ---------- */

const idsTruco = new Set(TRUCOS.map((t) => t.id));
ok(idsTruco.size === TRUCOS.length, 'cuaderno: ids repetidos');
const trucosVistos = new Set();
for (let dia = D0_T; dia < D0_T + 200; dia++) {
  for (const r of [...crearRondas({ diaria: true, dia }), ...crearRondas({ diaria: false, semilla: 'cuaderno-' + dia })]) {
    const t = trucoDe(r);
    ok(idsTruco.has(t), 'cuaderno: truco sin entrada en el catálogo', { t, v: r.datos.variante });
    const ficha = TRUCOS.find((x) => x.id === t);
    if (ficha) ok(ficha.tipo === r.tipo, 'cuaderno: el truco está en otro tipo', { t, tipo: r.tipo });
    trucosVistos.add(t);
  }
}
for (const t of TRUCOS) ok(trucosVistos.has(t.id), `cuaderno: el truco «${t.id}» no sale nunca`);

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

// «Un día cualquiera»: de la mañana a la noche, cada situación en su franja,
// y en las de horas, «ahora» o la salida del tren cuadran con la línea de tiempo.
function comprobarDia(rondas, ctx) {
  rondas.forEach((r, k) => {
    const [desde, hasta, frase] = MOMENTOS[r.tipo] || [];
    ok(r.hora >= desde && r.hora < hasta && r.hora % 5 === 0, 'día: hora fuera de su franja', { ...ctx, id: r.id, hora: r.hora });
    const base = String(r.datos.variante).replace(/-(desl|reves)$/, '');
    const cerrado = ctx.dia != null && cierranTiendas(ctx.dia);
    ok(r.momento === ((cerrado && MOMENTO_CERRADO[base]) || MOMENTO_VARIANTE[base] || frase), 'día: falta la frase del momento', { ...ctx, id: r.id, momento: r.momento });
    // Domingos y fiestas: ni súper ni compras en una tienda normal (sí la de 24 horas o internet).
    if (cerrado) ok(!TIENDA_ABIERTA.test(texto(`${r.momento} | ${r.lead} | ${r.extra || ''}`)), 'día: el súper o una tienda abiertos en domingo o fiesta', { ...ctx, id: r.id, t: texto(`${r.momento} | ${r.lead} | ${r.extra || ''}`).slice(0, 200) });
    else if (EN_TIENDA.has(base)) ok(r.etiquetas.dias === 'comercio', 'día: una tienda sin la etiqueta de días de comercio', { ...ctx, id: r.id });
    // El rótulo describe lo que pasa: de noche no se está en una tienda, ni de viaje si estás en el sofá.
    if (EN_TIENDA.has(base)) ok(r.hora >= HORARIO_COMERCIAL[0] && r.hora <= HORARIO_COMERCIAL[1] && r.etiquetas.horario, 'día: una tienda fuera del horario comercial', { ...ctx, id: r.id, hora: r.hora });
    if (r.hora >= 21 * 60) ok(!/[Ee]n la tienda|[Ee]n caja|[Ee]n el estante/.test(r.lead), 'día: de noche, en una tienda', { ...ctx, id: r.id, lead: r.lead });
    if (r.tipo === 'viajar') ok(!/Estás en|Conduces|Vas en coche|En el aeropuerto|En una tienda|^Cena en/.test(texto(r.lead)), 'día: «En el sofá…» y la situación pasa ya de viaje', { ...ctx, lead: r.lead });
    if (base === 'viaje') ok(/cuentas del viaje/.test(r.momento), 'día: las cuentas del viaje con el rótulo de otra cosa', { ...ctx, momento: r.momento });
    if (k) ok(rondas[k - 1].hora <= r.hora, 'día: no va de la mañana a la noche', { ...ctx, horas: rondas.map((x) => x.hora) });
    const v = r.datos.variante;
    if (v === 'autobus') ok(r.datos.now === r.hora, 'día: el autobús no va a la hora de la línea de tiempo', { ...ctx, now: r.datos.now, hora: r.hora });
    if (v === 'tren' || v === 'tren-desl') ok(r.datos.dep >= r.hora && r.datos.dep < r.hora + 60, 'día: el tren no sale poco después de la hora de la línea de tiempo', { ...ctx, dep: r.datos.dep, hora: r.hora });
    if (v === 'cole' || v === 'cole-desl') ok(r.datos.ahora === r.hora, 'día: el colegio no va a la hora de la línea de tiempo', { ...ctx, ahora: r.datos.ahora, hora: r.hora });
    ok(!/lo mínimo|en realidad/.test(r.motivo), 'día: lo que hay en juego enseña cuentas internas', { ...ctx, motivo: r.motivo });
  });
  comprobarCoherencia(rondas, ctx);
}

// Días con colegio, calculados aquí aparte (sin el código del juego): de lunes a viernes, sin las
// fiestas nacionales de fecha fija ni el Viernes Santo, y fuera de las vacaciones típicas (del 23 de
// diciembre al 7 de enero, del viernes de Dolores al lunes de Pascua y del 24 de junio al 7 de septiembre).
const PASCUA = { 2025: [4, 20], 2026: [4, 5], 2027: [3, 28], 2028: [4, 16], 2029: [4, 1], 2030: [4, 21] };
function hayCole(dia) {
  const f = new Date(dia * 864e5);
  const [y, m, d, w] = [f.getUTCFullYear(), f.getUTCMonth() + 1, f.getUTCDate(), f.getUTCDay()];
  if (w === 0 || w === 6) return false;
  const md = m * 100 + d;
  if ([101, 106, 501, 815, 1012, 1101, 1206, 1208, 1225].includes(md)) return false;
  if (md >= 1223 || md <= 107 || (md >= 624 && md <= 907)) return false;
  const [pm, pd] = PASCUA[y];
  const p = Date.UTC(y, pm - 1, pd) / 864e5;
  return !(dia >= p - 9 && dia <= p + 1);
}
const colegio = { lectivos: 0, otros: 0, destinos: {} };
// Días que cierran las tiendas, también aparte: domingos, fiestas nacionales de fecha fija y Viernes Santo.
function cierranTiendas(dia) {
  const f = new Date(dia * 864e5);
  const [y, m, d, w] = [f.getUTCFullYear(), f.getUTCMonth() + 1, f.getUTCDate(), f.getUTCDay()];
  if (w === 0 || [101, 106, 501, 815, 1012, 1101, 1206, 1208, 1225].includes(m * 100 + d)) return true;
  const [pm, pd] = PASCUA[y];
  return dia === Date.UTC(y, pm - 1, pd) / 864e5 - 2;
}
// Lo que no puede salir con las tiendas cerradas (la tarjeta del súper se mira en el folleto, en casa).
const TIENDA_ABIERTA = /En el súper|Al salir del súper|Vas al súper|nevera del súper|SUPERMERCADO|SÚPER DEL BARRIO|AUTOSERVICIO|ALIMENTACIÓN|extra en caja|de compras|haciendo recados/;
const cerrados = { dias: 0, tiendas: 0 };

// Coherencia del día, comprobada con las etiquetas y, aparte, a mano con los datos de cada situación.
const coherencia = { viajas: 0, recoges: 0, reves: { truco: 0, resultado: 0 }, partidas: 0, conReves: 0 };
function comprobarCoherencia(rondas, ctx) {
  const pr = problemasDelDia(rondas, ctx.dia != null ? calendario(ctx.dia) : null);
  if (ctx.dia != null) {
    // Nada de colegio (ni de trabajo) en sábado, domingo, fiestas o vacaciones.
    const cole = hayCole(ctx.dia);
    for (const r of rondas) {
      const t = texto(r.lead + ' ' + (r.extra || ''));
      if (/colegio|oficina|trabajo/i.test(t)) ok(cole, 'día: colegio o trabajo en un día sin clase', { ...ctx, id: r.id, lead: t });
      if (r.datos.destino) {
        colegio[cole ? 'lectivos' : 'otros']++;
        colegio.destinos[r.datos.destino] = (colegio.destinos[r.datos.destino] || 0) + 1;
      }
    }
  }
  ok(pr.length === 0, 'día: situaciones que se contradicen', { ...ctx, pr });
  // Una sola cena: si se cocina «antes de cenar», no hay cena fuera.
  const cenas = rondas.filter((r) => r.tipo === 'seis' || (r.datos.variante.startsWith('propina') && r.datos.clave === 'cena'));
  ok(cenas.length <= 1, 'día: dos cenas', { ...ctx, cenas: cenas.map((r) => r.id) });
  // El mismo producto no se repite (tampoco a ojo: «café» solo en una situación).
  const productos = rondas.flatMap((r) => (r.etiquetas && r.etiquetas.productos) || []);
  ok(new Set(productos).size === productos.length, 'día: producto repetido', { ...ctx, productos });
  const conCafe = rondas.filter((r) => /\bcaf[eé]\b/i.test(texto(r.lead + ' ' + (r.extra || ''))));
  ok(conCafe.length <= 1, 'día: el café sale dos veces', { ...ctx, ids: conCafe.map((r) => r.id) });
  // El tren: si viajas tú, nada más pasa hasta que llegas; si recoges a alguien, nada mientras estás en la estación.
  for (const r of rondas) {
    const d = r.datos;
    if (d.variante !== 'tren' && d.variante !== 'tren-desl') continue;
    const arr = d.dep + d.H * 60 + d.M;
    const [a, b] = d.modo === 'viajas' ? [r.hora, arr + 15] : [arr - 15, arr + 30];
    coherencia[d.modo]++;
    ok(!rondas.some((o) => o !== r && o.hora >= a && o.hora <= b), `día: el tren (${d.modo}) choca con otra situación`, { ...ctx, a, b, horas: rondas.map((o) => o.hora) });
  }
  coherencia.partidas++;
  const rv = rondas.filter((r) => r.antes || /-reves$/.test(r.datos.variante));
  ok(rv.length <= 1, 'día: más de una pregunta del revés', ctx);
  if (rv.length) coherencia.conReves++;
  for (const r of rv) coherencia.reves[r.antes ? 'truco' : 'resultado']++;
}

// Un año entero de partidas del día (y unos cuantos días más).
const D0 = numeroDeDia(new Date(2026, 0, 1));
const fuera = Object.fromEntries(TYPES.map((t) => [t[0], 0]));
let peorDescanso = 0;
for (let dia = D0 - 30; dia < D0 + 400; dia++) {
  const a = crearRondas({ diaria: true, dia });
  const ids = a.map((r) => r.id);
  const normales = a.filter((r) => r.tipo !== 'pesetas').map((r) => r.tipo);
  ok(a.length === 8, 'partida: no tiene 8 situaciones', { dia });
  ok(new Set(ids).size === 8, 'partida: ids repetidos', { dia, ids });
  ok(new Set(normales).size === normales.length, 'partida: un tipo se repite', { dia, ids });
  ok(JSON.stringify(a) === JSON.stringify(crearRondas({ diaria: true, dia })), 'partida del día: no es la misma para todos', { dia });
  ok(JSON.stringify(tiposDelDia(dia).slice().sort()) === JSON.stringify(ids.slice().sort()), 'partida del día: tiposDelDia no coincide', { dia });
  comprobarDia(a, { dia });
  for (const r of a) comprobar(r, r.tipo, 'dia-' + dia); // con la hora del día puesta
  ok(a.filter((r) => r.deslizador).length === 2, 'partida: no tiene 2 deslizadores', { dia, ids });
  for (const r of a) {
    ok(r.stake >= EN_JUEGO.min && r.stake <= EN_JUEGO.max, 'partida: lo que hay en juego se sale del tramo', { dia, id: r.id, stake: r.stake });
    textosLimpios([r.motivo], r.tipo, { dia, id: r.id });
  }
  const pesetas = a.filter((r) => r.tipo === 'pesetas');
  if (esDiaDePesetas(dia)) {
    ok(pesetas.length >= 2 && pesetas.length <= 3, 'Día de pesetas: no tiene 2 o 3 situaciones con pesetas', { dia, ids });
    ok(new Set(pesetas.map((r) => r.datos.variante)).size === pesetas.length, 'Día de pesetas: variantes repetidas', { dia });
  } else ok(pesetas.length === 0, 'pesetas fuera del primer domingo', { dia, ids });
  // Rotación justa: ningún tipo se queda fuera más de 2 días seguidos.
  for (const id of Object.keys(fuera)) {
    fuera[id] = ids.includes(id) ? 0 : fuera[id] + 1;
    peorDescanso = Math.max(peorDescanso, fuera[id]);
    ok(fuera[id] <= 2, 'rotación: un tipo lleva más de 2 días fuera', { dia, id, dias: fuera[id] });
  }
}
ok(new Set(RUEDA).size === TYPES.length && RUEDA.every((id) => TYPES.some((t) => t[0] === id)), 'rotación: la rueda no tiene todos los tipos una vez');

// Variedad: una misma variante no se repite en días seguidos (un año de fechas, y algo más).
let anterior = null;
const clavesVistas = {};
for (let dia = D0 - 30; dia < D0 + 400; dia++) {
  const hoy = Object.fromEntries(crearRondas({ diaria: true, dia }).filter((r) => r.tipo !== 'pesetas').map((r) => [r.tipo, claveDe(r)]));
  for (const [tipo, clave] of Object.entries(hoy)) {
    ok(Boolean(clave), 'variedad: ronda sin clave de variante', { dia, tipo });
    if (anterior && anterior[tipo] !== undefined) ok(anterior[tipo] !== clave, 'variedad: la misma variante dos días seguidos', { dia, tipo, clave });
    (clavesVistas[tipo] ??= new Set()).add(clave);
  }
  anterior = hoy;
}
for (const [tipo, claves] of Object.entries(clavesVistas)) ok(claves.size >= 2, `variedad: «${tipo}» tiene una sola variante`, [...claves]);
console.log(`Variantes por tipo en un año: ${Object.entries(clavesVistas).map(([t, c]) => `${t} ${c.size}`).join(', ')}.`);
console.log(`Rotación: como mucho ${peorDescanso} días seguidos fuera.`);

// Día de pesetas: el primer domingo de cada mes, comprobado a mano con el calendario local.
for (let y = 2024; y <= 2040; y++) {
  for (let m = 0; m < 12; m++) {
    const diasMes = new Date(y, m + 1, 0).getDate();
    let primero = null;
    for (let d = 1; d <= diasMes; d++) {
      const f = new Date(y, m, d, 12);
      const n = numeroDeDia(f);
      ok(diaDeLaSemana(n) === f.getDay(), 'diaDeLaSemana no coincide con el calendario', { y, m, d });
      if (f.getDay() === 0 && primero === null) primero = d;
      ok(esDiaDePesetas(n) === (d === primero), 'Día de pesetas mal detectado', { y, m: m + 1, d, primero });
    }
  }
}
ok(esDiaDePesetas(numeroDeDia(new Date(2026, 11, 6))) && !esDiaDePesetas(numeroDeDia(new Date(2026, 11, 13))), 'Día de pesetas: diciembre de 2026');
ok(esDiaDePesetas(numeroDeDia(new Date(2027, 7, 1))) && !esDiaDePesetas(numeroDeDia(new Date(2027, 7, 8))), 'Día de pesetas: 1 de agosto de 2027 (domingo y día 1)');
// La fecha de prueba de #fecha-2027-01-03: primer domingo de enero, con 2 o 3 situaciones en pesetas.
{
  const dia = numeroDeDia(new Date(2027, 0, 3));
  const r = crearRondas({ diaria: true, dia });
  const pta = r.filter((x) => x.tipo === 'pesetas');
  ok(esDiaDePesetas(dia) && pta.length >= 2 && pta.length <= 3 && r.length === 8, 'Día de pesetas del 3 de enero de 2027', r.map((x) => x.id));
}

const ordenes = new Set();
for (let k = 0; k < 300; k++) {
  const r = crearRondas({ diaria: false, semilla: 'libre-' + k });
  ok(r.length === 8 && new Set(r.map((x) => x.id)).size === 8, 'partida libre: tipos repetidos', { k });
  ok(r.filter((x) => x.deslizador).length === 2, 'partida libre: no tiene 2 deslizadores', { k });
  ok(!r.some((x) => x.tipo === 'pesetas'), 'partida libre: con pesetas', { k });
  comprobarDia(r, { k });
  ordenes.add(r.map((x) => x.id).join(','));
  const ref = TYPES[k % TYPES.length][0];
  const rr = crearRondas({ diaria: false, semilla: 'libre-ref-' + k, refuerzo: ref });
  ok(rr.length === 8 && new Set(rr.map((x) => x.id)).size === 8, 'partida libre con refuerzo: ids repetidos', { k, ref });
  ok(rr.filter((x) => x.tipo === ref).length === 2, 'partida libre con refuerzo: no hay 2 del tipo flojo', { k, ref, ids: rr.map((x) => x.id) });
  ok(new Set(rr.map((x) => x.tipo)).size === 7, 'partida libre con refuerzo: se repite otro tipo', { k, ref });
  ok(rr.filter((x) => x.deslizador).length === 2, 'partida libre con refuerzo: no tiene 2 deslizadores', { k, ref });
  ok(JSON.stringify(tiposLibres('libre-ref-' + k + '-orden'.slice(0, 0), ref)) === JSON.stringify(tiposLibres('libre-ref-' + k, ref)), 'partida libre: no es determinista', { k });
}
ok(ordenes.size > 250, 'partida libre: se repiten demasiado', { distintos: ordenes.size });

// Más partidas del día, para la coherencia (tres años) y el reparto de la pregunta del revés.
for (let dia = D0 + 400; dia < D0 + 1100; dia++) comprobarDia(crearRondas({ diaria: true, dia }), { dia });
console.log(`Coherencia: ${coherencia.partidas} partidas; tren viajando ${coherencia.viajas}, recogiendo ${coherencia.recoges}; del revés en ${coherencia.conReves} (truco primero ${coherencia.reves.truco}, resultado ${coherencia.reves.resultado}).`);
ok(coherencia.viajas > 0 && coherencia.recoges > 0, 'tren: falta una de las dos maneras', coherencia);
ok(coherencia.conReves / coherencia.partidas >= 0.25 && coherencia.conReves / coherencia.partidas <= 0.5, 'pregunta del revés: sale demasiado o demasiado poco', coherencia);
ok(coherencia.reves.truco > 0 && coherencia.reves.resultado > 0, 'pregunta del revés: falta uno de los dos modos', coherencia.reves);

// Las tiendas, un año entero de fechas: domingos y fiestas, en la tienda de 24 horas o en internet;
// los demás días, en el súper de siempre.
const EN_COMPRAS = [['barato', gBarato], ['chollo', gChollo], ['cubero', gCubero], ['ticket', gTicket], ['etiquetas', gEtiquetas], ['pena', gPena]];
for (let dia = D0; dia < D0 + 366; dia++) {
  const cal = calendario(dia);
  const cerrado = cierranTiendas(dia);
  ok(cal.cierranTiendas === cerrado, 'calendario: día de tiendas cerradas mal calculado', { dia, fecha: new Date(dia * 864e5).toISOString().slice(0, 10), cal });
  if (cerrado) cerrados.dias++;
  for (const [id, gen] of EN_COMPRAS) {
    for (const grupo of [0, 1]) {
      const r = gen(rngDe(`tiendas-${dia}-${id}-${grupo}`), { grupo, calendario: cal, dificultad: 4 });
      const t = texto(`${r.lead} | ${r.extra || ''}`);
      if (cerrado) ok(!TIENDA_ABIERTA.test(t), `${id}: el súper o una tienda abiertos en domingo o fiesta`, { dia, t: t.slice(0, 160) });
      if (cerrado && /24 horas|24 H|internet/.test(t)) cerrados.tiendas++;
      if (!cerrado) ok(!/24 horas|24 H|tienda de internet/.test(t), `${id}: la tienda de 24 horas un día normal`, { dia, t: t.slice(0, 160) });
    }
  }
}
console.log(`Tiendas cerradas: ${cerrados.dias} días al año; ${cerrados.tiendas} situaciones en la tienda de 24 horas o en internet.`);
ok(cerrados.dias >= 52 && cerrados.tiendas > 0, 'tiendas cerradas: no se aplican', cerrados);

// El colegio, un año entero de fechas: solo de lunes a viernes con clase; los demás días, otro sitio.
for (let dia = D0; dia < D0 + 366; dia++) {
  const cal = calendario(dia);
  ok(cal.lectivo === hayCole(dia), 'calendario: día lectivo mal calculado', { dia, fecha: new Date(dia * 864e5).toISOString().slice(0, 10), cal });
  for (const formato of ['opciones', 'deslizador']) {
    const r = gLlego(rngDe(`cole-${dia}-${formato}`), { formato, grupo: 1, calendario: cal });
    const t = texto(r.lead);
    ok(/colegio/.test(t) === hayCole(dia), 'colegio en un día sin clase (o al revés)', { dia, lead: t });
    ok(problemasDelDia([{ ...r, id: 'cole', hora: r.datos.ahora }], cal).length === 0, 'colegio: la etiqueta de días no encaja', { dia });
    if (cal.semana === 6) ok(/sábado/.test(t), 'el sábado, el partido', { dia, lead: t });
  }
}
console.log(`Colegio en las partidas del día: ${colegio.lectivos} en días con clase, ${colegio.otros} en días sin clase (${Object.entries(colegio.destinos).map(([k, v]) => `${k} ${v}`).join(', ')}).`);
ok(colegio.otros > 0 && colegio.destinos.colegio > 0, 'colegio: falta una de las dos clases de día', colegio);

// Ticket con trampa: el error no suele ser un número redondo (múltiplo de 0,50 €).
console.log(`Ticket: ${tickets.redondos} de ${tickets.conError} errores redondos (${Math.round((tickets.redondos / tickets.conError) * 100)} %).`);
ok(tickets.conError > 0 && tickets.redondos / tickets.conError < 0.3, 'ticket: demasiados errores redondos', tickets);

// Lo que hay en juego: si se sube al mínimo, sin motivo (dejaría de ser verdad); si se baja al tope, con lo real.
{
  const bajo = acotarEnJuego({ stake: 0.56, motivo: 'comprando 2 kg' });
  ok(bajo.stake === EN_JUEGO.min && bajo.motivo === '', 'en juego: al subir al mínimo queda el motivo', bajo);
  const alto = acotarEnJuego({ stake: 41.26, motivo: 'de recargo' });
  ok(alto.stake === EN_JUEGO.max && alto.motivo === `de los ${eur(41.26)} de recargo`, 'en juego: al bajar al tope no dice lo real', alto);
  const medio = acotarEnJuego({ stake: 5, motivo: 'por cabeza' });
  ok(medio.stake === 5 && medio.motivo === 'por cabeza', 'en juego: dentro del tramo cambia el motivo', medio);
}

/* ---------- 4. Formato español ---------- */

const NB = '\u00a0';
ok(eur(23.4) === `23,40${NB}€`, 'eur(23.4)', { r: eur(23.4) });
ok(eur(0.1 + 0.2) === `0,30${NB}€`, 'eur(0.1+0.2)', { r: eur(0.1 + 0.2) });
ok(eur(1.005) === `1,01${NB}€`, 'eur(1.005) redondea mal', { r: eur(1.005) });
ok(eur(1234.5) === `1.234,50${NB}€` && miles(13983816) === '13.983.816' && miles(999) === '999' && miles(1996.634, 2) === '1.996,63', 'miles', { r: [eur(1234.5), miles(13983816)] });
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
