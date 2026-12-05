// Tanteo · juego.js
// Estado de la partida, interfaz, puntuación, guardado y compartir.

import { crearRondas, puntuarDeslizador, textoDeslizador, TYPES, TIPO_PESETAS, LEMA_DIA } from './generadores.js';
import { eur, fmt, hm, pick, rngDe, numeroDeDia, fechaLargaDeDia, esDiaDePesetas, diaDeLaSemana, NOMBRE_DIA, mayus } from './azar.js';
import {
  CLAVES,
  migrarDia,
  migrarStats,
  sumarPartida,
  rachaVigente,
  rondasConGuardadas,
  puntoDe,
  ganadoDe,
  escapadoDe,
  porcentajes,
  extremos,
  tipoAReforzar,
  migrarTrucos,
  anotarTruco,
  migrarPasadas,
  recortarPasadas,
  DIAS_ARCHIVO,
  tramoDe,
  tramoPasado,
  migrarFavoritos,
  alternarFavorito,
} from './datos.js';
import { TRUCOS, trucoDe } from './trucos.js';

const $ = (s) => document.querySelector(s);
const card = $('#card');

const OK = ['¡Bien tanteado!', '¡Así se hace!', '¡Cuenta de la vieja perfecta!', '¡Eso es!'];
const KO = ['Casi…', 'Esta vez se te escapa.', 'Ojo, que tiene trampa.'];
const CASI = 'Medio acierto: es mejor, pero por muy poco.';
const NIVEL = { clavado: '¡Clavado!', cerca: 'Muy cerca', lejos: 'Lejos' };
const NOMBRES = Object.fromEntries([...TYPES, TIPO_PESETAS].map(([id, name]) => [id, name]));
const TIPOS_NORMALES = TYPES.map((t) => t[0]);

/* ---------- Guardado (localStorage con red de seguridad) ---------- */

function leer(clave, porDefecto) {
  try {
    const v = localStorage.getItem(clave);
    return v === null ? porDefecto : JSON.parse(v);
  } catch {
    return porDefecto;
  }
}

function guardar(clave, valor) {
  try {
    localStorage.setItem(clave, JSON.stringify(valor));
  } catch {
    /* modo privado o almacenamiento lleno: se juega igual, sin guardar */
  }
}

const leerStats = () => migrarStats(leer(CLAVES.stats, null));
const leerTrucos = () => migrarTrucos(leer(CLAVES.trucos, []));
const leerPasadas = () => recortarPasadas(leer(CLAVES.pasadas, {}), numeroDeDia());
const leerFavoritos = () => migrarFavoritos(leer(CLAVES.favoritos, []));

/* ---------- Fecha forzada (solo para probar) ---------- */

// Para probar un día concreto (p. ej. el Día de pesetas): abre el juego con #fecha-2027-01-03.
// Solo funciona en local (localhost) o si antes se ha escrito en la consola
// localStorage.setItem('tanteo.pruebas', 'true'). La partida de prueba no guarda nada.
function fechaForzada() {
  const m = /^#fecha-(\d{4})-(\d{2})-(\d{2})$/.exec(location.hash);
  if (!m) return null;
  const local = ['localhost', '127.0.0.1', '[::1]', ''].includes(location.hostname);
  if (!local && leer(CLAVES.pruebas, false) !== true) return null;
  const f = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(f.getTime()) ? null : f;
}

/* ---------- Vibración al acertar ---------- */

const puedeVibrar = () => typeof navigator.vibrate === 'function';
const vibrarActivo = () => leer(CLAVES.vibrar, true) !== false;
function vibrar() {
  if (!puedeVibrar() || !vibrarActivo()) return;
  try {
    navigator.vibrate(30);
  } catch {
    /* hay navegadores que la bloquean: se sigue igual */
  }
}

// Al arrancar, los datos del formato antiguo pasan al nuevo (sin perder nada).
function migrar() {
  const st = leer(CLAVES.stats, null);
  if (st && JSON.stringify(st) !== JSON.stringify(migrarStats(st))) guardar(CLAVES.stats, migrarStats(st));
  const d = leer(CLAVES.dia, null);
  if (d && d.v !== 2) {
    const m = migrarDia(d);
    if (m) guardar(CLAVES.dia, m);
  }
  guardar(CLAVES.pasadas, migrarPasadas(leer(CLAVES.pasadas, null), leer(CLAVES.stats, null), leer(CLAVES.dia, null), numeroDeDia()));
}

/* ---------- Estado ---------- */

// G: la partida en curso. modo: 'dia' (la de hoy), 'atrasada' (archivo), 'libre' o 'prueba' (fecha forzada).
let G = null;
let vista = 'partida';

