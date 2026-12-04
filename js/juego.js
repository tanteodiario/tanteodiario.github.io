// Tanteo · juego.js
// Estado de la partida, interfaz, puntuación, guardado y compartir.

import { crearRondas } from './generadores.js';
import { eur, fmt, pick, rngDe, numeroDeDia, fechaLarga } from './azar.js';

const $ = (s) => document.querySelector(s);
const card = $('#card');

const OK = ['¡Bien tanteado!', '¡Ni un céntimo de más!', '¡Cuenta de la vieja perfecta!', '¡Eso es!'];
const KO = ['Casi…', 'Esta vez se te escapa.', 'Ojo, que tiene trampa.'];

/* ---------- Guardado (localStorage con red de seguridad) ---------- */

const K_DIA = 'tanteo.dia';
const K_STATS = 'tanteo.stats';
const K_BIENVENIDA = 'tanteo.bienvenida';
const K_LETRA = 'tanteo.letra';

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

const STATS0 = { jugadas: 0, aciertos: 0, ahorrado: 0, racha: 0, mejorRacha: 0, ultimoDia: null };

function sumarEstadisticas(G) {
  const st = { ...STATS0, ...leer(K_STATS, {}) };
  st.jugadas += 1;
  st.aciertos += G.res.filter((r) => r.ok).length;
  st.ahorrado = Math.round((st.ahorrado + ahorrado(G)) * 100) / 100;
  if (G.diaria && st.ultimoDia !== G.dia) {
    st.racha = st.ultimoDia === G.dia - 1 ? st.racha + 1 : 1;
    st.mejorRacha = Math.max(st.mejorRacha, st.racha);
    st.ultimoDia = G.dia;
  }
  guardar(K_STATS, st);
}

/* ---------- Estado ---------- */

let G = null;

const ahorrado = (g) => g.res.reduce((s, r) => s + (r.ok ? r.stake : 0), 0);
const escapado = (g) => g.res.reduce((s, r) => s + (r.ok ? 0 : r.stake), 0);
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function iniciarDiaria() {
  const hoy = new Date();
  const dia = numeroDeDia(hoy);
  const guardada = leer(K_DIA, null);
  const previa = guardada && guardada.dia === dia && Array.isArray(guardada.res) ? guardada : null;
  G = {
    diaria: true,
    dia,
    fecha: fechaLarga(hoy),
    rondas: crearRondas({ diaria: true, dia }),
    res: previa ? previa.res.slice(0, 8) : [],
    terminada: Boolean(previa && previa.terminada),
  };
  G.i = Math.min(G.res.length, 7);
  $('#sub').textContent = `Partida del ${G.fecha}: ocho situaciones del día a día. Echa cuentas a ojo; no hace falta calculadora.`;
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
  dibujar();
  irArriba();
}

function guardarDiaria() {
  if (G.diaria) guardar(K_DIA, { dia: G.dia, res: G.res, terminada: G.terminada });
}

/* ---------- Interfaz ---------- */

function barra() {
  $('#rail').innerHTML = G.rondas
    .map((_, j) => `<span class="${G.res[j] ? (G.res[j].ok ? 'ok' : 'ko') : j === G.i && !G.terminada ? 'cur' : ''}"></span>`)
    .join('');
  $('#score').innerHTML = `<span>Ahorrado: <b>${eur(ahorrado(G))}</b></span><span>Se te escapa: <b>${eur(escapado(G))}</b></span>`;
  $('#rail').hidden = $('#score').hidden = false;
}

function dibujar() {
  barra();
  const r = G.rondas[G.i];
  card.innerHTML = `<div class="kind">${G.i + 1} de 8 · ${r.name}</div>
    <p class="lead">${r.lead}</p>${r.extra || ''}
    <h2 class="q" tabindex="-1">${r.q}</h2>
    <div class="opts${r.tri ? ' tri' : ''}">${r.opts.map((o, j) => `<button type="button" class="opt${r.tri ? ' tagopt' : ''}" data-j="${j}">${o}</button>`).join('')}</div>
    <div id="fb" aria-live="polite"></div>`;
  animar();
}

