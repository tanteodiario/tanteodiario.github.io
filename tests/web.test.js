// Tanteo · tests de la web: manifiesto, cabecera HTML, imagen para compartir y service worker.
// Uso: node tests/web.test.js

import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const leer = (p) => readFileSync(join(RAIZ, p), 'utf8');
let fallos = 0;
let comprobaciones = 0;
function ok(cond, msg) {
  comprobaciones++;
  if (!cond) {
    fallos++;
    console.error('✗', msg);
  }
}

// Ancho y alto de un PNG (cabecera IHDR).
function tamPng(p) {
  const b = readFileSync(join(RAIZ, p));
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}

/* ---------- Manifiesto ---------- */

const html = leer('index.html');
ok(/<link rel="manifest" href="manifest\.webmanifest">/.test(html), 'index.html no enlaza el manifiesto');
const man = JSON.parse(leer('manifest.webmanifest'));
ok(man.name && man.short_name && man.start_url && man.display === 'standalone', 'manifiesto: faltan campos básicos');
for (const proposito of ['any', 'maskable']) {
  const iconos = man.icons.filter((i) => i.purpose === proposito);
  ok(iconos.some((i) => i.sizes === '192x192') && iconos.some((i) => i.sizes === '512x512'), `manifiesto: faltan iconos ${proposito} de 192 y 512`);
}
for (const i of man.icons) {
  ok(existsSync(join(RAIZ, i.src)), `manifiesto: no existe ${i.src}`);
  const [w, h] = tamPng(i.src);
  ok(`${w}x${h}` === i.sizes, `manifiesto: ${i.src} mide ${w}x${h}, no ${i.sizes}`);
}

/* ---------- Cabecera HTML ---------- */

ok(/<meta name="theme-color" content="#F6C844" media="\(prefers-color-scheme: light\)">/.test(html), 'theme-color claro');
ok(/<meta name="theme-color" content="#17140F" media="\(prefers-color-scheme: dark\)">/.test(html), 'theme-color oscuro');
for (const p of ['og:title', 'og:description', 'og:image', 'og:url', 'og:type']) ok(html.includes(`property="${p}"`), `falta ${p}`);
for (const p of ['twitter:card', 'twitter:title', 'twitter:description', 'twitter:image']) ok(html.includes(`name="${p}"`), `falta ${p}`);
ok(html.includes('content="Ocho cuentas del día a día, a ojo y sin calculadora"'), 'descripción para compartir');
const og = html.match(/property="og:image" content="https:\/\/tanteodiario\.github\.io\/([^"]+)"/);
ok(og && existsSync(join(RAIZ, og[1])), 'la imagen og:image no existe en el repositorio');
if (og) ok(tamPng(og[1]).join('x') === '1200x630', 'la imagen para compartir no mide 1200×630');
ok(html.includes('id="letra"'), 'falta el botón de tamaño de letra');

/* ---------- Service worker ---------- */

const sw = leer('service-worker.js');
ok(/const VERSION = 'tanteo-v\d+';/.test(sw), 'service worker: VERSION con formato tanteo-vN');
const lista = [...sw.match(/const ARCHIVOS = \[([\s\S]*?)\];/)[1].matchAll(/'\.\/([^']*)'/g)].map((m) => m[1]);
for (const a of lista) if (a) ok(existsSync(join(RAIZ, a)), `service worker: no existe ${a}`);
const codigo = [
  ...readdirSync(join(RAIZ, 'js')).map((f) => 'js/' + f),
  ...readdirSync(join(RAIZ, 'css')).map((f) => 'css/' + f),
];
for (const a of codigo) ok(lista.includes(a), `service worker: ${a} no está en ARCHIVOS (no funcionaría sin conexión)`);
ok(/k\.startsWith\('tanteo-'\) && k !== VERSION/.test(sw), 'service worker: no limpia las cachés viejas');
// Una caché vieja no puede resucitar: solo se guarda si la caché de la versión sigue existiendo,
// y se vuelve a limpiar al cargar la página (los service workers viejos no traen el arreglo).
ok(/caches\.has\(VERSION\)/.test(sw), 'service worker: guarda en su caché aunque la hayan borrado');
ok(!/caches\.open\(VERSION\)\.then\(\(c\) => c\.put/.test(sw.replace(/function guardarEnCache[\s\S]*?\n}/, '')), 'service worker: hay un caches.open(VERSION) sin comprobar que la caché sigue ahí');
ok(/req\.mode === 'navigate'\) \{\s*e\.waitUntil\(limpiar\(\)/.test(sw), 'service worker: no limpia al cargar la página');

/* ---------- Pie y pruebas ---------- */

ok(html.includes('href="https://emiliocasanovabiscarri.github.io/Almanaque/"'), 'falta el enlace a Almanaque');
ok(html.includes('id="vibrar"') && /id="ajuste-vibrar" hidden/.test(html), 'falta el interruptor de vibración (oculto hasta saber si el móvil vibra)');
const juego = leer('js/juego.js');
ok(/#fecha-/.test(juego) && /localhost/.test(juego) && /CLAVES\.pruebas/.test(juego), 'la fecha forzada no está limitada a desarrollo');
// Las estrellas del cuaderno dicen qué truco marcan y qué hacen ahora, y lo cambian al pulsarlas.
ok(!/aria-label="Favorito"/.test(juego), 'favoritos: todas las estrellas se llaman igual («Favorito»)');
ok(/'Marcar como favorito: '/.test(juego) && /'Quitar de favoritos: '/.test(juego) && /aria-pressed/.test(juego), 'favoritos: el nombre no dice qué truco se marca');
ok(/setAttribute\('aria-label', etiquetaFavorito\(/.test(juego), 'favoritos: el nombre no cambia al marcar o quitar');
// Lo que hay en juego sin motivo (al subir al mínimo) no deja un espacio antes del punto.
ok(/r\.motivo \? ' ' \+ r\.motivo : ''/.test(juego), 'en juego: «2,00 € .» cuando no hay motivo');

if (fallos) {
  console.error(`\n${fallos} fallos en ${comprobaciones} comprobaciones (web).`);
  process.exit(1);
}
console.log(`✓ ${comprobaciones} comprobaciones de la web correctas.`);