const ahorrado = (g) => g.res.reduce((s, r) => s + ganadoDe(r), 0);
const escapado = (g) => g.res.reduce((s, r) => s + escapadoDe(r), 0);
const puntos = (g) => g.res.reduce((s, r) => s + puntoDe(r), 0);
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const fmtPuntos = (p) => (Number.isInteger(p) ? String(p) : fmt(p, 1));
const conDia = (g) => g.modo === 'dia' || g.modo === 'atrasada';

// Partida del día n (la de hoy o una atrasada), retomando lo guardado.
function partidaDelDia(dia, modo) {
  const guardada = modo === 'dia' ? migrarDia(leer(CLAVES.dia, null)) : null;
  const pasada = modo === 'prueba' ? null : leerPasadas()[dia];
  const previa = guardada && guardada.dia === dia ? guardada : pasada && !pasada.sinDetalle ? migrarDia({ v: 2, dia, ...pasada }) : null;
  const nuevas = crearRondas({ diaria: true, dia });
  const g = {
    modo,
    dia,
    fecha: fechaLargaDeDia(dia),
    rondas: previa ? rondasConGuardadas(nuevas, previa.res) : nuevas,
    res: previa ? previa.res : [],
    terminada: Boolean(previa && previa.terminada),
    pesetas: esDiaDePesetas(dia),
    lema: LEMA_DIA[diaDeLaSemana(dia)],
  };
  g.i = Math.min(g.res.length, 7);
  return g;
}

function empezar(g) {
  G = g;
  vista = 'partida';
  marcarMenu();
  cabecera();
  if (G.terminada || G.res.length === 8) final();
  else dibujar();
}

function iniciarDiaria() {
  const forzada = fechaForzada();
  if (forzada) return empezar(partidaDelDia(numeroDeDia(forzada), 'prueba'));
  empezar(partidaDelDia(numeroDeDia(new Date()), 'dia'));
}

function iniciarAtrasada(dia) {
  empezar(partidaDelDia(dia, 'atrasada'));
  irArriba();
}

function iniciarLibre() {
  const refuerzo = tipoAReforzar(leerStats(), TIPOS_NORMALES);
  empezar({
    modo: 'libre',
    refuerzo,
    // Con el día de hoy, para que encaje con el calendario (sin colegio en sábado, por ejemplo).
    rondas: crearRondas({ diaria: false, semilla: 'libre-' + Date.now() + '-' + Math.random(), refuerzo, dia: numeroDeDia(fechaForzada() || new Date()) }),
    res: [],
    i: 0,
    terminada: false,
  });
  irArriba();
}

function cabecera() {
  if (G.modo === 'libre') {
    $('#sub').textContent = 'Partida libre: otro día cualquiera, con ocho situaciones nuevas.';
    aviso(G.refuerzo ? `Esta partida insiste en tu punto flojo: dos situaciones de <b>${NOMBRES[G.refuerzo]}</b>.` : '');
    return;
  }
  $('#sub').textContent =
    G.modo === 'dia'
      ? `Partida del ${G.fecha}: un día cualquiera, de la mañana a la noche. Echa cuentas a ojo; no hace falta calculadora.`
      : G.modo === 'prueba'
        ? `Prueba: partida del ${NOMBRE_DIA[diaDeLaSemana(G.dia)]} ${G.fecha}, con la fecha forzada. No se guarda nada.`
        : `Partida atrasada del ${NOMBRE_DIA[diaDeLaSemana(G.dia)]} ${G.fecha}. Cuenta para tus estadísticas, pero no para la racha.`;
  aviso(`<b>${G.lema}.</b>${G.pesetas ? ' Y hoy es <b>Día de pesetas</b>: algunas cuentas son de las de antes (1 € = 166,386 pesetas).' : ''}`);
}

// Guarda la partida del día (la de hoy, o una atrasada) en su sitio.
function guardarProgreso() {
  if (!conDia(G)) return;
  if (G.modo === 'dia') guardar(CLAVES.dia, { v: 2, dia: G.dia, res: G.res, terminada: G.terminada });
  const pasadas = leerPasadas();
  pasadas[G.dia] = { res: G.res, terminada: G.terminada };
  guardar(CLAVES.pasadas, pasadas);
}

/* ---------- Interfaz ---------- */

// Cabecera especial de la partida (día de la semana, Día de pesetas…). HTML propio.
function aviso(html) {
  $('#aviso').innerHTML = html;
  $('#aviso').hidden = !html;
}

const claseRes = (r) => (puntoDe(r) === 1 ? 'ok' : puntoDe(r) > 0 ? 'medio' : 'ko');

