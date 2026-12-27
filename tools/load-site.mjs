// Runs the site's own script outside a browser and hands over what it can draw. Used by build-pages.mjs and share-pictures.mjs
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read = f => readFileSync(f, 'utf8'), json = f => JSON.parse(read(f));
export function loadSite() {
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
  return {site, drawn, source, style, script, snow, resorts};
}
