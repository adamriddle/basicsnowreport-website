// The snow alert emails: "9 inches on the way to Mt. Baker". People sign up in the box on each ski area's page, and Brevo keeps the list.
//   node tools/alerts.mjs draw    picks who gets an alert and draws the pictures, before the site goes live
//   node tools/alerts.mjs send    sends them, once the pictures are on the live site
// BREVO_KEY is the key, a repository secret. Without it both do nothing. This repository and its logs are public, so nothing here may print
// an address, and the plan that holds them is kept outside the folder that goes on the site.
// Someone gets one email a day at most, and hears about the same mountain again only after three days. Brevo keeps the dates in ALERTED.
import {execFile} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {pathToFileURL, fileURLToPath} from 'node:url';
import {promisify} from 'node:util';
import {loadSite} from './load-site.mjs';

export const ENOUGH = 6; // inches in the forecast for the next 3 days
export const {site, resorts, snow} = loadSite();
const esc = t => String(t).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const light = c => { const [r, g, b] = c.match(/\w\w/g).map(x => parseInt(x, 16)); return r * .299 + g * .587 + b * .114 >= 150 };
const whole = v => Math.round(v || 0), inches = v => `${whole(v)} inch${whole(v) === 1 ? '' : 'es'}`;
const colors = l => { const n = site.PAL.length, p = site.look(l).pal, ground = site.PAL[p][0]; return {ground, ink: light(ground) ? '#111111' : '#ffffff', art: site.PAL[(p + 4) % n]} };
const today = l => new Date(Date.now() + (site.snow(l).off || 0) * 1000).toISOString().slice(0, 10);

export async function graphic(l, file) {
  const {ground, ink, art} = colors(l), n = whole(site.snow(l).next72), fonts = pathToFileURL('fonts').href, dir = mkdtempSync(`${tmpdir()}/alert-`);
  // snow in the air, more of it for a bigger storm, and the same flakes each time the picture is drawn
  let r = site.hash(l.id + 'alert'); const next = m => (r = (r * 1103515245 + 12345) >>> 0, (r >>> 8) % m);
  const flakes = Array.from({length: Math.min(90, 24 + n * 3)}, () => `<circle cx="${next(1200)}" cy="${24 + next(730)}" r="${7 + next(12)}"/>`).join('');
  writeFileSync(`${dir}/p.html`, `<!DOCTYPE html><meta charset="utf-8"><style>@font-face{font-family:Logo;src:url(${fonts}/logo.woff2)}@font-face{font-family:HG;font-weight:300 800;src:url(${fonts}/host-grotesk-latin-wght-normal.woff2)}
*{margin:0;box-sizing:border-box}body{width:1200px;height:1340px;overflow:hidden;position:relative;background:${ground};color:${ink};font-family:HG}b{position:absolute;left:64px;top:56px;font:900 52px/1 Logo;letter-spacing:-.04em}
p{position:absolute;left:50px;top:128px;font:430 330px/1 HG;letter-spacing:-.065em;white-space:nowrap}p span{font-size:150px;letter-spacing:-.05em;margin-left:26px}h1{position:absolute;left:62px;top:462px;width:1090px;font:480 76px/1 HG;letter-spacing:-.045em;white-space:nowrap}
.a,.f{position:absolute;left:0;bottom:0;width:1200px;height:760px;display:block}.a{background:${art[0]};${art.slice(0, 4).map((x, i) => `--${i ? 'c' : 'b'}${i}:${x}`).join(';')}}.f{fill:#fff}</style>
<b>${site.NAME}</b><p>${n}<span>${n === 1 ? 'inch' : 'inches'}</span></p><h1>on the way to ${esc(l.name)}</h1><svg class="a" viewBox="0 22 600 380" preserveAspectRatio="xMidYMid slice">${site.picture(l)}</svg><svg class="f" viewBox="0 0 1200 760">${flakes}</svg>
<script>const h=document.querySelector('h1');let s=76;while(s>40&&h.scrollWidth>h.clientWidth)h.style.fontSize=(s-=2)+'px'</script>`);
  await promisify(execFile)(process.env.CHROME || 'google-chrome', ['--headless', '--no-sandbox', '--hide-scrollbars', '--allow-file-access-from-files', '--virtual-time-budget=2000', `--user-data-dir=${dir}/c`, '--window-size=1200,1340', `--screenshot=${file}`, pathToFileURL(`${dir}/p.html`).href], {timeout: 60000});
}