// Línea de tiempo del día: un tramo por situación, con su hora debajo.
// (Las rondas de partidas guardadas con una versión anterior no traen hora.)
function barra() {
  $('#rail').innerHTML = G.rondas
    .map((r, j) => {
      const cls = G.res[j] ? claseRes(G.res[j]) : j === G.i && !G.terminada ? 'cur' : '';
      return `<span class="tl${cls ? ' ' + cls : ''}"><span class="seg"></span><small>${r.hora != null ? hm(r.hora) : ''}</small></span>`;
    })
    .join('');
  $('#score').innerHTML = `<span>Ahorrado: <b>${eur(ahorrado(G))}</b></span><span>Se te escapa: <b>${eur(escapado(G))}</b></span>`;
  $('#rail').hidden = $('#score').hidden = false;
}

// El deslizador empieza «sin tocar»: el pulgar no se ve y «Así a ojo» no se puede pulsar
// hasta moverlo, para que no se responda sin pensar ni oriente su punto de partida.
function htmlDeslizador(d) {
  const ext = (x) => textoDeslizador(d.tipo, x).ver;
  return `<div class="desl sin-tocar">
    <div class="desl-cab"><label for="dr">${d.etiqueta}</label><output id="dv" for="dr">Desliza para elegir</output></div>
    <div class="desl-pista">
      <input type="range" id="dr" min="${d.min}" max="${d.max}" step="${d.paso}" value="${d.inicio}" aria-valuetext="sin elegir">
      <span class="desl-marca" hidden></span>
    </div>
    <div class="desl-ext" aria-hidden="true"><span>${ext(d.min)}</span><span>${ext(d.max)}</span></div>
    <div class="row"><button type="button" class="btn" id="fijar" disabled>Así a ojo</button></div>
  </div>`;
}

function dibujar() {
  barra();
  const r = G.rondas[G.i];
  const respuesta = r.deslizador
    ? htmlDeslizador(r.deslizador)
    : `<div class="opts${r.tri ? ' tri' : ''}">${r.opts.map((o, j) => `<button type="button" class="opt${r.tri ? ' tagopt' : ''}" data-j="${j}">${o}</button>`).join('')}</div>`;
  // Pregunta del revés con el truco primero: se da el truco del cuaderno y se pide que se aplique.
  const antes = r.antes ? `<div class="trick previo"><b>Al revés: primero el truco.</b> ${r.antes} <b>Aplícalo:</b></div>` : '';
  const cab = r.hora != null ? `<span class="vh">${G.i + 1} de 8. </span><b class="mono">${hm(r.hora)}</b> · ${r.momento} <span class="tipo">· ${r.name}</span>` : `${G.i + 1} de 8 · ${r.name}`;
  card.innerHTML = `<div class="kind">${cab}</div>
    <p class="lead">${r.lead}</p>${r.extra || ''}${antes}
    <h2 class="q" tabindex="-1">${r.q}</h2>
    ${respuesta}
    <div id="fb" aria-live="polite"></div>`;
  animar();
}

function moverDeslizador() {
  const d = G.rondas[G.i].deslizador;
  const x = Number($('#dr').value);
  const t = textoDeslizador(d.tipo, x);
  $('#dv').textContent = t.ver;
  $('#dr').setAttribute('aria-valuetext', t.leer);
  card.querySelector('.desl').classList.remove('sin-tocar');
  $('#fijar').disabled = false;
}

// Guarda el resultado de la ronda actual y, si era la última, cierra la partida.
function anotar(resultado) {
  const r = G.rondas[G.i];
  G.res[G.i] = { id: r.id, tipo: r.tipo || r.id, name: r.name, stake: r.stake, ...resultado };
  if (G.res.length === 8 && G.res.every(Boolean)) {
    G.terminada = true;
    // La partida de prueba (fecha forzada) no cuenta para nada.
    if (G.modo !== 'prueba') {
      const antes = leerStats();
      const despues = sumarPartida(antes, { res: G.res, diaria: conDia(G), dia: G.dia, racha: G.modo === 'dia' });
      guardar(CLAVES.stats, despues);
      G.tramoNuevo = tramoPasado(antes.ahorrado, despues.ahorrado);
    }
  }
  guardarProgreso();
  barra();
}

function responder(j) {
  if (G.res[G.i] || G.terminada) return;
  const r = G.rondas[G.i];
  const ok = j === r.ok;
  // Medio acierto: la buena era «Da casi igual» y se ha elegido la que de verdad sale mejor.
  const casi = !ok && r.medio >= 0 && j === r.medio;
  const punto = ok ? 1 : casi ? 0.5 : 0;
  const gana = Math.round(r.stake * punto * 100) / 100;
  anotar({ ok, punto, gana, j });
  if (ok) vibrar();

  card.querySelectorAll('.opt').forEach((b, k) => {
    b.disabled = true;
    if (k === r.ok && ok) b.classList.add('right');
    else if (k === j && casi) b.classList.add('casi');
    else if (k === j && !ok) b.classList.add('wrong');
  });
  const R = rngDe(r.q + G.i);
  if (casi) return veredicto(CASI, 'medio', gana, true);
  veredicto(ok ? pick(R, OK) : pick(R, KO), ok ? 'ok' : 'ko', ok ? r.stake : -r.stake, ok);
}

