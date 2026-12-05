// Tanteo · generadores.js
// Un generador por tipo de situación. Cada uno recibe una función de azar R y
// unas opciones op = { formato: 'opciones' | 'deslizador', dificultad: 1…7 } y devuelve:
//   lead, extra (visual opcional), q, exp, truco, stake (euros en juego), motivo,
//   y además, según el formato:
//   · opciones: opts (HTML), ok (índice correcto), valores (valor de cada opción);
//   · deslizador: deslizador = { min, max, paso, inicio, valor, base, tipo, etiqueta };
//   pasos: la ayuda «¿Lo vemos juntos?», una lista de preguntas pequeñas
//          { q, opts, valores, ok, exp } cuyo último paso da la misma respuesta;
//   datos: los números de la partida, para que los tests recalculen la respuesta.
// Los textos son HTML generado aquí mismo: no entra nada del usuario.

import { ri, pick, shuf, r2, p9, fmt, eur, eurU, pc, fN, hm, mayus, rngDe, esDiaDePesetas, diaDeLaSemana, NBSP } from './azar.js';
import { gTicket, gFactura, gViajar, gEtiquetas, gApuestas, gPesetas } from './mas-situaciones.js';
import { ABC, E, mezclar, hastaQue, franjas, medioDe, opciones, paso, pasoFinal, rangoDeslizador, nivel, segun } from './comun.js';
export { nivel } from './comun.js';

export { puntuarDeslizador, textoDeslizador, rangoDeslizador } from './comun.js';

/* ======================================================================
   1 · El más barato
   ====================================================================== */

const CATS = [
  { n: 'Aceite de oliva', u: 'l', p: 8.6, s: [0.75, 1, 2, 3], uw: 'litro' },
  { n: 'Café molido', u: 'kg', p: 13, s: [0.25, 0.5, 1], uw: 'kilo' },
  { n: 'Detergente líquido', u: 'l', p: 3.6, s: [1.5, 2, 3], uw: 'litro' },
  { n: 'Arroz redondo', u: 'kg', p: 1.7, s: [0.5, 1, 2], uw: 'kilo' },
  { n: 'Galletas', u: 'kg', p: 4.8, s: [0.2, 0.4, 0.8], uw: 'kilo' },
  { n: 'Yogures naturales', u: 'ud', p: 0.32, s: [4, 6, 8, 12], uw: 'yogur', lb: (s) => 'Pack de ' + s },
  { n: 'Papel higiénico', u: 'ud', p: 0.38, s: [6, 12, 18, 24], uw: 'rollo', lb: (s) => s + ' rollos' },
];

export const PROMOS = [
  { t: '−20' + NBSP + '%', f: 0.8 },
  { t: '−25' + NBSP + '%', f: 0.75 },
  { t: '−30' + NBSP + '%', f: 0.7 },
  { t: '3x2', f: 2 / 3, note: 'llevando 3, pagas 2' },
  { t: '2.ª ud. al 50' + NBSP + '%', f: 0.75, note: 'llevando 2, cada una sale al 75' + NBSP + '%' },
];

function etiqueta(c, s) {
  if (c.lb) return c.lb(s);
  if (s < 1) return Math.round(s * 1000) + (c.u === 'l' ? NBSP + 'ml' : NBSP + 'g');
  return fN(s) + NBSP + c.u;
}


export function gBarato(R, op = {}) {
  const { d, facil, dificil } = nivel(op);
  const c = pick(R, CATS);
  const offs = hastaQue(() => {
    const sizes = shuf(R, c.s).slice(0, 3);
    const mult = shuf(R, [0.84, 0.9, 0.97, 1.04, 1.12]).slice(0, 3);
    const pr = sizes.map(() => (facil ? null : R() < (dificil ? 0.85 : 0.5) ? pick(R, PROMOS) : null));
    if (!pr.some(Boolean)) pr[ri(R, 0, 2)] = pick(R, PROMOS);
    const o = sizes.map((s, j) => {
      const f = pr[j] ? pr[j].f : 1;
      const shown = p9((c.p * mult[j] * s) / f);
      return { s, p: pr[j], f, shown, eff: (shown * f) / s };
    });
    const e = o.map((x) => x.eff).sort((a, b) => a - b);
    return e[1] / e[0] >= (dificil ? 1.03 : 1.045) ? o : null;
  });

  const effs = offs.map((o) => o.eff);
  const best = Math.min(...effs);
  const worst = Math.max(...effs);
  const big = Math.max(...offs.map((o) => o.s));
  const r = {
    tri: true,
    opts: offs.map(
      (o, j) =>
        `<span class="lt">${ABC[j]}</span>${o.p ? `<span class="badge">${o.p.t}</span>` : ''}<span class="tn">${c.n}</span><span class="ts">${etiqueta(c, o.s)}</span><span class="tp">${eur(o.shown)}</span>`,
    ),
    valores: effs,
    ok: effs.indexOf(best),
  };

  // Ayuda: se sigue una oferta con promoción de principio a fin y luego se comparan las tres.
  const conPromo = offs.map((o, j) => (o.p ? j : -1)).filter((j) => j >= 0);
  const j = pick(R, conPromo);
  const o = offs[j];
  const sin = o.shown / o.s;
  const cada = c.u === 'ud' ? `cada ${c.uw}` : `1 ${c.uw}`;
  const pasos = [
    paso(R, `El ${ABC[j]} trae ${etiqueta(c, o.s)} por ${eur(o.shown)}. Sin contar la oferta, ¿cuánto cuesta ${cada}?`, sin, [o.shown, o.shown * o.s, sin * 1.25], eurU, `${eur(o.shown)} ÷ ${fN(o.s)} = ${eurU(sin)}.`),
    paso(
      R,
      `Ahora aplica la oferta ${o.p.t}${o.p.note ? ` (${o.p.note})` : ''}: ¿cuánto queda ${cada}?`,
      o.eff,
      [sin, sin * o.f * 0.8, sin * (1 - (1 - o.f) * 2)],
      eurU,
      `${eurU(sin)} × ${fN(o.f * 100)}${NBSP}% = ${eurU(o.eff)}.`,
    ),
    {
      q: `Compara los tres precios por ${c.uw}: ¿cuál sale más barato?`,
      opts: offs.map((x, k) => `${ABC[k]} · ${eurU(x.eff)} el ${c.uw}`),
      valores: effs,
      ok: r.ok,
      exp: `El ${ABC[r.ok]}, a ${eurU(best)} el ${c.uw}.`,
    },
  ];

  return {
    lead: `Tres formatos de <b>${c.n.toLowerCase()}</b> en el estante. Se ha caído la etiqueta pequeña del precio por ${c.uw}, y los descuentos se aplican en caja.`,
    q: `¿Cuál sale más barato por ${c.uw}?`,
    ...r,
    exp: offs
      .map(
        (x, k) =>
          `<b>${ABC[k]}</b> · ${etiqueta(c, x.s)} a ${eur(x.shown)}${x.p ? ` con ${x.p.t}${x.p.note ? ` (${x.p.note})` : ''}` : ''} → <b class="mono">${eurU(x.eff)}</b> el ${c.uw}`,
      )
      .join('<br>'),
    truco:
      c.u === 'ud'
        ? `Pásalo todo a precio por ${c.uw}: primero quita el descuento y luego divide entre las unidades del paquete. Para tantear, piensa en céntimos: «unos 30 céntimos cada ${c.uw}».`
        : `Pásalo todo a precio por ${c.uw}: primero quita el descuento y luego divide el precio entre la cantidad. Para tantear, compara con el formato más fácil (el de 1 ${c.uw} o el más redondo).`,
    stake: r2((worst - best) * big),
    motivo: `comprando ${etiqueta(c, big)}`,
    pasos,
    datos: { variante: 'barato', dificultad: d, ofertas: offs.map((x) => ({ s: x.s, shown: x.shown, f: x.f })) },
  };
}

/* ======================================================================
   2 · ¿Chollo o timo?
   ====================================================================== */

