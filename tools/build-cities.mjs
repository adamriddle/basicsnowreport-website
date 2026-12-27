// Writes cities.json, the US towns the "Best snow near me" page can start from: [name, state, latitude, longitude], biggest first.
// Towns and populations are GeoNames' (CC BY 4.0), through the all-the-cities package. It only needs running again to change the list:
// npm install --no-save all-the-cities && node tools/build-cities.mjs
import {writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const all = createRequire(import.meta.url)('all-the-cities'), seen = new Set(), out = [];
for (const c of all.filter(c => c.country === 'US' && c.population >= 5000 && /^PPL[AC]?\d?$/.test(c.featureCode)).sort((a, b) => b.population - a.population)) {
  const [lon, lat] = c.loc.coordinates, id = c.name + c.adminCode;
  if (!seen.has(id)) seen.add(id), out.push([c.name, c.adminCode, +lat.toFixed(2), +lon.toFixed(2)]);
}
writeFileSync(new URL('../cities.json', import.meta.url), '[\n' + out.map(x => JSON.stringify(x)).join(',\n') + '\n]\n');
console.log(out.length, 'towns');