function fijar() {
  if (G.res[G.i] || G.terminada || card.querySelector('.desl.sin-tocar')) return;
  const r = G.rondas[G.i];
  const x = Number($('#dr').value);
  const { nivel, factor } = puntuarDeslizador(r.deslizador, x);
  const gana = Math.round(r.stake * factor * 100) / 100;
  anotar({ ok: factor === 1, punto: factor, gana, x });
  if (factor === 1) vibrar();
  $('#dr').disabled = true;
  $('#fijar').closest('.row').hidden = true;
  const cls = factor === 1 ? 'ok' : factor > 0 ? 'medio' : 'ko';
  veredicto(NIVEL[nivel], cls, factor > 0 ? gana : -r.stake, factor > 0);
}

// Veredicto y, si se ha fallado, la opción de ver la cuenta paso a paso.
function veredicto(texto, cls, importe, revelarYa) {
  const r = G.rondas[G.i];
  const signo = importe >= 0 ? '+' : '−';
  $('#fb').innerHTML = `<div class="fb">
    <p class="verdict ${cls}">${texto} <span class="mono">${signo}${eur(Math.abs(importe))}</span></p>
    <p class="stake">En juego: ${eur(r.stake)}${r.motivo ? ' ' + r.motivo : ''}.</p>
    <div id="sol"></div></div>`;
  if (revelarYa || !r.pasos || !r.pasos.length) return revelar();
  $('#sol').innerHTML = `<p>¿Quieres ver de dónde sale la respuesta, poco a poco?</p>
    <div class="row"><button type="button" class="btn" id="guia">¿Lo vemos juntos?</button><button type="button" class="btn alt ver-sol">Ver la solución</button></div>`;
  $('#guia').focus({ preventScroll: true });
}

function revelar() {
  const r = G.rondas[G.i];
  if (r.deslizador) {
    const d = r.deslizador;
    const m = card.querySelector('.desl-marca');
    m.style.setProperty('--p', String((d.valor - d.min) / (d.max - d.min)));
    m.textContent = textoDeslizador(d.tipo, d.valor).ver;
    m.hidden = false;
    card.querySelector('.desl').classList.add('revelado');
  } else {
    card.querySelectorAll('.opt:not(.popt)').forEach((b, k) => k === r.ok && b.classList.add('right'));
  }
  // El truco pasa al cuaderno.
  const id = trucoDe(r);
  const antes = leerTrucos();
  const nuevo = !antes.includes(id) && G.modo !== 'prueba';
  if (nuevo) guardar(CLAVES.trucos, anotarTruco(antes, id));

  const res = G.res[G.i];
  const tuya = r.deslizador ? `<p>Tu respuesta: <b class="mono">${textoDeslizador(r.deslizador.tipo, res.x).ver}</b>. La buena: <b class="mono">${textoDeslizador(r.deslizador.tipo, r.deslizador.valor).ver}</b>.</p>` : '';
  $('#sol').innerHTML = `${tuya}<p>${r.exp}</p>
    <div class="trick"><b>Truco:</b> ${r.truco}${nuevo ? '<span class="nuevo">Nuevo en tu cuaderno</span>' : ''}</div>
    <button type="button" class="next">${G.i < 7 ? 'Siguiente' : 'Ver el tanteo final'}</button>`;
  $('.next').focus({ preventScroll: true });
}

/* ---------- Ayuda paso a paso ---------- */

function paso(n) {
  const r = G.rondas[G.i];
  const p = r.pasos[n];
  G.paso = n;
  $('#sol').innerHTML = `<div class="guia">
    <p class="guia-n">Paso ${n + 1} de ${r.pasos.length}</p>
    <h3 class="guia-q" tabindex="-1">${p.q}</h3>
    <div class="opts">${p.opts.map((o, j) => `<button type="button" class="opt popt" data-p="${j}">${o}</button>`).join('')}</div>
    <div id="pfb" aria-live="polite"></div>
    <p class="guia-salta"><button type="button" class="enlace ver-sol">Ver la solución</button></p>
  </div>`;
  $('.guia-q').focus({ preventScroll: true });
}

function responderPaso(j) {
  const r = G.rondas[G.i];
  const p = r.pasos[G.paso];
  const bien = j === p.ok;
  card.querySelectorAll('.popt').forEach((b, k) => {
    b.disabled = true;
    if (k === p.ok) b.classList.add('right');
    else if (k === j) b.classList.add('wrong');
  });
  const ultimo = G.paso === r.pasos.length - 1;
  // En el último paso ya está «Ver la explicación»: sobra el enlace de saltar a la solución.
  if (ultimo) card.querySelector('.guia-salta').hidden = true;
  $('#pfb').innerHTML = `<p><b>${bien ? 'Eso es.' : 'No exactamente.'}</b> ${p.exp || ''}</p>
    <button type="button" class="next ${ultimo ? 'ver-sol' : 'paso-sig'}">${ultimo ? 'Ver la explicación' : 'Siguiente paso'}</button>`;
  card.querySelector('#pfb button').focus({ preventScroll: true });
}

