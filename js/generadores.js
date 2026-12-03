// Tanteo · generadores.js
// Un generador por tipo de situación. Cada uno recibe una función de azar R
// y devuelve:
//   lead, extra (visual opcional), q, opts (HTML), ok (índice correcto),
//   exp, truco, stake (euros en juego), motivo,
//   valores (valor de cada opción, para los tests) y datos (números de partida).
// Los textos son HTML generado aquí mismo: no entra nada del usuario.

import { ri, pick, shuf, r2, p9, fmt, eur, eurU, pct, pc, fN, hm, mayus, rngDe, NBSP } from './azar.js';

const ABC = 'ABC';

// Baraja opciones y valores a la vez y devuelve el índice correcto ya barajado.
function mezclar(R, opts, valores, ok) {
  const idx = shuf(R, opts.map((_, i) => i));
  return { opts: idx.map((i) => opts[i]), valores: idx.map((i) => valores[i]), ok: idx.indexOf(ok) };
}

// Repite un intento hasta que devuelva algo. Si no lo consigue, avisa (lo cazan los tests).
function hastaQue(intento, max = 2000) {
  for (let k = 0; k < max; k++) {
    const r = intento(k);
    if (r) return r;
  }
  throw new Error('Generador sin solución tras ' + max + ' intentos');
}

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

export function gBarato(R) {
  const c = pick(R, CATS);
  const offs = hastaQue(() => {
    const sizes = shuf(R, c.s).slice(0, 3);
    const mult = shuf(R, [0.84, 0.9, 0.97, 1.04, 1.12]).slice(0, 3);
    const pr = sizes.map(() => (R() < 0.5 ? pick(R, PROMOS) : null));
    if (!pr.some(Boolean)) pr[ri(R, 0, 2)] = pick(R, PROMOS);
    const o = sizes.map((s, j) => {
      const f = pr[j] ? pr[j].f : 1;
      const shown = p9((c.p * mult[j] * s) / f);
      return { s, p: pr[j], f, shown, eff: (shown * f) / s };
    });
    const e = o.map((x) => x.eff).sort((a, b) => a - b);
    return e[1] / e[0] >= 1.045 ? o : null;
  });

  const effs = offs.map((o) => o.eff);
  const best = Math.min(...effs);
  const worst = Math.max(...effs);
  const big = Math.max(...offs.map((o) => o.s));

  return {
    tri: true,
    lead: `Tres formatos de <b>${c.n.toLowerCase()}</b> en el estante. Se ha caído la etiqueta pequeña del precio por ${c.uw}, y los descuentos se aplican en caja.`,
    q: `¿Cuál sale más barato por ${c.uw}?`,
    opts: offs.map(
      (o, j) =>
        `<span class="lt">${ABC[j]}</span>${o.p ? `<span class="badge">${o.p.t}</span>` : ''}<span class="tn">${c.n}</span><span class="ts">${etiqueta(c, o.s)}</span><span class="tp">${eur(o.shown)}</span>`,
    ),
    valores: effs,
    ok: effs.indexOf(best),
    exp: offs
      .map(
        (o, j) =>
          `<b>${ABC[j]}</b> · ${etiqueta(c, o.s)} a ${eur(o.shown)}${o.p ? ` con ${o.p.t}${o.p.note ? ` (${o.p.note})` : ''}` : ''} → <b class="mono">${eurU(o.eff)}</b> el ${c.uw}`,
      )
      .join('<br>'),
    truco:
      c.u === 'ud'
        ? `Pásalo todo a precio por ${c.uw}: primero quita el descuento y luego divide entre las unidades del paquete. Para tantear, piensa en céntimos: «unos 30 céntimos cada ${c.uw}».`
        : `Pásalo todo a precio por ${c.uw}: primero quita el descuento y luego divide el precio entre la cantidad. Para tantear, compara con el formato más fácil (el de 1 ${c.uw} o el más redondo).`,
    stake: r2((worst - best) * big),
    motivo: `comprando ${etiqueta(c, big)}`,
    datos: { variante: 'barato', ofertas: offs.map((o) => ({ s: o.s, shown: o.shown, f: o.f })) },
  };
}

