// Corrects NOAA's season totals with free sources: each area's average winter, and the government's mountain snow
// stations (SNOTEL, public domain). tools/season-mix.mjs says which apply where.
// Tested on December 26, 2026 against 91 published season totals, on mountains left out of the tuning: the typical miss
// fell from 29% to 20%. The winters of 2024-25 and 2025-26 improved too, from 21% to 18% and from 19% to 15%.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
const at=f=>new URL('../'+f,import.meta.url),mix=JSON.parse(readFileSync(at('tools/season-mix.json'))),file=at('tools/stations.json');
const cap=(v,n)=>Math.max(-n,Math.min(n,v));
// new snow at each station since October 1: the days its snow got an inch or more deeper, added up. Settling makes this read low.
export async function stations(){
 const now=new Date(),year=now.getUTCMonth()>8?now.getUTCFullYear():now.getUTCFullYear()-1,start=year+'-10-01';
 const old=existsSync(file)?JSON.parse(readFileSync(file)):{},gain=old.start===start?old.gain:{},all=[...new Set(Object.values(mix).map(o=>o.s).filter(Boolean))].sort();
 for(let i=0;i<all.length;i+=12)try{
  const a=await fetch('https://wcc.sc.egov.usda.gov/awdbRestApi/services/v1/data?'+new URLSearchParams({stationTriplets:all.slice(i,i+12).join(),elements:'SNWD',duration:'DAILY',beginDate:start,endDate:now.toISOString().slice(0,10)}),{signal:AbortSignal.timeout(60000)});
  if(!a.ok)throw Error(a.status);
  for(const s of await a.json()){const v=(s.data?.[0]?.values||[]).map(x=>x.value).filter(x=>x!=null);if(v.length)gain[s.stationTriplet]=v.reduce((n,x,k)=>k&&x-v[k-1]>=1?n+x-v[k-1]:n,0)}
 }catch(x){console.log('Snow stations, keeping the last figures:',x.message)}
 writeFileSync(file,JSON.stringify({start,gain}));return gain}
export function mixed(id,noaa,gain){
 const o=mix[id];if(!o||!noaa)return null;
 const s=o.s?gain[o.s]:null,f=(o.f?.7*cap(Math.log(o.f),1.1):0)+(s!=null?.35*cap(Math.log((s+3)/(noaa+3)),1.1):0);
 return o.f||s!=null?noaa*Math.exp(f):null}