function cholloEncadenados(R, op) {
  const { facil, dificil } = nivel(op);
  const O = facil ? ri(R, 4, 15) * 10 : dificil ? ri(R, 40, 150) - 0.01 : ri(R, 8, 30) * 5;
  const a = pick(R, facil ? [20, 40] : dificil ? [15, 30, 35] : [20, 30, 40]);
  const b = pick(R, facil ? [10, 20] : dificil ? [10, 15, 25] : [10, 20, 25]);
  const it = pick(R, ['Un abrigo', 'Unas zapatillas', 'Una cafetera', 'Un edredón', 'Una chaqueta']);
  const tras1 = O * (1 - a / 100);
  const real = tras1 * (1 - b / 100);
  const trap = O * (1 - (a + b) / 100);
  // Trampas: sumar los descuentos, aplicar solo uno de los dos.
  const m = opciones(R, real, [trap, tras1, O * (1 - b / 100)], eur);
  return {
    lead: `${it} de <span class="was">${eur(O)}</span> lleva dos carteles: <b>−${a}${NBSP}%</b> en la etiqueta y <b>−${b}${NBSP}% extra</b> en caja.`,
    q: '¿Cuánto pagas al final?',
    ...m,
    exp: `Primero, −${a}${NBSP}% de ${eur(O)}: quedan ${eur(tras1)}. Después, −${b}${NBSP}% sobre ese precio ya rebajado: quedan <b>${eur(real)}</b>. El descuento total es de un ${pc(100 - (real / O) * 100)}, no de un ${a + b}${NBSP}%.`,
    truco: 'Dos descuentos seguidos no se suman: el segundo se aplica sobre el precio que ya está rebajado.',
    stake: r2(real - trap),
    motivo: 'que creías ahorrar de más',
    pasos: [
      paso(R, `¿Cuánto es el ${a}${NBSP}% de ${eur(O)}?`, (O * a) / 100, [tras1, (O * (a + 10)) / 100], eur, `El 10${NBSP}% de ${eur(O)} es ${eur(O / 10)}; por ${fN(a / 10)}, ${eur((O * a) / 100)}. Quedan ${eur(tras1)}.`),
      paso(R, `Quedan ${eur(tras1)}. ¿Cuánto es el ${b}${NBSP}% de ${eur(tras1)}?`, (tras1 * b) / 100, [(O * b) / 100, real], eur, `Un ${b}${NBSP}% de ${eur(tras1)} son ${eur((tras1 * b) / 100)}: menos que el ${b}${NBSP}% del precio original.`),
      paso(R, 'Entonces, ¿cuánto pagas al final?', real, [trap, tras1], eur, `${eur(tras1)} − ${eur((tras1 * b) / 100)} = ${eur(real)}.`),
    ],
    datos: { variante: 'encadenados', dificultad: nivel(op).d, O, a, b },
  };
}

function cholloSubeBaja(R, op) {
  const nv = nivel(op);
  const X = nv.facil ? ri(R, 2, 8) * 10 : nv.dificil ? ri(R, 20, 90) - 0.01 : ri(R, 4, 16) * 5;
  const a = pick(R, segun(nv, [20, 50], [20, 25, 30, 50], [15, 25, 30, 35]));
  const it = pick(R, ['una tostadora', 'una plancha', 'una batidora', 'una freidora de aire']);
  const up = X * (1 + a / 100);
  const now = up * (1 - a / 100);
  const dl = (X * a * a) / 10000;
  // Trampas: volver al precio de antes, pasarse por arriba, quitar el descuento sobre el precio viejo o restar dos veces.
  const m = opciones(R, now, [X, X + dl, X * (1 - a / 100), X - 2 * dl], (x) => (x === X ? `${eur(X)}, lo mismo que antes` : eur(x)));
  return {
    lead: `En septiembre ${it} costaba <b class="mono">${eur(X)}</b>. En octubre la subieron un <b>${a}${NBSP}%</b>. Ahora, en rebajas, la anuncian con un <b>−${a}${NBSP}%</b>.`,
    q: '¿Cuánto cuesta ahora?',
    ...m,
    exp: `Subir un ${a}${NBSP}% a ${eur(X)} la deja en ${eur(up)}. La rebaja del ${a}${NBSP}% se calcula sobre ${eur(up)}, que es más grande, así que quita más de lo que subió: queda en <b>${eur(now)}</b>.`,
    truco: 'Un porcentaje se calcula siempre sobre el precio de ese momento. Subir y bajar el mismo tanto por ciento nunca te deja donde estabas: te deja un poco por debajo.',
    stake: r2(X - now),
    motivo: 'de diferencia con septiembre',
    pasos: [
      paso(R, `En octubre sube un ${a}${NBSP}%. ¿Cuánto cuesta entonces?`, up, [X + a, X * (1 + a / 50)], eur, `El ${a}${NBSP}% de ${eur(X)} es ${eur((X * a) / 100)}: ${eur(X)} + ${eur((X * a) / 100)} = ${eur(up)}.`),
      paso(R, `La rebaja es del ${a}${NBSP}% sobre ${eur(up)}. ¿Cuánto descuentan?`, (up * a) / 100, [(X * a) / 100, (up * a) / 50], eur, `El ${a}${NBSP}% de ${eur(up)} es ${eur((up * a) / 100)}, más de lo que subió.`),
      paso(R, 'Entonces, ¿cuánto cuesta ahora?', now, [X, X + (X * a * a) / 10000], eur, `${eur(up)} − ${eur((up * a) / 100)} = ${eur(now)}.`),
    ],
    datos: { variante: 'subebaja', dificultad: nv.d, X, a },
  };
}

function cholloReduflacion(R, op) {
  const nv = nivel(op);
  const [Gb, Ga] = pick(R, segun(nv, [[500, 400], [1000, 800], [1000, 750]], [[500, 400], [1000, 800], [250, 200], [1000, 750], [200, 150], [400, 300]], [[250, 200], [200, 150], [400, 300], [750, 600], [1250, 1000]]));
  const P = nv.facil ? ri(R, 2, 4) : p9(ri(R, 150, 450) / 100);
  const it = pick(R, ['Una bolsa de patatas fritas', 'Una caja de cereales', 'Un paquete de café', 'Una tableta de chocolate']);
  const real = (Gb / Ga - 1) * 100;
  const trap = ((Gb - Ga) / Gb) * 100;
  const m = opciones(R, real, [trap, 0], (x) => (x === 0 ? 'Nada: cuesta lo mismo' : `Un ${pc(x)}`));
  const quinta = Gb / (Gb - Ga) === 5;
  const kA = (P / Gb) * 1000;
  const kN = (P / Ga) * 1000;
  return {
    lead: `${it} sigue costando <b class="mono">${eur(P)}</b>, pero ahora trae <b>${Ga}${NBSP}g</b> en vez de <b>${Gb}${NBSP}g</b>.`,
    q: '¿Cuánto ha subido de verdad el precio?',
    ...m,
    exp: `Antes: ${eur(P)} por ${Gb}${NBSP}g → ${eur(kA)} el kilo. Ahora: ${eur(P)} por ${Ga}${NBSP}g → ${eur(kN)} el kilo. Sube un <b>${pc(real)}</b>: pagas lo mismo por menos.`,
    truco: `Si cambia el tamaño, compara el precio por kilo, no el del paquete. ${quinta ? 'Quitar una quinta parte del producto lo encarece una cuarta parte' : 'Quitar una cuarta parte del producto lo encarece un tercio'}: siempre más de lo que parece.`,
    stake: r2(kN - kA),
    motivo: 'por cada kilo',
    pasos: [
      paso(R, `Antes: ${eur(P)} por ${Gb}${NBSP}g. ¿A cuánto salía el kilo?`, kA, [P * (Gb / 1000), kN], eur, `En un kilo caben ${fN(1000 / Gb)} paquetes de ${Gb}${NBSP}g: ${eur(P)} × ${fN(1000 / Gb)} = ${eur(kA)}.`),
      paso(R, `Ahora: ${eur(P)} por ${Ga}${NBSP}g. ¿A cuánto sale el kilo?`, kN, [kA, kN * 1.2], eur, `${eur(P)} × 1000 ÷ ${Ga} = ${eur(kN)}.`),
      pasoFinal(`De ${eur(kA)} a ${eur(kN)} el kilo: ¿cuánto ha subido?`, m, `${eur(kN)} ÷ ${eur(kA)} = ${fmt(kN / kA, 3)}: sube un ${pc(real)}.`),
    ],
    datos: { variante: 'reduflacion', dificultad: nv.d, Gb, Ga, P },
  };
}

const MASGRATIS = [
  { k: 'si', t: 'Sí: ahora sale más barato por kilo' },
  { k: 'igual', t: `Da casi igual (menos de un 3${NBSP}% de diferencia)` },
  { k: 'no', t: 'No: ahora sale más caro por kilo' },
];
export const franjaMasGratis = (ratio) => (ratio <= 0.97 ? 'si' : ratio >= 1.03 ? 'no' : 'igual');