/* ======================================================================
   2 · ¿Chollo o timo?
   ====================================================================== */

function cholloEncadenados(R) {
  const O = ri(R, 8, 30) * 5;
  const a = pick(R, [20, 30, 40]);
  const b = pick(R, [10, 20, 25]);
  const it = pick(R, ['Un abrigo', 'Unas zapatillas', 'Una cafetera', 'Un edredón', 'Una chaqueta']);
  const tras1 = O * (1 - a / 100);
  const real = tras1 * (1 - b / 100);
  const trap = O * (1 - (a + b) / 100);
  const m = mezclar(R, [eur(trap), eur(real), eur(tras1)], [trap, real, tras1], 1);
  return {
    lead: `${it} de <span class="was">${eur(O)}</span> lleva dos carteles: <b>−${a}${NBSP}%</b> en la etiqueta y <b>−${b}${NBSP}% extra</b> en caja.`,
    q: '¿Cuánto pagas al final?',
    ...m,
    exp: `Primero, −${a}${NBSP}% de ${eur(O)}: quedan ${eur(tras1)}. Después, −${b}${NBSP}% sobre ese precio ya rebajado: quedan <b>${eur(real)}</b>. El descuento total es de un ${pc(100 - (real / O) * 100)}, no de un ${a + b}${NBSP}%.`,
    truco: 'Dos descuentos seguidos no se suman: el segundo se aplica sobre el precio que ya está rebajado.',
    stake: r2(real - trap),
    motivo: 'que creías ahorrar de más',
    datos: { variante: 'encadenados', O, a, b },
  };
}

function cholloSubeBaja(R) {
  const X = ri(R, 4, 16) * 5;
  const a = pick(R, [20, 25, 30, 50]);
  const it = pick(R, ['una tostadora', 'una plancha', 'una batidora', 'una freidora de aire']);
  const up = X * (1 + a / 100);
  const now = up * (1 - a / 100);
  const m = mezclar(R, [`${eur(X)}, lo mismo que antes`, eur(now), eur(X + (X * a * a) / 10000)], [X, now, X + (X * a * a) / 10000], 1);
  return {
    lead: `En septiembre ${it} costaba <b class="mono">${eur(X)}</b>. En octubre la subieron un <b>${a}${NBSP}%</b>. Ahora, en rebajas, la anuncian con un <b>−${a}${NBSP}%</b>.`,
    q: '¿Cuánto cuesta ahora?',
    ...m,
    exp: `Subir un ${a}${NBSP}% a ${eur(X)} la deja en ${eur(up)}. La rebaja del ${a}${NBSP}% se calcula sobre ${eur(up)}, que es más grande, así que quita más de lo que subió: queda en <b>${eur(now)}</b>.`,
    truco: 'Un porcentaje se calcula siempre sobre el precio de ese momento. Subir y bajar el mismo tanto por ciento nunca te deja donde estabas: te deja un poco por debajo.',
    stake: r2(X - now),
    motivo: 'de diferencia con septiembre',
    datos: { variante: 'subebaja', X, a },
  };
}

function cholloReduflacion(R) {
  const [Gb, Ga] = pick(R, [[500, 400], [1000, 800], [250, 200], [1000, 750], [200, 150], [400, 300]]);
  const P = p9(ri(R, 150, 450) / 100);
  const it = pick(R, ['Una bolsa de patatas fritas', 'Una caja de cereales', 'Un paquete de café', 'Una tableta de chocolate']);
  const real = (Gb / Ga - 1) * 100;
  const trap = ((Gb - Ga) / Gb) * 100;
  const m = mezclar(R, ['Nada: cuesta lo mismo', `Un ${pc(trap)}`, `Un ${pc(real)}`], [0, trap, real], 2);
  const quinta = Gb / (Gb - Ga) === 5;
  return {
    lead: `${it} sigue costando <b class="mono">${eur(P)}</b>, pero ahora trae <b>${Ga}${NBSP}g</b> en vez de <b>${Gb}${NBSP}g</b>.`,
    q: '¿Cuánto ha subido de verdad el precio?',
    ...m,
    exp: `Antes: ${eur(P)} por ${Gb}${NBSP}g → ${eur((P / Gb) * 1000)} el kilo. Ahora: ${eur(P)} por ${Ga}${NBSP}g → ${eur((P / Ga) * 1000)} el kilo. Sube un <b>${pc(real)}</b>: pagas lo mismo por menos.`,
    truco: `Si cambia el tamaño, compara el precio por kilo, no el del paquete. ${quinta ? 'Quitar una quinta parte del producto lo encarece una cuarta parte' : 'Quitar una cuarta parte del producto lo encarece un tercio'}: siempre más de lo que parece.`,
    stake: r2((P / Ga - P / Gb) * 1000),
    motivo: 'por cada kilo',
    datos: { variante: 'reduflacion', Gb, Ga, P },
  };
}

