// Tanteo · azar.js
// Generador aleatorio con semilla y utilidades de formato en español.

/* ---------- Azar con semilla ---------- */

// Hash FNV-1a de una cadena a un entero de 32 bits sin signo.
export function hash(s) {
  let x = 2166136261;
  for (const ch of String(s)) {
    x ^= ch.codePointAt(0);
    x = Math.imul(x, 16777619);
  }
  return x >>> 0;
}

// mulberry32: devuelve una función que da números en [0, 1).
export function rng(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const rngDe = (texto) => rng(hash(texto));

// Entero aleatorio entre a y b, ambos incluidos.
export const ri = (R, a, b) => a + Math.floor(R() * (b - a + 1));
export const pick = (R, lista) => lista[Math.floor(R() * lista.length)];

export function shuf(R, lista) {
  const a = lista.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(R() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* ---------- Números ---------- */

export const r2 = (x) => Math.round((x + Number.EPSILON) * 100) / 100;

// Precio «acabado en 9»: redondea hacia abajo a la decena de céntimo y suma 9 céntimos.
export function p9(x) {
  let c = Math.round(x * 100);
  c = c - (c % 10) + 9;
  return Math.max(c, 9) / 100;
}

/* ---------- Formato español ---------- */

export const NBSP = ' ';

// Número con coma decimal y d decimales.
export const fmt = (x, d = 2) => x.toFixed(d).replace('.', ',').replace('-', '−');

// Número con punto de miles y coma decimal: 13983816 → «13.983.816», 1996.6 → «1.996,60» (d = 2).
export function miles(x, d = 0) {
  const [ent, dec] = Math.abs(x).toFixed(d).split('.');
  const conPuntos = ent.length > 3 ? ent.replace(/\B(?=(\d{3})+(?!\d))/g, '.') : ent;
  return (x < 0 && Number(ent + (dec || '')) !== 0 ? '−' : '') + conPuntos + (dec ? ',' + dec : '');
}

// Euros: «12,40 €» o «1.234,50 €», con espacio no separable.
export const eur = (x) => miles(r2(x), 2) + NBSP + '€';

// Euros por unidad: con tres decimales si es menos de un euro.
export const eurU = (x) => fmt(x, x < 1 ? 3 : 2) + NBSP + '€';

// Porcentaje sin decimales si es entero; con uno si no («33,3»).
export function pct(x) {
  const v = Math.round(x * 10) / 10;
  return fmt(v, Number.isInteger(v) ? 0 : 1);
}

// Porcentaje con su signo: «25 %».
export const pc = (x) => pct(x) + NBSP + '%';

// Cantidad «natural»: 3 → «3», 1.5 → «1,5», 0.25 → «0,25».
export function fN(x) {
  const v = Math.round(x * 100) / 100;
  if (Number.isInteger(v)) return String(v);
  return fmt(v, Number.isInteger(v * 10) ? 1 : 2);
}

// Minutos desde medianoche → «9:05».
export function hm(t) {
  t = ((Math.round(t) % 1440) + 1440) % 1440;
  return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
}

export const mayus = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/* ---------- Fechas (siempre en hora local) ---------- */

// Número de día a partir de la fecha LOCAL (no UTC): cambia a medianoche del usuario.
export function numeroDeDia(fecha = new Date()) {
  return Math.floor(Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()) / 864e5);
}

// «2026-12-03» con la fecha local, sin toISOString.
export function claveDeFecha(fecha = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${fecha.getFullYear()}-${p(fecha.getMonth() + 1)}-${p(fecha.getDate())}`;
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

// «3 de diciembre».
export const fechaLarga = (fecha = new Date()) => `${fecha.getDate()} de ${MESES[fecha.getMonth()]}`;

// A partir del número de día (ver numeroDeDia), sin depender de la zona horaria.
const deDia = (dia) => new Date(dia * 864e5);
export const fechaLargaDeDia = (dia) => `${deDia(dia).getUTCDate()} de ${MESES[deDia(dia).getUTCMonth()]}`;
// 0 = domingo, 1 = lunes … 6 = sábado.
export const diaDeLaSemana = (dia) => deDia(dia).getUTCDay();
export const NOMBRE_DIA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
// El primer domingo de cada mes es «Día de pesetas».
export const esDiaDePesetas = (dia) => diaDeLaSemana(dia) === 0 && deDia(dia).getUTCDate() <= 7;

/* ---------- Calendario: días laborables y lectivos ---------- */

// Domingo de Pascua (algoritmo de Meeus/Jones/Butcher), como número de día.
function pascua(anio) {
  const a = anio % 19;
  const b = Math.floor(anio / 100);
  const c = anio % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return Date.UTC(anio, mes - 1, dia) / 864e5;
}

// Fiestas nacionales de fecha fija [mes, día] (mes de 1 a 12).
const FIESTAS = [[1, 1], [1, 6], [5, 1], [8, 15], [10, 12], [11, 1], [12, 6], [12, 8], [12, 25]];

// El día en el calendario: día de la semana, si es fiesta, si es laborable (de lunes a viernes
// y no es fiesta), si cierran las tiendas (domingos y fiestas) y si es lectivo (laborable y fuera de las vacaciones escolares típicas: del 23 de diciembre
// al 7 de enero, Semana Santa —del viernes de Dolores al lunes de Pascua— y del 24 de junio
// al 7 de septiembre).
export function calendario(dia) {
  const f = deDia(dia);
  const semana = f.getUTCDay();
  const mes = f.getUTCMonth() + 1;
  const d = f.getUTCDate();
  const fiesta = FIESTAS.some(([m, x]) => m === mes && x === d) || dia === pascua(f.getUTCFullYear()) - 2; // Viernes Santo
  const laborable = semana >= 1 && semana <= 5 && !fiesta;
  const md = mes * 100 + d;
  const p = pascua(f.getUTCFullYear());
  const vacaciones = md >= 1223 || md <= 107 || (md >= 624 && md <= 907) || (dia >= p - 9 && dia <= p + 1);
  return { semana, fiesta, laborable, cierranTiendas: semana === 0 || fiesta, lectivo: laborable && !vacaciones };
}