function cholloMasGratis(R, op) {
  const nv = nivel(op);
  const prod = pick(R, [
    ['Tus galletas de siempre', 'galletas'],
    ['Tu cacao en polvo de siempre', 'cacao'],
    ['Tus cereales de siempre', 'cereales'],
  ]);
  const objetivo = pick(R, ['si', 'igual', 'no']);
  const { S, P, P2, a1, a2, ratio } = hastaQue(() => {
    const S = pick(R, [400, 500, 750]);
    const P = nv.facil ? ri(R, 2, 4) : p9(ri(R, 180, 420) / 100);
    // Los domingos, la subida se queda más cerca del 20 % del regalo.
    const k = (nv.dificil ? { si: [1.1, 1.15], igual: [1.18, 1.22], no: [1.25, 1.3] } : { si: [1.02, 1.12], igual: [1.18, 1.22], no: [1.28, 1.38] })[objetivo];
    const P2 = p9(P * (k[0] + R() * (k[1] - k[0])));
    const a1 = (P / S) * 1000;
    const a2 = (P2 / (S * 1.2)) * 1000;
    const ratio = a2 / a1;
    // Lejos de las fronteras del 3 %: al menos un 15 % del umbral.
    const lejos = Math.abs(Math.abs(ratio - 1) - 0.03) >= 0.0045;
    return franjaMasGratis(ratio) === objetivo && lejos ? { S, P, P2, a1, a2, ratio } : null;
  });
  const fr = franjaMasGratis(ratio);
  const r = franjas(MASGRATIS, fr);
  return {
    medio: medioDe(r, ratio < 1 ? 'si' : 'no'),
    lead: `${prod[0]}: antes, <b>${S}${NBSP}g</b> por <b class="mono">${eur(P)}</b>. Ahora el paquete dice <b>«¡20${NBSP}% más gratis!»</b>: ${S * 1.2}${NBSP}g por <b class="mono">${eur(P2)}</b>.`,
    q: '¿Ha salido ganando el cliente?',
    ...r,
    exp: `El precio ha subido un ${pc((P2 / P - 1) * 100)}, y el paquete trae un 20${NBSP}% más. Antes: ${eur(a1)} el kilo. Ahora: ${eur(a2)} el kilo. ${fr === 'si' ? 'Esta vez el regalo es de verdad.' : fr === 'no' ? 'El «gratis» lo pagas en la subida de precio.' : `La subida se come casi todo el regalo: ni ganas ni pierdes. Elegir «${ratio < 1 ? 'más barato' : 'más caro'}» vale medio acierto, porque por poco lo es.`}`,
    truco: 'Un «X % más gratis» solo es regalo si el precio ha subido menos que ese X %.',
    stake: r2(Math.max(Math.abs(a2 - a1), 0.5)),
    motivo: 'por kilo',
    pasos: [
      paso(R, `Antes: ${S}${NBSP}g por ${eur(P)}. ¿A cuánto salía el kilo?`, a1, [P, a2 * 1.15], eur, `${eur(P)} × 1000 ÷ ${S} = ${eur(a1)}.`),
      paso(R, `Ahora: ${S * 1.2}${NBSP}g por ${eur(P2)}. ¿A cuánto sale el kilo?`, a2, [P2, (P2 / S) * 1000], eur, `${eur(P2)} × 1000 ÷ ${S * 1.2} = ${eur(a2)}.`),
      pasoFinal(`De ${eur(a1)} a ${eur(a2)} el kilo: ¿ha salido ganando el cliente?`, r, `La diferencia es de un ${pc(Math.abs(ratio - 1) * 100)}.`),
    ],
    datos: { variante: 'masgratis', dificultad: nv.d, S, P, P2 },
  };
}

export function gChollo(R, op = {}) {
  return [cholloEncadenados, cholloSubeBaja, cholloReduflacion, cholloMasGratis][ri(R, 0, 3)](R, op);
}

/* ======================================================================
   3 · Ojo de buen cubero
   ====================================================================== */

const ITEMS = [
  ['Barra de pan', 0.8, 1.4], ['Leche (1 l)', 0.9, 1.3], ['Docena de huevos', 2.2, 3.4],
  ['Tomates (1 kg)', 1.8, 2.9], ['Queso tierno', 3.5, 5.9], ['Café molido', 3.2, 4.9],
  ['Aceite (1 l)', 7.5, 9.9], ['Pollo entero', 4.5, 7.5], ['Plátanos', 1.6, 2.6],
  ['Galletas', 1.2, 2.4], ['Detergente', 4.2, 7.9], ['Yogures (6)', 1.4, 2.6],
  ['Merluza', 5.5, 9.5], ['Lechuga', 0.7, 1.3], ['Manzanas (1 kg)', 1.9, 2.9],
];

const CUBERO = [
  { k: 'sobra', t: `Sí, y me sobran más de 2${E}` },
  { k: 'justo', t: `Sí, pero muy justo (menos de 2${E})` },
  { k: 'falta', t: 'No, me falta' },
];
// m = monedero − cesta. Frontera en 0 y en 2 €.
export const franjaCubero = (m) => (m >= 2 ? 'sobra' : m >= 0 ? 'justo' : 'falta');
// Distancia a la frontera más cercana.
export const bordeCubero = (m) => Math.min(Math.abs(m), Math.abs(m - 2));

function cesta(R, facil) {
  const its = shuf(R, ITEMS)
    .slice(0, ri(R, 5, 6))
    .map(([n, a, b]) => {
      let c = ri(R, Math.round(a * 100), Math.round(b * 100));
      c = facil ? Math.max(50, Math.round(c / 50) * 50) : c - (c % 10) + pick(R, [5, 9, 9, 0]);
      return [n, c];
    });
  const T = its.reduce((s, i) => s + i[1], 0) / 100;
  const rd = its.map((i) => Math.round(i[1] / 50) / 2);
  return { its: its.map(([n, c]) => [n, c / 100]), T, rd, sumaRd: rd.reduce((a, b) => a + b, 0) };
}

const ticketCesta = (its, pie = '') => `<div class="ticket">${its.map((i) => `<div><span>${i[0]}</span><span>${eur(i[1])}</span></div>`).join('')}${pie}</div>`;

export function gCubero(R, op = {}) {
  const { d, facil, dificil } = nivel(op);
  const truco = 'Redondea cada precio al medio euro más cercano y suma. Unos redondeos suben y otros bajan, y el error casi se compensa.';

  if (op.formato === 'deslizador') {
    const { its, T, rd, sumaRd } = hastaQue(() => {
      const c = cesta(R, facil);
      // El tanteo (redondear a medio euro) tiene que dar en el clavo.
      return Math.abs(c.sumaRd - c.T) <= 0.045 * c.T ? c : null;
    });
    const desl = { ...rangoDeslizador(R, T, T, 0.5), valor: T, base: T, tipo: 'eur', etiqueta: 'Total de la cesta' };
    return {
      lead: 'Vas a la caja sin móvil a mano. Esto es lo que llevas en la cesta:',
      extra: ticketCesta(its),
      q: '¿Cuánto suma la cesta, más o menos?',
      deslizador: desl,
      exp: `Redondeando a medio euro: ${rd.map((x) => fN(x)).join(' + ')} = ${eur(sumaRd)}. La cuenta exacta da <b>${eur(T)}</b>.`,
      truco,
      stake: r2(Math.max(1, Math.round(T * 0.2 * 2) / 2)),
      motivo: 'que se pueden colar en caja sin que te des cuenta',
      pasos: [
        paso(R, `Redondea a medio euro los dos primeros: ${eur(its[0][1])} y ${eur(its[1][1])}. ¿Cuánto suman?`, rd[0] + rd[1], [rd[0] + rd[1] + 1, Math.max(0.5, rd[0] + rd[1] - 1)], eur, `${fN(rd[0])} + ${fN(rd[1])} = ${eur(rd[0] + rd[1])}.`),
        paso(R, 'Ahora redondea y suma todos: ¿cuánto da, más o menos?', sumaRd, [sumaRd + 2.5, sumaRd - 2.5, sumaRd + 5], eur, `${rd.map((x) => fN(x)).join(' + ')} = ${eur(sumaRd)}.`),
      ],
      datos: { variante: 'cubero-suma', dificultad: d, precios: its.map((i) => i[1]) },
    };
  }

  const objetivo = pick(R, ['sobra', 'justo', 'falta']);
  const { its, T, B, rd, sumaRd } = hastaQue(() => {
    const c = cesta(R, facil);
    const m0 = (dificil ? { sobra: [2.35, 3.2], justo: [0.35, 1.65], falta: [-1.6, -0.35] } : { sobra: [2.4, 4.4], justo: [0.4, 1.6], falta: [-3.6, -0.4] })[objetivo];
    const B = Math.round(c.T + m0[0] + R() * (m0[1] - m0[0]));
    const m = B - c.T;
    const mt = B - c.sumaRd;
    // Respuesta clara (a un 15 % del umbral de 2 € de cualquier frontera)
    // y el tanteo de medio euro lleva a la misma franja.
    if (franjaCubero(m) !== objetivo || bordeCubero(m) < 0.3) return null;
    if (franjaCubero(mt) !== objetivo || bordeCubero(mt) < 0.25) return null;
    return { ...c, B };
  });
  const m = B - T;
  const r = franjas(CUBERO, franjaCubero(m));
  return {
    lead: 'Vas al súper con lo justo y sin móvil a mano. Esto es lo que llevas en la cesta:',
    extra: ticketCesta(its, `<div class="tot"><span>En el monedero</span><span>${eur(B)}</span></div>`),
    q: '¿Te llega el dinero?',
    ...r,
    exp: `Redondeando a medio euro: ${rd.map((x) => fN(x)).join(' + ')} = ${eur(sumaRd)}. La cuenta exacta da ${eur(T)}, así que ${m >= 0 ? `<b>te sobran ${eur(m)}</b>` : `<b>te faltan ${eur(-m)}</b>`}.`,
    truco,
    stake: r2(Math.max(Math.abs(m), 1)),
    motivo: 'de margen',
    pasos: [
      paso(R, `Redondea a medio euro los dos primeros: ${eur(its[0][1])} y ${eur(its[1][1])}. ¿Cuánto suman?`, rd[0] + rd[1], [rd[0] + rd[1] + 1, Math.max(0.5, rd[0] + rd[1] - 1)], eur, `${fN(rd[0])} + ${fN(rd[1])} = ${eur(rd[0] + rd[1])}.`),
      paso(R, 'Ahora redondea y suma todos: ¿cuánto da, más o menos?', sumaRd, [sumaRd + 2.5, sumaRd - 2.5, sumaRd + 5], eur, `${rd.map((x) => fN(x)).join(' + ')} = ${eur(sumaRd)}.`),
      pasoFinal(`La cesta ronda los ${eur(sumaRd)} y llevas ${eur(B)}. ¿Te llega?`, r, `${eur(B)} − ${eur(sumaRd)} = ${eur(B - sumaRd)}, más o menos.`),
    ],
    datos: { variante: 'cubero', dificultad: d, precios: its.map((i) => i[1]), B },
  };
}