const FONT = `font-family:'Host Grotesk','Helvetica Neue',Helvetica,Arial,sans-serif`;
const link = (path, name) => `${site.SITE}${path}${path.includes('?') ? '&' : '?'}utm_source=${name}&utm_medium=email`;
const button = (words, to) => `<table role="presentation" cellpadding="0" cellspacing="0"><tr><td bgcolor="#000000" style="border-radius:8px"><a href="${to}" style="display:inline-block;padding:15px 24px;${FONT};font-size:17px;line-height:20px;font-weight:500;color:#ffffff;text-decoration:none">${words}</a></td></tr></table>`;
const shell = (title, preview, body, foot) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(title)}</title>
<style>@font-face{font-family:'Host Grotesk';font-weight:300 800;src:url(${site.SITE}/fonts/host-grotesk-latin-wght-normal.woff2) format('woff2')}@media(max-width:480px){.pad{padding-left:20px!important;padding-right:20px!important}.big{font-size:32px!important;line-height:34px!important}}</style></head>
<body style="margin:0;padding:0;background:#ffffff"><div style="display:none;max-height:0;overflow:hidden">${esc(preview)}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;color:#000000;${FONT}">${body}
<tr><td class="pad" bgcolor="#000000" style="padding:28px 32px 32px;color:#b5b5b5;font-size:14px;line-height:20px;${FONT}"><p style="margin:0 0 18px;font-size:34px;line-height:36px;letter-spacing:-1.8px;font-weight:500;color:#ffffff">${site.NAME}</p>${foot}</td></tr>
</table></td></tr></table></body></html>`;
const quiet = (words, to) => `<a href="${to}" style="color:#ffffff;text-decoration:underline">${words}</a>`;

const most = (a, b) => (site.snow(b).next72 || 0) - (site.snow(a).next72 || 0);
const pictureOf = l => `alert-${l.id}-${today(l)}-${whole(site.snow(l).next72)}.png`;
// l is the mountain the email is about, and list is all of someone's
export function email(l, list, picture = l => `${site.SITE}/share/${pictureOf(l)}`, unsubscribe = '{{ unsubscribe }}') {
  const rest = list.filter(x => x !== l).sort(most), s = site.snow(l), n = whole(s.next72);
  const days = (s.days || []).slice(0, 7), top = Math.max(...days.map(d => d.snow), 3), on = d => d.date === today(l) ? 'today' : site.dayName(d.date, true);
  const peak = days.slice(0, 3).reduce((a, d) => d.snow > a.snow ? d : a), page = link(site.url('resort-' + l.id), 'alert');
  const subject = `${inches(n)} on the way to ${l.name}`;
  const lead = `The biggest day looks like ${on(peak)}, with about ${inches(peak.snow)}.`;
  const row = d => `<tr><td width="92" style="padding:7px 0;font-size:17px;line-height:22px;font-weight:500;border-bottom:1px solid #c9c9c9;${FONT}">${d.date === today(l) ? 'Today' : site.dayName(d.date, true)}</td><td style="padding:7px 12px;border-bottom:1px solid #c9c9c9">${d.snow > 0 ? `<table role="presentation" width="${Math.max(2, Math.round(d.snow / top * 100))}%" cellpadding="0" cellspacing="0"><tr><td bgcolor="#f8d749" height="20" style="height:20px;border-radius:4px;font-size:0;line-height:0">&nbsp;</td></tr></table>` : ''}</td><td width="56" align="right" style="padding:7px 0;font-size:17px;line-height:22px;font-weight:500;white-space:nowrap;border-bottom:1px solid #c9c9c9;${FONT}">${site.inches(d.snow)}</td></tr>`;
  const fact = (v, words) => `<td width="33%" valign="top" style="${FONT}"><span style="font-size:30px;line-height:34px;letter-spacing:-1px;font-weight:500">${v}</span><br><span style="font-size:14px;line-height:18px;color:#686868">${words}</span></td>`;
  const other = x => { const c = colors(x); return `<tr><td bgcolor="${c.ground}" style="border-radius:8px"><a href="${link(site.url('resort-' + x.id), 'alert')}" style="display:block;padding:14px 16px;color:${c.ink};text-decoration:none"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="font-size:20px;line-height:24px;font-weight:500;color:${c.ink};${FONT}">${esc(x.name)}</td><td align="right" style="font-size:20px;line-height:24px;font-weight:500;white-space:nowrap;color:${c.ink};${FONT}">${site.inches(site.snow(x).next72)}</td></tr></table></a></td></tr><tr><td height="8" style="font-size:0;line-height:8px">&nbsp;</td></tr>` };
  const h2 = t => `<p style="margin:0 0 12px;font-size:22px;line-height:26px;letter-spacing:-.3px;font-weight:500">${t}</p>`;
  const html = shell(subject, `${lead} See the full forecast.`, `
