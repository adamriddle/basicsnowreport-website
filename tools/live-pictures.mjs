// Draws the pictures with snow numbers that show when someone sends a link to a ranking, or to a state with snow on the way:
// share/live-….png. The workflow draws them again on every run, so they aren't kept in the repository. It uses the Chrome that GitHub's
// machines come with; CHROME names another. A page without one keeps its picture from share/ or share.png.
import {execFile} from 'node:child_process';
import {mkdirSync, mkdtempSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {promisify} from 'node:util';
import {loadSite} from './load-site.mjs';

const {site, resorts} = loadSite(), fonts = pathToFileURL('fonts').href, run = promisify(execFile);
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
// a time zone in the middle, so the date is right for most of the country
const date = new Date(site.updated()).toLocaleDateString('en-US', {timeZone: 'America/Denver', month: 'short', day: 'numeric'});
const week = l => (site.snow(l).days || []).slice(0, 7).reduce((n, d) => n + (d.snow || 0), 0);
const top = (list, amount) => list.filter(l => !l.closed).map(l => [l, amount(l)]).filter(x => x[1] >= .5).sort((a, b) => b[1] - a[1] || a[0].rank - b[0].rank).slice(0, 5);

// name: [heading, line under the bars, ground, words, bars, the five snowiest]
const jobs = {
  next: ['Snow on the way', `Next 7 days, forecast from ${date}`, '#3f3dee', '#fff', '#f8d749', top(resorts, week)],
  next24: ['Snow in the next 24 hours', `Forecast from ${date}`, '#14532f', '#fff', '#ffb3d9', top(resorts, l => site.snow(l).next24)],
  h24: ['Fresh snow, last 24 hours', `Mostly NOAA estimates, ${date}`, '#ff4fa8', '#111', '#fff', top(resorts, l => site.snow(l).h24)],
  season: ['Most snow this season', `Since October 1, mostly NOAA estimates, ${date}`, '#f8d749', '#111', '#3f3dee', top(resorts, l => site.snow(l).season)]};
for (const t of site.STATES()) {
  const five = top(resorts.filter(l => l.state === t), week);
  if (five.length && five[0][1] >= 6) jobs[`state-${site.slug(t)}`] = [`Snow on the way in ${t}`, `Next 7 days, forecast from ${date}`, '#3f3dee', '#fff', '#f8d749', five];
}

mkdirSync('share', {recursive: true});
const dir = mkdtempSync(`${tmpdir()}/live-`);
async function draw(k) {
  const [title, note, ground, ink, bar, five] = jobs[k], on = bar === '#3f3dee' ? '#fff' : '#111';
  writeFileSync(`${dir}/${k}.html`, `<!DOCTYPE html><meta charset="utf-8"><style>@font-face{font-family:Logo;src:url(${fonts}/logo.woff2)}@font-face{font-family:HG;font-weight:300 800;src:url(${fonts}/host-grotesk-latin-wght-normal.woff2)}
*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;overflow:hidden;background:${ground};color:${ink};font:500 26px/1.2 HG;padding:44px 56px 40px;display:flex;flex-direction:column}b{font:900 34px/1 Logo;letter-spacing:-.04em}
h1{font:480 ${title.length > 30 ? 60 : 76}px/1 HG;letter-spacing:-.05em;margin:16px 0 24px;white-space:nowrap}div{flex:1;display:grid;grid-template-rows:repeat(5,64px);gap:9px;align-content:start}
i{font:560 32px/1 HG;letter-spacing:-.02em;color:${on};background:${bar};border-radius:10px;padding:0 22px;display:flex;align-items:center;justify-content:space-between;gap:24px;min-width:520px;white-space:nowrap}</style>
<b>${site.NAME}</b><h1>${esc(title)}</h1><div>${five.map(([l, x]) => `<i style="width:${(x / five[0][1] * 100).toFixed(1)}%"><span>${esc(l.name)}${k.startsWith('state-') ? '' : `, ${esc(l.state)}`}</span><span>${site.inches(x)}</span></i>`).join('')}</div><p>${esc(note)}</p>`);
  await run(process.env.CHROME || 'google-chrome', ['--headless', '--no-sandbox', '--hide-scrollbars', '--allow-file-access-from-files', '--virtual-time-budget=2000', `--user-data-dir=${dir}/${k}`, '--window-size=1200,630', `--screenshot=${process.cwd()}/share/live-${k}.png`, pathToFileURL(`${dir}/${k}.html`).href], {timeout: 60000});
}
const left = Object.keys(jobs).filter(k => jobs[k][5].length), all = left.length;
await Promise.all([1, 2, 3, 4].map(async () => { while (left.length) await draw(left.shift()) }));
console.log(`${all} pictures with snow numbers`);