/* ======================================================================
   4 · A escote
   ====================================================================== */

function escotePropina(R, op) {
  const { facil, dificil } = nivel(op);
  const N = ri(R, 3, 6);
  const T = facil ? ri(R, 6, 18) * 5 : dificil ? ri(R, 3000, 9000) / 100 : ri(R, 300, 900) / 10;
  const ok = (T * 1.1) / N;
  const comun = {
    lead: `Cena con amigos. La cuenta son <b class="mono">${eur(T)}</b> y queréis dejar un <b>10${NBSP}%</b> de propina. Sois <b>${N}</b>.`,
    q: '¿Cuánto pone cada uno?',
    exp: `El 10${NBSP}% de ${eur(T)} es ${eur(T * 0.1)}. Total con propina: ${eur(T * 1.1)}. Entre ${N}: <b>${eur(ok)}</b> cada uno.`,
    truco: 'Para sacar el 10 %, corre la coma un lugar a la izquierda. Suma primero la propina y reparte después.',
    stake: r2(T * 0.1 - (T * 0.1) / N),
    motivo: 'por cabeza',
    pasos: [
      paso(R, `¿Cuánto es el 10${NBSP}% de ${eur(T)}?`, T * 0.1, [T * 0.01, T * 0.2], eur, `Corre la coma un lugar: ${eur(T)} → ${eur(T * 0.1)}.`),
      paso(R, '¿Cuánto es la cuenta con la propina?', T * 1.1, [T + 10, T * 1.2], eur, `${eur(T)} + ${eur(T * 0.1)} = ${eur(T * 1.1)}.`),
      paso(R, `Entre ${N}, ¿cuánto pone cada uno?`, ok, [T / N, T / N + T * 0.1], eur, `${eur(T * 1.1)} ÷ ${N} = ${eur(ok)}.`),
    ],
  };
  if (op.formato === 'deslizador') {
    return {
      ...comun,
      deslizador: { ...rangoDeslizador(R, ok, ok, 0.5), valor: ok, base: ok, tipo: 'eur', etiqueta: 'Lo que pone cada uno' },
      datos: { variante: 'propina-desl', dificultad: nivel(op).d, T, N },
    };
  }
  // Trampas: sin propina, propina entera para cada uno, un 20 %, restar la propina en vez de sumarla.
  return { ...comun, ...opciones(R, ok, [T / N, T / N + T * 0.1, (T * 1.2) / N, (T * 0.9) / N], eur), datos: { variante: 'propina', dificultad: nivel(op).d, T, N } };
}

function escoteViaje(R, op) {
  const nv = nivel(op);
  const [A, L, M] = pick(R, [['Ana', 'Luis', 'Marta'], ['Paco', 'Lucía', 'Jorge'], ['Irene', 'Sergio', 'Nuria'], ['Carmen', 'Dani', 'Rocío']]);
  // Fácil: múltiplos de 5. Difícil: con céntimos.
  const S = nv.facil ? ri(R, 5, 12) * 5 : nv.dificil ? ri(R, 2500, 6000) / 100 : ri(R, 25, 60);
  const X = nv.facil ? ri(R, S / 5 + 1, (2 * S) / 5 - 1) * 5 : nv.dificil ? ri(R, Math.round(S * 100) + 500, Math.round(S * 200) - 500) / 100 : ri(R, S + 5, 2 * S - 5);
  const Y = r2(3 * S - X);
  // Trampas: darle su parte entera, la mitad de lo que pagó, la mitad de la deuda, lo que le deben a la otra persona.
  const m = opciones(R, X - S, [S, X / 2, (X - S) / 2, 2 * S - X], eur);
  return {
    lead: `Fin de semana entre tres. <b>${A}</b> pagó el hotel (<b class="mono">${eur(X)}</b>), <b>${L}</b> la gasolina (<b class="mono">${eur(Y)}</b>) y <b>${M}</b>, todavía nada.`,
    q: `Si todos ponen lo mismo, ¿cuánto le da ${M} a ${A}?`,
    ...m,
    exp: `Gasto total: ${eur(3 * S)}. Entre 3: ${eur(S)} por cabeza. ${A} puso ${eur(X)}, así que le deben <b>${eur(X - S)}</b>. ${L} puso ${eur(Y)} y le deben ${eur(Y - S)}. ${M} reparte sus ${eur(S)} entre los dos.`,
    truco: 'Calcula primero la parte de cada uno. Después mira quién puso de más y quién de menos.',
    stake: r2(Math.abs(2 * S - X)),
    motivo: 'mal repartidos',
    pasos: [
      paso(R, '¿Cuánto se gastó entre todos?', 3 * S, [X + Y + 10, 2 * S], eur, `${eur(X)} + ${eur(Y)} = ${eur(3 * S)}.`),
      paso(R, '¿Cuánto le toca poner a cada uno?', S, [(3 * S) / 2, X / 2], eur, `${eur(3 * S)} ÷ 3 = ${eur(S)}.`),
      paso(R, `${A} puso ${eur(X)} y le tocaban ${eur(S)}. ¿Cuánto le tiene que dar ${M}?`, X - S, [S, X / 2], eur, `${eur(X)} − ${eur(S)} = ${eur(X - S)}.`),
    ],
    datos: { variante: 'viaje', dificultad: nv.d, X, Y },
  };
}

export function gEscote(R, op = {}) {
  if (op.formato === 'deslizador') return escotePropina(R, op);
  return R() < 0.5 ? escotePropina(R, op) : escoteViaje(R, op);
}

/* ======================================================================
   5 · Para seis
   ====================================================================== */

// [nombre, cantidad, unidad ('' si se cuenta), singular]
const RECS = [
  { n: 'Tortilla de patatas', b: 4, i: [['patatas', 800, 'g'], ['huevos', 6, '', 'huevo'], ['aceite de oliva', 200, 'ml'], ['cebollas', 1, '', 'cebolla']] },
  { n: 'Lentejas con chorizo', b: 8, i: [['lentejas', 600, 'g'], ['zanahorias', 4, '', 'zanahoria'], ['chorizo', 400, 'g']] },
  { n: 'Arroz con leche', b: 4, i: [['arroz', 200, 'g'], ['leche', 1000, 'ml'], ['azúcar', 160, 'g']] },
  { n: 'Gazpacho', b: 2, i: [['tomates', 500, 'g'], ['pimientos verdes', 1, '', 'pimiento verde'], ['aceite de oliva', 40, 'ml']] },
  { n: 'Macarrones con tomate', b: 3, i: [['macarrones', 300, 'g'], ['tomate frito', 250, 'g'], ['queso rallado', 60, 'g']] },
  { n: 'Bizcocho de yogur', b: 8, i: [['harina', 300, 'g'], ['huevos', 4, '', 'huevo'], ['azúcar', 200, 'g']] },
  { n: 'Salmorejo', b: 4, i: [['tomates', 1000, 'g'], ['pan del día anterior', 200, 'g'], ['huevos duros', 2, '', 'huevo duro'], ['aceite de oliva', 100, 'ml']] },
];

