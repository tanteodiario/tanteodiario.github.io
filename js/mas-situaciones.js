// Tanteo · mas-situaciones.js
// Tipos de situación añadidos en la fase 3: Ticket con trampa, La factura, De viaje,
// Las etiquetas del súper, ¿Me la juego? y las situaciones del Día de pesetas.
// Devuelven lo mismo que los de generadores.js (ver la cabecera de ese archivo).

import { ri, pick, shuf, r2, fmt, eur, fN, miles, NBSP } from './azar.js';
import { ABC, mezclar, hastaQue, franjas, tiendasCerradas, opciones, separadasPorCociente, paso, pasoFinal, nivel, segun, segunGrupo, sinUsar, PRODUCTOS_SUPER } from './comun.js';

const W = NBSP + 'W';
const G_ = NBSP + 'g';

// Redondea a 2 cifras significativas: 268.919 → 270.000; 1.996 → 2.000.
export function redondo(x) {
  if (x <= 0) return 0;
  const e = Math.pow(10, Math.floor(Math.log10(x)) - 1);
  return Math.round(x / e) * e;
}

/* ======================================================================
   9 · Ticket con trampa
   ====================================================================== */

// La tienda del ticket es la variante de este tipo: los días pares, unas; los impares, otras.
const TIENDAS = [
  ['SUPERMERCADO LA ESQUINA', 'AUTOSERVICIO EL PUENTE'],
  ['SÚPER DEL BARRIO', 'ALIMENTACIÓN LA PLAZA'],
];
// Domingos y fiestas, con el súper cerrado: tiendas de 24 horas.
const TIENDAS_24H = [
  ['TIENDA 24 H LA ESQUINA', 'ABIERTO 24 H EL PUENTE'],
  ['24 HORAS DEL BARRIO', 'TIENDA 24 H LA PLAZA'],
];

function precio(R, a, b) {
  let c = ri(R, Math.round(a * 100), Math.round(b * 100));
  c = c - (c % 10) + pick(R, [5, 9, 9, 0]);
  return c / 100;
}

const TICKET = (x) => [
  { k: 'bien', t: 'Sí, está bien' },
  { k: 'mas', t: `No: me han cobrado ${eur(x)} de más` },
  { k: 'menos', t: `No: me han cobrado ${eur(x)} de menos` },
];
export const franjaTicket = (err) => (Math.abs(err) < 0.005 ? 'bien' : err > 0 ? 'mas' : 'menos');