<tr><td><a href="${page}"><img src="${picture(l)}" width="600" alt="${esc(subject)}" style="display:block;width:100%;height:auto;border:0;${FONT};font-size:40px;line-height:44px;color:#000000"></a></td></tr>
<tr><td class="pad" style="padding:30px 32px 28px"><p class="big" style="margin:0 0 22px;font-size:36px;line-height:38px;letter-spacing:-1.3px;font-weight:400;${FONT}">That's the forecast for the next 3 days. ${lead}</p>${button('See the full report', page)}</td></tr>
<tr><td class="pad" style="padding:10px 32px 30px;${FONT}">${h2('The next seven days')}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #c9c9c9">${days.map(row).join('')}</table></td></tr>
<tr><td class="pad" style="padding:0 32px 34px;${FONT}">${h2('On the mountain now')}<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${fact(site.inches(s.h24), 'last 24 hours')}${fact(site.inches(s.season), 'this season')}${fact(s.temp == null ? '–' : whole(s.temp) + '°', 'right now')}</tr></table></td></tr>
${rest.length ? `<tr><td class="pad" style="padding:0 32px 26px;${FONT}">${h2('The rest of your list, next 3 days')}<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rest.map(other).join('')}</table></td></tr>` : ''}`,
  `Forecasts move, so check conditions and road closures before you go.<br><br>You're getting this because you asked for snow alerts. We send one a day at most, and only when ${ENOUGH} inches or more are on the way.<br><br>${quiet('Unsubscribe', unsubscribe)}`);
  const text = `${subject} in the next 3 days. ${lead}\n\n${days.map(d => `${site.dayName(d.date)}  ${site.inches(d.snow)}`).join('\n')}\n${rest.length ? `\nThe rest of your list, next 3 days:\n${rest.map(x => `${x.name}  ${site.inches(site.snow(x).next72)}`).join('\n')}\n` : ''}\nThe full report: ${page}\n\nUnsubscribe: ${unsubscribe}\n`;
  return {subject, html, text};
}

export const confirm = (names, to = '{{ doubleoptin }}') => shell('Confirm your snow alerts', 'One click and your snow alerts are on.', `
<tr><td class="pad" bgcolor="#3f3dee" style="padding:36px 32px 40px;color:#ffffff;${FONT}"><p style="margin:0 0 90px;font-size:26px;line-height:28px;letter-spacing:-1.1px;font-weight:800">${site.NAME}</p><p style="margin:0;font-size:64px;line-height:62px;letter-spacing:-3px;font-weight:400">Want to know when it snows?</p></td></tr>
<tr><td class="pad" style="padding:30px 32px 40px;${FONT}"><p style="margin:0 0 22px;font-size:24px;line-height:30px;letter-spacing:-.4px">${names ? `Confirm your email and we'll write when ${ENOUGH} inches or more are on the way to ${esc(names)}.` : `Confirm your email and we'll write when ${ENOUGH} inches or more are on the way to your mountains.`}</p>${button('Yes, send me snow alerts', to)}</td></tr>`,
  "If you didn't ask for this, ignore it and you won't hear from us again.");

