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

import { ri, pick, shuf, r2, p9, fmt, eur, eurU, pc, fN, hm, mayus, rngDe, esDiaDePesetas, diaDeLaSemana, calendario, NBSP } from './azar.js';
import { gTicket, gFactura, gViajar, gEtiquetas, gApuestas, gPesetas } from './mas-situaciones.js';
import { ABC, E, mezclar, hastaQue, franjas, medioDe, tiendasCerradas, opciones, paso, pasoFinal, separadasDesde, rangoDeslizador, pasoComodo, nivel, segun, segunGrupo, sinUsar, hayHoraEntre, PRODUCTOS_SUPER } from './comun.js';
import { problemas, problemasDelMomento } from './coherencia.js';
import { TRUCOS, trucoDe } from './trucos.js';
export { nivel } from './comun.js';

export { puntuarDeslizador, textoDeslizador, rangoDeslizador } from './comun.js';

/* ======================================================================
   1 · El más barato
   ====================================================================== */

// k: clave del producto (no se repite en el día y es la variante de este tipo).
const CATS = [
  { k: 'aceite', n: 'Aceite de oliva', u: 'l', p: 8.6, s: [0.75, 1, 2, 3], uw: 'litro' },
  { k: 'cafe', n: 'Café molido', u: 'kg', p: 13, s: [0.25, 0.5, 1], uw: 'kilo' },
  { k: 'detergente', n: 'Detergente líquido', u: 'l', p: 3.6, s: [1.5, 2, 3], uw: 'litro' },
  { k: 'arroz', n: 'Arroz redondo', u: 'kg', p: 1.7, s: [0.5, 1, 2], uw: 'kilo' },
  { k: 'galletas', n: 'Galletas', u: 'kg', p: 4.8, s: [0.2, 0.4, 0.8], uw: 'kilo' },
  { k: 'yogur', n: 'Yogures naturales', u: 'ud', p: 0.32, s: [4, 6, 8, 12], uw: 'yogur', lb: (s) => 'Pack de ' + s },
  { k: 'papel', n: 'Papel higiénico', u: 'ud', p: 0.38, s: [6, 12, 18, 24], uw: 'rollo', lb: (s) => s + ' rollos' },
  { k: 'atun', n: 'Atún en lata', u: 'ud', p: 1.15, s: [3, 4, 6, 8], uw: 'lata', la: true, lb: (s) => 'Pack de ' + s + ' latas' },
];
// Los días pares salen unos productos y los impares otros: nunca el mismo dos días seguidos.
const CATS_GRUPO = [['aceite', 'arroz', 'yogur', 'papel'], ['cafe', 'detergente', 'galletas', 'atun']];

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
  const c = pick(R, sinUsar(CATS.filter((x) => segunGrupo(op, ...CATS_GRUPO).includes(x.k)), (x) => x.k, op.evitar));
  const el = c.la ? 'la' : 'el';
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
      opts: offs.map((x, k) => `${ABC[k]} · ${eurU(x.eff)} ${el} ${c.uw}`),
      valores: effs,
      ok: r.ok,
      exp: `El ${ABC[r.ok]}, a ${eurU(best)} ${el} ${c.uw}.`,
    },
  ];

  return {
    lead: `Tres formatos de <b>${c.n.toLowerCase()}</b> en el estante. Se ha caído la etiqueta pequeña del precio por ${c.uw}, y los descuentos se aplican en caja.`,
    q: `¿Cuál sale más barato por ${c.uw}?`,
    ...r,
    exp:
      offs
        .map(
          (x, k) =>
            `<b>${ABC[k]}</b> · ${etiqueta(c, x.s)} a ${eur(x.shown)}${x.p ? ` con ${x.p.t}${x.p.note ? ` (${x.p.note})` : ''}` : ''} → <b class="mono">${eurU(x.eff)}</b> ${el} ${c.uw}`,
        )
        .join('<br>') + barrasPrecio(offs.map((x) => x.eff), r.ok),
    truco:
      c.u === 'ud'
        ? `Pásalo todo a precio por ${c.uw}: primero aplica el descuento y luego divide entre las unidades del paquete. Para tantear, piensa en céntimos: «unos ${Math.round(c.p * 10) * 10} céntimos cada ${c.uw}».`
        : `Pásalo todo a precio por ${c.uw}: primero aplica el descuento y luego divide el precio entre la cantidad. Para tantear, compara con el formato más fácil (el de 1 ${c.uw} o el más redondo).`,
    stake: r2((worst - best) * big),
    motivo: `comprando ${etiqueta(c, big)}`,
    pasos,
    etiquetas: { productos: [c.k] },
    datos: { variante: 'barato', clave: c.k, dificultad: d, ofertas: offs.map((x) => ({ s: x.s, shown: x.shown, f: x.f })) },
  };
}

// Los tres precios por kilo, litro o unidad, como barras horizontales; la mejor, resaltada.
// Es un dibujo: el texto de arriba ya da los números.
function barrasPrecio(valores, mejor) {
  const max = Math.max(...valores);
  return `<div class="precios" aria-hidden="true">${valores
    .map((v, k) => `<div class="pb${k === mejor ? ' mejor' : ''}"><span class="pl">${ABC[k]}</span><span class="pt"><span style="width:${((v / max) * 100).toFixed(1)}%"></span></span><span class="pv">${eurU(v)}</span></div>`)
    .join('')}</div>`;
}

/* ======================================================================
   2 · ¿Chollo o timo?
   ====================================================================== */

function cholloEncadenados(R, op) {
  const { facil, dificil } = nivel(op);
  const O = facil ? ri(R, 4, 15) * 10 : dificil ? ri(R, 40, 150) - 0.01 : ri(R, 8, 30) * 5;
  // Descuentos de rebajas de verdad, lo bastante grandes para que sumarlos (la trampa de este tipo)
  // se aleje al menos un 20 % de la buena: (1 − a)(1 − b) ≥ 1,2 × (1 − a − b).
  const [a, b] = hastaQue(() => {
    const a = pick(R, facil ? [50, 60] : dificil ? [35, 40, 45, 50] : [40, 50, 60]);
    const b = pick(R, facil ? [20] : dificil ? [25, 30, 35] : [20, 25, 30]);
    return (100 - a) * (100 - b) >= 1.2 * 100 * (100 - a - b) + 1 ? [a, b] : null;
  });
  const [it, prod] = pick(R, sinUsar([['Un abrigo', 'abrigo'], ['Unas zapatillas', 'zapatillas'], ['Una cafetera', 'cafetera'], ['Un edredón', 'edredon'], ['Una chaqueta', 'chaqueta']], (x) => x[1], op.evitar));
  const tras1 = O * (1 - a / 100);
  const real = tras1 * (1 - b / 100);
  const trap = O * (1 - (a + b) / 100);
  // Trampas: sumar los descuentos, aplicar solo uno de los dos.
  const m = opciones(R, real, [trap, tras1, O * (1 - b / 100)], eur);
  return {
    // Domingos y fiestas, con las tiendas cerradas, se compra por internet.
    lead: tiendasCerradas(op)
      ? `${it} de <span class="was">${eur(O)}</span> sale en una tienda de internet con dos rebajas: <b>−${a}${NBSP}%</b> en el precio y <b>−${b}${NBSP}% extra</b> con un código al pagar.`
      : `${it} de <span class="was">${eur(O)}</span> lleva dos carteles: <b>−${a}${NBSP}%</b> en la etiqueta y <b>−${b}${NBSP}% extra</b> en caja.`,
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
    etiquetas: { productos: [prod] },
    datos: { variante: 'encadenados', dificultad: nivel(op).d, O, a, b },
  };
}

function cholloSubeBaja(R, op) {
  const nv = nivel(op);
  const X = nv.facil ? ri(R, 2, 8) * 10 : nv.dificil ? ri(R, 20, 90) - 0.01 : ri(R, 4, 16) * 5;
  const a = pick(R, segun(nv, [20, 50], [20, 25, 30, 50], [15, 25, 30, 35]));
  const [it, prod] = pick(R, sinUsar([['una tostadora', 'tostadora'], ['una plancha', 'plancha'], ['una batidora', 'batidora'], ['una freidora de aire', 'freidora']], (x) => x[1], op.evitar));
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
    etiquetas: { productos: [prod] },
    datos: { variante: 'subebaja', dificultad: nv.d, X, a },
  };
}

const FRACCION = { 3: 'un tercio', 4: 'una cuarta parte', 5: 'una quinta parte' };