export function gTicket(R, op = {}) {
  const { d, facil, dificil } = nivel(op);
  // Primero, la respuesta: las tres por igual (los domingos, menos tickets bien).
  // Luego, un error de los que pasan de verdad, que lleve a ella:
  //   doble       una línea cobrada dos veces (de más: el precio de ese producto);
  //   3x2         el 3x2 no se descuenta (de más: una unidad);
  //   sindto      el descuento de un producto no aparece (de más: ese descuento);
  //   promodoble  el 3x2 se descuenta dos veces (de menos: una unidad);
  //   descuento   un descuento mal calculado, 10 puntos de menos o de más;
  //   total       el total no cuadra con las líneas por una cantidad nada redonda (1,37 €).
  // Fácil: errores a la vista (una línea repetida, una oferta que falta o que sale dos veces) y sin
  // descuentos. Difícil: más descuentos mal y totales que no cuadran.
  const banda = pick(R, dificil ? ['bien', 'mas', 'mas', 'menos', 'menos'] : ['bien', 'mas', 'menos']);
  const error =
    banda === 'bien'
      ? 'bien'
      : banda === 'mas'
        ? pick(R, facil ? ['doble', '3x2'] : dificil ? ['doble', '3x2', 'sindto', 'descuento', 'total'] : ['doble', '3x2', 'sindto', 'descuento', 'total'])
        : pick(R, facil ? ['promodoble'] : dificil ? ['promodoble', 'descuento', 'descuento', 'total', 'total'] : ['promodoble', 'descuento', 'total']);
  const signo = banda === 'menos' ? -1 : 1;
  const tiendas = tiendasCerradas(op) ? TIENDAS_24H : TIENDAS;
  const tienda = pick(R, segunGrupo(op, tiendas[0], tiendas[1]));
  const surtido = sinUsar(PRODUCTOS_SUPER, (x) => x[3], op.evitar);
  const t = hastaQue(() => {
    const prods = shuf(R, surtido)
      .slice(0, ri(R, 5, 7))
      .map(([n, a, b, k]) => ({ n, u: precio(R, a, b), q: 1, k }));
    const baratos = prods.filter((p) => p.u < 3);
    const caros = prods.filter((p) => p.u >= 4);
    const con3x2 = error === '3x2' || error === 'promodoble' || (baratos.length && R() < 0.4);
    const conDto = error === 'descuento' || error === 'sindto' || (!facil && caros.length && R() < (dificil ? 0.7 : 0.4));
    if ((con3x2 && !baratos.length) || (conDto && !caros.length)) return null;
    const p3 = con3x2 ? pick(R, baratos) : null;
    if (p3) p3.q = 3;
    const pd = conDto ? pick(R, caros) : null;
    const pct = pd ? pick(R, [20, 25, 30]) : 0;
    if (pd) pd.dto = pct;
    // Sin medios céntimos en el descuento: así no hay dudas de redondeo.
    if (pd && (Math.round(pd.u * 100) * pct) % 100 === 50) return null;
    if (p3) p3.promo = true;

    // Líneas del ticket tal y como salen impresas.
    const lineas = [];
    for (const p of prods) {
      // La oferta viene en la propia línea: si falta su descuento, se puede ver.
      // También el descuento: «Lomo de cerdo −25 %», y en la línea siguiente lo que se descuenta.
      lineas.push({ n: p.q > 1 ? `${p.q} × ${p.n}${p.promo ? ' 3x2' : ''}` : p.dto ? `${p.n} −${p.dto}${NBSP}%` : p.n, imp: r2(p.q * p.u), tipo: 'prod' });
      if (p.promo && error !== '3x2') lineas.push({ n: `Promo 3x2 ${p.n.toLowerCase()}`, imp: -p.u, tipo: 'promo' });
      if (p.dto && error !== 'sindto') {
        const bueno = r2((p.u * p.dto) / 100);
        let impreso = bueno;
        // Un descuento de más te cobra de menos, y al revés.
        if (error === 'descuento') impreso = r2((p.u * (p.dto + 10 * -signo)) / 100);
        lineas.push({ n: `Dto. ${p.dto}${NBSP}% ${p.n.toLowerCase()}`, imp: -impreso, tipo: 'dto' });
      }
    }
    if (error === 'doble') {
      const sueltos = prods.filter((p) => p.q === 1 && !p.dto);
      if (!sueltos.length) return null;
      const d = pick(R, sueltos);
      // La repetida va más abajo, no pegada a la original.
      const desde = lineas.findIndex((l) => l.n === d.n) + 2;
      const k = desde >= lineas.length ? lineas.length : ri(R, desde, lineas.length);
      lineas.splice(k, 0, { n: d.n, imp: d.u, tipo: 'prod' });
    }
    if (error === 'promodoble') {
      // La oferta se descuenta dos veces; la repetida, también más abajo.
      const promo = lineas.find((l) => l.tipo === 'promo');
      const desde = lineas.indexOf(promo) + 2;
      if (desde > lineas.length) return null;
      lineas.splice(ri(R, desde, lineas.length), 0, { ...promo });
    }
    if (lineas.length < 6 || lineas.length > (facil ? 7 : 9)) return null;

    const suma = r2(lineas.reduce((s, l) => s + l.imp, 0));
    // Un total que no cuadra por una cantidad cualquiera (nunca 1,00 ni 1,50 ni 1,30).
    const centimos = ri(R, 55, 349);
    if (error === 'total' && centimos % 10 === 0) return null;
    const delta = error === 'total' ? (signo * centimos) / 100 : 0;
    const total = r2(suma + delta);
    const debido = r2(prods.reduce((s, p) => s + p.q * p.u - (p.promo ? p.u : 0) - (p.dto ? r2((p.u * p.dto) / 100) : 0), 0));
    const err = r2(total - debido);
    const rd = lineas.reduce((s, l) => s + Math.round(l.imp * 2) / 2, 0);
    if (error !== 'bien' && (Math.abs(err) < 0.5 || franjaTicket(err) !== banda)) return null;
    if (error === 'bien' && Math.abs(rd - total) > 0.5) return null;
    // El tanteo de medio euro descubre el total que no cuadra (y en qué sentido).
    if (error === 'total' && (Math.sign(total - rd) !== Math.sign(delta) || Math.abs(total - rd) < 0.75)) return null;
    return { prods, lineas, total, err, rd, p3, pd, pct, suma };
  });

  const { prods, lineas, total, err, rd, p3, pd, pct, suma } = t;
  const X = error === 'bien' ? r2(pick(R, lineas.filter((l) => l.imp > 0)).imp) : Math.abs(err);
  const r = franjas(TICKET(X), franjaTicket(err));
  const ticket = `<div class="ticket"><div class="tienda">${tienda}</div>${lineas.map((l) => `<div><span>${l.n}</span><span>${eur(l.imp)}</span></div>`).join('')}<div class="tot"><span>TOTAL</span><span>${eur(total)}</span></div></div>`;

  const dup = error === 'doble' || error === 'promodoble' ? lineas.find((l, k) => lineas.findIndex((m) => m.n === l.n) !== k) : null;
  const exp = {
    bien: `Las líneas suman ${eur(suma)} y el total cuadra. ${p3 && pd ? 'Las ofertas están bien aplicadas.' : p3 || pd ? 'La oferta está bien aplicada.' : 'No hay nada repetido.'} <b>Está bien.</b>`,
    doble: dup ? `«${dup.n}» aparece dos veces y solo has cogido una: <b>${eur(err)} de más</b>.` : '',
    promodoble: dup ? `La línea «${dup.n}» sale dos veces: te descuentan una unidad de más y pagas <b>${eur(Math.abs(err))} de menos</b>. Esta vez el error es a tu favor, pero también es un error.` : '',
    '3x2': p3 ? `Llevas 3 «${p3.n}» con 3x2, pero no aparece el descuento: te cobran una de más, <b>${eur(err)}</b>.` : '',
    sindto: pd ? `«${pd.n}» lleva un ${pct}${NBSP}% de descuento, pero la línea del descuento no aparece: te cobran <b>${eur(err)} de más</b>, el ${pct}${NBSP}% de ${eur(pd.u)}.` : '',
    descuento: pd ? `El ${pct}${NBSP}% de ${eur(pd.u)} son ${eur((pd.u * pct) / 100)}, pero el ticket descuenta ${eur(-(lineas.find((l) => l.tipo === 'dto') || { imp: 0 }).imp)}: te han cobrado <b>${eur(Math.abs(err))} de ${err > 0 ? 'más' : 'menos'}</b>.` : '',
    total: `Las líneas suman ${eur(suma)}, pero el total dice ${eur(total)}: <b>${eur(Math.abs(err))} de ${err > 0 ? 'más' : 'menos'}</b>.`,
  }[error];

  const otros = prods.filter((p) => !dup || p.n !== dup.n).map((p) => p.n);
  let paso1;
  if (error === 'doble') {
    const nombres = [dup.n, ...shuf(R, otros).slice(0, 2)];
    paso1 = { q: '¿Hay algún producto cobrado dos veces?', ...mezclar(R, nombres, nombres, 0), exp: `«${dup.n}» sale dos veces.` };
  } else if (error === 'promodoble') {
    const nombres = [dup.n, ...shuf(R, lineas.filter((l) => l.n !== dup.n).map((l) => l.n)).slice(0, 2)];
    paso1 = { q: '¿Hay alguna línea repetida?', ...mezclar(R, nombres, nombres, 0), exp: `«${dup.n}» sale dos veces: el 3x2 se descuenta dos veces.` };
  } else if (error === '3x2') {
    paso1 = paso(R, `${p3.n} a ${eur(p3.u)} con 3x2: ¿cuánto deberías pagar por las 3?`, 2 * p3.u, [3 * p3.u, p3.u], eur, `Con 3x2 pagas 2: 2 × ${eur(p3.u)} = ${eur(2 * p3.u)}.`);
  } else if (error === 'sindto') {
    paso1 = paso(R, `${pd.n} a ${eur(pd.u)} con un ${pct}${NBSP}% de descuento: ¿cuánto te tienen que descontar?`, r2((pd.u * pct) / 100), [(pd.u * pct) / 50, (pd.u * (pct + 10)) / 100, (pd.u * pct) / 200], eur, `El 10${NBSP}% de ${eur(pd.u)} es ${eur(pd.u / 10)}; el ${pct}${NBSP}%, ${eur((pd.u * pct) / 100)}. En el ticket no aparece.`);
  } else if (error === 'descuento') {
    paso1 = paso(R, `¿Cuánto es el ${pct}${NBSP}% de ${eur(pd.u)}?`, r2((pd.u * pct) / 100), [-lineas.find((l) => l.tipo === 'dto').imp, (pd.u * pct) / 50], eur, `El 10${NBSP}% de ${eur(pd.u)} es ${eur(pd.u / 10)}; el ${pct}${NBSP}%, ${eur((pd.u * pct) / 100)}.`);
  } else {
    paso1 = paso(R, 'Redondea cada línea a medio euro y suma: ¿cuánto da, más o menos?', rd, [rd + 3, rd - 3, rd + 6], eur, `Sumando a medio euro sale ${eur(rd)}, y el total dice ${eur(total)}.`);
  }

  return {
    // Solo se explica lo que sale en este ticket.
    lead: `Repasas el ticket antes de irte. Has cogido una unidad de cada cosa${p3 ? ', salvo donde pone «3 ×»' : ''}.${p3 && pd ? ' Las ofertas se descuentan en una línea aparte.' : p3 || pd ? ' La oferta se descuenta en una línea aparte.' : ''}`,
    extra: ticket,
    q: '¿Te han cobrado bien?',
    ...r,
    exp,
    truco: 'Antes de salir, repasa el ticket: busca líneas repetidas, mira que las ofertas aparezcan y redondea para ver si el total cuadra.',
    stake: r2(Math.max(Math.abs(err), 1)),
    motivo: 'en el ticket',
    pasos: [paso1, pasoFinal('Entonces, ¿te han cobrado bien?', r, exp)],
    etiquetas: { productos: prods.map((p) => p.k) },
    datos: {
      variante: 'ticket',
      clave: tienda,
      dificultad: d,
      error,
      X,
      total,
      lineas: lineas.map((l) => ({ imp: l.imp, tipo: l.tipo, n: l.n })),
      compra: prods.map((p) => ({ n: p.n, q: p.q, u: p.u, promo: Boolean(p.promo), dto: p.dto || 0 })),
    },
  };
}

/* ======================================================================
   10 · La factura
   ====================================================================== */

const kWh = (x) => fN(x) + NBSP + 'kWh';
// Lunes y martes, precios redondos; el resto de la semana, cualquiera entre 0,10 y 0,25 €/kWh.
const precioKwh = (R, op) => (nivel(op).facil ? pick(R, [0.1, 0.2]) : ri(R, 10, 25) / 100);
const fKwh = (p) => fmt(p) + NBSP + '€/kWh';
// En las frases: «el kWh cuesta 0,22 €» (sin repetir la unidad).
const cKwh = (p) => fmt(p) + NBSP + '€';
const TRUCO_FACTURA = 'Vatios ÷ 1.000 × horas = kWh. Y los kWh, por lo que cuesta cada uno.';

function tiempo(h) {
  const hh = Math.floor(h);
  const mm = Math.round((h - hh) * 60);
  if (!hh) return `${mm}${NBSP}min`;
  return mm ? `${hh}${NBSP}h y ${mm}${NBSP}min` : `${hh}${NBSP}${hh === 1 ? 'hora' : 'horas'}`;
}

