// Works out how to correct NOAA's season totals, and writes tools/season-mix.json. Run it with: node tools/season-mix.mjs
// Run it once a year in summer, or after adding ski areas. The two-hourly update only reads the file.
// For each ski area it keeps:
//  f  how many times more snow the area gets in an average winter than NOAA's maps show there, over the winters since 2019
//  s  the nearest government snow station (SNOTEL, in the West only) within 12 km that isn't far below the lifts
import {readFileSync,writeFileSync} from 'node:fs';
import {grid,pick} from './noaa.mjs';
const at=f=>new URL('../'+f,import.meta.url),read=f=>JSON.parse(readFileSync(at(f)));
const resorts=read('resorts.json'),sources=read('tools/resort-sources.json'),now=new Date();
const plain=n=>n.toLowerCase().replace(/\./g,'').replace(/\b(ski|resort|area|mountain|mt|mount|the|at|and|valley)\b|[^a-z0-9]+/g,'');
const last=now.getUTCMonth()>5?now.getUTCFullYear()-1:now.getUTCFullYear()-2,maps=[];
for(let y=2019;y<=last;y++){const a=await fetch(`https://www.nohrsc.noaa.gov/snowfall_v2/data/${y+1}05/sfav2_CONUS_${y}093012_to_${y+1}053112.tif`);if(!a.ok)throw Error('NOAA '+a.status+' for '+y);maps.push(grid(Buffer.from(await a.arrayBuffer())))}
const a=await fetch('https://wcc.sc.egov.usda.gov/awdbRestApi/services/v1/stations?stationTriplets=*:*:SNTL&activeOnly=true');if(!a.ok)throw Error('Stations '+a.status);
const stations=await a.json(),km=(r,s)=>Math.hypot((s.latitude-r.lat)*111.2,(s.longitude-r.lon)*111.2*Math.cos(r.lat*Math.PI/180)),out={};
for(const r of resorts){
 // The correction made Midwest totals no better in the test, so they stay NOAA's
 if(r.region==='Midwest'||r.state==='Alaska')continue;
 const own=sources.filter(x=>x.s===r.state&&+x.f&&plain(x.n)===plain(r.name)),seen=maps.map(g=>pick(g,r)),o={};
 if(own.length===1&&seen.every(v=>v!=null)){const mean=seen.reduce((n,v)=>n+v,0)/seen.length;if(mean>0)o.f=Math.round(own[0].f/mean*100)/100}
 const near=stations.filter(s=>s.elevation>=r.summit-r.vert-300).map(s=>[km(r,s),s.stationTriplet]).filter(s=>s[0]<12).sort((a,b)=>a[0]-b[0])[0];
 if(near)o.s=near[1];
 if(o.f||o.s)out[r.id]=o}
writeFileSync(at('tools/season-mix.json'),'{\n'+Object.entries(out).map(([k,v])=>JSON.stringify(k)+':'+JSON.stringify(v)).join(',\n')+'\n}\n');
console.log(Object.keys(out).length,'ski areas,',Object.values(out).filter(o=>o.s).length,'with a station');