function cholloMasGratis(R) {
  const prod = pick(R, [
    ['Tus galletas de siempre', 'galletas'],
    ['Tu cacao en polvo de siempre', 'cacao'],
    ['Tus cereales de siempre', 'cereales'],
  ]);
  const { S, P, P2, a1, a2 } = hastaQue(() => {
    const S = pick(R, [400, 500, 750]);
    const P = p9(ri(R, 180, 420) / 100);
    const P2 = p9(P * pick(R, [1.08, 1.12, 1.3, 1.32]));
    const a1 = (P / S) * 1000;
    const a2 = (P2 / (S * 1.2)) * 1000;
    return Math.abs(a2 / a1 - 1) >= 0.03 ? { S, P, P2, a1, a2 } : null;
  });
  const gana = a2 < a1;
  return {
    lead: `${prod[0]}: antes, <b>${S}${NBSP}g</b> por <b class="mono">${eur(P)}</b>. Ahora el paquete dice <b>«¡20${NBSP}% más gratis!»</b>: ${S * 1.2}${NBSP}g por <b class="mono">${eur(P2)}</b>.`,
    q: '¿Ha salido ganando el cliente?',
    opts: ['Sí: ahora sale más barato por kilo', 'No: ahora sale más caro por kilo'],
    valores: [true, false],
    ok: gana ? 0 : 1,
    exp: `El precio ha subido un ${pc((P2 / P - 1) * 100)}, y el paquete trae un 20${NBSP}% más. Antes: ${eur(a1)} el kilo. Ahora: ${eur(a2)} el kilo. ${gana ? 'Esta vez el regalo es de verdad.' : 'El «gratis» lo pagas en la subida de precio.'}`,
    truco: 'Un «X % más gratis» solo es regalo si el precio ha subido menos que ese X %.',
    stake: r2(Math.abs(a2 - a1)),
    motivo: 'por kilo',
    datos: { variante: 'masgratis', S, P, P2 },
  };
}

