// Arma la web en dist/: una página por idioma, más lo necesario para instalarla. Uso: node build.mjs
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, copyFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const SITE = 'https://pipwood.pages.dev', HOME = 'en';
const read = f => readFileSync(new URL(`src/${f}`, import.meta.url), 'utf8');
const out = new URL('dist/', import.meta.url);
const write = (f, data) => { mkdirSync(new URL('.', new URL(f, out)), { recursive: true }); writeFileSync(new URL(f, out), data); };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fill = (tpl, vals) => tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => { if (!(k in vals)) throw Error(`falta {{${k}}}`); return vals[k]; });

rmSync(out, { recursive: true, force: true });
const texts = JSON.parse(read('i18n.json')), flags = JSON.parse(read('flags.json')), langs = Object.keys(texts);
const page = read('index.html'), app = read('app.js'), css = read('style.css'), start = read('start.js');
const statics = readdirSync(new URL('src/static/', import.meta.url));
const hash = createHash('sha256').update(page + app + css + start + read('i18n.json') + read('flags.json') + read('sw.js'));
for (const f of statics) hash.update(readFileSync(new URL(`src/static/${f}`, import.meta.url)));
const v = hash.digest('hex').slice(0, 10);
const flag = l => `<svg class="flag" viewBox="0 0 21 14" aria-hidden="true">${flags[l]}</svg>`;
const path = l => l === HOME ? '/' : `/${l}/`;

const alternates = [...langs.map(l => [l, l]), ['x-default', HOME]].map(([h, l]) => `<link rel="alternate" hreflang="${h}" href="${SITE}${path(l)}">`).join('\n');
const JS = ['rollOne', 'rollMany', 'freezeOne', 'freezeMany', 'release', 'hiddenOne', 'hiddenMany', 'peek', 'reveal', 'done', 'rollFirst', 'covered', 'swipeCup',
  'frozen', 'loose', 'sum', 'allLoose', 'no3d', 'mute', 'unmute', 'cup', 'uncover', 'hold', 'erase', 'share', 'copied', 'offline',
  'asIs', 'dieOne', 'dieMany', 'dieCup', 'locked', 'rules', 'player', 'seat', 'round', 'write', 'strike', 'clear', 'drop', 'served', 'struck', 'open', 'first', 'sign', 'back',
  'livesEach', 'livesLess', 'livesMore', 'lives', 'loseLife', 'gainLife', 'removeOne', 'nickname', 'ones', 'double', 'cats', 'games'];
const LOCALE = { ca: 'ca_ES', gl: 'gl_ES', eu: 'eu_ES', en: 'en_US', fr: 'fr_FR', it: 'it_IT', de: 'de_DE' };   // la vista previa pide idioma_PAÍS
for (const lang of langs) {
  const t = texts[lang], url = SITE + path(lang), json = o => JSON.stringify(o).replace(/</g, '\\u003c');
  const vals = Object.fromEntries(Object.entries(t).filter(e => typeof e[1] === 'string').map(([k, s]) => [k, esc(s)]));
  write(`.${path(lang)}index.html`, fill(page, {
    ...vals, lang: t.tag, locale: LOCALE[lang] || t.tag.replace('-', '_'), url, v, alternates, site: SITE, path: path(lang),
    flag: flag(lang),
    langs: langs.map(l => `<a href="${path(l)}" lang="${texts[l].tag}" hreflang="${texts[l].tag}" data-code="${l}"${l === lang ? ' aria-current="page"' : ''}>${flag(l)}${texts[l].name}</a>`).join(''),
    strings: json(Object.fromEntries(JS.map(k => [k, t[k]]))),
    ld: json({ '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Pipwood', url, description: t.desc, inLanguage: t.tag, image: `${SITE}/share.jpg`,
      applicationCategory: 'GameApplication', operatingSystem: 'Any', offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' } })
  }));
  write(`.${path(lang)}manifest.webmanifest`, JSON.stringify({
    id: '/', name: `Pipwood · ${t.sub}`, short_name: 'Pipwood', description: t.desc, lang: t.tag, start_url: path(lang), scope: '/',
    display: 'standalone', display_override: ['fullscreen', 'standalone'], background_color: '#b5793f', theme_color: '#b5793f', categories: ['games', 'utilities'],
    icons: [192, 512].flatMap(n => [{ src: `/icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose: 'any' }, { src: `/icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose: 'maskable' }])
  }, null, 1));
}
write('app.js', app); write('style.css', fill(css, { v })); write('start.js', fill(start, { langs: JSON.stringify(langs) }));
for (const f of statics) copyFileSync(new URL(`src/static/${f}`, import.meta.url), new URL(f, out));
const files = [...langs.flatMap(l => [path(l), `${path(l)}manifest.webmanifest`]), `/app.js?v=${v}`, `/style.css?v=${v}`, `/start.js?v=${v}`, `/qr.svg?v=${v}`, `/slab.woff?v=${v}`, '/icon-192.png', '/icon-512.png', '/icon-180.png'];
write('sw.js', fill(read('sw.js'), { cache: `pipwood-${v}`, files: JSON.stringify(files) }));
write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${langs.map(l =>
  `<url><loc>${SITE}${path(l)}</loc>${langs.map(a => `<xhtml:link rel="alternate" hreflang="${a}" href="${SITE}${path(a)}"/>`).join('')}</url>`).join('\n')}\n</urlset>\n`);
write('404.html', '<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="refresh" content="0;url=/"><title>Pipwood</title><a href="/">Pipwood</a></html>\n');
write('_headers', `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: DENY
  Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; manifest-src 'self'; connect-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
/sw.js
  Cache-Control: no-cache
`);
console.log(`dist/ lista: ${langs.length} idiomas, versión ${v}`);