function facturaAparato(R, op) {
  const [ap, Ps, ts, prod] = pick(
    R,
    sinUsar(
      [
        ['El horno', [2000, 2500, 3000], [1, 1.5, 2], 'horno'],
        ['La plancha', [2000, 2400], [0.5, 1, 1.5], 'plancha'],
        ['El radiador eléctrico', [1500, 2000], [2, 3, 4], 'radiador'],
      ],
      (x) => x[3],
      op.evitar,
    ),
  );
  const P = pick(R, Ps);
  const t = pick(R, ts);
  const p = precioKwh(R, op);
  const k = (P / 1000) * t;
  const c = k * p;
  const m = opciones(R, c, [c * 10, t !== 1 ? (P / 1000) * p : c * 2, c / 10], eur);
  return {
    lead: `${ap} de casa es de <b>${miles(P)}${W}</b> y lo tienes encendido <b>${tiempo(t)}</b>. El kWh te cuesta <b class="mono">${cKwh(p)}</b>.`,
    q: '¿Cuánto te cuesta, más o menos?',
    opts: m.opts,
    valores: m.valores,
    ok: m.ok,
    exp: `${miles(P)}${W} son ${fN(P / 1000)}${NBSP}kW. Por ${fN(t)}${NBSP}h: ${kWh(k)}. A ${fKwh(p)}: <b>${eur(c)}</b>.`,
    truco: TRUCO_FACTURA,
    stake: r2(Math.max(c, 0.5)),
    motivo: 'en la factura de la luz',
    pasos: [
      paso(R, `Primero, los kWh: ${miles(P)}${W} durante ${tiempo(t)}. ¿Cuántos son?`, k, [P * t, k * 10, P / 1000], kWh, `${miles(P)} ÷ 1.000 × ${fN(t)} = ${kWh(k)}.`, undefined, null),
      pasoFinal(`Son ${kWh(k)} a ${fKwh(p)}. ¿Cuánto cuestan?`, m, `${fN(k)} × ${fmt(p)} = ${eur(c)}.`),
    ],
    etiquetas: { productos: [prod] },
    datos: { variante: 'aparato', dificultad: nivel(op).d, P, t, p },
  };
}

function facturaEstufa(R, op) {
  const P = pick(R, [1000, 1500, 2000]);
  const h = pick(R, [3, 4, 5]);
  const d = pick(R, [20, 25, 30]);
  const p = precioKwh(R, op);
  const k = (P / 1000) * h * d;
  const c = k * p;
  const m = opciones(R, c, [c / d, c * 10, (c * 3) / d], eur);
  return {
    lead: `En invierno enciendes una estufa de <b>${miles(P)}${W}</b> toda la tarde: unas <b>${h} horas</b>, <b>${d} tardes</b> al mes. El kWh cuesta <b class="mono">${cKwh(p)}</b>.`,
    q: '¿Cuánto suma la estufa en la factura del mes?',
    opts: m.opts,
    valores: m.valores,
    ok: m.ok,
    exp: `Cada tarde: ${fN(P / 1000)}${NBSP}kW × ${h}${NBSP}h = ${kWh((P / 1000) * h)}. Al mes: × ${d} = ${kWh(k)}. A ${fKwh(p)}: <b>${eur(c)}</b>.`,
    truco: TRUCO_FACTURA,
    stake: r2(c / h),
    motivo: 'si la apagas una hora antes cada tarde',
    pasos: [
      paso(R, `¿Cuántos kWh gasta en una tarde?`, (P / 1000) * h, [P * h, (P / 1000) * h * 10, P / 1000], kWh, `${fN(P / 1000)}${NBSP}kW × ${h}${NBSP}h = ${kWh((P / 1000) * h)}.`, undefined, null),
      pasoFinal(`Al mes son ${kWh(k)} a ${fKwh(p)}. ¿Cuánto es?`, m, `${fN(k)} × ${fmt(p)} = ${eur(c)}.`),
    ],
    etiquetas: { productos: ['estufa'] },
    datos: { variante: 'estufa', dificultad: nivel(op).d, P, h, d, p },
  };
}

function facturaEspera(R, op) {
  const [ap, P, prod] = pick(
    R,
    sinUsar(
      [
        ['Un cargador enchufado sin el móvil', 0.5, 'cargador'],
        ['La tele en espera', 1, 'tele'],
        ['El descodificador en espera', 5, 'descodificador'],
        ['El router, que no se apaga nunca,', 8, 'router'],
      ],
      (x) => x[2],
      op.evitar,
    ),
  );
  const p = precioKwh(R, op);
  const k = (P * 8760) / 1000;
  const c = k * p;
  const m = opciones(R, c, [c * 10, c / 10, c * 100], eur);
  return {
    lead: `${ap} gasta <b>${fN(P)}${W}</b> sin parar, las 24 horas del día, todo el año. El kWh cuesta <b class="mono">${cKwh(p)}</b>.`,
    q: '¿Cuánto te cuesta al año?',
    opts: m.opts,
    valores: m.valores,
    ok: m.ok,
    exp: `Un año son 365 × 24 = 8.760 horas. ${fN(P)}${W} × 8.760${NBSP}h ÷ 1.000 = ${kWh(k)}. A ${fKwh(p)}: <b>${eur(c)}</b> al año.`,
    truco: `${TRUCO_FACTURA} Un año tiene unas 8.760 horas: cada vatio que está siempre encendido son casi 9${NBSP}kWh al año.`,
    stake: r2(Math.max(c, 0.5)),
    motivo: 'al año',
    pasos: [
      paso(R, `Un año son 8.760 horas. ¿Cuántos kWh gasta a ${fN(P)}${W}?`, k, [P * 8760, k * 10, (P * 365) / 1000], kWh, `${fN(P)} × 8.760 ÷ 1.000 = ${kWh(k)}.`, undefined, null),
      pasoFinal(`Son ${kWh(k)} a ${fKwh(p)}. ¿Cuánto es?`, m, `${fN(k)} × ${fmt(p)} = ${eur(c)}.`),
    ],
    etiquetas: { productos: [prod] },
    datos: { variante: 'espera', dificultad: nivel(op).d, P, p },
  };
}

function facturaLavadora(R, op) {
  const nv = nivel(op);
  const P = nv.facil ? 2000 : pick(R, [2000, 2200]);
  const t = pick(R, segun(nv, [0.5, 1], [0.5, 0.75, 1], [0.75]));
  const n = ri(R, 3, 5);
  const pp = nv.facil ? 0.2 : ri(R, 20, 25) / 100;
  const pv = nv.facil ? 0.1 : ri(R, 8, 12) / 100;
  const k = (P / 1000) * t * n * 4;
  const c = k * (pp - pv);
  const m = opciones(R, c, [c / 4, c * 10, k * pp], eur);
  return {
    lead: `Tu lavadora calienta el agua a <b>${miles(P)}${W}</b> durante <b>${tiempo(t)}</b> en cada lavado, y pones <b>${n}</b> a la semana. En hora punta el kWh cuesta <b class="mono">${cKwh(pp)}</b>; en hora valle, <b class="mono">${cKwh(pv)}</b>.`,
    q: '¿Cuánto ahorras en un mes (4 semanas) si las pones en hora valle?',
    opts: m.opts,
    valores: m.valores,
    ok: m.ok,
    exp: `Cada lavado: ${kWh((P / 1000) * t)}. Al mes: ${n} × 4 = ${n * 4} lavados, ${kWh(k)}. La diferencia de precio es de ${fKwh(pp - pv)}: ${fN(k)} × ${fmt(pp - pv)} = <b>${eur(c)}</b> al mes.`,
    truco: TRUCO_FACTURA + ' Para comparar tarifas, multiplica los kWh por la diferencia de precio.',
    stake: r2(Math.max(c, 0.5)),
    motivo: 'al mes',
    pasos: [
      paso(R, `¿Cuántos kWh gastan las ${n * 4} lavadoras del mes?`, k, [(P / 1000) * t * n, k * 10, P * t * n * 4], kWh, `${kWh((P / 1000) * t)} por lavado × ${n * 4} = ${kWh(k)}.`, undefined, null),
      pasoFinal(`Son ${kWh(k)} y cada uno sale ${fKwh(pp - pv)} más barato en hora valle. ¿Cuánto ahorras?`, m, `${fN(k)} × ${fmt(pp - pv)} = ${eur(c)}.`),
    ],
    etiquetas: { productos: ['lavadora'] },
    datos: { variante: 'lavadora', dificultad: nv.d, P, t, n, pp, pv },
  };
}

export function gFactura(R, op = {}) {
  return pick(R, segunGrupo(op, [facturaAparato, facturaEspera], [facturaEstufa, facturaLavadora]))(R, op);
}

/* ======================================================================
   11 · De viaje
   ====================================================================== */