export function gChollo(R) {
  return [cholloEncadenados, cholloSubeBaja, cholloReduflacion, cholloMasGratis][ri(R, 0, 3)](R);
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

export function gCubero(R) {
  const { its, T, B, rd } = hastaQue(() => {
    const its = shuf(R, ITEMS)
      .slice(0, ri(R, 5, 6))
      .map(([n, a, b]) => {
        let c = ri(R, Math.round(a * 100), Math.round(b * 100));
        c = c - (c % 10) + pick(R, [5, 9, 9, 0]);
        return [n, c];
      });
    const Tc = its.reduce((s, i) => s + i[1], 0);
    const T = Tc / 100;
    const sg = R() < 0.5 ? -1 : 1;
    const B = Math.round(T + sg * (1.2 + R() * 2.4));
    const dif = Math.abs(B - T);
    if (dif < 1.2 || dif > 3.6) return null;
    // El tanteo (redondear a medio euro) tiene que dar la misma respuesta, con holgura.
    const rd = its.map((i) => Math.round(i[1] / 50) / 2);
    const sumaRd = rd.reduce((a, b) => a + b, 0);
    if (Math.sign(sumaRd - B) !== Math.sign(T - B) || Math.abs(sumaRd - B) < 0.5) return null;
    return { its: its.map(([n, c]) => [n, c / 100]), T, B, rd };
  });
  const llega = T <= B;
  return {
    lead: 'Vas al súper con lo justo y sin móvil a mano. Esto es lo que llevas en la cesta:',
    extra: `<div class="ticket">${its.map((i) => `<div><span>${i[0]}</span><span>${eur(i[1])}</span></div>`).join('')}<div class="tot"><span>En el monedero</span><span>${eur(B)}</span></div></div>`,
    q: '¿Te llega el dinero?',
    opts: ['Sí, me llega', 'No, me falta'],
    valores: [true, false],
    ok: llega ? 0 : 1,
    exp: `Redondeando a medio euro: ${rd.map((x) => fN(x)).join(' + ')} = ${eur(rd.reduce((a, b) => a + b, 0))}. La cuenta exacta da ${eur(T)}, así que ${llega ? `<b>te sobran ${eur(B - T)}</b>` : `<b>te faltan ${eur(T - B)}</b>`}.`,
    truco: 'Redondea cada precio al medio euro más cercano y suma. Unos redondeos suben y otros bajan, y el error casi se compensa.',
    stake: r2(Math.abs(B - T)),
    motivo: 'de margen',
    datos: { variante: 'cubero', precios: its.map((i) => i[1]), B },
  };
}

/* ======================================================================
   4 · A escote
   ====================================================================== */

function escotePropina(R) {
  const N = ri(R, 3, 6);
  const T = ri(R, 300, 900) / 10;
  const ok = (T * 1.1) / N;
  const m = mezclar(R, [eur(ok), eur(T / N + T * 0.1), eur(T / N)], [ok, T / N + T * 0.1, T / N], 0);
  return {
    lead: `Cena con amigos. La cuenta son <b class="mono">${eur(T)}</b> y queréis dejar un <b>10${NBSP}%</b> de propina. Sois <b>${N}</b>.`,
    q: '¿Cuánto pone cada uno?',
    ...m,
    exp: `El 10${NBSP}% de ${eur(T)} es ${eur(T * 0.1)}. Total con propina: ${eur(T * 1.1)}. Entre ${N}: <b>${eur(ok)}</b> cada uno.`,
    truco: 'Para sacar el 10 %, corre la coma un lugar a la izquierda. Suma primero la propina y reparte después.',
    stake: r2(T * 0.1 - (T * 0.1) / N),
    motivo: 'por cabeza',
    datos: { variante: 'propina', T, N },
  };
}

function escoteViaje(R) {
  const [A, L, M] = pick(R, [['Ana', 'Luis', 'Marta'], ['Paco', 'Lucía', 'Jorge'], ['Irene', 'Sergio', 'Nuria'], ['Carmen', 'Dani', 'Rocío']]);
  const S = ri(R, 25, 60);
  const X = ri(R, S + 5, 2 * S - 5);
  const Y = 3 * S - X;
  const m = mezclar(R, [eur(X - S), eur(S), eur(X / 2)], [X - S, S, X / 2], 0);
  return {
    lead: `Fin de semana entre tres. <b>${A}</b> pagó el hotel (<b class="mono">${eur(X)}</b>), <b>${L}</b> la gasolina (<b class="mono">${eur(Y)}</b>) y <b>${M}</b>, todavía nada.`,
    q: `Si todos ponen lo mismo, ¿cuánto le da ${M} a ${A}?`,
    ...m,
    exp: `Gasto total: ${eur(3 * S)}. Entre 3: ${eur(S)} por cabeza. ${A} puso ${eur(X)}, así que le deben <b>${eur(X - S)}</b>. ${L} puso ${eur(Y)} y le deben ${eur(Y - S)}. ${M} reparte sus ${eur(S)} entre los dos.`,
    truco: 'Calcula primero la parte de cada uno. Después mira quién puso de más y quién de menos.',
    stake: r2(Math.abs(2 * S - X)),
    motivo: 'mal repartidos',
    datos: { variante: 'viaje', X, Y },
  };
}

export function gEscote(R) {
  return R() < 0.5 ? escotePropina(R) : escoteViaje(R);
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

export function gSeis(R) {
  const N = 6;
  return hastaQue(() => {
    const r = pick(R, RECS);
    const [n, a, u, sg] = pick(R, r.i);
    const ok = (a * N) / r.b;
    const per = a / r.b;
    if (!Number.isInteger(ok)) return null;
    const q = (x) => cantidad(x, u, n, sg);
    let ds = [a * 2, a, ok + per, ok - per, u ? null : a + N - r.b].filter((x) => x && x > 0 && x !== ok && Number.isInteger(x));
    ds = [...new Set(ds)];
    if (ds.length < 2) return null;
    ds = shuf(R, ds).slice(0, 2);
    const m = mezclar(R, [q(ok), ...ds.map(q)], [ok, ...ds], 0);
    return {
      lead: `Receta de <b>${r.n.toLowerCase()}</b> para <b>${r.b} personas</b>. Hoy coméis <b>6</b>.`,
      extra: `<div class="ticket">${r.i.map(([n2, a2, u2, s2]) => `<div><span>${mayus(n2)}</span><span>${cantidad(a2, u2, n2, s2)}</span></div>`).join('')}</div>`,
      q: `¿Qué cantidad de ${n} necesitas?`,
      ...m,
      exp: `Para 1 persona: ${fN(a)} ÷ ${r.b} = ${fN(per)}${u ? NBSP + u : ''}. Para 6: ${fN(per)} × 6 = <b>${q(ok)}</b>.`,
      truco: TIP[r.b],
      stake: ri(R, 2, 4),
      motivo: 'en ingredientes que sobran o faltan',
      datos: { variante: 'seis', a, b: r.b, contable: !u },
    };
  });
}

/* ======================================================================
   6 · ¿Llego?
   ====================================================================== */

function llegoAutobus(R) {
  const hh = ri(R, 7, 20);
  const mm = ri(R, 35, 54);
  const now = hh * 60 + mm;
  const w = ri(R, 10, 22);
  const c = ri(R, 4, 10);
  const t = pick(R, ['comprar el pan', 'sacar dinero', 'pasar por correos', 'recoger un paquete']);
  const arr = now + w + c;
  const d = (R() < 0.5 ? -1 : 1) * ri(R, 2, 5);
  const bus = arr + d;
  const toH = 60 - mm;
  return {
    lead: `Quieres coger el autobús. Antes tienes que ${t}.`,
    extra: `<div class="chips"><span class="chip">Ahora<b>${hm(now)}</b></span><span class="chip">Andando a la parada<b>${w}${NBSP}min</b></span><span class="chip">${mayus(t)}<b>${c}${NBSP}min</b></span><span class="chip">Sale el autobús<b>${hm(bus)}</b></span></div>`,
    q: '¿Llegas a cogerlo?',
    opts: ['Sí, llego', 'No, lo pierdo'],
    valores: [true, false],
    ok: d >= 0 ? 0 : 1,
    exp:
      (w + c >= toH
        ? `Necesitas ${w} + ${c} = ${w + c} min. Hasta las ${hm((hh + 1) * 60)} hay ${toH} min, y te quedan ${w + c - toH} más. `
        : `Necesitas ${w} + ${c} = ${w + c} min. `) +
      `Llegas a la parada a las <b>${hm(arr)}</b> y el autobús sale a las ${hm(bus)}: ${d >= 0 ? `te sobran ${d} min` : `te faltan ${-d} min`}.`,
    truco: 'Con horas, cuenta primero hasta la hora en punto y después suma lo que te quede.',
    stake: ri(R, 8, 14),
    motivo: 'de taxi si lo pierdes',
    datos: { variante: 'autobus', now, w, c, bus },
  };
}

function llegoTren(R) {
  let mm, M;
  do {
    mm = pick(R, [25, 30, 35, 40, 45, 50, 55]);
    M = pick(R, [25, 35, 40, 45, 50, 55]);
  } while (mm + M <= 60);
  const quien = pick(R, ['Tu hermana', 'Tu padre', 'Una amiga']);
  const dep = ri(R, 7, 18) * 60 + mm;
  const H = ri(R, 1, 4);
  const arr = dep + H * 60 + M;
  const m = mezclar(R, [hm(arr), hm(arr - 60), hm(arr + 60)], [arr, arr - 60, arr + 60], 0);
  const tras = dep + H * 60;
  return {
    lead: `Tu tren sale a las <b class="mono">${hm(dep)}</b> y el viaje dura <b>${H}${NBSP}h y ${M}${NBSP}min</b>. ${quien} va a recogerte a la estación.`,
    q: '¿A qué hora le dices que llegas?',
    ...m,
    exp: `${hm(dep)} + ${H}${NBSP}h = ${hm(tras)}. Sumar ${M}${NBSP}min pasa de la hora en punto: ${60 - mm}${NBSP}min hasta las ${hm((Math.floor(tras / 60) + 1) * 60)} y ${M - (60 - mm)} más. Llegas a las <b>${hm(arr)}</b>.`,
    truco: 'Suma primero las horas y luego los minutos. Al pasar de 60 minutos, se suma una hora más.',
    stake: 3,
    motivo: 'de aparcamiento esperándote',
    datos: { variante: 'tren', dep, H, M },
  };
}

export function gLlego(R) {
  return R() < 0.55 ? llegoAutobus(R) : llegoTren(R);
}

/* ======================================================================
   7 · Cuota o por uso
   ====================================================================== */

function cuotaGimnasio(R) {
  let M, E, v;
  do {
    M = ri(R, 25, 45);
    E = pick(R, [4, 5, 6, 7]);
    v = ri(R, 3, 10);
  } while (Math.abs(M - v * E) < 4);
  const gana = M < v * E ? 'cuota' : 'sueltas';
  const m = mezclar(R, ['La cuota mensual', 'Pagar cada entrada suelta'], ['cuota', 'sueltas'], gana === 'cuota' ? 0 : 1);
  return {
    lead: `El gimnasio del barrio cobra <b class="mono">${eur(M)}</b> al mes o <b class="mono">${eur(E)}</b> por entrada suelta. Sueles ir unas <b>${v} veces</b> al mes.`,
    q: '¿Qué te sale más barato?',
    ...m,
    exp: `Entradas sueltas: ${v} × ${eur(E)} = ${eur(v * E)}. Cuota: ${eur(M)}. ${gana === 'cuota' ? 'Gana la cuota' : 'Ganan las entradas sueltas'} por <b>${eur(Math.abs(M - v * E))}</b> al mes.`,
    truco: `Divide la cuota entre el precio de una entrada: ${M} ÷ ${E} ≈ ${fmt(M / E, 1)}. Si vas más veces que eso, compensa la cuota.`,
    stake: Math.abs(M - v * E),
    motivo: 'al mes',
    datos: { variante: 'gimnasio', M, E, v },
  };
}

function cuotaMetro(R) {
  const x = hastaQue(() => {
    const s = pick(R, [1.5, 1.7, 2]);
    const b = Math.round(s * 10 * pick(R, [0.55, 0.6, 0.65]) * 10) / 10;
    const A = ri(R, 32, 45);
    const n = pick(R, [10, 16, 20, 24, 30, 40, 46]);
    const cs = [s * n, Math.ceil(n / 10) * b, A];
    const so = cs.slice().sort((p, q) => p - q);
    return so[1] - so[0] >= 1.5 ? { s, b, A, n, cs, so } : null;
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
    datos: { variante: 'metro', s, b, A, n },
  };
}

export function gCuota(R) {
  return R() < 0.5 ? cuotaGimnasio(R) : cuotaMetro(R);
}

/* ======================================================================
   8 · ¿Merece la pena?
   ====================================================================== */

export const CONSUMO = 0.06; // litros por kilómetro

function penaGasolinera(R) {
  const { L, p1, D, d, ex, sv } = hastaQue(() => {
    const L = ri(R, 35, 50);
    const p1 = ri(R, 1550, 1750) / 1000;
    const D = pick(R, [0.04, 0.05, 0.06, 0.08, 0.1]);
    const d = ri(R, 3, 15);
    const ex = 2 * d * CONSUMO * (p1 - D);
    const sv = L * D;
    // El truco de «10 céntimos por km» tiene que dar la misma respuesta.
    const tanteo = sv - 2 * d * 0.1;
    if (Math.abs(sv - ex) < 0.6 || Math.sign(tanteo) !== Math.sign(sv - ex) || Math.abs(tanteo) < 0.3) return null;
    return { L, p1, D, d, ex, sv };
  });
  const f3 = (x) => fmt(x, 3);
  const compensa = sv > ex;
  return {
    lead: `Vas a llenar el depósito: <b>${L} litros</b>. La gasolinera de al lado está a <b class="mono">${f3(p1)}${NBSP}€/l</b>. Otra, a <b>${d}${NBSP}km</b> de tu camino, está a <b class="mono">${f3(p1 - D)}${NBSP}€/l</b>. Tu coche gasta unos 6 litros cada 100${NBSP}km.`,
    q: '¿Merece la pena el desvío?',
    opts: ['Sí, compensa', 'No, no compensa'],
    valores: [true, false],
    ok: compensa ? 0 : 1,
    exp: `Ahorro al llenar: ${L}${NBSP}l × ${Math.round(D * 100)} céntimos = ${eur(sv)}. Desvío: ${2 * d}${NBSP}km entre ida y vuelta, que gastan ${fmt(2 * d * CONSUMO, 2)}${NBSP}l, unos ${eur(ex)}. ${compensa ? `Ganas <b>${eur(sv - ex)}</b>.` : `Pierdes <b>${eur(ex - sv)}</b>.`}`,
    truco: 'Cada kilómetro en coche cuesta unos 10 céntimos de gasolina. Cuenta el camino de ida y también el de vuelta.',
    stake: r2(Math.abs(sv - ex)),
    motivo: 'en el viaje',
    datos: { variante: 'gasolinera', L, p1, D, d },
  };
}

function penaPlazos(R) {
  const { C, n, q, tot } = hastaQue(() => {
    const C = ri(R, 6, 24) * 25;
    const n = pick(R, [3, 6, 12]);
    const q = r2((C * (1 + pick(R, [0.08, 0.12, 0.15, 0.2]))) / n);
    const tot = r2(q * n);
    return Math.abs(q - (tot - C)) > 1 ? { C, n, q, tot } : null;
  });
  const it = pick(R, ['Una televisión', 'Un móvil', 'Un sofá', 'Una lavadora']);
  const m = mezclar(R, [eur(tot - C), 'Nada, sale igual', eur(q)], [r2(tot - C), 0, q], 0);
  return {
    lead: `${it} cuesta <b class="mono">${eur(C)}</b> al contado, o «${n} cómodos plazos de <b class="mono">${eur(q)}</b>».`,
    q: 'Si eliges los plazos, ¿cuánto pagas de más?',
    ...m,
    exp: `${n} × ${eur(q)} = ${eur(tot)}. Menos ${eur(C)}: pagas <b>${eur(tot - C)}</b> de más, un ${pc((tot / C - 1) * 100)} más caro.`,
    truco: 'Antes de decir que sí, multiplica la cuota por el número de plazos y compáralo con el precio al contado.',
    stake: r2(tot - C),
    motivo: 'de recargo',
    datos: { variante: 'plazos', C, n, q },
  };
}

export function gPena(R) {
  return R() < 0.5 ? penaGasolinera(R) : penaPlazos(R);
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
];

// Orden de tipos: en la partida del día, el día n empieza por el tipo n mod 8.
export function ordenDeTipos({ diaria, dia, semilla }) {
  if (diaria) return TYPES.map((_, j) => TYPES[(((dia + j) % 8) + 8) % 8]);
  return shuf(rngDe(semilla + '-orden'), TYPES);
}

// Las 8 rondas de una partida. Cada tipo usa su propia semilla derivada.
export function crearRondas({ diaria, dia, semilla }) {
  const base = diaria ? 'tanteo-' + dia : semilla;
  return ordenDeTipos({ diaria, dia, semilla: base }).map(([id, name, g]) => ({ id, name, ...g(rngDe(base + '-' + id)) }));
}
