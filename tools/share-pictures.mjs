// Draws the picture that shows when someone sends a link to a ski area or a state: share/resort-….png and share/state-….png.
// They hold no snow numbers, because phones and social sites keep a picture long after the snow has changed. Run it again after adding
// a ski area or changing the drawings. It needs Playwright and, for small files, Pillow:
// node tools/share-pictures.mjs && python3 tools/smaller-pictures.py
import {mkdirSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {tmpdir} from 'node:os';
import {loadSite} from './load-site.mjs';

const {chromium} = createRequire(import.meta.url)('playwright');
const {site, resorts} = loadSite(), fonts = pathToFileURL('fonts').href;
const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const white = c => { const [r, g, b] = c.match(/\w\w/g).map(x => parseInt(x, 16)); return r * .299 + g * .587 + b * .114 < 150 };
const picture = (name, place, pal, art) => {
  const ground = site.PAL[pal][0], other = site.PAL[(pal + 4) % site.PAL.length];
  return `<div id="p" style="${other.slice(0, 4).map((x, i) => `--${i ? 'c' : 'b'}${i}:${x}`).join(';')};background:${ground};color:${white(ground) ? '#fff' : '#111'}"><svg style="background:${other[0]}" viewBox="10 -112 580 580" preserveAspectRatio="xMidYMid slice">${art}</svg><div class="t" style="background:${ground}"><b>${site.NAME}</b><div><h1>${esc(name)}</h1><p>${esc(place)}</p></div></div></div>`;
};
const jobs = resorts.map(l => [`resort-${l.id}`, picture(l.name, `Snow report, ${l.state}`, site.look(l).pal, site.picture(l))]);
for (const t of site.STATES()) { const h = site.hash(t); jobs.push([`state-${site.slug(t)}`, picture(t, 'Snow report for every ski area', h % site.PAL.length, site.EVERYDAY[h % site.EVERYDAY.length]())]) }

mkdirSync('share', {recursive: true});
const file = `${tmpdir()}/share-pictures.html`;
writeFileSync(file, `<!DOCTYPE html><meta charset="utf-8"><style>@font-face{font-family:Logo;src:url(${fonts}/logo.woff2)}@font-face{font-family:HG;font-weight:300 800;src:url(${fonts}/host-grotesk-latin-wght-normal.woff2)}
*{margin:0;box-sizing:border-box}#p{width:1200px;height:630px;position:relative;overflow:hidden}#p>svg{position:absolute;right:0;top:0;width:600px;height:630px}.t{position:absolute;left:0;top:0;width:580px;height:630px;padding:52px 20px 48px 56px;display:flex;flex-direction:column;justify-content:space-between}
.t b{font:900 38px/1 Logo;letter-spacing:-.04em}h1{font:480 104px/.94 HG;letter-spacing:-.05em}p{font:500 32px/1.2 HG;margin-top:20px}</style><body>`);
const browser = await chromium.launch(), page = await browser.newPage({viewport: {width: 1200, height: 630}});
await page.goto(pathToFileURL(file).href);
for (const [name, html] of jobs) {
  await page.evaluate(async html => {
    document.body.innerHTML = html; await document.fonts.ready;
    // the name is as big as fits
    const h = document.querySelector('h1'); let size = 104;
    while (size > 40 && (h.scrollWidth > h.clientWidth || h.offsetHeight > 330)) h.style.fontSize = `${size -= 4}px`;
  }, html);
  await page.screenshot({path: `share/${name}.png`});
}
await browser.close();
console.log(`${jobs.length} pictures`);