function siguiente() {
  if (G.i < 7) {
    G.i++;
    dibujar();
    irArriba();
    card.querySelector('.q').focus({ preventScroll: true });
  } else {
    final();
    irArriba();
  }
}

/* ---------- Hucha ---------- */

let huchas = 0;
// Dibujo de la hucha, llena según el tramo en que va el total ahorrado.
// `pasado`: tramo que se acaba de superar (para celebrarlo), o null.
function hucha(total, pasado) {
  const t = tramoDe(total);
  const id = 'hc' + ++huchas;
  const alto = 58 * Math.min(1, Math.max(0, t.llenado));
  const texto = t.hasta === null ? `¡Hucha llena! ${eur(total)} ahorrados.` : `${eur(total)} ahorrados. Siguiente tramo: ${eur(t.hasta)}.`;
  return `<figure class="hucha${pasado ? ' fiesta' : ''}">
    <svg viewBox="0 0 120 92" role="img" aria-label="Hucha: ${texto}">
      <defs><clipPath id="${id}"><ellipse cx="56" cy="50" rx="41" ry="29"/></clipPath></defs>
      <path d="M17 48c-7-1-10-6-8-10" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
      <rect x="28" y="66" width="11" height="16" rx="3" class="pata"/><rect x="72" y="66" width="11" height="16" rx="3" class="pata"/>
      <path d="M38 27l7-15 12 12z" class="oreja"/>
      <ellipse cx="56" cy="50" rx="41" ry="29" class="cuerpo"/>
      <rect x="15" y="${(79 - alto).toFixed(1)}" width="84" height="${(alto + 1).toFixed(1)}" clip-path="url(#${id})" class="lleno"/>
      <ellipse cx="56" cy="50" rx="41" ry="29" class="borde"/>
      <ellipse cx="100" cy="51" rx="9" ry="10" class="morro"/><circle cx="98" cy="49" r="1.6" fill="currentColor"/><circle cx="103" cy="49" r="1.6" fill="currentColor"/>
      <circle cx="84" cy="40" r="2.8" fill="currentColor"/>
      <rect x="47" y="18" width="20" height="4" rx="2" fill="currentColor"/>
      ${pasado ? '<circle cx="57" cy="4" r="6" class="moneda"/>' : ''}
    </svg>
    <figcaption>${pasado ? `<b>¡La hucha ya pasa de ${eur(pasado)}!</b> ` : ''}${texto}</figcaption>
  </figure>`;
}

/* ---------- Pantalla final ---------- */

function final() {
  G.terminada = true;
  G.i = 8;
  barra();
  const p = puntos(G);
  const st = leerStats();
  const racha = rachaVigente(st, numeroDeDia());
  const media = st.jugadas ? fmt(st.aciertos / st.jugadas, 1) : '0';
  const puedeCompartir = typeof navigator.share === 'function';
  const marca = (x) => {
    const k = claseRes(x);
    return `<span aria-label="${k === 'ok' ? 'acierto' : k === 'medio' ? 'medio acierto' : 'fallo'}" class="${k === 'ok' ? 'si' : k === 'medio' ? 'mitad' : 'no'}">${k === 'ok' ? '✓' : k === 'medio' ? '½' : '✗'}</span>`;
  };
  const titulo = G.modo === 'dia' ? 'Tanteo del ' + G.fecha : G.modo === 'atrasada' ? 'Tanteo atrasado del ' + G.fecha : G.modo === 'prueba' ? 'Prueba del ' + G.fecha : 'Partida libre';
  const pasado = G.tramoNuevo || null;
  G.tramoNuevo = null;

  card.innerHTML = `<div class="kind">${titulo}</div>
    <div class="big">${eur(ahorrado(G))}</div>
    <p class="lead">ahorrados, con <b>${fmtPuntos(p)} de 8</b> aciertos. Se te escaparon ${eur(escapado(G))}.</p>
    ${recuerdo()}
    <table class="sum"><caption class="vh">Resumen de la partida</caption>${G.rondas
      .map((r, j) => {
        const x = G.res[j] || { ok: false, stake: r.stake || 0 };
        const g = ganadoDe(x);
        return `<tr><td>${marca(x)} ${r.hora != null ? `<span class="mono hora">${hm(r.hora)}</span> ` : ''}${x.name || r.name}</td><td>${g > 0 ? '+' + eur(g) : '−' + eur(x.stake)}</td></tr>`;
      })
      .join('')}</table>
    <div class="row">
      <button type="button" class="btn" id="copy">${puedeCompartir ? 'Compartir resultado' : 'Copiar resultado'}</button>
      <button type="button" class="btn alt" id="again">Otra partida</button>
      ${G.modo === 'dia' ? '' : '<button type="button" class="btn alt" id="day">Partida del día</button>'}
      ${G.modo === 'atrasada' ? '<button type="button" class="btn alt" data-vista="archivo">Días pasados</button>' : ''}
    </div>
    <div id="msg" aria-live="polite"></div>
    ${G.modo === 'dia' ? '<p class="note">Mañana habrá un tanteo nuevo. Mientras, puedes jugar partidas libres o las de días pasados.</p>' : ''}
    <h3 class="sth">Tus cuentas</h3>
    ${hucha(st.ahorrado, pasado)}
    <dl class="stats">
      <div><dt>Partidas</dt><dd>${st.jugadas}</dd></div>
      <div><dt>Aciertos medios</dt><dd>${media}<small> de 8</small></dd></div>
      <div><dt>Ahorrado en total</dt><dd>${eur(st.ahorrado)}</dd></div>
      <div><dt>Racha</dt><dd>${racha}<small> ${racha === 1 ? 'día seguido' : 'días seguidos'}</small></dd></div>
    </dl>`;
  animar();
}

