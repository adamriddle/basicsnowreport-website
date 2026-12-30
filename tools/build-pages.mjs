// Writes the whole site to _site: the home page, and a page of its own for each ski area, state and ranking,
// with the snow already in it so that search engines can read it. index.html is the only source for the look and the words.
// Run it after tools/update-snow.mjs: node tools/build-pages.mjs
import {writeFileSync, mkdirSync, cpSync, rmSync, existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {loadSite} from './load-site.mjs';

const OUT = '_site';
const put = (path, text) => { mkdirSync(`${OUT}/${path}`.replace(/[^/]*$/, ''), {recursive: true}); writeFileSync(`${OUT}/${path}`, text) };
const esc = t => String(t).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
// puts text in place of the one match, and stops the build if index.html no longer has it
const swap = (html, find, to) => {
  const n = typeof find === 'string' ? html.split(find).length - 1 : [...html.matchAll(new RegExp(find, 'g'))].length;
  if (n !== 1) throw Error(`index.html should have this once, not ${n} times: ${String(find).slice(0, 80)}`);
  return html.replace(find, () => to);
};

const {site, drawn, source, style, script, snow, resorts} = loadSite();

rmSync(OUT, {recursive: true, force: true});
mkdirSync(OUT);
for (const f of ['404.html', 'googlea51bb0e2e1fb970e.html', 'CNAME', 'share.png', 'favicon.svg', 'favicon.png', 'favicon.ico', 'indexnow.txt', 'resorts.json', 'map.json', 'snow.json', 'cities.json', 'fonts', 'share']) cpSync(f, `${OUT}/${f}`, {recursive: true});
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
  // the picture that shows when someone sends the link. tools/live-pictures.mjs draws the ones with snow numbers, and their address
  // changes with the snow because phones and social sites keep a picture by its address. tools/share-pictures.mjs draws the rest
  const picture = existsSync(`share/live-${k}.png`) ? `live-${k}.png?${Date.parse(snow.updated) / 1000 | 0}` : existsSync(`share/${k}.png`) && `${k}.png`;
  if (picture) html = swap(html, /<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${site.SITE}/share/${picture}">`);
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
const listed = ['near', 'widget', 'season', 'h24', 'next24', 'next', 'states', 'how', 'contact', 'privacy'];
for (const k of listed) write(k);
for (const k of ['saved', 'alerts']) write(k, '\n<meta name="robots" content="noindex">');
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
// The snow report other websites show in a frame, one small page for each ski area. It has no script and no counter, and its days are
// named, never "today", because it can stay open for hours. Its look is a card from the site
const card = `@font-face{font-family:Logo;font-weight:900;src:url(/fonts/logo.woff2) format("woff2")}@font-face{font-family:"Host Grotesk";font-weight:300 800;src:url(/fonts/host-grotesk-latin-wght-normal.woff2) format("woff2")}
*{box-sizing:border-box;margin:0}body{font:500 14px/1.3 "Host Grotesk",Arial,sans-serif;color:#000}a{display:flex;flex-direction:column;height:100vh;min-height:440px;background:#fff;color:inherit;text-decoration:none;border:1px solid #c9c9c9;border-radius:8px;overflow:hidden}
a:focus-visible{outline:3px solid #3f3dee;outline-offset:-3px}.poster{display:block;height:142px;background:var(--b0);--b0:var(--x0);--c1:var(--x1);--c2:var(--x2);--c3:var(--x3)}.poster svg{display:block;width:100%;height:100%}
.in{flex:1;display:flex;flex-direction:column;padding:12px 14px}.m{color:#686868;font-weight:400}h1{font-size:22px;line-height:1.08;letter-spacing:-.02em;font-weight:500}.n{display:grid;grid-template-columns:1.25fr 1fr 1fr;gap:8px;align-items:end;margin:12px 0 auto}.n b{display:block;font-weight:500;font-size:24px;line-height:1;letter-spacing:-.03em;margin-bottom:4px;white-space:nowrap}.n div:first-child b{font-size:44px}.n span{font-size:13px}
.w{display:grid;grid-template-columns:repeat(7,1fr);gap:5px;text-align:center;font-size:12px;margin-top:10px}.w i{display:block;background:#ff4fa8;border-radius:3px 3px 0 0;min-height:2px}.w div{display:flex;flex-direction:column;justify-content:flex-end;height:94px}.w span{border-top:1px solid #c9c9c9;padding-top:3px}
footer{display:flex;justify-content:space-between;align-items:baseline;gap:8px;border-top:1px solid #c9c9c9;padding:9px 14px;font-size:12px}footer b{font:900 15px/1 Logo,Arial;letter-spacing:-.04em;color:#3f3dee;white-space:nowrap}`;
for (const l of resorts) {
  const s = site.snow(l), days = (s.days || []).slice(0, 7), most = Math.max(...days.map(d => d.snow), 3);
  const at = snow.measured && s.src === 'noaa' && s.off != null ? new Date(Date.parse(snow.measured) + s.off * 1000).toLocaleString('en-US', {timeZone: 'UTC', weekday: 'short', hour: 'numeric'}) : '';
  put(`embed/${l.id}/index.html`, `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(l.name)} snow report</title><style>${card}</style></head><body><a href="${site.SITE}${site.url('resort-' + l.id)}?utm_source=widget" target="_blank" rel="noopener">${site.poster(l, 'w')}
<div class="in"><h1>${esc(l.name)}</h1><p class="m">${esc(l.town)}, ${esc(l.state)}${esc(site.tag(l))}</p><div class="n"><div><b>${site.inches(s.h24)}</b><span class="m">last 24 hours</span></div><div><b>${site.inches(s.next72)}</b><span class="m">next 3 days</span></div><div><b>${site.inches(s.season)}</b><span class="m">this season</span></div></div>
${days.length ? `<div class="w" role="img" aria-label="Snow forecast: ${days.map(d => `${site.dayName(d.date, true)} ${site.inches(d.snow)}`).join(', ')}">${days.map(d => `<div>${d.snow > 0 ? site.inches(d.snow).replace(' in', '') : ''}<i style="height:${(d.snow / most * 50).toFixed(0)}px"></i><span>${site.dayName(d.date)}</span></div>`).join('')}</div>` : ''}</div>
<footer><b>${site.NAME}</b><span class="m">${at ? `Snow through ${at}` : s.src === 'model' ? 'Weather model estimate' : 'Full report'}</span></footer></a></body></html>`);
}
// /resorts/ on its own goes to the list on the home page
put('resorts/index.html', '<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>Resorts</title><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=/#resorts"><a href="/#resorts">Resorts</a></html>');

put('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${site.SITE}/sitemap.xml\n`);
put('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['home', ...listed].map(k => `<url><loc>${site.SITE}${site.url(k)}</loc>${['how', 'contact', 'privacy', 'widget'].includes(k) ? '' : `<lastmod>${snow.updated}</lastmod>`}</url>`).join('\n')}\n</urlset>\n`);
console.log(`${listed.length + 1} pages for search engines, ${resorts.length} of them ski areas`);