function cholloReduflacion(R, op) {
  const nv = nivel(op);
  const [Gb, Ga] = pick(R, segun(nv, [[500, 400], [1000, 800], [1000, 750]], [[500, 400], [1000, 800], [250, 200], [1000, 750], [200, 150], [400, 300]], [[250, 200], [200, 150], [400, 300], [750, 600], [1250, 1000]]));
  const P = nv.facil ? ri(R, 2, 4) : p9(ri(R, 150, 450) / 100);
  const [it, prod] = pick(R, sinUsar([['Una bolsa de patatas fritas', 'patatas-fritas'], ['Una caja de cereales', 'cereales'], ['Un paquete de café', 'cafe'], ['Una tableta de chocolate', 'chocolate']], (x) => x[1], op.evitar));
  const real = (Gb / Ga - 1) * 100;
  const trap = ((Gb - Ga) / Gb) * 100;
  const m = opciones(R, real, [trap, 0], (x) => (x === 0 ? 'Nada: cuesta lo mismo' : `Un ${pc(x)}`));
  // El truco, con los números del caso: quitar 1/5 encarece 1/4; quitar 1/4 encarece 1/3.
  const quita = Math.round(Gb / (Gb - Ga));
  const sube = Math.round(Ga / (Gb - Ga));
  const kA = (P / Gb) * 1000;
  const kN = (P / Ga) * 1000;
  return {
    lead: `${it} sigue costando <b class="mono">${eur(P)}</b>, pero ahora trae <b>${Ga}${NBSP}g</b> en vez de <b>${Gb}${NBSP}g</b>.`,
    q: '¿Cuánto ha subido de verdad el precio?',
    ...m,
    exp: `Antes: ${eur(P)} por ${Gb}${NBSP}g → ${eur(kA)} el kilo. Ahora: ${eur(P)} por ${Ga}${NBSP}g → ${eur(kN)} el kilo. Sube un <b>${pc(real)}</b>: pagas lo mismo por menos.`,
    truco: `Si cambia el tamaño, compara el precio por kilo de antes y de ahora. Aquí, quitar ${FRACCION[quita]} del producto (${Gb - Ga}${NBSP}g de ${Gb}${NBSP}g) lo encarece ${FRACCION[sube]}: siempre más de lo que parece.`,
    stake: r2(kN - kA),
    motivo: 'por cada kilo',
    pasos: [
      paso(R, `Antes: ${eur(P)} por ${Gb}${NBSP}g. ¿A cuánto salía el kilo?`, kA, [P * (Gb / 1000), kN], eur, `En un kilo caben ${fN(1000 / Gb)} paquetes de ${Gb}${NBSP}g: ${eur(P)} × ${fN(1000 / Gb)} = ${eur(kA)}.`),
      paso(R, `Ahora: ${eur(P)} por ${Ga}${NBSP}g. ¿A cuánto sale el kilo?`, kN, [kA, kN * 1.2], eur, `${eur(P)} × 1000 ÷ ${Ga} = ${eur(kN)}.`),
      pasoFinal(`De ${eur(kA)} a ${eur(kN)} el kilo: ¿cuánto ha subido?`, m, `${eur(kN)} ÷ ${eur(kA)} = ${fmt(kN / kA, 3)}: sube un ${pc(real)}.`),
    ],
    etiquetas: { productos: [prod] },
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
  const prod = pick(
    R,
    sinUsar(
      [
        ['Tus galletas de siempre', 'galletas'],
        ['Tu cacao en polvo de siempre', 'cacao'],
        ['Tus cereales de siempre', 'cereales'],
      ],
      (x) => x[1],
      op.evitar,
    ),
  );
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
    etiquetas: { productos: [prod[1]] },
    datos: { variante: 'masgratis', dificultad: nv.d, S, P, P2 },
  };
}

export function gChollo(R, op = {}) {
  return pick(R, segunGrupo(op, [cholloEncadenados, cholloReduflacion], [cholloSubeBaja, cholloMasGratis]))(R, op);
}

/* ======================================================================
   3 · Ojo de buen cubero
   ====================================================================== */

const CUBERO = [
  { k: 'sobra', t: `Sí, y me sobran más de 2${E}` },
  { k: 'justo', t: `Sí, pero muy justo (menos de 2${E})` },
  { k: 'falta', t: 'No, me falta' },
];
// m = monedero − cesta. Frontera en 0 y en 2 €.
export const franjaCubero = (m) => (m >= 2 ? 'sobra' : m >= 0 ? 'justo' : 'falta');
// Distancia a la frontera más cercana.
export const bordeCubero = (m) => Math.min(Math.abs(m), Math.abs(m - 2));

// Una cesta de n productos del súper (sin repetir los que ya han salido hoy).
function cesta(R, facil, evitar, n = ri(R, 5, 6)) {
  const its = shuf(R, sinUsar(PRODUCTOS_SUPER, (x) => x[3], evitar))
    .slice(0, n)
    .map(([nombre, a, b, k]) => {
      let c = ri(R, Math.round(a * 100), Math.round(b * 100));
      c = facil ? Math.max(50, Math.round(c / 50) * 50) : c - (c % 10) + pick(R, [5, 9, 9, 0]);
      return [nombre, c, k];
    });
  const T = its.reduce((s, i) => s + i[1], 0) / 100;
  const rd = its.map((i) => Math.round(i[1] / 50) / 2);
  return { its: its.map(([nombre, c]) => [nombre, c / 100]), claves: its.map((i) => i[2]), T, rd, sumaRd: rd.reduce((a, b) => a + b, 0) };
}

const ticketCesta = (its, pie = '') => `<div class="ticket">${its.map((i) => `<div><span>${i[0]}</span><span>${eur(i[1])}</span></div>`).join('')}${pie}</div>`;
const TRUCO_CUBERO = 'Redondea cada precio al medio euro más cercano y suma. Unos redondeos suben y otros bajan, y el error casi se compensa.';
const pasoDosPrimeros = (R, its, rd) =>
  paso(R, `Redondea a medio euro los dos primeros: ${eur(its[0][1])} y ${eur(its[1][1])}. ¿Cuánto suman?`, rd[0] + rd[1], [rd[0] + rd[1] + 1, Math.max(0.5, rd[0] + rd[1] - 1)], eur, `${fN(rd[0])} + ${fN(rd[1])} = ${eur(rd[0] + rd[1])}.`);
const pasoTodos = (R, rd, sumaRd) => paso(R, 'Ahora redondea y suma todos: ¿cuánto da, más o menos?', sumaRd, [sumaRd + 2.5, sumaRd - 2.5, sumaRd + 5], eur, `${rd.map((x) => fN(x)).join(' + ')} = ${eur(sumaRd)}.`);

function cuberoSuma(R, op) {
  const { d, facil } = nivel(op);
  const { its, claves, T, rd, sumaRd } = hastaQue(() => {
    const c = cesta(R, facil, op.evitar);
    // El tanteo (redondear a medio euro) tiene que dar en el clavo.
    return Math.abs(c.sumaRd - c.T) <= 0.045 * c.T ? c : null;
  });
  const desl = { ...rangoDeslizador(R, T, T, pasoComodo(T)), valor: T, base: T, tipo: 'eur', etiqueta: 'Total de la cesta' };
  return {
    lead: 'Vas a la caja sin móvil a mano. Esto es lo que llevas en la cesta:',
    extra: ticketCesta(its),
    q: '¿Cuánto suma la cesta, más o menos?',
    deslizador: desl,
    exp: `Redondeando a medio euro: ${rd.map((x) => fN(x)).join(' + ')} = ${eur(sumaRd)}. La cuenta exacta da <b>${eur(T)}</b>.`,
    truco: TRUCO_CUBERO,
    stake: r2(Math.max(1, Math.round(T * 0.2 * 2) / 2)),
    motivo: 'que se pueden colar en caja sin que te des cuenta',
    pasos: [pasoDosPrimeros(R, its, rd), pasoTodos(R, rd, sumaRd)],
    etiquetas: { productos: claves },
    datos: { variante: 'cubero-suma', clave: 'cesta', dificultad: d, precios: its.map((i) => i[1]) },
  };
}