// «¿Te acuerdas?»: uno de los trucos favoritos del cuaderno, al azar.
function recuerdo() {
  const favs = leerFavoritos()
    .map((id) => TRUCOS.find((t) => t.id === id))
    .filter(Boolean);
  if (!favs.length) return '';
  const t = favs[Math.floor(Math.random() * favs.length)];
  return `<div class="trick recuerda"><b>¿Te acuerdas?</b> ${t.texto}</div>`;
}

/* ---------- Vistas: cuaderno, cuentas y archivo ---------- */

function marcarMenu() {
  document.querySelectorAll('.menu button').forEach((b) => {
    if (b.dataset.vista === vista) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
}

function abrirVista(v) {
  if (v === 'partida') return volver();
  vista = v;
  marcarMenu();
  $('#rail').hidden = $('#score').hidden = true;
  aviso('');
  if (v === 'cuaderno') cuaderno();
  else if (v === 'cuentas') cuentas();
  else if (v === 'archivo') archivo();
  animar();
  card.querySelector('h2').focus({ preventScroll: true });
}

function volver() {
  vista = 'partida';
  marcarMenu();
  if (!G) {
    if (leer(CLAVES.bienvenida, false)) iniciarDiaria();
    else bienvenida();
    return;
  }
  cabecera();
  if (G.terminada) final();
  else if (G.res[G.i]) siguiente();
  else dibujar();
}

function cuaderno() {
  const vistos = new Set(leerTrucos());
  const favs = new Set(leerFavoritos());
  const tipos = [...TIPOS_NORMALES, 'pesetas'];
  const n = TRUCOS.filter((t) => vistos.has(t.id)).length;
  card.innerHTML = `<h2 class="q" tabindex="-1">Cuaderno de trucos</h2>
    <p class="lead"><b>${n} de ${TRUCOS.length}</b> trucos descubiertos. Cada truco que sale en una partida se apunta aquí. Marca con una estrella tus favoritos: al acabar la partida te recordaremos uno.</p>
    <div class="cuaderno">${tipos
      .map((tipo) => {
        const ts = TRUCOS.filter((t) => t.tipo === tipo);
        return `<section><h3>${NOMBRES[tipo]}</h3><ul>${ts
          .map((t) => (vistos.has(t.id) ? `<li>${botonFavorito(t.id, favs.has(t.id))}<span>${t.texto}</span></li>` : `<li class="oculto"><span aria-hidden="true">???</span><span class="vh">Truco sin descubrir</span></li>`))
          .join('')}</ul></section>`;
      })
      .join('')}</div>`;
}

// El nombre accesible dice qué truco se marca y qué hace el botón ahora; aria-pressed, si está marcado.
const etiquetaFavorito = (id, si) => {
  const t = TRUCOS.find((x) => x.id === id);
  return (si ? 'Quitar de favoritos: ' : 'Marcar como favorito: ') + (t ? t.texto : '');
};
const atributo = (x) => String(x).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const botonFavorito = (id, si) =>
  `<button type="button" class="fav" data-fav="${id}" aria-pressed="${si}" aria-label="${atributo(etiquetaFavorito(id, si))}"><span aria-hidden="true">${si ? '★' : '☆'}</span></button>`;

function marcarFavorito(b) {
  const lista = alternarFavorito(leerFavoritos(), b.dataset.fav);
  guardar(CLAVES.favoritos, lista);
  const si = lista.includes(b.dataset.fav);
  b.setAttribute('aria-pressed', String(si));
  b.setAttribute('aria-label', etiquetaFavorito(b.dataset.fav, si));
  b.firstElementChild.textContent = si ? '★' : '☆';
}

function cuentas() {
  const st = leerStats();
  const racha = rachaVigente(st, numeroDeDia());
  const xs = porcentajes(st);
  const ex = extremos(st);
  const pc = (x) => Math.round(x) + ' %';
  card.innerHTML = `<h2 class="q" tabindex="-1">Tus cuentas</h2>
    ${hucha(st.ahorrado, null)}
    <dl class="stats">
      <div><dt>Partidas</dt><dd>${st.jugadas}</dd></div>
      <div><dt>Racha</dt><dd>${racha}<small> ${racha === 1 ? 'día' : 'días'}</small></dd></div>
      <div><dt>Mejor racha</dt><dd>${st.mejorRacha}<small> ${st.mejorRacha === 1 ? 'día' : 'días'}</small></dd></div>
      <div><dt>Ahorrado en total</dt><dd>${eur(st.ahorrado)}</dd></div>
    </dl>
    <h3 class="sth">Aciertos por tipo de situación</h3>
    ${ex ? `<p class="extremos"><span>Tu punto fuerte: <b>${NOMBRES[ex.fuerte.tipo]}</b> (${pc(ex.fuerte.pct)})</span><span>A mejorar: <b>${NOMBRES[ex.flojo.tipo]}</b> (${pc(ex.flojo.pct)})</span></p>` : ''}
    ${
      xs.length
        ? `<ul class="barras">${xs
            .map((x) => `<li><span class="bn">${NOMBRES[x.tipo] || x.tipo}</span><span class="bb" aria-hidden="true"><span style="width:${Math.max(2, x.pct).toFixed(1)}%"></span></span><span class="bp">${pc(x.pct)}<small> de ${x.n}</small></span></li>`)
            .join('')}</ul>`
        : '<p class="note">Cuando termines alguna partida, aquí verás qué tipos de cuenta se te dan mejor.</p>'
    }
    <p class="note">Un deslizador «muy cerca» cuenta como medio acierto. Con al menos 3 respuestas de cada tipo, la partida libre insiste en el que peor llevas.</p>`;
}

function archivo() {
  const hoy = numeroDeDia();
  const pasadas = leerPasadas();
  const filas = [];
  for (let k = 1; k <= DIAS_ARCHIVO; k++) {
    const dia = hoy - k;
    const p = pasadas[dia];
    const nombre = `${mayus(NOMBRE_DIA[diaDeLaSemana(dia)])} ${fechaLargaDeDia(dia)}${esDiaDePesetas(dia) ? ' · pesetas' : ''}`;
    let estado = '';
    let boton = `<button type="button" class="btn alt chico" data-dia="${dia}">Jugar</button>`;
    if (p && p.terminada && p.sinDetalle) {
      estado = '<span class="jugada">✓ Jugada</span>';
      boton = '';
    } else if (p && p.terminada) {
      const res = p.res || [];
      estado = `<span class="jugada">✓ ${fmtPuntos(res.reduce((s, r) => s + puntoDe(r), 0))} de 8 · ${eur(res.reduce((s, r) => s + ganadoDe(r), 0))}</span>`;
      boton = `<button type="button" class="btn alt chico" data-dia="${dia}">Ver</button>`;
    } else if (p && p.res && p.res.length) {
      estado = `<span>A medias (${p.res.length} de 8)</span>`;
      boton = `<button type="button" class="btn alt chico" data-dia="${dia}">Seguir</button>`;
    }
    filas.push(`<li><span class="an">${nombre}</span>${estado}${boton}</li>`);
  }
  card.innerHTML = `<h2 class="q" tabindex="-1">Días pasados</h2>
    <p class="lead">Las partidas de los últimos ${DIAS_ARCHIVO} días, iguales que las de su día. Cuentan para tus estadísticas y el cuaderno, pero no para la racha.</p>
    <ul class="archivo">${filas.join('')}</ul>`;
}

function bienvenida() {
  $('#rail').hidden = $('#score').hidden = true;
  card.innerHTML = `<div class="kind">Bienvenida</div>
    <h2 class="q">Cuentas del día a día, a ojo.</h2>
    <ul class="intro">
      <li>Cada día, ocho situaciones reales: el súper, el bar, el autobús, las rebajas…</li>
      <li>Elige sin calculadora y sin prisa: al responder verás la cuenta y un truco.</li>
      <li>Si aciertas, lo que había en juego va a «Ahorrado»; si fallas, a «Se te escapa».</li>
    </ul>
    <div class="row"><button type="button" class="btn" id="go">Empezar</button></div>`;
}

/* ---------- Compartir ---------- */

function textoResultado() {
  const url = location.origin + location.pathname;
  const cuadro = (r) => ({ ok: '🟦', medio: '🟨', ko: '🟥' })[claseRes(r)];
  const cuando = G.modo === 'libre' ? 'partida libre' : G.fecha + (G.modo === 'atrasada' ? ' (atrasada)' : '') + (G.pesetas ? ' · Día de pesetas' : '');
  return `Tanteo · ${cuando}\n${G.res.map(cuadro).join('')}\nAhorrado: ${eur(ahorrado(G))}\n${url}`;
}

function mostrarTexto(t) {
  $('#msg').innerHTML = '<label class="vh" for="txt">Resultado para copiar</label><textarea id="txt" readonly rows="4"></textarea>';
  const ta = $('#txt');
  ta.value = t;
  ta.focus();
  ta.select();
}

async function compartir() {
  const t = textoResultado();
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ text: t });
      return;
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(t);
    $('#msg').textContent = 'Copiado. ¡A presumir de cuentas!';
  } catch {
    mostrarTexto(t);
  }
}