const MONEDAS = [
  { n: 'libras', s: '£', tasas: [0.84, 0.85, 0.86, 0.88], sitio: 'Londres', cosas: [['un café', [3, 3.5, 4]], ['una cena', [25, 30, 40]], ['una camiseta', [12, 15, 20]]] },
  { n: 'dólares', s: '$', tasas: [1.05, 1.08, 1.1, 1.15], sitio: 'Nueva York', cosas: [['un café', [4, 5, 6]], ['una cena', [40, 50, 60]], ['una gorra', [20, 25, 30]]] },
  { n: 'francos suizos', s: 'CHF', tasas: [0.93, 0.95, 0.97], sitio: 'Ginebra', cosas: [['un café', [4.5, 5, 6]], ['una fondue', [30, 35, 40]]] },
  { n: 'coronas suecas', s: 'kr', tasas: [11.2, 11.5, 11.8], sitio: 'Estocolmo', cosas: [['un café', [40, 45, 50]], ['una cena', [300, 350, 400]]] },
  { n: 'yenes', s: '¥', tasas: [155, 160, 165], sitio: 'Tokio', cosas: [['un cuenco de ramen', [1000, 1200, 1500]], ['un café', [500, 600]]] },
];

function viajeMoneda(R, op) {
  const nv = nivel(op);
  // Fácil: libras y dólares, con precios enteros. Difícil: coronas, yenes y francos.
  const mo = pick(R, MONEDAS.filter((x) => segun(nv, ['£', '$'], ['£', '$', 'CHF', 'kr', '¥'], ['CHF', 'kr', '¥']).includes(x.s)));
  const tasa = pick(R, mo.tasas);
  const [cosa, precios] = pick(R, sinUsar(mo.cosas, (x) => (x[0] === 'un café' ? 'cafe' : []), op.evitar));
  const pr = pick(R, nv.facil ? precios.filter(Number.isInteger) : precios);
  const v = pr / tasa;
  const local = (x) => `${miles(x, Number.isInteger(x) ? 0 : 2)}${NBSP}${mo.s}`;
  const m = opciones(R, v, [pr * tasa, pr, v * 1.6, v * 0.6], eur);
  return {
    lead: `Preparas un viaje a ${mo.sitio}. El cambio está a <b class="mono">1${NBSP}€ = ${fN(tasa)}${NBSP}${mo.s}</b>, y allí ${cosa} cuesta <b class="mono">${local(pr)}</b>.`,
    q: '¿Cuánto es en euros, más o menos?',
    opts: m.opts,
    valores: m.valores,
    ok: m.ok,
    exp: `Hay que dividir entre lo que vale 1${NBSP}€: ${local(pr)} ÷ ${fN(tasa)} = <b>${eur(v)}</b>.`,
    truco:
      tasa < 1.2
        ? `Si la moneda vale casi lo mismo que el euro, ajusta un poco: con 1${NBSP}€ = ${fN(tasa)}${NBSP}${mo.s}, cada ${mo.s} vale ${tasa < 1 ? 'algo más' : 'algo menos'} que un euro.`
        : `Divide entre lo que vale 1${NBSP}€. Con números redondos va solo: ${local(Math.round(tasa * 10))} son unos 10${NBSP}€.`,
    stake: r2(Math.max(1, Math.abs(pr * tasa - v) / 10)),
    motivo: 'si te equivocas de cambio',
    pasos: [
      paso(R, `Si 1${NBSP}€ = ${fN(tasa)}${NBSP}${mo.s}, ¿cuánto vale 1${NBSP}${mo.s} en euros?`, 1 / tasa, [tasa, 1 / tasa + 0.4, 1], (x) => (x < 0.1 ? fmt(x, 4).replace(/0+$/, '') + NBSP + '€' : eur(x)), `1 ÷ ${fN(tasa)} = ${fmt(1 / tasa, 1 / tasa < 0.1 ? 4 : 2)}${NBSP}€.`),
      pasoFinal(`Entonces, ¿cuántos euros son ${local(pr)}?`, m, `${local(pr)} ÷ ${fN(tasa)} = ${eur(v)}.`),
    ],
    etiquetas: cosa === 'un café' ? { productos: ['cafe'] } : {},
    datos: { variante: 'moneda', dificultad: nv.d, tasa, pr },
  };
}

function viajeGrados(R, op) {
  const nv = nivel(op);
  // Fácil: decenas. Difícil: cualquier grado entre 41 y 95.
  const F = nv.facil ? ri(R, 5, 9) * 10 : nv.dificil ? ri(R, 41, 95) : ri(R, 8, 19) * 5;
  const C = ((F - 32) * 5) / 9;
  const gr = (x) => `unos ${Math.round(x)}${NBSP}°C`;
  // Los grados no empiezan en cero de verdad: en vez de «entre la mitad y el triple», trampas
  // a entre 6 y 25 grados de la buena.
  const lejos = (xs) => xs.filter((x) => Math.abs(x - C) >= 6 && Math.abs(x - C) <= 25);
  // Separadas entre sí también por 6 grados como poco (un cociente no sirve: 0 °C no es «nada»).
  const m = opciones(R, C, lejos([F - 32, F, C + 12, C - 10]), gr, lejos([C / 2, C - 15, C + 18, C + 8, C - 8]), null, (a, b) => Math.abs(Math.round(a) - Math.round(b)) >= 6);
  return {
    lead: `En la previsión del tiempo de tu viaje pone <b class="mono">${F}${NBSP}°F</b>.`,
    q: '¿Qué temperatura es, más o menos?',
    opts: m.opts,
    valores: m.valores,
    ok: m.ok,
    exp: `A ojo: (${F} − 30) ÷ 2 = ${fN((F - 30) / 2)}. La cuenta exacta es (${F} − 32) × 5 ÷ 9 = <b>${fN(Math.round(C * 10) / 10)}${NBSP}°C</b>.`,
    truco: 'De Fahrenheit a Celsius, a ojo: resta 30 y divide entre 2.',
    stake: 2,
    motivo: 'en ropa que no te hacía falta',
    pasos: [
      paso(R, `Resta 30 a ${F}: ¿cuánto da?`, F - 30, [F + 30, F - 3], (x) => fN(x), `${F} − 30 = ${F - 30}.`),
      pasoFinal(`Y la mitad de ${F - 30}, ¿qué temperatura es?`, m, `${F - 30} ÷ 2 = ${fN((F - 30) / 2)}: ${gr(C)}.`),
    ],
    datos: { variante: 'grados', dificultad: nv.d, F },
  };
}

function viajeMillas(R, op) {
  const nv = nivel(op);
  const mi = pick(R, segun(nv, [20, 40, 60, 80, 100], [20, 30, 40, 50, 60, 70, 80, 100, 120], [35, 45, 65, 75, 85, 110, 130]));
  const km = mi * 1.609344;
  const f = (x) => `unos ${Math.round(x)}${NBSP}km`;
  const m = opciones(R, km, [mi, mi / 1.6, mi * 3, mi * 2.2], f);
  return {
    lead: `Miras la ruta de tu viaje por Inglaterra: del aeropuerto al hotel hay <b class="mono">${mi} millas</b>.`,
    q: '¿Cuántos kilómetros son?',
    opts: m.opts,
    valores: m.valores,
    ok: m.ok,
    exp: `Una milla son 1,6${NBSP}km: ${mi} × 1,6 = ${fN(mi * 1.6)}. Exacto: <b>${fN(Math.round(km))}${NBSP}km</b>.`,
    truco: 'De millas a kilómetros: suma la mitad y un poquito más (× 1,6).',
    stake: 3,
    motivo: 'en gasolina si calculas mal',
    pasos: [
      paso(R, `¿Cuánto es la mitad de ${mi}?`, mi / 2, [mi * 2, mi / 4], (x) => fN(x), `${mi} ÷ 2 = ${fN(mi / 2)}.`),
      pasoFinal(`${mi} + ${fN(mi / 2)} y un poquito más: ¿cuántos km son?`, m, `${mi} + ${fN(mi / 2)} = ${fN(mi * 1.5)}, y un poco más: ${f(km)}.`),
    ],
    datos: { variante: 'millas', dificultad: nv.d, mi },
  };
}

function viajePulgadas(R, op) {
  const nv = nivel(op);
  const pu = pick(R, segun(nv, [40, 50, 60], [32, 40, 43, 50, 55, 65, 75], [43, 55, 65, 75, 85]));
  const cm = pu * 2.54;
  const f = (x) => `unos ${Math.round(x)}${NBSP}cm`;
  const m = opciones(R, cm, [pu, pu * 2, pu * 4, pu * 3.2], f);
  return {
    lead: `En la web de una tienda de Nueva York, una tele anuncia <b class="mono">${pu} pulgadas</b> de diagonal.`,
    q: '¿Cuánto mide la diagonal en centímetros?',
    opts: m.opts,
    valores: m.valores,
    ok: m.ok,
    exp: `Una pulgada son 2,54${NBSP}cm: ${pu} × 2,54 = <b>${fN(Math.round(cm))}${NBSP}cm</b>.`,
    truco: 'De pulgadas a centímetros: el doble, más la mitad de las pulgadas (× 2,5).',
    stake: 5,
    motivo: 'si la tele no cabe en el mueble',
    pasos: [
      paso(R, `¿Cuánto es el doble de ${pu}?`, pu * 2, [pu * 3, pu + 2], (x) => fN(x), `${pu} × 2 = ${pu * 2}.`),
      pasoFinal(`Súmale la mitad de ${pu} (${fN(pu / 2)}): ¿cuánto mide?`, m, `${pu * 2} + ${fN(pu / 2)} = ${fN(pu * 2.5)}: ${f(cm)}.`),
    ],
    etiquetas: { productos: ['tele'] },
    datos: { variante: 'pulgadas', dificultad: nv.d, pu },
  };
}