function cuberoMonedero(R, op) {
  const { d, facil, dificil } = nivel(op);
  const objetivo = pick(R, ['sobra', 'justo', 'falta']);
  const { its, claves, T, B, rd, sumaRd } = hastaQue(() => {
    const c = cesta(R, facil, op.evitar);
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
    lead: `Vas ${tiendasCerradas(op) ? 'a la tienda de 24 horas' : 'al súper'} con lo justo y sin móvil a mano. Esto es lo que llevas en la cesta:`,
    extra: ticketCesta(its, `<div class="tot"><span>En el monedero</span><span>${eur(B)}</span></div>`),
    q: '¿Te llega el dinero?',
    ...r,
    exp: `Redondeando a medio euro: ${rd.map((x) => fN(x)).join(' + ')} = ${eur(sumaRd)}. La cuenta exacta da ${eur(T)}, así que ${m >= 0 ? `<b>te sobran ${eur(m)}</b>` : `<b>te faltan ${eur(-m)}</b>`}.`,
    truco: TRUCO_CUBERO,
    stake: r2(Math.max(Math.abs(m), 1)),
    motivo: 'de margen',
    pasos: [pasoDosPrimeros(R, its, rd), pasoTodos(R, rd, sumaRd), pasoFinal(`La cesta ronda los ${eur(sumaRd)} y llevas ${eur(B)}. ¿Te llega?`, r, `${eur(B)} − ${eur(sumaRd)} = ${eur(B - sumaRd)}, más o menos.`)],
    etiquetas: { productos: claves },
    datos: { variante: 'cubero', clave: 'cesta', dificultad: d, precios: its.map((i) => i[1]), B },
  };
}

// Pagas con un billete: ¿cuánto te devuelven? Se tantea redondeando la cesta y contando hacia arriba.
function cuberoCambio(R, op) {
  const { d, facil } = nivel(op);
  const desl = op.formato === 'deslizador';
  const { its, claves, T, rd, sumaRd, B } = hastaQue(() => {
    const c = cesta(R, facil, op.evitar, ri(R, 4, 5));
    const B = c.T <= 16 && c.T >= 7 ? 20 : c.T >= 22 && c.T <= 44 ? 50 : null;
    if (!B) return null;
    const v = B - c.T;
    // El tanteo de medio euro lleva a la vuelta buena (dentro del 5 %, para que se pueda clavar).
    return v >= 4 && Math.abs(c.sumaRd - c.T) <= 0.04 * v ? { ...c, B } : null;
  });
  const v = r2(B - T);
  const comun = {
    lead: `Pagas con un billete de <b class="mono">${eur(B)}</b>, sin móvil a mano. Esto es lo que llevas:`,
    extra: ticketCesta(its),
    q: '¿Cuánto te tienen que devolver?',
    exp: `Redondeando a medio euro, la cesta son ${rd.map((x) => fN(x)).join(' + ')} = ${eur(sumaRd)}. Contando hacia arriba hasta ${eur(B)}: unos ${eur(B - sumaRd)}. Exacto: ${eur(B)} − ${eur(T)} = <b>${eur(v)}</b>.`,
    truco: 'Para saber la vuelta, redondea la cesta y cuenta hacia arriba hasta el billete, como en las tiendas: de 37,50 a 40 van 2,50, y de 40 a 50, otros 10.',
    stake: r2(Math.max(1, Math.round(v * 0.3 * 2) / 2)),
    motivo: 'de vuelta que se puede quedar en la caja',
    etiquetas: { productos: claves },
  };
  if (desl) {
    return {
      ...comun,
      deslizador: { ...rangoDeslizador(R, v, v, pasoComodo(v)), valor: v, base: v, tipo: 'eur', etiqueta: 'Lo que te devuelven' },
      pasos: [pasoTodos(R, rd, sumaRd), paso(R, `La cesta ronda los ${eur(sumaRd)} y pagas con ${eur(B)}. ¿Cuánto te devuelven, más o menos?`, B - sumaRd, [sumaRd, B - sumaRd + 5, B - sumaRd - 2], eur, `${eur(B)} − ${eur(sumaRd)} = ${eur(B - sumaRd)}.`)],
      datos: { variante: 'cambio-desl', clave: 'cambio', dificultad: d, precios: its.map((i) => i[1]), B },
    };
  }
  // Trampas: olvidarse de un producto o contar uno dos veces (de los que pesan en la vuelta).
  const otras = shuf(R, its.map((i) => i[1])).flatMap((x) => [v + x, v - x]);
  const m = opciones(R, v, otras, eur);
  return {
    ...comun,
    ...m,
    pasos: [pasoTodos(R, rd, sumaRd), pasoFinal(`La cesta ronda los ${eur(sumaRd)} y pagas con ${eur(B)}. ¿Cuánto te devuelven?`, m, `${eur(B)} − ${eur(sumaRd)} = ${eur(B - sumaRd)}, más o menos: ${eur(v)} exactos.`)],
    datos: { variante: 'cambio', clave: 'cambio', dificultad: d, precios: its.map((i) => i[1]), B },
  };
}

export function gCubero(R, op = {}) {
  const g = pick(R, segunGrupo(op, ['cesta'], ['cambio']));
  if (g === 'cambio') return cuberoCambio(R, op);
  return op.formato === 'deslizador' ? cuberoSuma(R, op) : cuberoMonedero(R, op);
}

/* ======================================================================
   4 · A escote
   ====================================================================== */

// Lo que cuesta una cuenta de bar para N, con pinta real: entre `porCabeza` euros por persona,
// redondeada a la decena de céntimo (48,60 €). Los días fáciles, a múltiplos de 5 €.
function cuentaDeBar(R, N, [lo, hi], facil) {
  if (facil) return 5 * ri(R, Math.ceil((N * lo) / 5), Math.floor((N * hi) / 5));
  return ri(R, Math.ceil(N * lo * 10), Math.floor(N * hi * 10)) / 10;
}

// La cena (o las copas) a escote con un 10 % de propina. estilo: 'cena' | 'copas'.
const PROPINA = {
  cena: { lead: 'Cena con amigos', porCabeza: [12, 25] },
  copas: { lead: 'Unas copas con amigos en una terraza', porCabeza: [8, 15] },
};
const TRUCO_PROPINA = 'Para sacar el 10 %, corre la coma un lugar a la izquierda. Suma primero la propina y reparte después.';

function escotePropina(R, op, estilo) {
  const { facil } = nivel(op);
  const e = PROPINA[estilo];
  const N = ri(R, 3, 6);
  const T = cuentaDeBar(R, N, e.porCabeza, facil);
  const ok = (T * 1.1) / N;
  const comun = {
    lead: `${e.lead}. La cuenta son <b class="mono">${eur(T)}</b> y queréis dejar un <b>10${NBSP}%</b> de propina. Sois <b>${N}</b>.`,
    q: '¿Cuánto pone cada uno?',
    exp: `El 10${NBSP}% de ${eur(T)} es ${eur(T * 0.1)}. Total con propina: ${eur(T * 1.1)}. Entre ${N}: <b>${eur(ok)}</b> cada uno.`,
    truco: TRUCO_PROPINA,
    stake: r2(T * 0.1 - (T * 0.1) / N),
    motivo: 'por cabeza',
    pasos: [
      paso(R, `¿Cuánto es el 10${NBSP}% de ${eur(T)}?`, T * 0.1, [T * 0.01, T * 0.2], eur, `Corre la coma un lugar: ${eur(T)} → ${eur(T * 0.1)}.`, undefined, null),
      paso(R, '¿Cuánto es la cuenta con la propina?', T * 1.1, [T + 10, T * 1.2], eur, `${eur(T)} + ${eur(T * 0.1)} = ${eur(T * 1.1)}.`),
      paso(R, `Entre ${N}, ¿cuánto pone cada uno?`, ok, [T / N, T / N + T * 0.1], eur, `${eur(T * 1.1)} ÷ ${N} = ${eur(ok)}.`),
    ],
    etiquetas: estilo === 'cena' ? { comida: 'cena' } : {},
  };
  if (op.formato === 'deslizador') {
    return {
      ...comun,
      deslizador: { ...rangoDeslizador(R, ok, ok, pasoComodo(ok)), valor: ok, base: ok, tipo: 'eur', etiqueta: 'Lo que pone cada uno' },
      datos: { variante: 'propina-desl', clave: estilo, dificultad: nivel(op).d, T, N },
    };
  }
  // Trampas: sin propina, propina entera para cada uno, un 20 %, restar la propina en vez de sumarla.
  return { ...comun, ...opciones(R, ok, [T / N, T / N + T * 0.1, (T * 1.2) / N, (T * 0.9) / N], eur), datos: { variante: 'propina', clave: estilo, dificultad: nivel(op).d, T, N } };
}

// Pregunta del revés: se sabe lo que ha puesto cada uno, propina incluida. ¿Cuánto era la cuenta?
function escotePropinaReves(R, op, estilo) {
  const { facil } = nivel(op);
  const e = PROPINA[estilo];
  const { N, T, P } = hastaQue(() => {
    const N = ri(R, 3, 6);
    const T = cuentaDeBar(R, N, e.porCabeza, facil);
    // Que cada parte salga en céntimos justos.
    return Math.round(T * 110) % N === 0 ? { N, T, P: Math.round(T * 110) / N / 100 } : null;
  });
  const total = r2(P * N);
  // Trampas: no quitar la propina, una persona de más o de menos.
  const m = opciones(R, T, [total, (P * (N - 1)) / 1.1, (P * (N + 1)) / 1.1], eur);
  return {
    lead: `${e.lead}. Sois <b>${N}</b>, habéis dejado un <b>10${NBSP}%</b> de propina y cada uno ha puesto <b class="mono">${eur(P)}</b>.`,
    q: '¿Cuánto era la cuenta, sin la propina?',
    ...m,
    exp: `Entre todos pusisteis ${N} × ${eur(P)} = ${eur(total)}. Eso es la cuenta más su 10${NBSP}%, o sea, la cuenta × 1,1: ${eur(total)} ÷ 1,1 = <b>${eur(T)}</b>. Ojo: quitarle un 10${NBSP}% a ${eur(total)} da ${eur(total * 0.9)}, un poco menos.`,
    truco: TRUCO_PROPINA,
    stake: r2(T * 0.1),
    motivo: 'de propina',
    pasos: [
      paso(R, '¿Cuánto pusisteis entre todos?', total, [total + P, total - P], eur, `${N} × ${eur(P)} = ${eur(total)}.`),
      pasoFinal(`Esos ${eur(total)} son la cuenta más un 10${NBSP}%. ¿Cuánto era la cuenta?`, m, `${eur(total)} ÷ 1,1 = ${eur(T)}.`),
    ],
    etiquetas: estilo === 'cena' ? { comida: 'cena' } : {},
    datos: { variante: 'propina-reves', clave: estilo, dificultad: nivel(op).d, N, P },
  };
}

// Lo que le toca a cada uno en el fin de semana y lo que se debe: [parte, a A, a L, lo que pone M].
// Los dos que pagaron ponen más de su parte, así que M (que no puso nada) les da a los dos.
export const repartoViaje = (X, Y) => {
  const S = (X + Y) / 3;
  return { S, aA: X - S, aL: Y - S, M: S };
};

function escoteViaje(R, op) {
  const nv = nivel(op);
  const [A, L, M] = pick(R, [['Ana', 'Luis', 'Marta'], ['Paco', 'Lucía', 'Jorge'], ['Irene', 'Sergio', 'Nuria'], ['Carmen', 'Dani', 'Rocío']]);
  // Un fin de semana para tres: el hotel y la gasolina. Los dos que pagaron ponen cada uno más
  // de un tercio del total (si no, quien puso la gasolina también le debería a quien puso el hotel,
  // y «¿cuánto le da M a A?» no sería lo que se le debe a A). El hotel cuesta más que la gasolina:
  // X entre 1,55 y 1,8 partes, Y = 3 partes − X (entre 1,2 y 1,45). Así lo que se le debe a A
  // (entre 0,55 y 0,8 partes) queda a más de un 20 % de «darle su parte entera».
  // Fácil: múltiplos de 5. Difícil: con céntimos.
  const { S, X } = hastaQue(() => {
    const S = nv.facil ? ri(R, 12, 22) * 5 : nv.dificil ? ri(R, 6000, 11000) / 100 : ri(R, 60, 110);
    const X = nv.facil ? ri(R, Math.ceil((1.55 * S) / 5), Math.floor((1.8 * S) / 5)) * 5 : nv.dificil ? ri(R, Math.round(S * 155), Math.round(S * 180)) / 100 : ri(R, Math.ceil(S * 1.55), Math.floor(S * 1.8));
    const Y = r2(3 * S - X);
    return X > S * 1.55 - 1e-9 && Y > S * 1.15 && X - S <= S / 1.2 ? { S, X } : null;
  });
  const Y = r2(3 * S - X);
  const v = r2(X - S);
  const aL = r2(Y - S);
  const comun = {
    lead: `Fin de semana entre tres. <b>${A}</b> pagó el hotel (<b class="mono">${eur(X)}</b>), <b>${L}</b> la gasolina (<b class="mono">${eur(Y)}</b>) y <b>${M}</b>, todavía nada.`,
    q: `Si todos ponen lo mismo, ¿cuánto le da ${M} a ${A}?`,
    exp: `Gasto total: ${eur(3 * S)}. Entre 3: ${eur(S)} por cabeza. ${A} puso ${eur(X)}, así que le deben <b>${eur(v)}</b>. ${L} puso ${eur(Y)} y le deben ${eur(aL)}. ${M} reparte sus ${eur(S)} entre los dos: ${eur(v)} + ${eur(aL)} = ${eur(S)}.`,
    truco: 'Calcula primero la parte de cada uno. Después mira quién puso de más y quién de menos.',
    stake: r2(S - v),
    motivo: 'mal repartidos',
    pasos: [
      paso(R, '¿Cuánto se gastó entre todos?', 3 * S, [X + Y + 10, 2 * S], eur, `${eur(X)} + ${eur(Y)} = ${eur(3 * S)}.`),
      paso(R, '¿Cuánto le toca poner a cada uno?', S, [(3 * S) / 2, X / 2], eur, `${eur(3 * S)} ÷ 3 = ${eur(S)}.`),
      paso(R, `${A} puso ${eur(X)} y le tocaban ${eur(S)}. ¿Cuánto le tiene que dar ${M}?`, v, [S, X / 2, aL], eur, `${eur(X)} − ${eur(S)} = ${eur(v)}.`),
    ],
  };
  if (op.formato === 'deslizador') {
    return {
      ...comun,
      deslizador: { ...rangoDeslizador(R, v, v, pasoComodo(v)), valor: v, base: v, tipo: 'eur', etiqueta: `Lo que ${M} le da a ${A}` },
      datos: { variante: 'viaje-desl', clave: 'viaje', dificultad: nv.d, X, Y },
    };
  }
  // Trampas: darle su parte entera, lo que se le debe al otro, la mitad de lo que pagó, la mitad de la deuda.
  return { ...comun, ...opciones(R, v, [S, aL, X / 2, v / 2], eur), datos: { variante: 'viaje', clave: 'viaje', dificultad: nv.d, X, Y } };
}

// Bote para un regalo, con descuento de la tienda.
function escoteBote(R, op) {
  const nv = nivel(op);
  const amiga = pick(R, ['Lucía', 'Marta', 'Carmen', 'Irene', 'Rocío']);
  const [obj, prod] = pick(R, sinUsar([['unos auriculares', 'auriculares'], ['una mochila de viaje', 'mochila'], ['un perfume', 'perfume'], ['un reloj', 'reloj']], (x) => x[1], op.evitar));
  const N = ri(R, 4, 8);
  const dto = pick(R, segun(nv, [10, 20], [10, 20], [15, 25]));
  const X = nv.facil ? ri(R, 6, 15) * 10 : nv.dificil ? ri(R, 60, 150) - 0.01 : ri(R, 12, 30) * 5;
  const v = (X * (1 - dto / 100)) / N;
  const comun = {
    lead: `Regalo de cumpleaños para ${amiga}: ${obj} de <b class="mono">${eur(X)}</b>. La tienda os hace un <b>${dto}${NBSP}%</b> de descuento, y sois <b>${N}</b> a pagar.`,
    q: '¿Cuánto pone cada uno?',
    exp: `El ${dto}${NBSP}% de ${eur(X)} son ${eur((X * dto) / 100)}: el regalo queda en ${eur(X * (1 - dto / 100))}. Entre ${N}: <b>${eur(v)}</b> cada uno.`,
    truco: 'Para repartir algo con descuento, aplica el descuento al total y reparte después. O reparte y aplica el descuento a cada parte: sale lo mismo, pero hazlo una sola vez.',
    stake: r2((X * dto) / 100 / N),
    motivo: 'por cabeza',
    pasos: [
      paso(R, `¿Cuánto cuesta el regalo con el ${dto}${NBSP}% de descuento?`, X * (1 - dto / 100), [X, X * (1 - (2 * dto) / 100)], eur, `${eur(X)} − ${eur((X * dto) / 100)} = ${eur(X * (1 - dto / 100))}.`),
      paso(R, `Entre ${N}, ¿cuánto pone cada uno?`, v, [X / N, (X * (1 - dto / 100)) / (N - 1)], eur, `${eur(X * (1 - dto / 100))} ÷ ${N} = ${eur(v)}.`),
    ],
    etiquetas: { productos: [prod] },
  };
  if (op.formato === 'deslizador') {
    return {
      ...comun,
      deslizador: { ...rangoDeslizador(R, v, v, pasoComodo(v)), valor: v, base: v, tipo: 'eur', etiqueta: 'Lo que pone cada uno' },
      datos: { variante: 'bote-desl', clave: 'bote', dificultad: nv.d, X, N, dto },
    };
  }
  // Trampas: sin descuento, el descuento dos veces, repartir entre uno menos.
  return { ...comun, ...opciones(R, v, [X / N, (X * (1 - (2 * dto) / 100)) / N, (X * (1 - dto / 100)) / (N - 1)], eur), datos: { variante: 'bote', clave: 'bote', dificultad: nv.d, X, N, dto } };
}

// Días pares: la cena o el viaje. Impares: las copas o el bote para un regalo.
export function gEscote(R, op = {}) {
  const vs = segunGrupo(op, ['cena', 'viaje'], ['copas', 'bote']);
  const v = op.reves ? pick(R, vs.filter((x) => PROPINA[x])) : pick(R, vs);
  if (PROPINA[v]) return op.reves && op.formato !== 'deslizador' ? escotePropinaReves(R, op, v) : escotePropina(R, op, v);
  return v === 'viaje' ? escoteViaje(R, op) : escoteBote(R, op);
}

/* ======================================================================
   5 · Para seis
   ====================================================================== */

// [nombre, cantidad, unidad ('' si se cuenta), singular]. g: grupo de días (0 pares, 1 impares).
const RECS = [
  { g: 0, n: 'Gazpacho', b: 2, i: [['tomates', 500, 'g'], ['pimientos verdes', 1, '', 'pimiento verde'], ['aceite de oliva', 40, 'ml']] },
  { g: 0, n: 'Pisto', b: 3, i: [['tomates', 600, 'g'], ['calabacines', 2, '', 'calabacín'], ['pimientos rojos', 2, '', 'pimiento rojo'], ['cebollas', 1, '', 'cebolla']] },
  { g: 0, n: 'Tortilla de patatas', b: 4, i: [['patatas', 800, 'g'], ['huevos', 6, '', 'huevo'], ['aceite de oliva', 200, 'ml'], ['cebollas', 1, '', 'cebolla']] },
  { g: 0, n: 'Paella', b: 4, i: [['arroz', 400, 'g'], ['pollo', 600, 'g'], ['judías verdes', 200, 'g'], ['tomates', 2, '', 'tomate']] },
  { g: 0, n: 'Lentejas con chorizo', b: 8, i: [['lentejas', 600, 'g'], ['zanahorias', 4, '', 'zanahoria'], ['chorizo', 400, 'g']] },
  { g: 1, n: 'Crema de calabacín', b: 2, i: [['calabacines', 2, '', 'calabacín'], ['patatas', 1, '', 'patata'], ['caldo', 400, 'ml'], ['quesitos', 2, '', 'quesito']] },
  { g: 1, n: 'Macarrones con tomate', b: 3, i: [['macarrones', 300, 'g'], ['tomate frito', 250, 'g'], ['queso rallado', 60, 'g']] },
  { g: 1, n: 'Arroz con leche', b: 4, i: [['arroz', 200, 'g'], ['leche', 1000, 'ml'], ['azúcar', 160, 'g']] },
  { g: 1, n: 'Salmorejo', b: 4, i: [['tomates', 1000, 'g'], ['pan del día anterior', 200, 'g'], ['huevos duros', 2, '', 'huevo duro'], ['aceite de oliva', 100, 'ml']] },
  { g: 1, n: 'Bizcocho de yogur', b: 8, i: [['harina', 300, 'g'], ['huevos', 4, '', 'huevo'], ['azúcar', 200, 'g']] },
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

const listaReceta = (r) => `<div class="ticket">${r.i.map(([n2, a2, u2, s2]) => `<div><span>${mayus(n2)}</span><span>${cantidad(a2, u2, n2, s2)}</span></div>`).join('')}</div>`;

export function gSeis(R, op = {}) {
  const nv = nivel(op);
  const N = 6;
  // Fácil: recetas para 2 o 3 (multiplicar). Difícil: para 4 u 8 (mitades y cuartos).
  // Los días pares salen unas recetas y los impares otras.
  const recetas = RECS.filter((r) => segun(nv, [2, 3], [2, 3, 4, 8], [4, 8]).includes(r.b) && segunGrupo(op, [0], [1]).includes(r.g));
  // Se cocina para la cena: es la cena del día.
  const etiquetas = { comida: 'cena' };
  return hastaQue(() => {
    const r = pick(R, recetas);
    const [n, a, u, sg] = pick(R, r.i);
    const ok = (a * N) / r.b;
    const per = a / r.b;
    if (!Number.isInteger(ok)) return null;
    const q = (x) => cantidad(x, u, n, sg);
    const veces = (x) => `× ${fN(x)}`;
    const pasoVeces = paso(R, `La receta es para ${r.b} y vais a ser 6. ¿Por cuánto hay que multiplicar?`, N / r.b, [r.b / N, N - r.b, 2], veces, `6 ÷ ${r.b} = ${fN(N / r.b)}: ${TIP[r.b].split(':')[0].toLowerCase()}.`, undefined, null);
    const datos = { dificultad: nv.d, clave: r.n, a, b: r.b, contable: !u };

    if (op.reves) {
      // Pregunta del revés: se sabe lo que se ha usado para 6. ¿Cuánto pedía la receta?
      // Trampas: multiplicar en vez de dividir, no cambiar nada, sumar o restar personas.
      let ds = [(ok * N) / r.b, ok, u ? 0 : ok - (N - r.b), a + per, a - per].filter((x) => x > 0 && x !== a && (u || Number.isInteger(x)));
      ds = shuf(R, [...new Set(ds)]);
      let m;
      try {
        m = opciones(R, a, ds, q);
      } catch {
        return null; // sin trampas creíbles a los dos lados: otra receta u otro ingrediente
      }
      return {
        lead: `Has hecho <b>${r.n.toLowerCase()}</b> para <b>6</b> con <b>${q(ok)}</b> de ${n}, adaptando una receta para <b>${r.b} personas</b>.`,
        q: `¿Qué cantidad de ${n} pedía la receta?`,
        ...m,
        exp: `Para 1 persona: ${fN(ok)} ÷ 6 = ${fN(per)}${u ? NBSP + u : ''}. Para ${r.b}: ${fN(per)} × ${r.b} = <b>${q(a)}</b>.`,
        truco: TIP[r.b],
        stake: ri(R, 2, 4),
        motivo: 'en ingredientes que sobran o faltan',
        pasos: [pasoVeces, paso(R, `¿Cuánta cantidad de ${n} toca por persona?`, per, [ok / r.b, per * 2], q, `${q(ok)} ÷ 6 = ${q(per)}.`, [per * 1.5, per / 2, per * 3]), pasoFinal(`Y para ${r.b} personas, ¿cuánta?`, m, `${q(per)} × ${r.b} = ${q(a)}.`)],
        etiquetas,
        datos: { variante: 'seis-reves', usado: ok, ...datos },
      };
    }

    // Trampas, errores de verdad: el doble, no cambiar nada, una persona de más o de menos,
    // sumar personas en vez de multiplicar. Todas entre la mitad y el triple de la buena.
    let ds = [a * 2, a, ok + per, ok - per, u ? 0 : a + N - r.b].filter((x) => x && x > 0 && x !== ok && Number.isInteger(x) && x >= ok / 2 && x <= ok * 3);
    ds = shuf(R, [...new Set(ds)]);
    // Cantidades enteras: sin reserva de × 1,5. Hacen falta trampas a los dos lados.
    if (!ds.some((x) => x < ok) || !ds.some((x) => x > ok)) return null;
    let m;
    try {
      m = opciones(R, ok, ds, q, []);
    } catch {
      return null; // trampas demasiado cerca de la buena (menos de un 20 %): otro ingrediente
    }
    return {
      lead: `Receta de <b>${r.n.toLowerCase()}</b> para <b>${r.b} personas</b>. Esta noche cenáis <b>6</b>.`,
      extra: listaReceta(r),
      q: `¿Qué cantidad de ${n} necesitas?`,
      ...m,
      exp: `Para 1 persona: ${fN(a)} ÷ ${r.b} = ${fN(per)}${u ? NBSP + u : ''}. Para 6: ${fN(per)} × 6 = <b>${q(ok)}</b>.`,
      truco: TIP[r.b],
      stake: ri(R, 2, 4),
      motivo: 'en ingredientes que sobran o faltan',
      pasos: [pasoVeces, paso(R, `¿Cuánta cantidad de ${n} toca por persona?`, per, [a / 2, per * 2], q, `${q(a)} ÷ ${r.b} = ${q(per)}.`, [per * 1.5, per / 2, per * 3]), paso(R, `Y para 6 personas, ¿cuánta?`, ok, ds, q, `${q(per)} × 6 = ${q(ok)}.`, [])],
      etiquetas,
      datos: { variante: 'seis', ...datos },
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
  const [t, prod] = pick(
    R,
    sinUsar(hh >= 10 && hh <= 19 ? [['comprar el pan', 'pan'], ['sacar dinero'], ['pasar por la farmacia'], ['recoger un paquete']] : [['comprar el pan', 'pan'], ['sacar dinero'], ['pasar por la farmacia'], ['comprar el periódico', 'periodico']], (x) => x[1] || [], op.evitar),
  );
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
      paso(R, `Si ahora son las ${hm(now)}, ¿a qué hora llegas a la parada?`, arr, [arr - 10, arr + 10, now + w], hm, `Hasta las ${hm((hh + 1) * 60)} van ${toH} min; ${w + c >= toH ? `te quedan ${w + c - toH}: las ${hm(arr)}` : `te sobra hora: las ${hm(arr)}`}.`, undefined, undefined, separadasDesde(now)),
      pasoFinal(`Llegas a las ${hm(arr)} y sale a las ${hm(bus)}. ¿Lo coges?`, r, d >= 0 ? `Te sobran ${d} min.` : `Te faltan ${-d} min.`),
    ],
    etiquetas: prod ? { productos: [prod] } : {},
    datos: { variante: 'autobus', clave: 'autobus', dificultad: nivel(op).d, now, w, c, bus },
  };
}

// El tren, de dos maneras que encajen con el resto del día:
// · «viajas»: vas en el tren; hasta que llegas no puede pasar nada más en tu ciudad;
// · «recoges»: llega otra persona y vas a la estación a esperarla.
// op.horas: las horas de las demás situaciones del día (si las hay).
function llegoTren(R, op) {
  const nv = nivel(op);
  const [quien, la] = pick(R, [['Tu hermana', 'la'], ['Tu padre', 'lo'], ['Una amiga', 'la']]);
  let t;
  for (let k = 0; k < 40 && !t; k++) {
    let mm, M;
    do {
      // Fácil: cuartos de hora. Difícil: minutos más raros y viajes más largos.
      mm = pick(R, segun(nv, [30, 45], [25, 30, 35, 40, 45, 50, 55], [35, 40, 50, 55]));
      M = pick(R, segun(nv, [45], [25, 35, 40, 45, 50, 55], [35, 40, 50, 55]));
    } while (mm + M <= 60);
    // En «Un día cualquiera», el tren sale en la hora de la línea de tiempo (los minutos, de la lista).
    const hDep = ri(R, 7, 12); // el deslizador llega hasta un 75 % más del viaje: antes de medianoche
    let dep = (op.hora != null ? Math.floor(op.hora / 60) : hDep) * 60 + mm;
    if (op.hora != null && dep < op.hora) dep += 60; // el tren sale después de «ahora»
    const H = nv.facil ? ri(R, 1, 2) : nv.dificil ? ri(R, 2, 4) : ri(R, 1, 4);
    const arr = dep + H * 60 + M;
    const ahora = op.hora != null ? op.hora : dep;
    const modos = [];
    if (!hayHoraEntre(op.horas, ahora, arr + 15)) modos.push('viajas');
    if (!hayHoraEntre(op.horas, arr - 15, arr + 30)) modos.push('recoges');
    if (modos.length || k === 39) t = { mm, M, dep, H, arr, ahora, modo: modos.length ? pick(R, modos) : 'recoges' };
  }
  const { mm, M, dep, H, arr, ahora, modo } = t;
  const dur = H * 60 + M;
  const tras = dep + H * 60;
  const comun = {
    lead:
      modo === 'viajas'
        ? `Tu tren sale a las <b class="mono">${hm(dep)}</b> y el viaje dura <b>${H}${NBSP}h y ${M}${NBSP}min</b>. ${quien} va a recogerte a la estación.`
        : `${quien} viene a verte en tren: sale a las <b class="mono">${hm(dep)}</b> y el viaje dura <b>${H}${NBSP}h y ${M}${NBSP}min</b>. Vas a recoger${la} a la estación.`,
    q: modo === 'viajas' ? '¿A qué hora le dices que llegas?' : '¿A qué hora tienes que estar en la estación?',
    exp: `${hm(dep)} + ${H}${NBSP}h = ${hm(tras)}. Sumar ${M}${NBSP}min pasa de la hora en punto: ${60 - mm}${NBSP}min hasta las ${hm((Math.floor(tras / 60) + 1) * 60)} y ${M - (60 - mm)} más. ${modo === 'viajas' ? 'Llegas' : 'Llega'} a las <b>${hm(arr)}</b>.`,
    truco: 'Suma primero las horas y luego los minutos. Al pasar de 60 minutos, se suma una hora más.',
    stake: 3,
    motivo: 'de aparcamiento esperando',
    pasos: [
      paso(R, `Suma primero las horas: ${hm(dep)} + ${H}${NBSP}h. ¿Qué hora es?`, tras, [tras + 60, tras - 60, dep + M], hm, `${hm(dep)} + ${H}${NBSP}h = ${hm(tras)}.`, undefined, undefined, separadasDesde(dep)),
      paso(R, `Ahora suma los ${M}${NBSP}min a las ${hm(tras)}. ¿A qué hora ${modo === 'viajas' ? 'llegas' : 'llega'}?`, arr, [arr - 60, arr + 60, tras + M - 40], hm, `${60 - mm}${NBSP}min hasta las ${hm((Math.floor(tras / 60) + 1) * 60)} y ${M - (60 - mm)} más: las ${hm(arr)}.`, undefined, undefined, separadasDesde(dep)),
    ],
    // Mientras vas en el tren no estás en tu ciudad; si recoges a alguien, estás en la estación.
    etiquetas: modo === 'viajas' ? { fuera: [ahora, arr + 15] } : { ocupado: [arr - 15, arr + 30] },
  };
  const datos = { clave: 'tren', modo, dificultad: nv.d, dep, H, M };
  if (op.formato === 'deslizador') {
    return {
      ...comun,
      deslizador: { ...rangoDeslizador(R, arr, dur, pasoComodo(dur, 'hora'), { minimo: dep + 15, maximo: 23 * 60 + 55 }), valor: arr, base: dur, tipo: 'hora', etiqueta: modo === 'viajas' ? 'Hora de llegada' : 'Hora en la estación' },
      datos: { variante: 'tren-desl', ...datos },
    };
  }
  // Trampas: una hora de más o de menos al pasar de 60 minutos; media hora de más o de menos;
  // olvidar los minutos o las horas. Separadas al menos un 20 % de la duración del viaje.
  return { ...comun, ...opciones(R, arr, [arr - 60, arr + 60, arr - 30, arr + 30, tras, dep + M], hm, [], undefined, separadasDesde(dep)), datos: { variante: 'tren', ...datos } };
}

// Llevar a alguien al colegio: ¿a qué hora hay que salir, como muy tarde? Se cuenta hacia atrás.
// El colegio, solo los días lectivos (op.calendario, ver calendario en azar.js). Los demás días,
// la misma cuenta con otro sitio: el campamento urbano en vacaciones, el partido el sábado y una
// excursión el domingo o un festivo.
const DESTINOS = {
  colegio: (quien, T) => `Llevas a ${quien} al colegio, que abre la puerta a las ${T}.`,
  campamento: (quien, T) => `Son vacaciones y llevas a ${quien} al campamento urbano, que empieza a las ${T}.`,
  partido: (quien, T) => `Es sábado y ${quien} juega un partido de fútbol: hay que estar en el campo a las ${T}.`,
  excursion: (quien, T) => `Lleváis a ${quien} a una excursión: el autocar sale de la plaza a las ${T}.`,
};
export function destinoCole(cal) {
  if (!cal || cal.lectivo) return 'colegio';
  if (cal.laborable) return 'campamento';
  return cal.semana === 6 ? 'partido' : 'excursion';
}

function llegoCole(R, op) {
  const nv = nivel(op);
  const destino = destinoCole(op.calendario);
  const ahora = op.hora != null ? op.hora : ri(R, 90, 102) * 5;
  const [quien, art] = pick(R, [['tu sobrino', 'él'], ['tu hija', 'ella'], ['tu hermano pequeño', 'él'], ['la hija de tu vecina', 'ella']]);
  const { T, w, p } = hastaQue((k) => {
    const T = pick(R, nv.facil ? [510, 540] : [510, 525, 540, 555]); // 8:30 … 9:15
    const w = nv.facil ? pick(R, [15, 20, 25, 30]) : ri(R, 12, 32);
    const p = nv.facil ? pick(R, [5, 10]) : ri(R, 4, 12);
    const sal = T - w - p;
    // Salís después de «ahora», y nada más del día pasa mientras vais de camino.
    // Además, hay que cruzar la hora en punto (si no, es una resta sin truco).
    if (sal < ahora + 5 || Math.floor(sal / 60) === Math.floor(T / 60)) return null;
    if (k < 3000 && hayHoraEntre(op.horas, ahora, T)) return null;
    return { T, w, p };
  });
  const v = T - w - p;
  const base = w + p;
  const comun = {
    lead: `${DESTINOS[destino](quien, `<b class="mono">${hm(T)}</b>`)} Andando tardáis <b>${w}${NBSP}min</b>, y antes paráis <b>${p}${NBSP}min</b> a recoger a un amigo de ${art}.`,
    q: '¿A qué hora tenéis que salir, como muy tarde?',
    exp: `En total, ${w} + ${p} = ${base}${NBSP}min. Hacia atrás desde las ${hm(T)}: ${T % 60 ? `${T % 60}${NBSP}min hasta las ${hm(T - (T % 60))} y ${base - (T % 60)} más` : `${base}${NBSP}min antes de la hora en punto`}: salís a las <b>${hm(v)}</b>.`,
    truco: 'Para saber a qué hora salir, suma todo lo que vas a tardar y réstalo de la hora de llegada: primero hasta la hora en punto y luego el resto.',
    stake: ri(R, 3, 5),
    motivo: 'de desayuno en la cafetería si llegáis tarde',
    pasos: [
      paso(R, '¿Cuántos minutos tardáis en total?', base, [w, base + 10, Math.abs(w - p)], (x) => `${x}${NBSP}min`, `${w} + ${p} = ${base}${NBSP}min.`),
    ],
    // Mientras vais, no puede pasar nada más del día. El colegio, solo en días lectivos.
    etiquetas: destino === 'colegio' ? { ocupado: [v, T], dias: 'lectivos' } : { ocupado: [v, T] },
  };
  const datos = { clave: 'cole', dificultad: nv.d, T, w, p, ahora, destino };
  if (op.formato === 'deslizador') {
    return {
      ...comun,
      pasos: [...comun.pasos, paso(R, `${base}${NBSP}min antes de las ${hm(T)}, ¿qué hora es?`, v, [v + 10, v - 10, T - 60 + base, v + p, v - p], hm, `Las ${hm(v)}.`, [], undefined, separadasDesde(T, -1))],
      deslizador: { ...rangoDeslizador(R, v, base, pasoComodo(base, 'hora'), { origen: T, minimo: 6 * 60 }), valor: v, base, tipo: 'hora', etiqueta: 'Hora de salir' },
      datos: { variante: 'cole-desl', ...datos },
    };
  }
  // Trampas: olvidar la parada, contarla dos veces, restar mal al pasar la hora en punto (9:00 − 35 min → 8:35).
  const m = opciones(R, v, [v + p, v - p, T - 60 + base, v + 10, v - 10, v + 15, v - 15], hm, [], undefined, separadasDesde(T, -1));
  return { ...comun, ...m, pasos: [...comun.pasos, pasoFinal(`Tardáis ${base}${NBSP}min y hay que estar a las ${hm(T)}. ¿A qué hora salís?`, m, `${hm(T)} − ${base}${NBSP}min = ${hm(v)}.`)], datos: { variante: 'cole', ...datos } };
}

// Días pares: el autobús o el tren. Impares: llevar a alguien al colegio (o adonde toque ese día).
export function gLlego(R, op = {}) {
  const vs = segunGrupo(op, ['autobus', 'tren'], ['cole']).filter((v) => op.formato !== 'deslizador' || v !== 'autobus');
  const v = pick(R, vs);
  return v === 'autobus' ? llegoAutobus(R, op) : v === 'tren' ? llegoTren(R, op) : llegoCole(R, op);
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

// Días pares, el gimnasio; impares, el metro.
export function gCuota(R, op = {}) {
  return pick(R, segunGrupo(op, [cuotaGimnasio], [cuotaMetro]))(R, op);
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
  const [it, prod] = pick(R, sinUsar([['Una televisión', 'tele'], ['Un móvil', 'movil'], ['Un sofá', 'sofa'], ['Una lavadora', 'lavadora']], (x) => x[1], op.evitar));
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
    etiquetas: { productos: [prod] },
  };
  if (op.formato === 'deslizador') {
    return {
      ...comun,
      deslizador: { ...rangoDeslizador(R, extra, extra, pasoComodo(extra)), valor: extra, base: extra, tipo: 'eur', etiqueta: 'Lo que pagas de más' },
      datos: { variante: 'plazos-desl', clave: 'plazos', dificultad: nv.d, C, n, q },
    };
  }
  // Trampas: nada, contar un plazo de más o de menos, una cuota.
  return { ...comun, ...opciones(R, extra, [0, extra + q, extra - q, q], (x) => (x === 0 ? 'Nada, sale igual' : eur(x))), datos: { variante: 'plazos', clave: 'plazos', dificultad: nv.d, C, n, q } };
}

// La tarjeta del súper: cuota al año y un descuento en todo. ¿Cuánto ahorras, ya pagada?
function penaTarjeta(R, op) {
  const nv = nivel(op);
  const { W, dto, X, v } = hastaQue(() => {
    const W = nv.facil ? ri(R, 4, 8) * 10 : ri(R, 30, 85);
    const dto = pick(R, segun(nv, [5, 10], [2, 3, 5], [2, 3, 4]));
    const X = pick(R, [15, 20, 25, 30, 36]);
    const v = (W * 52 * dto) / 100 - X;
    return v >= 12 && v <= 200 ? { W, dto, X, v } : null;
  });
  const anual = (W * 52 * dto) / 100;
  const tienda = pick(R, ['El súper de tu barrio', 'La droguería de la esquina', 'La frutería del mercado']);
  const comun = {
    lead: `${tienda} saca su tarjeta: <b class="mono">${eur(X)}</b> al año y un <b>${dto}${NBSP}%</b> de descuento en todo. Gastas allí unos <b class="mono">${eur(W)}</b> a la semana.`,
    q: '¿Cuánto ahorras en un año, ya pagada la tarjeta?',
    exp: `Al año gastas ${eur(W)} × 52 = ${eur(W * 52)}. El ${dto}${NBSP}% son ${eur(anual)}. Menos los ${eur(X)} de la tarjeta: ahorras <b>${eur(v)}</b>.`,
    truco: 'Una tarjeta con cuota compensa si el descuento de todo el año pasa de la cuota: lo que gastas a la semana × 52 × el descuento.',
    stake: r2(Math.max(2, X / 3)),
    motivo: 'de cuota',
    pasos: [
      paso(R, `¿Cuánto gastas allí en un año (52 semanas)?`, W * 52, [W * 12, W * 48 + 100], eur, `${eur(W)} × 52 = ${eur(W * 52)}.`),
      paso(R, `¿Cuánto es el ${dto}${NBSP}% de ${eur(W * 52)}?`, anual, [anual * 2, anual / 2], eur, `El 1${NBSP}% es ${eur((W * 52) / 100)}; el ${dto}${NBSP}%, ${eur(anual)}.`),
    ],
  };
  if (op.formato === 'deslizador') {
    return {
      ...comun,
      deslizador: { ...rangoDeslizador(R, v, v, pasoComodo(v)), valor: v, base: v, tipo: 'eur', etiqueta: 'Lo que ahorras al año' },
      pasos: [...comun.pasos, paso(R, `Ahorras ${eur(anual)} y la tarjeta cuesta ${eur(X)}. ¿Cuánto ahorras de verdad?`, v, [anual, v - X], eur, `${eur(anual)} − ${eur(X)} = ${eur(v)}.`)],
      datos: { variante: 'tarjeta-desl', clave: 'tarjeta', dificultad: nv.d, W, dto, X },
    };
  }
  // Trampas: olvidar la cuota, contar 12 semanas (un mes por semana), restar la cuota dos veces.
  const m = opciones(R, v, [anual, (W * 12 * dto) / 100 - X, v - X], eur);
  return {
    ...comun,
    ...m,
    pasos: [...comun.pasos, pasoFinal(`Ahorras ${eur(anual)} y la tarjeta cuesta ${eur(X)}. ¿Cuánto ahorras de verdad?`, m, `${eur(anual)} − ${eur(X)} = ${eur(v)}.`)],
    datos: { variante: 'tarjeta', clave: 'tarjeta', dificultad: nv.d, W, dto, X },
  };
}

// Días pares, los plazos; impares, la gasolinera o la tarjeta del súper.
export function gPena(R, op = {}) {
  const vs = segunGrupo(op, [penaPlazos], [penaGasolinera, penaTarjeta]).filter((g) => op.formato !== 'deslizador' || g !== penaGasolinera);
  return pick(R, vs)(R, op);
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
  // Por arriba: «En juego: 10,00 € de los 41,26 € de recargo.» Por abajo, el motivo dejaría de ser
  // verdad («2,00 € por cada kilo» cuando la diferencia era de 0,56 €): solo «En juego: 2,00 €».
  return real > stake ? { ...r, stake, motivo: `de los ${eur(real)} ${r.motivo}` } : { ...r, stake, motivo: '' };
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
  escote: [1260, 1300, 'Por la noche, con amigos'],
  factura: [1365, 1395, 'Ya en casa, por la noche'],
  viajar: [1400, 1430, 'En el sofá, pensando en las vacaciones'],
};

// El rótulo de la hora tiene que describir lo que pasa: algunas variantes llevan el suyo.
export const MOMENTO_VARIANTE = {
  viaje: 'Por la noche, echando cuentas del viaje',
  bote: 'Por la noche, en el chat del regalo',
};
// Domingos y fiestas, con el súper y las tiendas cerradas: la compra es en una tienda de 24 horas
// y lo demás, por internet o de camino (ver tiendasCerradas en comun.js).
export const MOMENTO_CERRADO = {
  barato: 'En la tienda de 24 horas',
  racion: 'En la tienda de 24 horas, mirando etiquetas',
  raciones: 'En la tienda de 24 horas, mirando etiquetas',
  yogur: 'En la tienda de 24 horas, mirando etiquetas',
  ticket: 'Al salir de la tienda de 24 horas',
  encadenados: 'A media mañana, mirando ofertas en internet',
  subebaja: 'A media mañana, mirando ofertas en internet',
  reduflacion: 'A media mañana, mirando ofertas en internet',
  masgratis: 'A media mañana, mirando ofertas en internet',
  plazos: 'Por la tarde, mirando una tienda en internet',
  gasolinera: 'Por la tarde, de vuelta en coche',
  tarjeta: 'Por la tarde, mirando un folleto',
};
// Las que pasan en una tienda, solo en horario comercial (de 9:00 a 21:30).
export const HORARIO_COMERCIAL = [540, 1290];
export const EN_TIENDA = new Set(['barato', 'encadenados', 'subebaja', 'reduflacion', 'masgratis', 'cubero', 'cubero-suma', 'cambio', 'ticket', 'plazos', 'racion', 'raciones', 'yogur']);
const varianteBase = (r) => String((r.datos && r.datos.variante) || '').replace(/-(desl|reves)$/, '');

// Rótulo y etiquetas del momento de una situación ya generada. En las tiendas: horario comercial
// y, salvo los días que cierran (cuando la situación ya pasa en la tienda de 24 horas o en internet),
// la etiqueta de días de comercio.
function enSuMomento(r, cal) {
  const v = varianteBase(r);
  const cerrado = Boolean(cal && cal.cierranTiendas);
  const momento = (cerrado && MOMENTO_CERRADO[v]) || MOMENTO_VARIANTE[v] || MOMENTOS[r.tipo][2];
  if (!EN_TIENDA.has(v)) return { ...r, momento };
  return { ...r, momento, etiquetas: { ...r.etiquetas, horario: HORARIO_COMERCIAL, ...(cerrado ? {} : { dias: 'comercio' }) } };
}

export function horaDe(tipo, semilla) {
  const [desde, hasta] = MOMENTOS[tipo];
  return desde + Math.floor(rngDe(semilla)() * ((hasta - desde) / 5)) * 5;
}

// Clave de la variante de una ronda, para que no se repita en días seguidos
// (el producto en «El más barato», la receta en «Para seis», la variante en el resto).
export const claveDe = (r) => (r.datos && (r.datos.clave || String(r.datos.variante).replace(/-(desl|reves)$/, ''))) || '';

// Grupo de variantes de un día: los pares, unas; los impares, otras (ver segunGrupo en comun.js).
export const grupoDelDia = (dia) => mod(dia, 2);

// Pregunta del revés, de vez en cuando (4 de cada 10 partidas, una situación):
// · en «Para seis» y «A escote», se da el resultado y se pregunta por la situación de partida;
// · en el resto, se da primero el truco (el del cuaderno) y se pide que se aplique.
const CON_REVES = ['seis', 'escote'];
function elegirReves(base, ids, desl) {
  const R = rngDe(base + '-reves');
  if (R() >= 0.4) return null;
  const id = pick(R, ids.filter((x) => !desl.includes(x) && !x.startsWith('pesetas-')));
  return { id, modo: CON_REVES.includes(id.split('~')[0]) ? 'resultado' : 'truco' };
}

function conTrucoPrimero(r) {
  const t = TRUCOS.find((x) => x.id === trucoDe(r));
  return t ? { ...r, reves: 'truco', antes: t.texto } : r;
}

// Cuántas veces se prueba otra semilla para que una situación encaje con el resto del día.
const INTENTOS = 60;

// Las rondas de una partida. Cada una usa su propia semilla derivada.
// Las de pesetas se llaman «pesetas-1», «pesetas-2»…, todas del tipo «pesetas»;
// la segunda del tipo a reforzar, «id~2».
// «Un día cualquiera»: primero se sortean las horas; luego se generan las situaciones de la mañana
// a la noche, cada una sabiendo qué productos han salido ya y a qué horas pasan las demás. Si
// una choca con otra (el mismo producto, dos cenas, compras mientras vas en el tren…), se prueba
// con otra semilla (y otra hora dentro de su franja).
// `dia`: el número del día (en las partidas libres, el de hoy, si se da): con él, las situaciones
// encajan con el calendario (nada de colegio en sábado, domingo, fiestas ni vacaciones).
export function crearRondas({ diaria, dia, semilla, refuerzo = null, dificultad }) {
  const base = diaria ? 'tanteo-' + dia : semilla;
  const ids = diaria ? tiposDelDia(dia) : tiposLibres(base, refuerzo);
  const dif = dificultad || (diaria ? dificultadDelDia(dia) : 4);
  const grupo = diaria ? grupoDelDia(dia) : null;
  const candidatos = ids.filter((id) => CON_DESLIZADOR.includes(id));
  const desl = shuf(rngDe(base + '-deslizador'), candidatos).slice(0, DESLIZADORES_POR_PARTIDA);
  const variantesPta = shuf(rngDe(base + '-pesetas'), [0, 1, 2]);
  const reves = elegirReves(base, ids, desl);
  const cal = dia != null ? calendario(dia) : null;

  const plan = ids
    .map((id) => {
      const tipo = id.startsWith('pesetas-') ? 'pesetas' : id.split('~')[0];
      return { id, tipo, hora: horaDe(tipo, base + '-hora-' + id) };
    })
    .sort((a, b) => a.hora - b.hora);

  const hechas = [];
  for (const p of plan) {
    const pendientes = plan.filter((q) => q !== p && !hechas.some((h) => h.id === q.id)).map((q) => ({ hora: q.hora }));
    const otras = [...hechas, ...pendientes];
    const evitar = new Set(hechas.flatMap((h) => (h.etiquetas && h.etiquetas.productos) || []));
    let r;
    for (let k = 0; k < INTENTOS; k++) {
      const suf = k ? '#' + k : '';
      const hora = k ? horaDe(p.tipo, base + '-hora-' + p.id + suf) : p.hora;
      const R = rngDe(base + '-' + p.id + suf);
      const comun = { dificultad: dif, grupo, evitar, horas: otras.map((o) => o.hora), hora, calendario: cal };
      if (p.tipo === 'pesetas') {
        r = { id: p.id, tipo: p.tipo, name: TIPO_PESETAS[1], hora, ...gPesetas(R, { ...comun, variante: variantesPta[Number(p.id.slice(8)) - 1] }) };
      } else {
        const [, name, g] = POR_ID[p.tipo];
        // Si la pregunta del revés no encaja con el día, a la mitad de los intentos se deja.
        const alReves = reves && reves.id === p.id && k < INTENTOS / 2 ? reves.modo : null;
        r = { id: p.id, tipo: p.tipo, name, hora, ...g(R, { ...comun, formato: desl.includes(p.id) ? 'deslizador' : 'opciones', reves: alReves === 'resultado' }) };
        if (alReves === 'truco') r = conTrucoPrimero(r);
      }
      r = enSuMomento(r, cal);
      if (!problemasDelMomento(r, cal).length && !otras.some((o) => problemas(r, o).length)) break;
    }
    hechas.push(acotarEnJuego(r));
  }
  // De la mañana a la noche (sort es estable: a igual hora, el orden sorteado).
  return hechas.sort((a, b) => a.hora - b.hora);
}