/* ---------- Utilidades de interfaz ---------- */

function irArriba() {
  card.scrollIntoView({ block: 'start', behavior: reduceMotion() ? 'auto' : 'smooth' });
}

function animar() {
  card.classList.remove('in');
  void card.offsetWidth;
  card.classList.add('in');
}

/* ---------- Tamaño de letra ---------- */

const LETRAS = [
  { escala: 1, nombre: 'normal' },
  { escala: 1.15, nombre: 'grande' },
  { escala: 1.3, nombre: 'muy grande' },
];

function aplicarLetra(n) {
  const l = LETRAS[n - 1] || LETRAS[0];
  document.documentElement.style.setProperty('--escala', String(l.escala));
  $('#letra').setAttribute('aria-label', `Tamaño de letra: ${l.nombre}. Pulsa para cambiarlo.`);
}

const letraGuardada = () => {
  const n = leer(CLAVES.letra, 1);
  return n >= 1 && n <= LETRAS.length ? Math.floor(n) : 1;
};

function cambiarLetra() {
  const n = (letraGuardada() % LETRAS.length) + 1;
  guardar(CLAVES.letra, n);
  aplicarLetra(n);
}

/* ---------- Eventos ---------- */

$('#letra').addEventListener('click', cambiarLetra);
aplicarLetra(letraGuardada());