function viajeEquipaje(R, op) {
  const nv = nivel(op);
  const lb = pick(R, segun(nv, [40, 50, 60], [36, 42, 44, 48, 52, 55], [37, 43, 47, 53, 57]));
  const kg = lb * 0.45359237;
  const f = (x) => `unos ${Math.round(x)}${NBSP}kg`;
  // Trampas: no convertir, dividir entre 3; y, de reserva, por arriba y por abajo.
  const m = opciones(R, kg, [lb, lb / 3], f, [kg * 1.5, kg / 1.5]);
  return {
    lead: `Haces la maleta para Nueva York y la pesas con una báscula de equipaje que marca en libras: <b class="mono">${lb} lb</b>.`,
    q: '¿Cuántos kilos son, más o menos?',
    opts: m.opts,
    valores: m.valores,
    ok: m.ok,
    exp: `Una libra son 0,45${NBSP}kg, casi medio kilo: ${lb} ÷ 2 = ${fN(lb / 2)}, y un poco menos. Exacto: <b>${fN(Math.round(kg * 10) / 10)}${NBSP}kg</b>.`,
    truco: 'De libras a kilos: la mitad, y quítale un poco (× 0,45). 50 libras son unos 23 kilos.',
    stake: 3,
    motivo: 'de exceso de equipaje si te pasas',
    pasos: [
      paso(R, `¿Cuánto es la mitad de ${lb}?`, lb / 2, [lb * 2, lb / 4], (x) => fN(x), `${lb} ÷ 2 = ${fN(lb / 2)}.`, undefined, null),
      pasoFinal(`Una libra es algo menos de medio kilo: ¿cuántos kilos son ${lb} libras?`, m, `Un poco menos de ${fN(lb / 2)}: ${f(kg)}.`),
    ],
    datos: { variante: 'equipaje', dificultad: nv.d, lb },
  };
}

function viajeMph(R, op) {
  const nv = nivel(op);
  const mph = pick(R, segun(nv, [30, 40, 50, 60, 70], [25, 35, 45, 55, 65, 75], [35, 45, 55, 65, 75]));
  const kmh = mph * 1.609344;
  const f = (x) => `unos ${Math.round(x)}${NBSP}km/h`;
  // Trampas: no convertir, multiplicar por 2,2 (el de las libras) o por 3.
  const m = opciones(R, kmh, [mph, mph * 2.2, mph * 3], f);
  return {
    lead: `Vas a alquilar un coche en Estados Unidos. En las autopistas de allí, el límite es de <b class="mono">${mph} mph</b> (millas por hora).`,
    q: '¿A cuántos km/h podrás ir?',
    opts: m.opts,
    valores: m.valores,
    ok: m.ok,
    exp: `Una milla son 1,6${NBSP}km: ${mph} + ${fN(mph / 2)} = ${fN(mph * 1.5)}, y un poco más. Exacto: <b>${Math.round(kmh)}${NBSP}km/h</b>.`,
    truco: 'Las millas por hora pasan a km/h como las millas: suma la mitad y un poco más (× 1,6). 60 mph son casi 100 km/h.',
    stake: 4,
    motivo: 'de multa si te pasas',
    pasos: [
      paso(R, `¿Cuánto es ${mph} más su mitad?`, mph * 1.5, [mph * 2, mph + 10], (x) => fN(x), `${mph} + ${fN(mph / 2)} = ${fN(mph * 1.5)}.`),
      pasoFinal(`${fN(mph * 1.5)} y un poquito más: ¿cuántos km/h son?`, m, `${f(kmh)}.`),
    ],
    datos: { variante: 'mph', dificultad: nv.d, mph },
  };
}

function viajePropina(R, op) {
  const nv = nivel(op);
  const B = nv.facil ? ri(R, 4, 12) * 10 : nv.dificil ? ri(R, 350, 1200) / 10 : ri(R, 35, 120);
  const v = B * 0.2;
  const usd = (x) => `${fmt(x)}${NBSP}$`;
  // Trampas: solo el 10 %, el 15 %, el 25 %.
  const m = opciones(R, v, [B * 0.1, B * 0.15, B * 0.25], usd);
  return {
    lead: `Miras la carta de un restaurante de Nueva York para tu viaje: la cena saldría por <b class="mono">${usd(B)}</b>, y allí se deja un <b>20${NBSP}%</b> de propina.`,
    q: '¿Cuánta propina tendrás que dejar?',
    opts: m.opts,
    valores: m.valores,
    ok: m.ok,
    exp: `El 10${NBSP}% de ${usd(B)} es ${usd(B / 10)} (corre la coma un lugar). El 20${NBSP}% es el doble: <b>${usd(v)}</b>.`,
    truco: 'Para el 20 %, saca el 10 % (corre la coma un lugar a la izquierda) y duplícalo.',
    stake: 3,
    motivo: 'de propina mal calculada',
    pasos: [
      paso(R, `¿Cuánto es el 10${NBSP}% de ${usd(B)}?`, B / 10, [B / 100, B / 5], usd, `Corre la coma un lugar: ${usd(B / 10)}.`, undefined, null),
      pasoFinal(`El 20${NBSP}% es el doble de ${usd(B / 10)}: ¿cuánto dejarás?`, m, `2 × ${usd(B / 10)} = ${usd(v)}.`),
    ],
    datos: { variante: 'propina-usa', dificultad: nv.d, B },
  };
}

// Días pares: moneda, millas y equipaje. Impares: grados, pulgadas, millas por hora y propina.
export function gViajar(R, op = {}) {
  return pick(R, segunGrupo(op, [viajeMoneda, viajeMillas, viajeEquipaje], [viajeGrados, viajePulgadas, viajeMph, viajePropina]))(R, op);
}

/* ======================================================================
   12 · Las etiquetas del súper
   ====================================================================== */

function etiquetaRacion(R, op) {
  const nv = nivel(op);
  // Fácil: raciones que caben justas en 100 g (20, 25, 50). Difícil: 30 o 40 g.
  const vale = (rac) => segun(nv, 100 % rac === 0, true, 100 % rac !== 0);
  const productos = [
    ['unas galletas', 'azúcar', [18, 20, 24, 30], [20, 25, 30, 40], 'galletas'],
    ['unos cereales', 'azúcar', [12, 15, 20, 25], [30, 40], 'cereales'],
    ['un paquete de jamón cocido', 'sal', [1.5, 2, 2.5], [20, 40, 50], 'jamon'],
    ['una lata de aceitunas', 'sal', [2.5, 3, 4], [20, 25, 50], 'aceitunas'],
  ].filter((x) => x[3].some(vale));
  const [prod, nut, per100s, raciones, clave] = pick(R, sinUsar(productos, (x) => x[4], op.evitar));
  const p100 = pick(R, per100s);
  const rac = pick(R, raciones.filter(vale));
  const a = (p100 * rac) / 100;
  const g = (x) => fN(Math.round(x * 10) / 10) + G_;
  const m = opciones(R, p100, [a, p100 * 2, a * 2], g);
  return {
    lead: `La etiqueta de ${prod} dice: <b>${g(a)} de ${nut} por ración</b>. En letra pequeña: «ración = ${rac}${G_}».`,
    q: `¿Cuánto ${nut} hay en 100${G_}?`,
    opts: m.opts,
    valores: m.valores,
    ok: m.ok,
    exp: `En 100${G_} caben ${fN(Math.round((100 / rac) * 100) / 100)} raciones de ${rac}${G_}: ${g(a)} × ${fN(Math.round((100 / rac) * 100) / 100)} = <b>${g(p100)}</b> de ${nut} cada 100${G_}.`,
    truco: 'Una ración pequeña hace que todo parezca poco. Para comparar productos, mira siempre la columna «por 100 g».',
    stake: 2,
    motivo: 'en caprichos que no lo parecen',
    pasos: [
      paso(R, `¿Cuántas raciones de ${rac}${G_} caben en 100${G_}?`, 100 / rac, [rac / 10, 100 / rac + 2], (x) => fN(Math.round(x * 100) / 100), `100 ÷ ${rac} = ${fN(Math.round((100 / rac) * 100) / 100)}.`),
      pasoFinal(`Entonces, ¿cuánto ${nut} hay en 100${G_}?`, m, `${g(a)} × ${fN(Math.round((100 / rac) * 100) / 100)} = ${g(p100)}.`),
    ],
    etiquetas: { productos: [clave] },
    datos: { variante: 'racion', dificultad: nv.d, a, rac },
  };
}

