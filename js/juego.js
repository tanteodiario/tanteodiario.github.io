// Tanteo · juego.js
// Estado de la partida, interfaz, puntuación, guardado y compartir.

import { crearRondas, puntuarDeslizador, textoDeslizador } from './generadores.js';
import { eur, fmt, pick, rngDe, numeroDeDia, fechaLarga, esDiaDePesetas } from './azar.js';
import { CLAVES, migrarDia, migrarStats, sumarPartida, rachaVigente, rondasConGuardadas, puntoDe, ganadoDe, escapadoDe } from './datos.js';

const $ = (s) => document.querySelector(s);
const card = $('#card');

const OK = ['¡Bien tanteado!', '¡Ni un céntimo de más!', '¡Cuenta de la vieja perfecta!', '¡Eso es!'];
const KO = ['Casi…', 'Esta vez se te escapa.', 'Ojo, que tiene trampa.'];
const NIVEL = { clavado: '¡Clavado!', cerca: 'Muy cerca', lejos: 'Lejos' };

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

// Al arrancar, los datos del formato antiguo pasan al nuevo (sin perder nada).
function migrar() {
  const st = leer(CLAVES.stats, null);
  if (st && st.v !== migrarStats(st).v) guardar(CLAVES.stats, migrarStats(st));
  const d = leer(CLAVES.dia, null);
  if (d && d.v !== 2) {
    const m = migrarDia(d);
    if (m) guardar(CLAVES.dia, m);
  }
}

/* ---------- Estado ---------- */

let G = null;

const ahorrado = (g) => g.res.reduce((s, r) => s + ganadoDe(r), 0);
const escapado = (g) => g.res.reduce((s, r) => s + escapadoDe(r), 0);
const puntos = (g) => g.res.reduce((s, r) => s + puntoDe(r), 0);
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const fmtPuntos = (p) => (Number.isInteger(p) ? String(p) : fmt(p, 1));

function iniciarDiaria() {
  const hoy = new Date();
  const dia = numeroDeDia(hoy);
  const g = migrarDia(leer(CLAVES.dia, null));
  const previa = g && g.dia === dia ? g : null;
  const nuevas = crearRondas({ diaria: true, dia });
  G = {
    diaria: true,
    dia,
    fecha: fechaLarga(hoy),
    rondas: previa ? rondasConGuardadas(nuevas, previa.res) : nuevas,
    res: previa ? previa.res : [],
    terminada: Boolean(previa && previa.terminada),
    pesetas: esDiaDePesetas(dia),
  };
  G.i = Math.min(G.res.length, 7);
  $('#sub').textContent = `Partida del ${G.fecha}: ocho situaciones del día a día. Echa cuentas a ojo; no hace falta calculadora.`;
  aviso(G.pesetas ? 'Hoy es <b>Día de pesetas</b>: algunas cuentas son de las de antes. 1 € = 166,386 pesetas.' : '');
  if (G.terminada || G.res.length === 8) final();
  else dibujar();
}

function iniciarLibre() {
  G = {
    diaria: false,
    rondas: crearRondas({ diaria: false, semilla: 'libre-' + Date.now() + '-' + Math.random() }),
    res: [],
    i: 0,
    terminada: false,
  };
  $('#sub').textContent = 'Partida libre: ocho situaciones nuevas, en otro orden.';
  aviso('');
  dibujar();
  irArriba();
}

function guardarDiaria() {
  if (G.diaria) guardar(CLAVES.dia, { v: 2, dia: G.dia, res: G.res, terminada: G.terminada });
}

/* ---------- Interfaz ---------- */

// Cabecera especial de la partida (Día de pesetas, dificultad del día…). HTML propio.
function aviso(html) {
  $('#aviso').innerHTML = html;
  $('#aviso').hidden = !html;
}

const claseRes = (r) => (puntoDe(r) === 1 ? 'ok' : puntoDe(r) > 0 ? 'medio' : 'ko');

function barra() {
  $('#rail').innerHTML = G.rondas
    .map((_, j) => `<span class="${G.res[j] ? claseRes(G.res[j]) : j === G.i && !G.terminada ? 'cur' : ''}"></span>`)
    .join('');
  $('#score').innerHTML = `<span>Ahorrado: <b>${eur(ahorrado(G))}</b></span><span>Se te escapa: <b>${eur(escapado(G))}</b></span>`;
  $('#rail').hidden = $('#score').hidden = false;
}

function htmlDeslizador(d) {
  const t = textoDeslizador(d.tipo, d.inicio);
  const ext = (x) => textoDeslizador(d.tipo, x).ver;
  return `<div class="desl">
    <div class="desl-cab"><label for="dr">${d.etiqueta}</label><output id="dv" for="dr">${t.ver}</output></div>
    <div class="desl-pista">
      <input type="range" id="dr" min="${d.min}" max="${d.max}" step="${d.paso}" value="${d.inicio}" aria-valuetext="${t.leer}">
      <span class="desl-marca" hidden></span>
    </div>
    <div class="desl-ext" aria-hidden="true"><span>${ext(d.min)}</span><span>${ext(d.max)}</span></div>
    <div class="row"><button type="button" class="btn" id="fijar">Así a ojo</button></div>
  </div>`;
}