const TIP = {
  4: 'De 4 a 6 es «una receta y media»: a cada cantidad súmale su mitad.',
  8: 'De 8 a 6 es quitar una cuarta parte de cada cantidad.',
  2: 'De 2 a 6 es hacer la receta tres veces.',
  3: 'De 3 a 6 es hacer la receta dos veces.',
};

function cantidad(x, u, nombre, singular) {
  if (!u) return `${fN(x)} ${x === 1 ? singular : nombre}`;
  if (x >= 1000) return `${fN(x / 1000)}${NBSP}${u === 'g' ? 'kg' : 'l'}`;
  return `${fN(x)}${NBSP}${u}`;
}

export function gSeis(R, op = {}) {
  const nv = nivel(op);
  const N = 6;
  // Fácil: recetas para 2 o 3 (multiplicar). Difícil: para 4 u 8 (mitades y cuartos).
  const recetas = RECS.filter((r) => segun(nv, [2, 3], [2, 3, 4, 8], [4, 8]).includes(r.b));
  return hastaQue(() => {
    const r = pick(R, recetas);
    const [n, a, u, sg] = pick(R, r.i);
    const ok = (a * N) / r.b;
    const per = a / r.b;
    if (!Number.isInteger(ok)) return null;
    const q = (x) => cantidad(x, u, n, sg);
    // Trampas: el doble, lo mismo, una persona de más o de menos, multiplicar por 6, sumar personas.
    let ds = [a * 2, a, ok + per, ok - per, a * N, u ? 0 : a + N - r.b].filter((x) => x && x > 0 && x !== ok && Number.isInteger(x));
    ds = shuf(R, [...new Set(ds)]);
    // Cantidades enteras: sin reserva de × 1,5. Hacen falta trampas a los dos lados.
    if (!ds.some((x) => x < ok) || !ds.some((x) => x > ok)) return null;
    const m = opciones(R, ok, ds, q, []);
    const veces = (x) => `× ${fN(x)}`;
    return {
      lead: `Receta de <b>${r.n.toLowerCase()}</b> para <b>${r.b} personas</b>. Hoy coméis <b>6</b>.`,
      extra: `<div class="ticket">${r.i.map(([n2, a2, u2, s2]) => `<div><span>${mayus(n2)}</span><span>${cantidad(a2, u2, n2, s2)}</span></div>`).join('')}</div>`,
      q: `¿Qué cantidad de ${n} necesitas?`,
      ...m,
      exp: `Para 1 persona: ${fN(a)} ÷ ${r.b} = ${fN(per)}${u ? NBSP + u : ''}. Para 6: ${fN(per)} × 6 = <b>${q(ok)}</b>.`,
      truco: TIP[r.b],
      stake: ri(R, 2, 4),
      motivo: 'en ingredientes que sobran o faltan',
      pasos: [
        paso(R, `La receta es para ${r.b} y vais a ser 6. ¿Por cuánto hay que multiplicar?`, N / r.b, [r.b / N, N - r.b, 2], veces, `6 ÷ ${r.b} = ${fN(N / r.b)}: ${TIP[r.b].split(':')[0].toLowerCase()}.`),
        paso(R, `¿Cuánta cantidad de ${n} toca por persona?`, per, [a / 2, per * 2], q, `${q(a)} ÷ ${r.b} = ${q(per)}.`),
        paso(R, `Y para 6 personas, ¿cuánta?`, ok, ds, q, `${q(per)} × 6 = ${q(ok)}.`),
      ],
      datos: { variante: 'seis', dificultad: nv.d, a, b: r.b, contable: !u },
    };
  });
}

/* ======================================================================
   6 · ¿Llego?
   ====================================================================== */

const AUTOBUS = [
  { k: 'sobra', t: `Sí, con margen (5${NBSP}min o más)` },
  { k: 'justo', t: `Sí, muy justo (menos de 5${NBSP}min)` },
  { k: 'falta', t: 'No, lo pierdo' },
];
// d = minutos que sobran al llegar a la parada.
export const franjaAutobus = (d) => (d >= 5 ? 'sobra' : d >= 0 ? 'justo' : 'falta');

function llegoAutobus(R, op) {
  const { dificil } = nivel(op);
  let hh = ri(R, 7, 20);
  let mm = ri(R, 35, 54);
  // En «Un día cualquiera», «Ahora» es la hora de la línea de tiempo.
  if (op.hora != null) [hh, mm] = [Math.floor(op.hora / 60), op.hora % 60];
  const now = hh * 60 + mm;
  const w = ri(R, 10, 22);
  const c = ri(R, 4, 10);
  // Recados que estén abiertos a esa hora: a las 7:48 no hay oficina de correos.
  const t = pick(R, hh >= 10 && hh <= 19 ? ['comprar el pan', 'sacar dinero', 'pasar por la farmacia', 'recoger un paquete'] : ['comprar el pan', 'sacar dinero', 'pasar por la farmacia', 'comprar el periódico']);
  const arr = now + w + c;
  // Lejos de las fronteras (0 y 5 min): nunca 0 ni 5 justos.
  const d = dificil ? pick(R, [() => ri(R, 6, 7), () => ri(R, 1, 4), () => -ri(R, 1, 2)])() : pick(R, [() => ri(R, 6, 10), () => ri(R, 1, 4), () => -ri(R, 2, 6)])();
  const bus = arr + d;
  const toH = 60 - mm;
  const r = franjas(AUTOBUS, franjaAutobus(d));
  return {
    lead: `Quieres coger el autobús. Antes tienes que ${t}.`,
    extra: `<div class="chips"><span class="chip">Ahora<b>${hm(now)}</b></span><span class="chip">Andando a la parada<b>${w}${NBSP}min</b></span><span class="chip">${mayus(t)}<b>${c}${NBSP}min</b></span><span class="chip">Sale el autobús<b>${hm(bus)}</b></span></div>`,
    q: '¿Llegas a cogerlo?',
    ...r,
    exp:
      (w + c >= toH
        ? `Necesitas ${w} + ${c} = ${w + c} min. Hasta las ${hm((hh + 1) * 60)} hay ${toH} min, y te quedan ${w + c - toH} más. `
        : `Necesitas ${w} + ${c} = ${w + c} min. `) +
      `Llegas a la parada a las <b>${hm(arr)}</b> y el autobús sale a las ${hm(bus)}: ${d >= 0 ? `te sobran ${d} min` : `te faltan ${-d} min`}.`,
    truco: 'Con horas, cuenta primero hasta la hora en punto y después suma lo que te quede.',
    stake: ri(R, 6, 10),
    motivo: 'de taxi si lo pierdes',
    pasos: [
      paso(R, '¿Cuántos minutos necesitas en total?', w + c, [w, w + c + 10, Math.abs(w - c)], (x) => `${x}${NBSP}min`, `${w} + ${c} = ${w + c} min.`),
      paso(R, `Si ahora son las ${hm(now)}, ¿a qué hora llegas a la parada?`, arr, [arr - 10, arr + 10, now + w], hm, `Hasta las ${hm((hh + 1) * 60)} van ${toH} min; ${w + c >= toH ? `te quedan ${w + c - toH}: las ${hm(arr)}` : `te sobra hora: las ${hm(arr)}`}.`),
      pasoFinal(`Llegas a las ${hm(arr)} y sale a las ${hm(bus)}. ¿Lo coges?`, r, d >= 0 ? `Te sobran ${d} min.` : `Te faltan ${-d} min.`),
    ],
    datos: { variante: 'autobus', dificultad: nivel(op).d, now, w, c, bus },
  };
}