function responder(j) {
  if (G.res[G.i] || G.terminada) return;
  const r = G.rondas[G.i];
  const ok = j === r.ok;
  G.res[G.i] = { ok, stake: r.stake, j };

  card.querySelectorAll('.opt').forEach((b, k) => {
    b.disabled = true;
    if (k === r.ok) b.classList.add('right');
    else if (k === j) b.classList.add('wrong');
  });

  if (G.res.length === 8) {
    G.terminada = true;
    sumarEstadisticas(G);
  }
  guardarDiaria();

  const R = rngDe(r.q + G.i);
  $('#fb').innerHTML = `<div class="fb">
    <p class="verdict ${ok ? 'ok' : 'ko'}">${ok ? pick(R, OK) : pick(R, KO)} <span class="mono">${ok ? '+' : '−'}${eur(r.stake)}</span></p>
    <p class="stake">En juego: ${eur(r.stake)} ${r.motivo}.</p>
    <p>${r.exp}</p>
    <div class="trick"><b>Truco:</b> ${r.truco}</div>
    <button type="button" class="next">${G.i < 7 ? 'Siguiente' : 'Ver el tanteo final'}</button></div>`;
  barra();
  $('.next').focus({ preventScroll: true });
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
  const aciertos = G.res.filter((r) => r.ok).length;
  const st = { ...STATS0, ...leer(K_STATS, {}) };
  const rachaHoy = st.ultimoDia !== null && st.ultimoDia >= numeroDeDia() - 1 ? st.racha : 0;
  const media = st.jugadas ? fmt(st.aciertos / st.jugadas, 1) : '0';
  const puedeCompartir = typeof navigator.share === 'function';

  card.innerHTML = `<div class="kind">${G.diaria ? 'Tanteo del ' + G.fecha : 'Partida libre'}</div>
    <div class="big">${eur(ahorrado(G))}</div>
    <p class="lead">ahorrados, con <b>${aciertos} de 8</b> aciertos. Se te escaparon ${eur(escapado(G))}.</p>
    <table class="sum"><caption class="vh">Resumen de la partida</caption>${G.rondas
      .map((r, j) => {
        const x = G.res[j] || { ok: false, stake: r.stake };
        return `<tr><td><span aria-label="${x.ok ? 'acierto' : 'fallo'}" class="${x.ok ? 'si' : 'no'}">${x.ok ? '✓' : '✗'}</span> ${r.name}</td><td>${x.ok ? '+' : '−'}${eur(x.stake)}</td></tr>`;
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
      <div><dt>Racha</dt><dd>${rachaHoy}<small> ${rachaHoy === 1 ? 'día' : 'días'}</small></dd></div>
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
  return `Tanteo · ${G.diaria ? G.fecha : 'partida libre'}\n${G.res.map((r) => (r.ok ? '🟦' : '🟥')).join('')}\nAhorrado: ${eur(ahorrado(G))}\n${url}`;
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
  const n = leer(K_LETRA, 1);
  return n >= 1 && n <= LETRAS.length ? Math.floor(n) : 1;
};

function cambiarLetra() {
  const n = (letraGuardada() % LETRAS.length) + 1;
  guardar(K_LETRA, n);
  aplicarLetra(n);
}

/* ---------- Eventos ---------- */

$('#letra').addEventListener('click', cambiarLetra);
aplicarLetra(letraGuardada());

card.addEventListener('click', (e) => {
  const t = e.target;
  const o = t.closest('.opt');
  if (o) return responder(Number(o.dataset.j));
  if (t.closest('.next')) return siguiente();
  const id = t.closest('button')?.id;
  if (id === 'go') {
    guardar(K_BIENVENIDA, true);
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

if (leer(K_BIENVENIDA, false)) iniciarDiaria();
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
