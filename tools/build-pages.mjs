// Writes the whole site to _site: the home page, and a page of its own for each ski area, state and ranking,
// with the snow already in it so that search engines can read it. index.html is the only source for the look and the words.
// Run it after tools/update-snow.mjs: node tools/build-pages.mjs
import {readFileSync, writeFileSync, mkdirSync, cpSync, rmSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';

const OUT = '_site', read = f => readFileSync(f, 'utf8'), json = f => JSON.parse(read(f));
const put = (path, text) => { mkdirSync(`${OUT}/${path}`.replace(/[^/]*$/, ''), {recursive: true}); writeFileSync(`${OUT}/${path}`, text) };
const esc = t => String(t).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
// puts text in place of the one match, and stops the build if index.html no longer has it
const swap = (html, find, to) => {
  const n = typeof find === 'string' ? html.split(find).length - 1 : [...html.matchAll(new RegExp(find, 'g'))].length;
  if (n !== 1) throw Error(`index.html should have this once, not ${n} times: ${String(find).slice(0, 80)}`);
  return html.replace(find, () => to);
};

const source = read('index.html'), snow = json('snow.json'), resorts = json('resorts.json');
const style = source.match(/<style>\n?([\s\S]*?)<\/style>/), script = source.match(/<script>([\s\S]*?)<\/script>/);

// The site's own script does the drawing. It gets a stand-in for the browser that only remembers what was drawn where.
const drawn = {};
const element = name => drawn[name] ??= new Proxy({innerHTML: '', textContent: '', hidden: false, style: {}, dataset: {}, children: [], classList: {toggle() {}}}, {
  get: (o, k) => k in o ? o[k] : k === 'getBoundingClientRect' ? () => ({}) : () => {}, set: (o, k, v) => (o[k] = v, true)});
let site;
const page = {
  querySelector: element, querySelectorAll: () => [], addEventListener() {}, activeElement: null, hidden: false};
const window = {building: x => site = x};
vm.runInNewContext(script[1], {window, document: page, location: {pathname: '/', hash: ''}, history: {}, localStorage: {getItem: () => null, setItem() {}}, matchMedia: () => ({matches: false}), CSS: {escape: x => x},
  addEventListener() {}, setInterval() {}, requestAnimationFrame() {}, scrollTo() {}, URLSearchParams, console});
site.fill(resorts, json('map.json'), snow);

rmSync(OUT, {recursive: true, force: true});
mkdirSync(OUT);
for (const f of ['404.html', 'googlea51bb0e2e1fb970e.html', 'CNAME', 'share.png', 'favicon.svg', 'favicon.ico', 'resorts.json', 'map.json', 'snow.json', 'cities.json', 'fonts']) cpSync(f, `${OUT}/${f}`, {recursive: true});
const tag = t => createHash('sha1').update(t).digest('hex').slice(0, 8);
put('site.css', style[1]);
put('site.js', script[1]);

let shell = swap(source, style[0], `<link rel="stylesheet" href="/site.css?${tag(style[1])}">`);
shell = swap(shell, script[0], `<script src="/site.js?${tag(script[1])}"></script>`);
shell = shell.replace(/<meta name="claude:search"[^>]*>\n/, '').replace(/data-name><\/a>/g, `data-name>${site.NAME}</a>`);

// Counts visits with Google Analytics, on the live address only. The number is in the Basic Snow Report site of Adam's Analytics
// account. It counts the pages opened without a reload by itself. Its advertising features are off, and in Europe it keeps no cookie.
const COUNTER = 'G-15NR96QHB4';
const count = `<script>if(location.hostname==='www.basicsnowreport.com'){window.dataLayer=[];window.gtag=function(){dataLayer.push(arguments)};
gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'granted'});
gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',region:${JSON.stringify('AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO CH GB'.split(' '))}});
gtag('js',new Date());gtag('config','${COUNTER}',{allow_google_signals:false,allow_ad_personalization_signals:false});
document.head.appendChild(Object.assign(document.createElement('script'),{async:true,src:'https://www.googletagmanager.com/gtag/js?id=${COUNTER}'}))}</script>`;
shell = swap(shell, '</head>', count + '</head>');

function head(html, k, extra = '') {
  const [title, about] = site.about(k).map(esc), at = site.SITE + site.url(k);
  html = swap(html, /<title>.*?<\/title>/, `<title>${title}</title>`);
  html = swap(html, /<meta name="description" content="[^"]*">/, `<meta name="description" content="${about}">`);
  html = swap(html, /<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${at}">${extra}`);
  html = swap(html, /<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${title}">`);
  html = swap(html, /<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${about}">`);
  return swap(html, /<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${at}">`);
}
const facts = x => `\n<script type="application/ld+json">${JSON.stringify(x).replace(/</g, '\\u003c')}</script>`;
const crumbs = list => ({'@type': 'BreadcrumbList', itemListElement: list.map(([name, k], i) => ({'@type': 'ListItem', position: i + 1, name, item: site.SITE + site.url(k)}))});

// the home page
site.drawHome();
let home = head(shell, 'home', facts({'@context': 'https://schema.org', '@type': 'WebSite', name: site.NAME, url: site.SITE + '/'}));
for (const id of ['street', 'ranks', 'hometop', 'homenext', 'list']) {
  const open = home.match(new RegExp(`<(\\w+)[^>]* id="${id}"[^>]*>`));
  home = swap(home, `${open[0]}</${open[1]}>`, `${open[0]}${drawn['#' + id].innerHTML}</${open[1]}>`);
}
put('index.html', home);

// every other page: the home page and "How it works" are folded away unless they are the page
const parts = shell.match(/<div id="v-home">[\s\S]*?\n<\/div>\n(?=<div id="v-how")/)[0], how = shell.match(/<div id="v-how" hidden>[\s\S]*?\n<\/div>\n(?=<div id="v-page")/)[0];
const folded = x => `<template>${x}</template>\n`;
const inner = swap(shell, parts, folded(parts.replace('<div id="v-home">', '<div id="v-home" hidden>')));
function write(k, extra) {
  let html = head(inner, k, extra);
  if (k === 'how') html = swap(html, '<div id="v-how" hidden>', '<div id="v-how">');
  else {
    site.paint(k);
    html = swap(swap(html, how, folded(how)), '<div id="v-page" hidden></div>', `<div id="v-page">${drawn['#v-page'].innerHTML}</div>`);
  }
  put(site.url(k).slice(1) + 'index.html', html);
}
const listed = ['near', 'season', 'h24', 'next24', 'next', 'states', 'how', 'contact', 'privacy'];
for (const k of listed) write(k);
write('saved', '\n<meta name="robots" content="noindex">');
for (const t of site.STATES()) {
  const k = 'state-' + site.slug(t);
  write(k, facts({'@context': 'https://schema.org', ...crumbs([['Ski areas by state', 'states'], [t, k]])}));
  listed.push(k);
}
for (const l of resorts) {
  const k = 'resort-' + l.id;
  write(k, facts({'@context': 'https://schema.org', '@graph': [
    {'@type': 'SkiResort', name: l.name, ...(l.site && {sameAs: l.site}), address: {'@type': 'PostalAddress', addressLocality: l.town, addressRegion: l.state, addressCountry: 'US'}, geo: {'@type': 'GeoCoordinates', latitude: l.lat, longitude: l.lon}},
    crumbs([['Ski areas by state', 'states'], [l.state, 'state-' + site.slug(l.state)], [l.name, k]])]}));
  listed.push(k);
}
// /resorts/ on its own goes to the list on the home page
put('resorts/index.html', '<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>Resorts</title><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=/#resorts"><a href="/#resorts">Resorts</a></html>');

put('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${site.SITE}/sitemap.xml\n`);
put('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['home', ...listed].map(k => `<url><loc>${site.SITE}${site.url(k)}</loc>${['how', 'contact', 'privacy'].includes(k) ? '' : `<lastmod>${snow.updated}</lastmod>`}</url>`).join('\n')}\n</urlset>\n`);
console.log(`${listed.length + 1} pages for search engines, ${resorts.length} of them ski areas`);