function llegoTren(R, op) {
  const nv = nivel(op);
  let mm, M;
  do {
    // Fácil: cuartos de hora. Difícil: minutos más raros y viajes más largos.
    mm = pick(R, segun(nv, [30, 45], [25, 30, 35, 40, 45, 50, 55], [35, 40, 50, 55]));
    M = pick(R, segun(nv, [45], [25, 35, 40, 45, 50, 55], [35, 40, 50, 55]));
  } while (mm + M <= 60);
  const quien = pick(R, ['Tu hermana', 'Tu padre', 'Una amiga']);
  // En «Un día cualquiera», el tren sale en la hora de la línea de tiempo (los minutos, de la lista).
  const hDep = ri(R, 7, 17);
  let dep = (op.hora != null ? Math.floor(op.hora / 60) : hDep) * 60 + mm;
  if (op.hora != null && dep < op.hora) dep += 60; // el tren sale después de «ahora»
  const H = nv.facil ? ri(R, 1, 2) : nv.dificil ? ri(R, 2, 4) : ri(R, 1, 4);
  const dur = H * 60 + M;
  const arr = dep + dur;
  const tras = dep + H * 60;
  const comun = {
    lead: `Tu tren sale a las <b class="mono">${hm(dep)}</b> y el viaje dura <b>${H}${NBSP}h y ${M}${NBSP}min</b>. ${quien} va a recogerte a la estación.`,
    q: '¿A qué hora le dices que llegas?',
    exp: `${hm(dep)} + ${H}${NBSP}h = ${hm(tras)}. Sumar ${M}${NBSP}min pasa de la hora en punto: ${60 - mm}${NBSP}min hasta las ${hm((Math.floor(tras / 60) + 1) * 60)} y ${M - (60 - mm)} más. Llegas a las <b>${hm(arr)}</b>.`,
    truco: 'Suma primero las horas y luego los minutos. Al pasar de 60 minutos, se suma una hora más.',
    stake: 3,
    motivo: 'de aparcamiento esperándote',
    pasos: [
      paso(R, `Suma primero las horas: ${hm(dep)} + ${H}${NBSP}h. ¿Qué hora es?`, tras, [tras + 60, tras - 60, dep + M], hm, `${hm(dep)} + ${H}${NBSP}h = ${hm(tras)}.`),
      paso(R, `Ahora suma los ${M}${NBSP}min a las ${hm(tras)}. ¿A qué hora llegas?`, arr, [arr - 60, arr + 60, tras + M - 40], hm, `${60 - mm}${NBSP}min hasta las ${hm((Math.floor(tras / 60) + 1) * 60)} y ${M - (60 - mm)} más: las ${hm(arr)}.`),
    ],
  };
  if (op.formato === 'deslizador') {
    return {
      ...comun,
      deslizador: { ...rangoDeslizador(R, arr, dur, 5, { anchoRel: [0.9, 1.3], minimo: dep + 15, maximo: 23 * 60 + 55 }), valor: arr, base: dur, tipo: 'hora', etiqueta: 'Hora de llegada' },
      datos: { variante: 'tren-desl', dificultad: nv.d, dep, H, M },
    };
  }
  // Trampas: una hora de más o de menos al pasar de 60 minutos; media hora de más o de menos.
  return { ...comun, ...opciones(R, arr, [arr - 60, arr + 60, arr - 30, arr + 30], hm, []), datos: { variante: 'tren', dificultad: nv.d, dep, H, M } };
}

export function gLlego(R, op = {}) {
  if (op.formato === 'deslizador') return llegoTren(R, op);
  return R() < 0.55 ? llegoAutobus(R, op) : llegoTren(R, op);
}

/* ======================================================================
   7 · Cuota o por uso
   ====================================================================== */

const GIMNASIO = [
  { k: 'cuota', t: 'La cuota mensual' },
  { k: 'igual', t: `Da casi igual (menos de 3${E} de diferencia)` },
  { k: 'sueltas', t: 'Pagar cada entrada suelta' },
];
// dif = lo que cuestan las sueltas − la cuota. Umbral: 3 € al mes.
export const franjaGimnasio = (dif) => (dif >= 3 ? 'cuota' : dif <= -3 ? 'sueltas' : 'igual');

function cuotaGimnasio(R, op) {
  const { dificil } = nivel(op);
  const objetivo = pick(R, ['cuota', 'igual', 'sueltas']);
  const { M, E: Ep, v } = hastaQue(() => {
    const M = ri(R, 25, 45);
    const E = pick(R, [4, 5, 6, 7]);
    const v = ri(R, 3, 10);
    const dif = v * E - M;
    // Enteros: |dif| ≥ 4 o ≤ 2, nunca a menos de un 15 % del umbral de 3 €.
    // Nunca empate exacto: con «Da casi igual», siempre hay una opción algo más barata.
    const claro = Math.abs(dif) >= 4 ? !dificil || Math.abs(dif) <= 6 : Math.abs(dif) <= 2 && dif !== 0;
    return claro && franjaGimnasio(dif) === objetivo ? { M, E, v } : null;
  });
  const dif = v * Ep - M;
  const fr = franjaGimnasio(dif);
  const r = franjas(GIMNASIO, fr);
  return {
    lead: `El gimnasio del barrio cobra <b class="mono">${eur(M)}</b> al mes o <b class="mono">${eur(Ep)}</b> por entrada suelta. Sueles ir unas <b>${v} veces</b> al mes.`,
    q: '¿Qué te conviene?',
    ...r,
    medio: medioDe(r, dif > 0 ? 'cuota' : 'sueltas'),
    exp: `Entradas sueltas: ${v} × ${eur(Ep)} = ${eur(v * Ep)}. Cuota: ${eur(M)}. ${fr === 'cuota' ? `Gana la cuota por <b>${eur(dif)}</b> al mes.` : fr === 'sueltas' ? `Ganan las entradas sueltas por <b>${eur(-dif)}</b> al mes.` : `La diferencia es de <b>${eur(Math.abs(dif))}</b> al mes a favor de ${dif > 0 ? 'la cuota' : 'las entradas sueltas'}: casi igual. Elegir ${dif > 0 ? 'la cuota' : 'las sueltas'} vale medio acierto.`}`,
    truco: `Divide la cuota entre el precio de una entrada: ${M} ÷ ${Ep} ≈ ${fmt(M / Ep, 1)}. Si vas más veces que eso, compensa la cuota.`,
    stake: Math.abs(dif),
    motivo: 'al mes',
    pasos: [
      paso(R, `Si vas ${v} veces, ¿cuánto pagas en entradas sueltas?`, v * Ep, [v * Ep + Ep, M, v + Ep], eur, `${v} × ${eur(Ep)} = ${eur(v * Ep)}.`),
      pasoFinal(`Sueltas: ${eur(v * Ep)}. Cuota: ${eur(M)}. ¿Qué te conviene?`, r, `La diferencia es de ${eur(Math.abs(dif))} al mes.`),
    ],
    datos: { variante: 'gimnasio', dificultad: nivel(op).d, M, E: Ep, v },
  };
}

function cuotaMetro(R, op) {
  const nv = nivel(op);
  // Primero, qué conviene (las tres por igual); luego, un mes en que sea así.
  const objetivo = pick(R, [0, 1, 2]);
  const x = hastaQue(() => {
    const s = pick(R, segun(nv, [1.5, 2], [1.5, 1.7, 2], [1.55, 1.65, 1.75, 1.85]));
    const b = Math.round(s * 10 * pick(R, [0.55, 0.6, 0.65]) * 10) / 10;
    const A = nv.facil ? ri(R, 7, 9) * 5 : ri(R, 32, 45);
    // Con pocos viajes, compensan los sencillos.
    const n = objetivo === 0 ? pick(R, segun(nv, [2, 3, 4, 5], [2, 3, 4, 5, 6], [4, 5, 6, 7])) : pick(R, segun(nv, [10, 20, 30, 40, 50], [10, 16, 20, 24, 30, 40, 46, 52], [16, 24, 36, 46, 52, 58]));
    const cs = [s * n, Math.ceil(n / 10) * b, A];
    const so = cs.slice().sort((p, q) => p - q);
    // Los domingos, la mejor opción gana por menos.
    return cs.indexOf(so[0]) === objetivo && so[1] - so[0] >= (nv.dificil ? 1 : 1.5) ? { s, b, A, n, cs, so } : null;
  });
  const { s, b, A, n, cs, so } = x;
  const okI = cs.indexOf(so[0]);
  const nb = Math.ceil(n / 10);
  const claves = ['sencillo', 'bono', 'abono'];
  const m = mezclar(R, ['Billete sencillo cada vez', 'Bonos de 10 viajes', 'Abono mensual'], claves, okI);
  return {
    lead: `Este mes harás unos <b>${n} viajes</b> en metro. Billete sencillo: <b class="mono">${eur(s)}</b>. Bono de 10 viajes: <b class="mono">${eur(b)}</b>. Abono mensual ilimitado: <b class="mono">${eur(A)}</b>.`,
    q: '¿Qué te conviene?',
    ...m,
    exp: `Sencillos: ${n} × ${eur(s)} = ${eur(cs[0])}. Bonos: necesitas ${nb} (${nb} × ${eur(b)}) = ${eur(cs[1])}. Abono: ${eur(A)}. Lo más barato: <b>${['los sencillos', 'los bonos', 'el abono'][okI]}</b>.`,
    truco: 'Calcula lo que pagarías en el mes con cada opción y quédate con la más baja. Ojo: los bonos se compran enteros.',
    stake: r2(so[1] - so[0]),
    motivo: 'frente a la segunda opción',
    pasos: [
      paso(R, `Con billetes sencillos, ¿cuánto pagas por ${n} viajes?`, cs[0], [cs[0] + 10, s * (n - 5)], eur, `${n} × ${eur(s)} = ${eur(cs[0])}.`),
      paso(R, `¿Cuántos bonos de 10 necesitas y cuánto cuestan?`, cs[1], [(n / 10) * b + b, Math.max(1, nb - 1) * b + 0.5], (v) => `${eur(v)}`, `Necesitas ${nb} ${nb === 1 ? 'bono' : 'bonos'}: ${nb} × ${eur(b)} = ${eur(cs[1])}.`),
      pasoFinal(`Sencillos ${eur(cs[0])}, bonos ${eur(cs[1])}, abono ${eur(A)}. ¿Qué te conviene?`, m, `Lo más barato son ${eur(so[0])}.`),
    ],
    datos: { variante: 'metro', dificultad: nv.d, s, b, A, n },
  };
}

