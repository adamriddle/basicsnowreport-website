// Puts one picture with fresh snow numbers a day on the site's Facebook Page and Instagram, through Meta's official API.
//   node tools/daily-post.mjs draw    chooses the day's subject and makes share/post-….jpg and post.json; add h24, next24, next, season or ask to choose it yourself
//   node tools/daily-post.mjs auto    publishes it, if it is daytime and neither place has a post from today yet
//   node tools/daily-post.mjs now     publishes it at any hour, still at most one a day in each place
//   node tools/daily-post.mjs test    publishes it at any hour, on top of whatever is already up
//   node tools/daily-post.mjs numbers tells followers, and likes and comments on the last posts, and publishes nothing
//   node tools/daily-post.mjs check   asks Meta whether the key may post and Instagram takes the picture, and publishes nothing
// META_TOKEN is the key, a repository secret. Instagram fetches the picture from the live site, so draw comes before the site goes live
// and the rest after it.
import {execFile} from 'node:child_process';
import {mkdirSync, mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {promisify} from 'node:util';
import {loadSite} from './load-site.mjs';

const SHORT = Object.fromEntries('Alabama AL|Alaska AK|Arizona AZ|California CA|Colorado CO|Connecticut CT|Idaho ID|Illinois IL|Indiana IN|Iowa IA|Maine ME|Maryland MD|Massachusetts MA|Michigan MI|Minnesota MN|Missouri MO|Montana MT|Nebraska NE|Nevada NV|New Hampshire NH|New Jersey NJ|New Mexico NM|New York NY|North Carolina NC|North Dakota ND|Ohio OH|Oregon OR|Pennsylvania PA|Rhode Island RI|South Dakota SD|Tennessee TN|Utah UT|Vermont VT|Virginia VA|Washington WA|West Virginia WV|Wisconsin WI|Wyoming WY'.split('|').map(x => [x.slice(0, -3), x.slice(-2)]));
const PAGE = '1509933532206639', API = 'https://graph.facebook.com/v24.0', ZONE = 'America/Los_Angeles';
const mode = process.argv[2], sleep = s => new Promise(r => setTimeout(r, s * 1000));
const day = t => new Date(t).toLocaleDateString('en-CA', {timeZone: ZONE});

async function draw() {
  const {site, resorts} = loadSite(), updated = +new Date(site.updated());
  const when = (t, o) => new Date(t).toLocaleDateString('en-US', {timeZone: 'America/Denver', ...o}), date = when(updated, {month: 'short', day: 'numeric'});
  const week = l => (site.snow(l).days || []).slice(0, 7).reduce((n, d) => n + (d.snow || 0), 0);
  const top = amount => resorts.filter(l => !l.access && !l.closed).map(l => [l, amount(l) || 0]).filter(x => x[1] >= 1).sort((a, b) => b[1] - a[1] || a[0].rank - b[0].rank).slice(0, 10);
  // [the picture's two lines, the note under the bars, ground, words, bars, words on bars, state on bars, the ten, least inches at the top, two ways to say it, link, hashtags]
  const subjects = {
    h24: [['Fresh snow,', 'last 24 hours.'], `Inches in 24 hours, ${date}. Mostly NOAA estimates.`, '#ff4fa8', '#111', '#fff', '#111', '#7a5068', top(l => site.snow(l).h24), 4,
      [(a, b, c) => `${a[0]} got the most new snow in the country, with about ${a[1]} inches in 24 hours. ${b[0]} and ${c[0]} come next.\n\nWho's out there today?\n\nEvery US ski area, updated through the day:`,
        (a, b, c) => `Somebody at ${a[0]} is having a very good day. About ${a[1]} inches fell there in 24 hours, the most of any US ski area. ${b[0]} and ${c[0]} did well too.\n\nSee what your mountain got:`], '/last-24-hours/', '#freshsnow #powderday #skiing #snowboarding'],
    next24: [['Snow in the', 'next 24 hours.'], `Inches, forecast from ${date}.`, '#14532f', '#fff', '#ffb3d9', '#111', '#7a4565', top(l => site.snow(l).next24), 6,
      [(a, b, c) => `The most snow in the next 24 hours is headed for ${a[0]}, with ${a[1]} inches in the forecast. ${b[0]} and ${c[0]} come next.\n\nBig storms close roads, so check the roads and your mountain before you load the car:`,
        (a, b, c) => `Wax the skis. ${a[0]} could see ${a[1]} inches in the next 24 hours, and ${b[0]} and ${c[0]} are in line for a good one too. Check the roads before you go.\n\nHere's the forecast for the rest of the country:`], '/next-24-hours/', '#powderalert #skiing #snowboarding #snowforecast'],
    next: [['Snow on', 'the way.'], `Inches in the next 7 days, forecast from ${date}.`, '#3f3dee', '#fff', '#f8d749', '#111', '#6b5a00', top(week), 6,
      [(a, b, c) => `The biggest week ahead belongs to ${a[0]}, with ${a[1]} inches in the 7-day forecast. ${b[0]} and ${c[0]} come next.\n\nBig storms close roads, so check the roads and your mountain before you go.\n\nThe 7-day forecast for every US ski area:`,
        (a, b, c) => `Planning a ski trip? Keep an eye on ${a[0]}, where ${a[1]} inches are in the forecast over the next 7 days. ${b[0]} and ${c[0]} are next on the list.\n\nThese numbers will move and storms can close roads, so check both before you go:`], '/forecast/', '#snowforecast #skiing #snowboarding #skitrip'],
    season: [['Top 10 snowfall', 'this season.'], `Inches since October 1, ${date}. Mostly NOAA estimates.`, '#f8d749', '#111', '#3f3dee', '#fff', '#c9c8ff', top(l => site.snow(l).season), 1,
      [(a, b, c) => `${a[0]} leads the country, with about ${a[1]} inches since October 1. ${b[0]} and ${c[0]} are chasing.\n\nIs your mountain in the top 10? Every US ski area is ranked here:`,
        (a, b, c) => `The standings: ${a[0]} is on top with about ${a[1]} inches this season, then ${b[0]} and ${c[0]}.\n\nWho got robbed? Find your mountain here:`], '/season/', '#skiseason #snowtotals #skiing #snowboarding'],
    // a question in big words instead of ten bars. It only goes up when someone chooses it, so change its words first
    ask: [['Where are', 'your first', 'turns of', '2027?'], 'Name your mountain and we’ll reply with its 7-day snow.', '#5ce1ff', '#111', '#fff', '#111', '#111', [], 0,
      Array(2).fill(() => `Where are your first turns of 2027? 🎿\n\nName your mountain in the comments and we'll reply with its snow for the next 7 days. Tag whoever is driving.\n\nOr look it up yourself:`), '/forecast/', '#firstturns #newyear #skiing #snowboarding']};
  // Sunday to Saturday. A subject without enough snow behind it gives way to the next one that has it, and the season always does
  const wanted = ['next', 'h24', 'next24', 'h24', 'next', 'next24', 'season'][new Date(`${day(updated)}T12:00Z`).getUTCDay()];
  const id = process.argv[3] || [wanted, 'next', 'h24', 'season'].find(k => subjects[k][7].length === 10 && subjects[k][7][0][1] >= subjects[k][8]);
  if (!id) throw Error('No subject has ten ski areas with snow');
  const [title, note, ground, ink, bar, on, soft, ten, , say, link, tags] = subjects[id];
  const words = say[Math.floor((updated / 864e5 + 4) / 7) % 2](...ten.slice(0, 3).map(([l, x]) => [`${l.name} (${l.state})`, Math.round(x)]));
  const picture = `share/post-${updated / 1000 | 0}.jpg`, fonts = pathToFileURL('fonts').href, dir = mkdtempSync(`${tmpdir()}/post-`);
  const rows = ten.map(([l, x]) => [l.name, SHORT[l.state] || '', Math.round(x), x / ten[0][1]]);
  // drawn on a canvas because Instagram takes only JPEG and Chrome's own screenshots are PNG
  writeFileSync(`${dir}/p.html`, `<!DOCTYPE html><meta charset="utf-8"><body><script type="module">
const [title, note, ground, ink, bar, on, soft, rows, name] = ${JSON.stringify([title, note, ground, ink, bar, on, soft, rows, site.NAME]).replace(/</g, '\\u003c')};
for (const [n, u, o] of [['Logo', 'logo.woff2', {}], ['HG', 'host-grotesk-latin-wght-normal.woff2', {weight: '300 800'}]]) document.fonts.add(await new FontFace(n, 'url(${fonts}/' + u + ')', o).load());
const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 1080; c.height = 1350;
g.fillStyle = ground; g.fillRect(0, 0, 1080, 1350);
const wide = (t, font, gap) => { g.font = font; g.letterSpacing = gap + 'px'; return g.measureText(t).width };
const put = (t, x, y, font, gap, color) => { const w = wide(t, font, gap); g.fillStyle = color; g.fillText(t, x, y); return w };
put(name, 72, 112, '900 46px Logo', -1.8, ink); title.forEach((t, i) => rows.length ? put(t, 66, 240 + i * 114, '480 122px HG', -7, ink) : put(t, 60, 420 + i * 200, '480 216px HG', -13, ink));
rows.forEach(([n, state, x, part], i) => {
  const y = 420 + i * 81, number = wide(x, '560 44px HG', -1);
  // the name gets smaller, then goes without its state, when the bar is short of room
  let size = 36; while (size > 26 && wide(n, '560 ' + size + 'px HG', -1) + number > 820) size -= 2;
  const font = '560 ' + size + 'px HG', w = Math.min(936, Math.max(936 * part, wide(n, font, -1) + number + 90)), room = w - 80 - number - wide(n, font, -1);
  g.fillStyle = bar; g.beginPath(); g.roundRect(72, y, w, 70, 12); g.fill();
  const end = 96 + put(n, 96, y + 47, font, -1, on); if (wide(state, '480 26px HG', 0) + 12 < room) put(state, end + 10, y + 47, '480 26px HG', 0, soft);
  put(x, 72 + w - 24 - number, y + 50, '560 44px HG', -1, on);
});
put(note, 72, 1290, '500 29px HG', -.3, ink);
document.body.textContent = 'JPEG' + c.toDataURL('image/jpeg', .9).split(',')[1] + 'END';
</script>`);
  const {stdout} = await promisify(execFile)(process.env.CHROME || 'google-chrome', ['--headless', '--no-sandbox', '--allow-file-access-from-files', '--virtual-time-budget=5000', `--user-data-dir=${dir}/c`, '--dump-dom', pathToFileURL(`${dir}/p.html`).href], {timeout: 60000, maxBuffer: 1e8});
  const jpeg = stdout.match(/JPEG([\w+/=]+)END/);
  if (!jpeg) throw Error('Chrome drew nothing');
  mkdirSync('share', {recursive: true});
  writeFileSync(picture, Buffer.from(jpeg[1], 'base64'));
  const at = where => `${site.SITE}${link}?utm_source=${where}&utm_medium=social`;
  // tags the ski areas on their bars. The places are parts of the picture's width and height, and match the canvas above
  const names = JSON.parse(readFileSync('tools/instagram.json', 'utf8')), seen = new Set();
  const tagged = ten.flatMap(([l], i) => !names[l.id] || seen.has(names[l.id]) ? [] : (seen.add(names[l.id]), {username: names[l.id], x: .3, y: +((455 + i * 81) / 1350).toFixed(3)}));
  writeFileSync('post.json', JSON.stringify({id, updated, picture: `${site.SITE}/${picture}`, facebook: `${words} ${at('fb-page')}\n\nDaily snow numbers are on Instagram too: @basicsnowreport ❄`, instagram: `${words} basicsnowreport.com${link.slice(0, -1)}\n\nFollow for daily snow numbers ❄\n\n${tags}`, tagged}, null, 1));
  console.log(`${id}: ${picture}\n${words}`);
}

async function ask(path, token, body) {
  const url = new URL(`${API}/${path}`);
  const answer = await fetch(url, {method: body ? 'POST' : 'GET', headers: {Authorization: `Bearer ${token}`, ...(body && {'Content-Type': 'application/json'})}, body: body && JSON.stringify(body), signal: AbortSignal.timeout(60000)});
  const json = await answer.json().catch(() => ({}));
  if (!answer.ok || json.error) throw Error(`Meta said no to ${path.split('?')[0]}: ${json.error?.message || answer.status}`);
  return json;
}

async function publish() {
  const key = process.env.META_TOKEN;
  if (!key) return console.log('No META_TOKEN, so nothing is posted');
  const post = JSON.parse(readFileSync('post.json', 'utf8')), hour = +new Date().toLocaleString('en-US', {timeZone: ZONE, hour: 'numeric', hourCycle: 'h23'});
  if (mode === 'auto' && (hour < 8 || hour >= 20)) return console.log('Posts go up between 8 AM and 8 PM Pacific');
  // Instagram doesn't tell what is lined up in Meta's own scheduler, and these two days have posts there
  if (mode === 'auto' && day(Date.now()) < '2026-12-29') return console.log('Automatic posts start on December 29');
  if (Date.now() - post.updated > 12 * 36e5) throw Error('The snow numbers are more than 12 hours old, so nothing is posted');
  // the new picture has to be live before Meta can fetch it
  for (let i = 0; !(await fetch(post.picture, {method: 'HEAD'})).ok; i++) { if (i > 17) throw Error('The picture never went live'); await sleep(10) }
  const {access_token: token, instagram_business_account: insta} = await ask(`${PAGE}?fields=access_token,instagram_business_account`, key);
  if (!token || !insta) throw Error('The key does not reach the Page and its Instagram account');
  // a post that Adam or Claude put up or lined up by hand counts as today's
  const today = async (path, field) => (await ask(path, token)).data.some(p => day(typeof p[field] === 'number' ? p[field] * 1000 : p[field]) === day(Date.now()));
  const failed = [], place = async (name, work) => { try { console.log(`${name}: ${await work()}`) } catch (e) { failed.push(name); console.error(`${name}: ${e.message}`) } };
  await place('Facebook', async () => {
    // Meta takes unpublished pictures only from logins that may also run ads, which this one may not, so the check asks for its rights instead
    if (mode === 'check') {
      const tasks = (await ask('me/accounts?fields=id,tasks', key)).data.find(p => p.id === PAGE)?.tasks || [];
      if (!tasks.includes('CREATE_CONTENT')) throw Error(`the login may not post, only ${tasks.join(', ') || 'nothing'}`);
      return 'the login may post, nothing published';
    }
    if (mode !== 'test' && (await today(`${PAGE}/published_posts?fields=created_time&limit=10`, 'created_time') || await today(`${PAGE}/scheduled_posts?fields=scheduled_publish_time&limit=25`, 'scheduled_publish_time'))) return 'already has a post today';
    return `posted ${(await ask(`${PAGE}/photos`, token, {url: post.picture, caption: post.facebook})).post_id}`;
  });
  await place('Instagram', async () => {
    if (!['check', 'test'].includes(mode) && await today(`${insta.id}/media?fields=timestamp&limit=10`, 'timestamp')) return 'already has a post today';
    const ready = async tags => {
      const {id} = await ask(`${insta.id}/media`, token, {image_url: post.picture, caption: post.instagram, ...(tags?.length && {user_tags: tags})});
      for (let i = 0, s; (s = (await ask(`${id}?fields=status_code`, token)).status_code) !== 'FINISHED'; i++) { if (s === 'ERROR' || i > 11) throw Error(`the picture is ${s}`); await sleep(5) }
      return id;
    };
    // a ski area can rename its account or refuse tags, and the post matters more than its tags
    const id = await ready(post.tagged).catch(e => { if (!post.tagged?.length) throw e; console.log(`Instagram: without tags, because ${e.message}`); return ready() });
    return mode === 'check' ? 'accepted, not published' : `posted ${(await ask(`${insta.id}/media_publish`, token, {creation_id: id})).id}`;
  });
  if (failed.length) throw Error(`Not posted: ${failed.join(', ')}`);
}

// only counts, never names or words, because anyone can read the log of a public repository
async function numbers() {
  const key = process.env.META_TOKEN, one = s => (s || '').split('\n')[0].slice(0, 60);
  const {access_token: token, instagram_business_account: insta} = await ask(`${PAGE}?fields=access_token,instagram_business_account`, key);
  const tell = async (name, work) => { try { console.log(`${name}: ${await work()}`) } catch (e) { console.log(`${name}: unknown, ${e.message}`) } };
  await tell('Facebook followers', async () => (await ask(`${PAGE}?fields=followers_count`, token)).followers_count);
  await tell('Facebook posts', async () => (await ask(`${PAGE}/published_posts?fields=created_time,message,likes.summary(true).limit(0),comments.summary(true).limit(0)&limit=8`, token)).data
    .map(p => `\n  ${p.created_time} ${p.likes?.summary.total_count} likes, ${p.comments?.summary.total_count} comments: ${one(p.message)}`).join(''));
  await tell('Instagram followers', async () => (await ask(`${insta.id}?fields=followers_count`, token)).followers_count);
  await tell('Instagram posts', async () => (await ask(`${insta.id}/media?fields=timestamp,caption,like_count,comments_count&limit=8`, token)).data
    .map(p => `\n  ${p.timestamp} ${p.like_count} likes, ${p.comments_count} comments: ${one(p.caption)}`).join(''));
}

await (mode === 'draw' ? draw() : mode === 'numbers' ? numbers() : ['auto', 'now', 'test', 'check'].includes(mode) ? publish() : Promise.reject(Error('Say draw, auto, now, test, numbers or check')));