const LIST = 3, TAG = 'snow-alert', API = 'https://api.brevo.com/v3', PLAN = `${process.env.RUNNER_TEMP || tmpdir()}/alerts-plan.json`;
const A_DAY = 250; // Brevo's free plan sends 300 emails a day, and the confirmations and Adam's own emails come out of that too
const APART = 3, KEEP = 30; // days
const daysFrom = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
async function brevo(path, method = 'GET', body) {
  const r = await fetch(API + path, {method, headers: {'api-key': process.env.BREVO_KEY, accept: 'application/json', ...(body && {'content-type': 'application/json'})}, body: body && JSON.stringify(body), signal: AbortSignal.timeout(30000)});
  // Brevo's own words can hold an address, so only its code is shown
  if (!r.ok) throw Error(`Brevo said no to ${method} ${path.split(/[/?]/).slice(1, 3).filter(x => /^[a-z]+$/i.test(x)).join('/')}: ${r.status} ${(await r.json().catch(() => ({}))).code || ''}`);
  return r.status === 204 ? null : r.json();
}

// Who hears about what. people: [{id, email, attributes: {MOUNTAINS: 'mt-baker,vail', ALERTED: 'mt-baker:2026-12-30'}}]
export function choose(people, now = new Date()) {
  const plan = []; let sent = 0;
  for (const p of people) {
    if (p.emailBlacklisted) continue;
    const list = [...new Set(String(p.attributes?.MOUNTAINS || '').split(','))].map(id => resorts.find(l => l.id === id.trim())).filter(l => l && !l.closed && !l.access).slice(0, 20);
    if (!list.length) continue;
    const past = String(p.attributes?.ALERTED || '').split(',').map(x => x.split(':')).filter(x => x.length === 2);
    const local = l => new Date(+now + (site.snow(l).off ?? -25200) * 1000).toISOString(), day = local(list[0]).slice(0, 10);
    if (past.some(([, d]) => d === day)) { sent++; continue }
    const deep = list.filter(l => (site.snow(l).next72 || 0) >= ENOUGH), fresh = deep.filter(l => !past.some(([id, d]) => id === l.id && daysFrom(d, day) < APART)).sort(most);
    const hour = +local(list[0]).slice(11, 13);
    if (!fresh.length || !process.env.ANY_HOUR && (hour < 6 || hour >= 20)) continue;
    const marks = [...past.filter(([id, d]) => daysFrom(d, day) < APART && !deep.some(l => l.id === id)), ...deep.map(l => [l.id, day])];
    plan.push({id: p.id, email: p.email, about: fresh[0].id, list: list.map(l => l.id), before: p.attributes?.ALERTED || '', after: marks.map(x => x.join(':')).join()});
  }
  return plan.slice(0, Math.max(0, A_DAY - sent));
}

// Brevo blocks every email to someone who unsubscribes, also the one that confirms a new sign-up. So whoever left through an alert is taken off
// the list and then unblocked: nothing goes out to them any more, but they can sign up again. Everyone else on Brevo's blocked list, like
// someone who left another of the site's emails, stays blocked
async function blocked() {
  const gone = new Map();
  for (let n = 0, all = 1; n < all; n += 100) { const r = await brevo(`/smtp/blockedContacts?limit=100&offset=${n}`); all = r.count || 0; for (const c of r.contacts || []) gone.set(c.email.toLowerCase(), c.reason?.code) }
  return gone;
}
async function letBack(gone, people) {
  let off = 0, back = 0;
  for (const p of people) if (gone.has(p.email.toLowerCase())) { await brevo(`/contacts/lists/${LIST}/contacts/remove`, 'POST', {ids: [p.id]}); off++ }
  for (const [email, why] of gone) {
    if (why !== 'unsubscribedViaEmail') continue;
    const {events = []} = await brevo(`/smtp/statistics/events?event=unsubscribed&days=30&limit=100&email=${encodeURIComponent(email)}`) || {};
    if (!events.length || !events.every(e => String(e.tag || '').includes(TAG))) continue;
    await brevo(`/smtp/blockedContacts/${encodeURIComponent(email)}`, 'DELETE'); back++;
  }
  if (off || back) console.log(`${off} taken off the list, ${back} can sign up again`);
}