export function gCuota(R, op = {}) {
  return R() < 0.5 ? cuotaGimnasio(R, op) : cuotaMetro(R, op);
}

/* ======================================================================
   8 · ¿Merece la pena?
   ====================================================================== */

export const CONSUMO = 0.06; // litros por kilómetro

const GASOLINERA = [
  { k: 'ahorro', t: `Sí, ahorro más de 1${E}` },
  { k: 'igual', t: `Da casi igual (menos de 1${E} de diferencia)` },
  { k: 'pierdo', t: `No, pierdo más de 1${E}` },
];
// neto = ahorro al llenar − gasolina del desvío. Umbral: 1 €.
export const franjaGasolinera = (neto) => (neto >= 1 ? 'ahorro' : neto <= -1 ? 'pierdo' : 'igual');
export const bordeGasolinera = (neto) => Math.abs(Math.abs(neto) - 1);

function penaGasolinera(R, op) {
  const { dificil } = nivel(op);
  const objetivo = pick(R, ['ahorro', 'igual', 'pierdo']);
  const { L, p1, D, d, ex, sv } = hastaQue(() => {
    const L = ri(R, 35, 50);
    const p1 = ri(R, 1550, 1750) / 1000;
    const D = pick(R, [0.03, 0.04, 0.05, 0.06, 0.08, 0.1]);
    const sv = L * D;
    // Se elige el desvío para acercarse a la franja buscada.
    const meta = (dificil ? { ahorro: [1.2, 1.6], igual: [-0.8, 0.8], pierdo: [-1.6, -1.2] } : { ahorro: [1.4, 2.6], igual: [-0.6, 0.6], pierdo: [-2.4, -1.4] })[objetivo];
    const t = meta[0] + R() * (meta[1] - meta[0]);
    const d = Math.round((sv - t) / (2 * CONSUMO * (p1 - D)));
    if (d < 2 || d > 25) return null;
    const ex = 2 * d * CONSUMO * (p1 - D);
    const neto = sv - ex;
    // El truco de «10 céntimos por km» lleva a la misma franja.
    const tanteo = sv - 2 * d * 0.1;
    if (franjaGasolinera(neto) !== objetivo || bordeGasolinera(neto) < 0.15) return null;
    if (franjaGasolinera(tanteo) !== objetivo || bordeGasolinera(tanteo) < 0.1) return null;
    return { L, p1, D, d, ex, sv };
  });
  const f3 = (x) => fmt(x, 3);
  const neto = sv - ex;
  const r = franjas(GASOLINERA, franjaGasolinera(neto));
  return {
    lead: `Vas a llenar el depósito: <b>${L} litros</b>. La gasolinera de al lado está a <b class="mono">${f3(p1)}${NBSP}€/l</b>. Otra, a <b>${d}${NBSP}km</b> de tu camino, está a <b class="mono">${f3(p1 - D)}${NBSP}€/l</b>. Tu coche gasta unos 6 litros cada 100${NBSP}km.`,
    q: '¿Merece la pena el desvío?',
    ...r,
    exp: `Ahorro al llenar: ${L}${NBSP}l × ${Math.round(D * 100)} céntimos = ${eur(sv)}. Desvío: ${2 * d}${NBSP}km entre ida y vuelta, que gastan ${fmt(2 * d * CONSUMO, 2)}${NBSP}l, unos ${eur(ex)}. ${neto >= 0 ? `Ganas <b>${eur(neto)}</b>.` : `Pierdes <b>${eur(-neto)}</b>.`}`,
    truco: 'Cada kilómetro en coche cuesta unos 10 céntimos de gasolina. Cuenta el camino de ida y también el de vuelta.',
    stake: r2(Math.max(Math.abs(neto), 1)),
    motivo: 'en el viaje',
    pasos: [
      paso(R, `Al llenar ${L} litros con ${Math.round(D * 100)} céntimos menos por litro, ¿cuánto ahorras?`, sv, [sv * 10, L * 0.01 * Math.round(D * 100 + 2)], eur, `${L} × ${Math.round(D * 100)} céntimos = ${eur(sv)}.`),
      paso(R, `El desvío son ${d}${NBSP}km de ida y otros tantos de vuelta. A 10 céntimos el km, ¿cuánto cuesta?`, 0.2 * d, [0.1 * d, 0.4 * d], eur, `${2 * d}${NBSP}km × 10 céntimos = ${eur(0.2 * d)}.`),
      pasoFinal(`Ahorras ${eur(sv)} y el desvío cuesta unos ${eur(0.2 * d)}. ¿Merece la pena?`, r, `${eur(sv)} − ${eur(0.2 * d)} = ${eur(sv - 0.2 * d)}, más o menos.`),
    ],
    datos: { variante: 'gasolinera', dificultad: nivel(op).d, L, p1, D, d },
  };
}

function penaPlazos(R, op) {
  const nv = nivel(op);
  const { C, n, q, tot } = hastaQue(() => {
    const C = nv.facil ? ri(R, 3, 12) * 50 : nv.dificil ? ri(R, 6, 24) * 25 - 0.01 : ri(R, 6, 24) * 25;
    const n = pick(R, segun(nv, [3, 6], [3, 6, 12], [12, 18, 24]));
    const q = r2((C * (1 + pick(R, [0.08, 0.12, 0.15, 0.2]))) / n);
    const tot = r2(q * n);
    return Math.abs(q - (tot - C)) > 1 ? { C, n, q, tot } : null;
  });
  const it = pick(R, ['Una televisión', 'Un móvil', 'Un sofá', 'Una lavadora']);
  const extra = r2(tot - C);
  const comun = {
    lead: `${it} cuesta <b class="mono">${eur(C)}</b> al contado, o «${n} cómodos plazos de <b class="mono">${eur(q)}</b>».`,
    q: op.formato === 'deslizador' ? '¿Cuánto pagas de más con los plazos?' : 'Si eliges los plazos, ¿cuánto pagas de más?',
    exp: `${n} × ${eur(q)} = ${eur(tot)}. Menos ${eur(C)}: pagas <b>${eur(extra)}</b> de más, un ${pc((tot / C - 1) * 100)} más caro.`,
    truco: 'Antes de decir que sí, multiplica la cuota por el número de plazos y compáralo con el precio al contado.',
    stake: extra,
    motivo: 'de recargo',
    pasos: [
      paso(R, `${n} plazos de ${eur(q)}: ¿cuánto pagas en total?`, tot, [tot + 100, q * (n - 1)], eur, `${n} × ${eur(q)} = ${eur(tot)}.`),
      paso(R, `Al contado son ${eur(C)}. ¿Cuánto pagas de más?`, extra, [q, extra * 2, extra + 25], eur, `${eur(tot)} − ${eur(C)} = ${eur(extra)}.`),
    ],
  };
  if (op.formato === 'deslizador') {
    const pasoD = extra < 40 ? 1 : 2;
    return {
      ...comun,
      deslizador: { ...rangoDeslizador(R, extra, extra, pasoD), valor: extra, base: extra, tipo: 'eur', etiqueta: 'Lo que pagas de más' },
      datos: { variante: 'plazos-desl', dificultad: nv.d, C, n, q },
    };
  }
  // Trampas: nada, una cuota, el total pagado, lo de más en cada cuota.
  return { ...comun, ...opciones(R, extra, [0, q, tot, extra / n], (x) => (x === 0 ? 'Nada, sale igual' : eur(x))), datos: { variante: 'plazos', dificultad: nv.d, C, n, q } };
}