document.querySelector('.menu').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-vista]');
  if (b) abrirVista(b.dataset.vista);
});

card.addEventListener('input', (e) => {
  if (e.target.id === 'dr') moverDeslizador();
});

card.addEventListener('click', (e) => {
  const t = e.target;
  const fv = t.closest('[data-fav]');
  if (fv) return marcarFavorito(fv);
  const po = t.closest('.popt');
  if (po) return responderPaso(Number(po.dataset.p));
  const o = t.closest('.opt');
  if (o) return responder(Number(o.dataset.j));
  if (t.closest('.ver-sol')) return revelar();
  if (t.closest('.paso-sig')) return paso(G.paso + 1);
  if (t.closest('.next')) return siguiente();
  const dia = t.closest('[data-dia]');
  if (dia) return iniciarAtrasada(Number(dia.dataset.dia));
  const v = t.closest('[data-vista]');
  if (v) return abrirVista(v.dataset.vista);
  const id = t.closest('button')?.id;
  if (id === 'fijar') fijar();
  else if (id === 'guia') paso(0);
  else if (id === 'go') {
    guardar(CLAVES.bienvenida, true);
    iniciarDiaria();
  } else if (id === 'again') iniciarLibre();
  else if (id === 'day') {
    iniciarDiaria();
    irArriba();
  } else if (id === 'copy') compartir();
});

// Si la app se queda abierta y cambia el día, la partida del día terminada da paso a la nueva.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && vista === 'partida' && G && G.modo === 'dia' && G.terminada && numeroDeDia() !== G.dia) iniciarDiaria();
});

// Vibrar al acertar: el interruptor del pie solo se enseña si el móvil puede vibrar.
if (puedeVibrar()) {
  const v = $('#vibrar');
  v.checked = vibrarActivo();
  v.addEventListener('change', () => guardar(CLAVES.vibrar, v.checked));
  $('#ajuste-vibrar').hidden = false;
}

// Fecha forzada para probar: al cambiarla en la barra de direcciones, se recarga la partida.
window.addEventListener('hashchange', () => {
  if (fechaForzada() || (G && G.modo === 'prueba')) {
    vista = 'partida';
    iniciarDiaria();
  }
});

migrar();
if (leer(CLAVES.bienvenida, false) || fechaForzada()) iniciarDiaria();
else bienvenida();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./service-worker.js', { updateViaCache: 'none' })
      .then((reg) => {
        // Una app instalada puede pasar días abierta: al volver a ella, busca versión nueva.
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') reg.update().catch(() => {});
        });
      })
      .catch(() => {});
  });
}