async function draw() {
  // each run puts the whole site up again, so pictures in emails people haven't opened yet are fetched back from the live one
  let kept = {}; const now = new Date().toISOString().slice(0, 10);
  mkdirSync('share', {recursive: true});
  try { const r = await fetch(`${site.SITE}/share/alerts.json`, {signal: AbortSignal.timeout(20000)}); if (r.ok) kept = await r.json(); else if (r.status !== 404) throw Error(r.status) } catch (e) { console.log(`The list of earlier pictures did not load: ${e.message}`) }
  for (const [name, day] of Object.entries(kept)) {
    if (!/^alert-[a-z0-9-]+\.png$/.test(name) || daysFrom(day, now) > KEEP) { delete kept[name]; continue }
    try { const r = await fetch(`${site.SITE}/share/${name}`, {signal: AbortSignal.timeout(20000)}); if (!r.ok) throw 0; writeFileSync(`share/${name}`, Buffer.from(await r.arrayBuffer())) } catch { delete kept[name] }
  }
  writeFileSync(PLAN, '[]');
  try {
    if (Date.now() - Date.parse(snow.updated) > 6 * 36e5) return console.log('The snow is too old for alerts');
    const people = [];
    for (let n = 0, all = 1; n < all; n += 500) { const r = await brevo(`/contacts/lists/${LIST}/contacts?limit=500&offset=${n}`); all = r.count; people.push(...r.contacts) }
    // taken off here too, since the list was read before
    const gone = await blocked().catch(e => (console.log(e.message), new Map())), plan = choose(people.filter(p => !gone.has(p.email.toLowerCase())));
    try { await letBack(gone, people) } catch (e) { console.log(e.message) }
    for (const id of new Set(plan.map(p => p.about))) { const l = resorts.find(x => x.id === id), name = pictureOf(l); if (!kept[name]) await graphic(l, `${process.cwd()}/share/${name}`); kept[name] = now }
    writeFileSync(PLAN, JSON.stringify({picture: Object.fromEntries([...new Set(plan.map(p => p.about))].map(id => [id, pictureOf(resorts.find(x => x.id === id))])), plan}));
    console.log(`${people.length} on the list, ${plan.length} to email`);
  } finally { writeFileSync('share/alerts.json', JSON.stringify(kept)) }
}

async function send() {
  const {plan = [], picture} = existsSync(PLAN) ? JSON.parse(readFileSync(PLAN, 'utf8')) : {}, of = id => resorts.find(l => l.id === id); let sent = 0, failed = 0;
  for (const p of plan) {
    // the date is saved first, so that a problem halfway never sends someone the same alert twice
    const mark = ALERTED => brevo(`/contacts/${p.id}?identifierType=contact_id`, 'PUT', {attributes: {ALERTED}});
    try {
      await mark(p.after);
      const m = email(of(p.about), p.list.map(of), () => `${site.SITE}/share/${picture[p.about]}`);
      try { await brevo('/smtp/email', 'POST', {sender: {name: site.NAME, email: 'adam@basicsnowreport.com'}, to: [{email: p.email}], subject: m.subject, htmlContent: m.html, textContent: m.text, tags: [TAG]}); sent++ }
      catch (e) { if (/: 4/.test(e.message)) await mark(p.before); throw e }
    } catch (e) { failed++; console.log(e.message) }
  }
  console.log(`${sent} sent, ${failed} failed`);
  if (failed) process.exitCode = 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!process.env.BREVO_KEY) console.log('No BREVO_KEY, so no alerts');
  else await {draw, send}[process.argv[2]]();
}