export function gPena(R, op = {}) {
  if (op.formato === 'deslizador') return penaPlazos(R, op);
  return R() < 0.5 ? penaGasolinera(R, op) : penaPlazos(R, op);
}

/* ======================================================================
   Partidas
   ====================================================================== */

export const TYPES = [
  ['barato', 'El más barato', gBarato],
  ['chollo', '¿Chollo o timo?', gChollo],
  ['cubero', 'Ojo de buen cubero', gCubero],
  ['escote', 'A escote', gEscote],
  ['seis', 'Para seis', gSeis],
  ['llego', '¿Llego?', gLlego],
  ['cuota', 'Cuota o por uso', gCuota],
  ['pena', '¿Merece la pena?', gPena],
  ['ticket', 'Ticket con trampa', gTicket],
  ['factura', 'La factura', gFactura],
  ['viajar', 'De viaje', gViajar],
  ['etiquetas', 'Las etiquetas del súper', gEtiquetas],
  ['apuestas', '¿Me la juego?', gApuestas],
];
const POR_ID = Object.fromEntries(TYPES.map((t) => [t[0], t]));
export const TIPO_PESETAS = ['pesetas', 'Día de pesetas', gPesetas];
export const RONDAS = 8;

// Tipos que tienen versión con deslizador. En cada partida, 2 de ellos la usan.
export const CON_DESLIZADOR = ['cubero', 'llego', 'pena', 'escote'];
export const DESLIZADORES_POR_PARTIDA = 2;

// Rotación de la partida del día: el día n juega las 8 posiciones seguidas de esta rueda
// que empiezan en 8·n (mod 13). Los 5 tipos que se quedan fuera un día son justo
// los primeros del día siguiente, así que ninguno descansa más de un día seguido
// (dos, como mucho, en un Día de pesetas). Los tipos con deslizador van separados
// (posiciones 0, 3, 6 y 9) para que cada día haya al menos dos.
export const RUEDA = ['cubero', 'barato', 'ticket', 'escote', 'chollo', 'factura', 'llego', 'seis', 'viajar', 'pena', 'etiquetas', 'cuota', 'apuestas'];

const mod = (a, n) => ((a % n) + n) % n;

// Posiciones de la ventana del día que se pueden quitar el Día de pesetas sin que
// ningún tipo pase más de dos días seguidos fuera (ver tests).
const QUITABLES = [7, 6, 5, 2, 1, 0];

// Tipos de la partida del día n (ids, ya en el orden en que se juegan).
export function tiposDelDia(dia) {
  const n = RUEDA.length;
  const ini = mod(RONDAS * dia, n);
  let ids = Array.from({ length: RONDAS }, (_, k) => RUEDA[mod(ini + k, n)]);
  if (esDiaDePesetas(dia)) {
    const cuantas = rngDe('tanteo-pesetas-' + dia)() < 0.5 ? 2 : 3;
    const fuera = QUITABLES.map((k) => ids[k]).filter((id) => !CON_DESLIZADOR.includes(id)).slice(0, cuantas);
    ids = ids.filter((id) => !fuera.includes(id));
    ids.push(...Array.from({ length: cuantas }, (_, k) => 'pesetas-' + (k + 1)));
  }
  return shuf(rngDe('tanteo-orden-' + dia), ids);
}

// Dificultad del día: 1 el lunes … 6 el sábado, 7 el domingo.
export function dificultadDelDia(dia) {
  const w = diaDeLaSemana(dia);
  return w === 0 ? 7 : w;
}
export const LEMA_DIA = ['Domingo: con trampa', 'Lunes: números redondos', 'Martes: sin prisa', 'Miércoles: a media semana', 'Jueves: un poco más fino', 'Viernes: con algún decimal', 'Sábado: ojo con las ofertas'];

// Tipos de una partida libre: 8 al azar, con al menos 2 que admitan deslizador.
// `refuerzo`: el tipo con peor porcentaje del jugador; sale dos veces («id» e «id~2»).
export function tiposLibres(semilla, refuerzo = null) {
  const R = rngDe(semilla + '-orden');
  return hastaQue(() => {
    const resto = shuf(R, TYPES.map((t) => t[0]).filter((id) => id !== refuerzo));
    const ids = refuerzo ? [refuerzo, refuerzo + '~2', ...resto.slice(0, RONDAS - 2)] : resto.slice(0, RONDAS);
    const conDesl = ids.filter((id) => CON_DESLIZADOR.includes(id)).length;
    return conDesl >= DESLIZADORES_POR_PARTIDA ? shuf(R, ids) : null;
  });
}

// Lo que hay en juego en cada situación va de 2 a 10 €, para que ninguna decida sola la partida.
// Si la cantidad real se sale del tramo, se juega el tope y el motivo dice cuánto era de verdad.
export const EN_JUEGO = { min: 2, max: 10 };

export function acotarEnJuego(r) {
  const real = r.stake;
  const stake = r2(Math.min(EN_JUEGO.max, Math.max(EN_JUEGO.min, real)));
  if (Math.abs(stake - real) < 0.005) return r;
  // «En juego: 10,00 € de los 41,26 € de recargo.» / «En juego: 2,00 € (lo mínimo; en realidad, 1,00 € al mes).»
  const motivo = real > stake ? `de los ${eur(real)} ${r.motivo}` : `(lo mínimo; en realidad, ${eur(real)} ${r.motivo})`;
  return { ...r, stake, motivo };
}

// «Un día cualquiera»: las 8 situaciones son un mismo día, de la mañana a la noche.
// Cada tipo tiene su franja horaria [desde, hasta) en minutos y una frase de dónde estás.
// La hora exacta se sortea cada partida dentro de la franja, de 5 en 5 minutos.
export const MOMENTOS = {
  llego: [450, 510, 'Al salir de casa'],
  apuestas: [520, 570, 'Al pasar por el quiosco'],
  chollo: [600, 690, 'A media mañana, de compras'],
  barato: [720, 770, 'En el súper'],
  etiquetas: [725, 775, 'En el súper, mirando etiquetas'],
  cubero: [780, 800, 'En la cola de la caja'],
  ticket: [805, 830, 'Al salir del súper'],
  pesetas: [990, 1050, 'Merendando con tu abuela'],
  pena: [1050, 1110, 'Por la tarde, haciendo recados'],
  cuota: [1110, 1170, 'A última hora de la tarde'],
  seis: [1170, 1230, 'En la cocina, antes de cenar'],
  escote: [1290, 1350, 'Por la noche, con amigos'],
  factura: [1335, 1380, 'Ya en casa, por la noche'],
  viajar: [1370, 1410, 'En el sofá, pensando en las vacaciones'],
};

export function horaDe(tipo, semilla) {
  const [desde, hasta] = MOMENTOS[tipo];
  return desde + Math.floor(rngDe(semilla)() * ((hasta - desde) / 5)) * 5;
}

// Las rondas de una partida. Cada una usa su propia semilla derivada.
// Las de pesetas se llaman «pesetas-1», «pesetas-2»…, todas del tipo «pesetas»;
// la segunda del tipo a reforzar, «id~2».
export function crearRondas({ diaria, dia, semilla, refuerzo = null, dificultad }) {
  const base = diaria ? 'tanteo-' + dia : semilla;
  const ids = diaria ? tiposDelDia(dia) : tiposLibres(base, refuerzo);
  const dif = dificultad || (diaria ? dificultadDelDia(dia) : 4);
  const candidatos = ids.filter((id) => CON_DESLIZADOR.includes(id));
  const desl = shuf(rngDe(base + '-deslizador'), candidatos).slice(0, DESLIZADORES_POR_PARTIDA);
  const variantesPta = shuf(rngDe(base + '-pesetas'), [0, 1, 2]);
  const rondas = ids.map((id) => {
    const tipo = id.startsWith('pesetas-') ? 'pesetas' : id.split('~')[0];
    const hora = horaDe(tipo, base + '-hora-' + id);
    const momento = MOMENTOS[tipo][2];
    if (tipo === 'pesetas') {
      const k = Number(id.slice(8)) - 1;
      return acotarEnJuego({ id, tipo, name: TIPO_PESETAS[1], hora, momento, ...gPesetas(rngDe(base + '-' + id), { variante: variantesPta[k], dificultad: dif }) });
    }
    const [, name, g] = POR_ID[tipo];
    return acotarEnJuego({ id, tipo, name, hora, momento, ...g(rngDe(base + '-' + id), { formato: desl.includes(id) ? 'deslizador' : 'opciones', dificultad: dif, hora }) });
  });
  // De la mañana a la noche (sort es estable: a igual hora, el orden sorteado).
  return rondas.sort((a, b) => a.hora - b.hora);
}