function etiquetaRaciones(R, op) {
  const nv = nivel(op);
  const [prod, racs, tuyas, clave] = pick(
    R,
    sinUsar(
      [
        ['de cereales', [30, 40], [50, 60, 75, 80], 'cereales'],
        ['de pasta', [80], [100, 120, 125], 'pasta'],
        ['de frutos secos', [25, 30], [50, 60], 'frutos-secos'],
      ],
      (x) => x[3],
      op.evitar,
    ),
  );
  const { rac, s, k, P, etiq } = hastaQue(() => {
    const rac = pick(R, racs);
    // Fácil: te sirves múltiplos de 50 g y llega para pocas veces. Difícil: cantidades más raras.
    const s = pick(R, nv.facil && tuyas.some((x) => x % 50 === 0) ? tuyas.filter((x) => x % 50 === 0) : nv.dificil && tuyas.some((x) => x % 50) ? tuyas.filter((x) => x % 50) : tuyas);
    const k = nv.facil ? ri(R, 4, 6) : ri(R, 4, 10);
    const P = k * s;
    return Number.isInteger(P / rac) ? { rac, s, k, P, etiq: P / rac } : null;
  });
  const m = opciones(R, k, [etiq, Math.round(etiq / 2), k + 4, k - 2], (x) => `Para ${x} ${x === 1 ? 'vez' : 'veces'}`, [k + 2, k - 3, k + 6].filter((x) => x >= 1));
  return {
    lead: `El paquete ${prod} trae <b>${miles(P)}${G_}</b> y presume: «<b>${etiq} raciones</b> de ${rac}${G_}». Tú te sirves unos <b>${s}${G_}</b> cada vez.`,
    q: '¿Para cuántas veces te llega de verdad?',
    opts: m.opts,
    valores: m.valores,
    ok: m.ok,
    exp: `${miles(P)}${G_} ÷ ${s}${G_} = <b>${k} veces</b>, no ${etiq}.`,
    truco: 'Las raciones de la etiqueta suelen ser más pequeñas que las de verdad. Divide el peso del paquete entre lo que tú te sirves.',
    stake: 2,
    motivo: 'en la compra de la semana',
    pasos: [
      paso(R, `¿Cuántas raciones de la etiqueta (${rac}${G_}) te sirves cada vez?`, s / rac, [rac / s, s / rac + 1], (x) => fN(Math.round(x * 100) / 100), `${s} ÷ ${rac} = ${fN(Math.round((s / rac) * 100) / 100)}.`),
      pasoFinal(`Entonces, ¿para cuántas veces te llega el paquete?`, m, `${etiq} ÷ ${fN(Math.round((s / rac) * 100) / 100)} = ${k}.`),
    ],
    etiquetas: { productos: [clave] },
    datos: { variante: 'raciones', dificultad: nv.d, P, s },
  };
}

function etiquetaYogur(R, op) {
  const nv = nivel(op);
  const t = hastaQue(() => {
    const tam = shuf(R, nv.facil ? [100, 125, 150, 200] : [100, 115, 120, 125, 150]).slice(0, 3);
    const az = tam.map(() => (nv.facil ? ri(R, 4, 10) : ri(R, 8, 20) / 2));
    const p100 = tam.map((x, j) => (az[j] * 100) / x);
    const so = p100.slice().sort((a, b) => a - b);
    // El que menos tiene por ración no puede ser el que menos tiene por 100 g: si no, no hay trampa.
    const menosRacion = az.indexOf(Math.min(...az));
    // Fácil: un ganador muy claro. Difícil: diferencias más pequeñas.
    return so[1] / so[0] >= segun(nv, 1.2, 1.12, 1.07) && p100.indexOf(so[0]) !== menosRacion && new Set(az).size === 3 ? { tam, az, p100 } : null;
  });
  const { tam, az, p100 } = t;
  const best = p100.indexOf(Math.min(...p100));
  const g = (x) => fN(Math.round(x * 10) / 10) + G_;
  return {
    lead: `Tres yogures de sabores en la nevera ${tiendasCerradas(op) ? 'de la tienda de 24 horas' : 'del súper'}, de tamaños distintos. Cada uno da el azúcar «por yogur»:`,
    extra: `<div class="ticket">${tam.map((x, j) => `<div><span>${ABC[j]} · ${x}${G_}</span><span>${g(az[j])} azúcar</span></div>`).join('')}</div>`,
    q: '¿Cuál tiene menos azúcar por cada 100 g?',
    opts: tam.map((x, j) => `El ${ABC[j]} (${x}${G_})`),
    valores: p100,
    ok: best,
    exp: tam.map((x, j) => `<b>${ABC[j]}</b> · ${g(az[j])} en ${x}${G_} → <b class="mono">${g(p100[j])}</b> cada 100${G_}`).join('<br>'),
    truco: 'Si los tamaños son distintos, compara por 100 g: divide el azúcar entre el peso y multiplica por 100.',
    stake: 2,
    motivo: 'en caprichos que no lo parecen',
    pasos: [
      paso(R, `El A trae ${g(az[0])} en ${tam[0]}${G_}. ¿Cuánto azúcar tiene por cada 100${G_}?`, p100[0], [az[0], p100[0] * 1.3], g, `${fN(az[0])} × 100 ÷ ${tam[0]} = ${g(p100[0])}.`),
      paso(R, `El B trae ${g(az[1])} en ${tam[1]}${G_}. ¿Y este?`, p100[1], [az[1], p100[1] * 1.3], g, `${fN(az[1])} × 100 ÷ ${tam[1]} = ${g(p100[1])}.`),
      {
        q: `El C tiene ${g(p100[2])} cada 100${G_}. ¿Cuál tiene menos azúcar?`,
        opts: tam.map((x, j) => `El ${ABC[j]} · ${g(p100[j])}`),
        valores: p100,
        ok: best,
        exp: `El ${ABC[best]}, con ${g(p100[best])} cada 100${G_}.`,
      },
    ],
    etiquetas: { productos: ['yogur'] },
    datos: { variante: 'yogur', dificultad: nv.d, tam, az },
  };
}

// Días pares: por ración y yogures. Impares: raciones de verdad.
export function gEtiquetas(R, op = {}) {
  return pick(R, segunGrupo(op, [etiquetaRacion, etiquetaYogur], [etiquetaRaciones]))(R, op);
}

/* ======================================================================
   13 · ¿Me la juego?
   Probabilidades exactas de una apuesta sencilla:
   · Primitiva y Bonoloto, 6 aciertos: C(49, 6) = 13.983.816.
   · Euromillones, 5 + 2 estrellas: C(50, 5) × C(12, 2) = 2.118.760 × 66 = 139.838.160.
   · Lotería de Navidad, el Gordo con un décimo: 1 número de 100.000 (del 00000 al 99999).
   ====================================================================== */

export const PRIMITIVA = 13983816;
export const EUROMILLONES = 139838160;
export const NAVIDAD = 100000;

// En los juegos de azar, las trampas son de órdenes de magnitud (× 10, × 100): es justo lo que se
// aprende, así que aquí no se aplica el «entre la mitad y el triple» (rango null).
const TRUCO_JUEGO = 'En los juegos de azar, el que gana a la larga es quien organiza. Mira la probabilidad, no el bote: si es «1 entre millones», cuenta con no ver ese dinero nunca.';
const veces = (x) => `${miles(x)} ${x === 1 ? 'vez' : 'veces'}`;