function dibujar() {
  barra();
  const r = G.rondas[G.i];
  const respuesta = r.deslizador
    ? htmlDeslizador(r.deslizador)
    : `<div class="opts${r.tri ? ' tri' : ''}">${r.opts.map((o, j) => `<button type="button" class="opt${r.tri ? ' tagopt' : ''}" data-j="${j}">${o}</button>`).join('')}</div>`;
  card.innerHTML = `<div class="kind">${G.i + 1} de 8 · ${r.name}</div>
    <p class="lead">${r.lead}</p>${r.extra || ''}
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
}

// Guarda el resultado de la ronda actual y, si era la última, cierra la partida.
function anotar(resultado) {
  const r = G.rondas[G.i];
  G.res[G.i] = { id: r.id, tipo: r.tipo || r.id, name: r.name, stake: r.stake, ...resultado };
  if (G.res.length === 8 && G.res.every(Boolean)) {
    G.terminada = true;
    guardar(CLAVES.stats, sumarPartida(leerStats(), G));
  }
  guardarDiaria();
  barra();
}

function responder(j) {
  if (G.res[G.i] || G.terminada) return;
  const r = G.rondas[G.i];
  const ok = j === r.ok;
  anotar({ ok, punto: ok ? 1 : 0, gana: ok ? r.stake : 0, j });

  card.querySelectorAll('.opt').forEach((b, k) => {
    b.disabled = true;
    if (k === r.ok && ok) b.classList.add('right');
    else if (k === j && !ok) b.classList.add('wrong');
  });
  const R = rngDe(r.q + G.i);
  veredicto(ok ? pick(R, OK) : pick(R, KO), ok ? 'ok' : 'ko', ok ? r.stake : -r.stake, ok);
}

function fijar() {
  if (G.res[G.i] || G.terminada) return;
  const r = G.rondas[G.i];
  const x = Number($('#dr').value);
  const { nivel, factor } = puntuarDeslizador(r.deslizador, x);
  const gana = Math.round(r.stake * factor * 100) / 100;
  anotar({ ok: factor === 1, punto: factor, gana, x });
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
    <p class="stake">En juego: ${eur(r.stake)} ${r.motivo}.</p>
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
  const res = G.res[G.i];
  const tuya = r.deslizador ? `<p>Tu respuesta: <b class="mono">${textoDeslizador(r.deslizador.tipo, res.x).ver}</b>. La buena: <b class="mono">${textoDeslizador(r.deslizador.tipo, r.deslizador.valor).ver}</b>.</p>` : '';
  $('#sol').innerHTML = `${tuya}<p>${r.exp}</p>
    <div class="trick"><b>Truco:</b> ${r.truco}</div>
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

  card.innerHTML = `<div class="kind">${G.diaria ? 'Tanteo del ' + G.fecha : 'Partida libre'}</div>
    <div class="big">${eur(ahorrado(G))}</div>
    <p class="lead">ahorrados, con <b>${fmtPuntos(p)} de 8</b> aciertos. Se te escaparon ${eur(escapado(G))}.</p>
    <table class="sum"><caption class="vh">Resumen de la partida</caption>${G.rondas
      .map((r, j) => {
        const x = G.res[j] || { ok: false, stake: r.stake || 0 };
        const g = ganadoDe(x);
        return `<tr><td>${marca(x)} ${x.name || r.name}</td><td>${g > 0 ? '+' + eur(g) : '−' + eur(x.stake)}</td></tr>`;
      })
      .join('')}</table>
    <div class="row">
      <button type="button" class="btn" id="copy">${puedeCompartir ? 'Compartir resultado' : 'Copiar resultado'}</button>
      <button type="button" class="btn alt" id="again">Otra partida</button>
      ${G.diaria ? '' : '<button type="button" class="btn alt" id="day">Partida del día</button>'}
    </div>
    <div id="msg" aria-live="polite"></div>
    ${G.diaria ? '<p class="note">Mañana habrá un tanteo nuevo. Mientras, puedes jugar partidas libres.</p>' : ''}
    <h3 class="sth">Tus cuentas</h3>
    <dl class="stats">
      <div><dt>Partidas</dt><dd>${st.jugadas}</dd></div>
      <div><dt>Aciertos medios</dt><dd>${media}<small> de 8</small></dd></div>
      <div><dt>Ahorrado en total</dt><dd>${eur(st.ahorrado)}</dd></div>
      <div><dt>Racha</dt><dd>${racha}<small> ${racha === 1 ? 'día' : 'días'}</small></dd></div>
    </dl>`;
  animar();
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
  return `Tanteo · ${G.diaria ? G.fecha + (G.pesetas ? ' · Día de pesetas' : '') : 'partida libre'}\n${G.res.map(cuadro).join('')}\nAhorrado: ${eur(ahorrado(G))}\n${url}`;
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

card.addEventListener('input', (e) => {
  if (e.target.id === 'dr') moverDeslizador();
});

card.addEventListener('click', (e) => {
  const t = e.target;
  const po = t.closest('.popt');
  if (po) return responderPaso(Number(po.dataset.p));
  const o = t.closest('.opt');
  if (o) return responder(Number(o.dataset.j));
  if (t.closest('.ver-sol')) return revelar();
  if (t.closest('.paso-sig')) return paso(G.paso + 1);
  if (t.closest('.next')) return siguiente();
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
  if (document.visibilityState === 'visible' && G && G.diaria && G.terminada && numeroDeDia() !== G.dia) iniciarDiaria();
});

migrar();
if (leer(CLAVES.bienvenida, false)) iniciarDiaria();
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