function juegoSemanas(R, op) {
  const v = PRIMITIVA / 52;
  const f = (x) => `Unos ${miles(redondo(x))} años`;
  const m = opciones(R, v, [v / 100, v * 100, v / 10000, v * 10000], f, [], null);
  return {
    lead: `Acertar los 6 números de la Primitiva con una apuesta es <b>1 entre ${miles(PRIMITIVA)}</b>. Pongamos que juegas una apuesta cada semana.`,
    q: '¿Cuánto tardarías, de media, en acertar los 6?',
    opts: m.opts,
    valores: m.valores,
    ok: m.ok,
    exp: `Un año tiene 52 semanas: ${miles(PRIMITIVA)} ÷ 52 ≈ <b>${miles(redondo(v))} años</b>. Los primeros humanos modernos aparecieron hace unos 300.000.`,
    truco: TRUCO_JUEGO,
    stake: 2,
    motivo: 'que te quedas si no apuestas',
    pasos: [
      paso(R, '¿Cuántas semanas tiene un año?', 52, [12, 365], (x) => String(x), 'Un año tiene 52 semanas.', undefined, null),
      pasoFinal(`${miles(PRIMITIVA)} ÷ 52, más o menos: ¿cuánto tiempo es?`, m, `Unos ${miles(redondo(v))} años.`),
    ],
    datos: { variante: 'semanas', dificultad: nivel(op).d },
  };
}

function juegoCaras(R, op) {
  const v = Math.round(Math.log2(PRIMITIVA));
  const f = (x) => `${x} caras seguidas`;
  const m = opciones(R, v, [6, 10, 60, 100], f, [], null);
  return {
    lead: `Acertar los 6 números de la Primitiva con una apuesta es <b>1 entre ${miles(PRIMITIVA)}</b>. Para hacerte una idea, compáralo con tirar una moneda al aire.`,
    q: '¿Cuántas caras seguidas tendrías que sacar para que fuera igual de difícil?',
    opts: m.opts,
    valores: m.valores,
    ok: m.ok,
    exp: `Cada tirada parte la probabilidad por la mitad: 10 caras seguidas es 1 entre 1.024; 20, 1 entre 1.048.576; 24, 1 entre 16.777.216. La Primitiva está entre 23 y 24: <b>unas 24 caras seguidas</b>.`,
    truco: TRUCO_JUEGO,
    stake: 2,
    motivo: 'que te quedas si no apuestas',
    pasos: [
      paso(R, '10 caras seguidas es 1 entre 1.024. Cada cara más lo hace el doble de difícil. ¿Y 20 caras?', 1048576, [2048, 10240], (x) => `1 entre ${miles(x)}`, '1.024 × 1.024 = 1.048.576: más de un millón.', undefined, null),
      pasoFinal(`Con 20 caras ya es 1 entre un millón, y hay que llegar a casi 14 millones (×2, ×2, ×2…). ¿Cuántas caras son?`, m, `21 → 2 millones, 22 → 4, 23 → 8, 24 → casi 17 millones.`),
    ],
    datos: { variante: 'caras', dificultad: nivel(op).d },
  };
}

function juegoGordo(R, op) {
  const f = (x) => `Unos ${miles(x)} años`;
  const m = opciones(R, NAVIDAD, [1000, 10000000, 100, 1000000], f, [], null);
  return {
    lead: `En la Lotería de Navidad hay <b>${miles(NAVIDAD)} números</b>, y un décimo lleva uno. Pongamos que compras un décimo cada año.`,
    q: '¿Cuántos años tardarías, de media, en que te tocase el Gordo?',
    opts: m.opts,
    valores: m.valores,
    ok: m.ok,
    exp: `Con un décimo, la probabilidad es 1 entre ${miles(NAVIDAD)}: <b>${miles(NAVIDAD)} años</b>, de media. Es como acertar a ciegas qué asiento ocupa tu amiga en un estadio con 100.000 personas.`,
    truco: TRUCO_JUEGO,
    stake: 2,
    motivo: 'que te quedas si no apuestas',
    pasos: [
      paso(R, '¿Cuántos números distintos entran en el sorteo?', NAVIDAD, [1000, 10000000], (x) => miles(x), 'Del 00000 al 99999: 100.000 números.', undefined, null),
      pasoFinal('Si cada año juegas uno, ¿cuánto tardarías de media?', m, `${miles(NAVIDAD)} años.`),
    ],
    datos: { variante: 'gordo', dificultad: nivel(op).d },
  };
}

function juegoEuromillones(R, op) {
  const v = EUROMILLONES / PRIMITIVA;
  const m = opciones(R, v, [2, 100, 1000, 5], veces, [], null);
  return {
    lead: `Acertar el Euromillones (5 números y 2 estrellas) es <b>1 entre ${miles(EUROMILLONES)}</b>. La Primitiva es <b>1 entre ${miles(PRIMITIVA)}</b>.`,
    q: '¿Cuántas veces más difícil es el Euromillones?',
    opts: m.opts,
    valores: m.valores,
    ok: m.ok,
    exp: `${miles(EUROMILLONES)} ÷ ${miles(PRIMITIVA)} = <b>10</b> exactamente. Si ya era difícil, esto es diez veces más.`,
    truco: `${TRUCO_JUEGO} Para comparar números muy grandes, cuenta las cifras: cada cifra de más es 10 veces más.`,
    stake: 2,
    motivo: 'que te quedas si no apuestas',
    pasos: [
      paso(R, `¿Cuánto es ${miles(PRIMITIVA)} × 10?`, PRIMITIVA * 10, [PRIMITIVA * 2, PRIMITIVA * 100], (x) => miles(x), `Se añade un cero: ${miles(PRIMITIVA * 10)}.`, undefined, null),
      pasoFinal('Entonces, ¿cuántas veces más difícil es?', m, '10 veces.'),
    ],
    datos: { variante: 'euromillones', dificultad: nivel(op).d },
  };
}

function juegoGasto(R, op) {
  const nv = nivel(op);
  const w = pick(R, segun(nv, [2, 5, 10], [2, 3, 5, 10], [3, 4, 7]));
  const Y = pick(R, segun(nv, [10, 20], [10, 20, 30, 40], [15, 25, 35]));
  const v = w * 52 * Y;
  const f = (x) => `${miles(x)}${NBSP}€`;
  const m = opciones(R, v, [v / 10, v * 10, w * 12 * Y, w * 365 * Y], f, [], null);
  const apuestas = v; // a 1 € la apuesta
  return {
    lead: `Te gastas <b>${w}${NBSP}€ a la semana</b> en la Primitiva (cada apuesta cuesta 1${NBSP}€) durante <b>${Y} años</b>.`,
    q: '¿Cuánto te habrás gastado?',
    opts: m.opts,
    valores: m.valores,
    ok: m.ok,
    exp: `${w}${NBSP}€ × 52 semanas = ${f(w * 52)} al año. Por ${Y} años: <b>${f(v)}</b>. Con esas ${miles(apuestas)} apuestas, la probabilidad de acertar los 6 sigue siendo de 1 entre unas ${miles(redondo(PRIMITIVA / apuestas))}.`,
    truco: TRUCO_JUEGO,
    stake: w,
    motivo: 'a la semana',
    pasos: [
      paso(R, `¿Cuánto gastas en un año (52 semanas)?`, w * 52, [w * 12, w * 365], f, `${w} × 52 = ${f(w * 52)}.`, undefined, null),
      pasoFinal(`${f(w * 52)} al año durante ${Y} años: ¿cuánto es?`, m, `${f(w * 52)} × ${Y} = ${f(v)}.`),
    ],
    datos: { variante: 'gasto', dificultad: nv.d, w, Y },
  };
}

// Fácil: sin la de las caras (la más abstracta). Difícil: sin la del Gordo (la más directa).
export function gApuestas(R, op = {}) {
  const nv = nivel(op);
  const deNivel = segun(nv, [juegoSemanas, juegoGordo, juegoEuromillones, juegoGasto], [juegoSemanas, juegoCaras, juegoGordo, juegoEuromillones, juegoGasto], [juegoSemanas, juegoCaras, juegoEuromillones, juegoGasto]);
  // Días pares: semanas, Gordo y gasto. Impares: caras y Euromillones.
  const delDia = segunGrupo(op, [juegoSemanas, juegoGordo, juegoGasto], [juegoCaras, juegoEuromillones]);
  return pick(R, deNivel.filter((g) => delDia.includes(g)))(R, op);
}

/* ======================================================================
   Día de pesetas (primer domingo de cada mes)
   ====================================================================== */

export const PTA = 166.386;
const pta = (x) => `${miles(x)} pesetas`;
const TRUCO_PTA = 'Para ir a ojo, 1 € son unas 166 pesetas; 6 € son casi 1.000 pesetas.';
// Clave de producto de las cosas de las pesetas (para no repetir producto en el día).
const PROD_PTA = { 'un café': 'cafe', 'el periódico': 'periodico', 'una barra de pan': 'pan', 'Unas zapatillas': 'zapatillas', 'Un libro': 'libro' };
const prodPta = (cosa) => (PROD_PTA[cosa] ? [PROD_PTA[cosa]] : []);
const PASO_PTA = (R) => paso(R, '1 € son unas 166 pesetas. ¿Cuántas pesetas son 6 €, más o menos?', 1000, [100, 10000, 600], (x) => `Unas ${pta(x)}`, `6 × 166 = 996: casi 1.000 pesetas.`);

function pesetasAEuros(R, op) {
  const nv = nivel(op);
  // Fácil: cientos redondos. Difícil: precios como 125 o 175 pesetas.
  const vale = (P) => segun(nv, P % 100 === 0, true, P % 100 !== 0);
  const cosas = [
    ['un café', [100, 125, 150]],
    ['el periódico', [125, 150]],
    ['una barra de pan', [40, 50, 60]],
    ['una entrada de cine', [700, 800, 900]],
    ['un bocadillo', [300, 350, 400]],
  ].filter((x) => x[1].some(vale));
  const [cosa, precios] = pick(R, sinUsar(cosas, (x) => prodPta(x[0]), op.evitar));
  const P = pick(R, precios.filter(vale));
  const v = P / PTA;
  const m = opciones(R, v, [P / 100, v * 6, v / 6, P / 1000], eur);
  return {
    lead: `En 2001, ${cosa} costaba unas <b>${pta(P)}</b>.`,
    q: '¿Cuántos euros eran?',
    opts: m.opts,
    valores: m.valores,
    ok: m.ok,
    exp: `${pta(P)} ÷ 166,386 = <b>${eur(v)}</b>. A ojo: 1.000 pesetas son 6${NBSP}€, así que ${pta(P)} son unos ${eur((P / 1000) * 6)}.`,
    truco: TRUCO_PTA,
    stake: 2,
    motivo: 'si te lías con el cambio',
    pasos: [PASO_PTA(R), pasoFinal(`Si 1.000 pesetas son unos 6${NBSP}€, ¿cuántos euros son ${pta(P)}?`, m, `${fN(P / 1000)} × 6 = ${fN((P / 1000) * 6)}: ${eur(v)}.`)],
    etiquetas: { productos: prodPta(cosa) },
    datos: { variante: 'pta-eur', dificultad: nv.d, P },
  };
}

function eurosAPesetas(R, op) {
  const nv = nivel(op);
  const [cosa, importes] = pick(R, sinUsar([['Unas zapatillas', [36, 48, 60]], ['Una cena para dos', [42, 54, 66]], ['Un libro', [12, 18, 24]], ['Un abono de metro', [30, 36, 42]]], (x) => prodPta(x[0]), op.evitar));
  // Fácil: 6, 12, 30 o 60 € (1.000, 2.000, 5.000, 10.000 pesetas). Difícil: importes menos redondos.
  const E = nv.facil ? pick(R, [6, 12, 30, 60]) : nv.dificil ? pick(R, [42, 54, 66, 78]) : pick(R, importes);
  const v = E * PTA;
  const f = (x) => `Unas ${pta(redondo(x))}`;
  const m = opciones(R, v, [v / 10, v * 10, v / 2, v * 2], f);
  return {
    lead: `${cosa} ${/^Unas /.test(cosa) ? 'cuestan' : 'cuesta'} <b class="mono">${eur(E)}</b>. Tu abuela pregunta: «¿Y eso cuántas pesetas son?».`,
    q: '¿Qué le dices?',
    opts: m.opts,
    valores: m.valores,
    ok: m.ok,
    exp: `${eur(E)} × 166,386 = ${pta(Math.round(v))}. A ojo: cada 6${NBSP}€ son casi 1.000 pesetas, y ${E}${NBSP}€ son ${E / 6} veces 6: <b>unas ${pta(redondo(v))}</b>.`,
    truco: TRUCO_PTA,
    stake: 2,
    motivo: 'si te lías con el cambio',
    pasos: [PASO_PTA(R), pasoFinal(`${E}${NBSP}€ son ${E / 6} veces 6${NBSP}€. ¿Cuántas pesetas son?`, m, `${E / 6} × 1.000 = ${pta((E / 6) * 1000)}, un poco menos.`)],
    etiquetas: { productos: prodPta(cosa) },
    datos: { variante: 'eur-pta', dificultad: nv.d, E },
  };
}

function pesetasCompara(R, op) {
  const nv = nivel(op);
  const t = hastaQue(() => {
    const [cosa, P, ahora] = pick(
      R,
      sinUsar(
        [
          ['un café', 125, [1.4, 1.5, 1.6, 1.8, 2]],
          ['el billete sencillo de metro', 130, [1.5, 1.7, 2, 2.5]],
          ['una barra de pan', 50, [0.9, 1, 1.2, 1.4]],
          ['una entrada de cine', 800, [8, 9, 10, 12]],
        ],
        (x) => prodPta(x[0]),
        op.evitar,
      ),
    );
    const E = pick(R, ahora);
    const v = E / (P / PTA);
    const media = Math.round(v * 2) / 2;
    // Que la respuesta redondeada a medias quede clara.
    // Fácil: sale un número entero de veces. Difícil: también medias (2,5 veces…).
    const clara = nv.facil ? Math.abs(v - Math.round(v)) <= 0.15 : nv.dificil ? Math.abs(v - Math.round(v)) > 0.25 && Math.abs(v - media) <= 0.15 : Math.abs(v - media) <= 0.15;
    return v >= 1.6 && v <= 4.5 && clara ? { cosa, P, E, v } : null;
  });
  const { cosa, P, E, v } = t;
  const media = (x) => Math.round(x * 2) / 2;
  const f = (x) => (x === 1 ? 'Lo mismo que entonces' : `Unas ${fN(media(x))} veces más`);
  // Trampas, cada una un error distinto: contar 100 pesetas por euro (sale un 40 % menos), creer
  // que no ha cambiado, o contar «veces más» de menos (2 veces el precio es «1 vez más») o de más.
  // Las trampas van ya redondeadas a medias, y todas las opciones, tal y como se ven y tal cual,
  // se separan al menos un 20 % (nunca «unas 5 veces» junto a «unas 4,5 veces»).
  const trampas = [(E / P) * 100, 1, v - 1, v + 1].map((x) => (x === 1 ? 1 : media(x))).filter((x) => x >= 1);
  const lejos = (a, b) => separadasPorCociente(a, b) && separadasPorCociente(media(a), media(b));
  const m = opciones(R, v, trampas, f, [media(v * 1.5), media(v / 1.5), media(v * 2)].filter((x) => x > 1), undefined, lejos);
  return {
    lead: `Pongamos que en 2001 ${cosa} costaba <b>${pta(P)}</b>, y hoy cuesta <b class="mono">${eur(E)}</b>.`,
    q: '¿Cuántas veces más caro es ahora?',
    opts: m.opts,
    valores: m.valores,
    ok: m.ok,
    exp: `${pta(P)} eran ${eur(P / PTA)}. ${eur(E)} ÷ ${eur(P / PTA)} = <b>${fmt(v, 1)}</b>: unas ${fN(Math.round(v * 2) / 2)} veces más.`,
    truco: TRUCO_PTA,
    stake: 2,
    motivo: 'si te lías con el cambio',
    pasos: [
      paso(R, `¿Cuántos euros eran ${pta(P)}?`, P / PTA, [P / 100, (P / PTA) * 6], eur, `${pta(P)} ÷ 166,386 = ${eur(P / PTA)}.`),
      pasoFinal(`De ${eur(P / PTA)} a ${eur(E)}: ¿cuántas veces más?`, m, `${eur(E)} ÷ ${eur(P / PTA)} = ${fmt(v, 1)}.`),
    ],
    etiquetas: { productos: prodPta(cosa) },
    datos: { variante: 'pta-compara', dificultad: nv.d, P, E },
  };
}

export const VARIANTES_PESETAS = [pesetasAEuros, eurosAPesetas, pesetasCompara];

// op.variante: 0, 1 o 2, para que una misma partida no repita variante.
export function gPesetas(R, op = {}) {
  const g = typeof op.variante === 'number' ? VARIANTES_PESETAS[op.variante] : pick(R, VARIANTES_PESETAS);
  return g(R, op);
}

