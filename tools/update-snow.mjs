// Writes snow.json for every resort in resorts.json. Run it with: node tools/update-snow.mjs   (no packages needed)
// The snow ahead comes from the National Weather Service, and from Open-Meteo where that has no figure.
// The snow behind comes from the resorts' own reports, through SnoCountry, when SNOCOUNTRY_KEY holds a paid key.
// Without the key, or for a resort that hasn't reported, it is read off NOAA's snowfall maps, which are built from
// measurements. Its season totals are then corrected in stations.mjs. Those maps leave out Alaska, so Alaska uses Open-Meteo's estimate.
// Open-Meteo also gives the temperature, the wind and whether it's snowing now.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {noaa} from './noaa.mjs';
import {stations,mixed} from './stations.mjs';
const at=f=>new URL('../'+f,import.meta.url),resorts=JSON.parse(readFileSync(at('resorts.json')));
const inch=v=>Math.round((v||0)/2.54*10)/10,round=v=>v==null?null:Math.round(v);
const mid=r=>Math.round((r.summit-r.vert/2)*.3048); // forecasts are for halfway up the mountain
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function ask(list){
 const u=new URL('https://api.open-meteo.com/v1/forecast');
 u.search=new URLSearchParams({latitude:list.map(r=>r.lat).join(),longitude:list.map(r=>r.lon).join(),elevation:list.map(mid).join(),
  // ten kinds of number at most: with more, each ski area counts as more than one call and a run passes the limit of 600 a minute
  current:'temperature_2m,snowfall,weather_code,wind_speed_10m',hourly:'snowfall,rain,showers,temperature_2m,wind_gusts_10m',daily:'weather_code',
  past_days:'7',forecast_days:'7',timezone:'auto',timeformat:'unixtime',temperature_unit:'fahrenheit',wind_speed_unit:'mph'});
 return tries(u)}
async function tries(u){for(let n=1;;n++){
 try{const a=await fetch(u);if(!a.ok)throw Error(a.status+' '+(await a.text()).slice(0,200));const j=await a.json();return Array.isArray(j)?j:[j]}
 catch(x){console.log('Open-Meteo, try',n,x.message);if(n===8)throw x;await wait(n*2000)}}}
// National Weather Service: hour by hour snow, in cm, from its forecast grid
const agent={headers:{'user-agent':'ski-snow-report'}},gridFile=at('tools/nws-grid.json'),grid=existsSync(gridFile)?JSON.parse(readFileSync(gridFile)):{};
async function nws(url){for(let n=1;n<4;n++){try{const a=await fetch(url,agent);if(a.ok)return await a.json();if(a.status===404)return null}catch{}await wait(n*1500)}return null}
const hoursIn=d=>{const m=/^P(?:(\d+)D)?(?:T(?:(\d+)H)?)?/.exec(d);return(+m[1]||0)*24+(+m[2]||0)};
async function ahead(r){
 grid[r.id]??=(await nws(`https://api.weather.gov/points/${r.lat},${r.lon}`))?.properties.forecastGridData;
 const p=grid[r.id]&&(await nws(grid[r.id]))?.properties;
 // a grid square far below the lifts would turn the mountain's snow into rain
 if(!p||p.elevation.value*3.281<r.summit-r.vert-600)return null;
 const h=new Map();
 for(const v of p.snowfallAmount?.values||[]){const[t,d]=v.validTime.split('/'),n=hoursIn(d);for(let i=1;i<=n;i++)h.set(Date.parse(t)/1000+i*3600,(v.value||0)/10/n)}
 return h.size?h:null}
const govt={};{let i=0;await Promise.all(Array.from({length:6},async()=>{while(i<resorts.length){const r=resorts[i++];govt[r.id]=await ahead(r)}}))}
writeFileSync(gridFile,JSON.stringify(grid,null,0));

// SnoCountry: what the resorts reported
const ST={Alaska:'ak',Arizona:'az',California:'ca',Colorado:'co',Idaho:'id',Maine:'me',Maryland:'md',Alabama:'al',Connecticut:'ct',Illinois:'il',Indiana:'in',Iowa:'ia',Missouri:'mo','North Dakota':'nd',Ohio:'oh','Rhode Island':'ri',Tennessee:'tn',Massachusetts:'ma',Michigan:'mi',Minnesota:'mn',Montana:'mt',Nevada:'nv','New Hampshire':'nh','New Jersey':'nj','New Mexico':'nm','New York':'ny','North Carolina':'nc',Oregon:'or',Pennsylvania:'pa','South Dakota':'sd',Utah:'ut',Vermont:'vt',Virginia:'va',Washington:'wa','West Virginia':'wv',Wisconsin:'wi',Wyoming:'wy'};
const plain=n=>n.toLowerCase().replace(/\bmt\b\.?/g,'mount').replace(/['’.]/g,'').replace(/\b(ski|resort|area|mountain|the|at|and)\b|[^a-z0-9]+/g,'');
const said={},key=process.env.SNOCOUNTRY_KEY,val=v=>v===''||v==null||isNaN(v)?null:+v;
if(key)for(const state of process.env.SNOCOUNTRY_STATES?.split(',')||new Set(resorts.map(r=>r.state))){
 try{
  const a=await fetch(`https://feeds.snocountry.net/conditions.php?${new URLSearchParams({apiKey:key,states:ST[state],resortType:'Alpine',output:'json'})}`),j=await a.json();
  for(const x of j.items||[]){
   const r=resorts.find(r=>r.state===state&&plain(r.name)===plain(x.resortName)),low=val(x.newSnowMin),high=val(x.newSnowMax)??low;
   if(!r){console.log('Not in the list, or named differently:',x.resortName);continue}
   const last=Date.parse(x.lastSnowFallDate),made=Date.parse(x.reportDateTime.slice(0,10)+'T00:00');
   // a report with no new snow leaves the field empty: count that as zero when the last snowfall was days before
   said[r.id]={at:x.reportDateTime,site:/^https?:/.test(x.webSiteLink)?x.webSiteLink:null,status:x.operatingStatus||'',surface:x.primarySurfaceCondition||'',last:x.lastSnowFallAmount?[x.lastSnowFallDate,x.lastSnowFallAmount]:null,trails:val(x.openDownHillTrails),allTrails:val(x.maxOpenDownHillTrails),
    season:val(x.seasonTotal),h24:high??(made-last>864e5?0:null),h48:val(String(x.snowLast48Hours??'').split('-').pop().trim()),base:[val(x.avgBaseDepthMin),val(x.avgBaseDepthMax)],lifts:val(x.openDownHillLifts),allLifts:val(x.maxOpenDownHillLifts)}}
 }catch(x){console.log('SnoCountry failed for',state,x.message)}
}
const out={},now=Date.now()/1000;
const maps=await noaa(resorts),gain=await stations();

// Alaska's season so far, kept in a file because Open-Meteo only looks back 92 days
const akFile=at('tools/alaska-season.json'),ak=existsSync(akFile)?JSON.parse(readFileSync(akFile)):{};
{const list=resorts.filter(r=>r.state==='Alaska'),d=new Date(),start=`${d.getUTCMonth()>8?d.getUTCFullYear():d.getUTCFullYear()-1}-10-01`;
 const u='https://api.open-meteo.com/v1/forecast?'+new URLSearchParams({latitude:list.map(r=>r.lat).join(),longitude:list.map(r=>r.lon).join(),elevation:list.map(mid).join(),daily:'snowfall_sum',past_days:'92',forecast_days:'1',timezone:'auto'});
 try{const got=await tries(u);got.forEach((g,i)=>{const o=ak[list[i].id],keep=o?.start===start?o:{start,through:'',cm:0};g.daily.time.slice(0,-1).forEach((t,n)=>{if(t>=start&&t>keep.through){keep.cm+=g.daily.snowfall_sum[n]||0;keep.through=t}});ak[list[i].id]=keep});writeFileSync(akFile,JSON.stringify(ak))}catch(x){console.log('Alaska season not updated',x.message)}}

// season totals typed in from the news for a place NOAA's maps leave out; each is dropped after two weeks
const hand=JSON.parse(readFileSync(at('tools/reported.json')));
const day1=n=>Math.round(n*10)/10;
// each number of the snow behind, and in `src` who it is from: resort, noaa or model
function behind(r,sum){
 const m=maps.at[r.id],x=said[r.id],fresh=x&&now-Date.parse(x.at.replace(' ','T')+'Z')/1000<60*3600;
 const o=m?{h24:day1(m.h24),h48:day1(Math.max(m.h48,m.h24)),h72:day1(Math.max(m.h72,m.h48,m.h24)),d7:day1(Math.max(m.d7,m.h72,m.h24)),season:day1(m.season),src:'noaa',seasonSrc:'noaa'}:{h24:sum(-24,0),h48:sum(-48,0),h72:sum(-72,0),d7:sum(-168,0),season:ak[r.id]?inch(ak[r.id].cm):null,src:'model',seasonSrc:'model'};
 // the season total also leans on the area's average winter and a nearby snow station, where there is one
 const mix=m&&mixed(r.id,m.season,gain);if(mix!=null){o.season=day1(Math.max(mix,o.d7));o.seasonSrc='mix'}
 if(fresh&&x.h24!=null){o.h24=x.h24;o.src='resort';if(x.h48!=null)o.h48=x.h48;for(const k of['h48','h72','d7'])o[k]=Math.max(o[k],o.h24)}
 if(x?.season){o.season=x.season;o.seasonSrc='resort';o.seasonDate=x.at.slice(0,10)}
 else if(hand[r.id]&&now-Date.parse(hand[r.id].date)/1000<14*86400){o.season=hand[r.id].season;o.seasonSrc='resort';o.seasonDate=hand[r.id].date}
 return o}
for(let i=0;i<resorts.length;i+=40){
 const part=resorts.slice(i,i+40),got=await ask(part);
 if(got.length!==part.length)throw Error('Open-Meteo sent '+got.length+' places for '+part.length);
 part.forEach((r,k)=>{
  const g=got[k],h=g.hourly,c=g.current,d=g.daily,off=g.utc_offset_seconds;
  // each hourly value is the snow of the hour that ends at its time
  const sum=(from,to)=>inch(h.time.reduce((s,t,n)=>t>now+from*3600&&t<=now+to*3600?s+(h.snowfall[n]||0):s,0));
  // from now on, each hour is the National Weather Service's where it has one
  // whether the model that says if it's snowing now expects any until well after the next run
  const soon=h.time.some((t,n)=>t>now-3600&&t<=now+4*3600&&h.snowfall[n]>0);
  const w=govt[r.id];if(w)h.time.forEach((t,n)=>{if(t>now&&w.has(t))h.snowfall[n]=w.get(t)});
  // rain in inches still to come between two times. The model can call it rain far below freezing, so those hours don't count
  const wet=(a,b)=>Math.round(h.time.reduce((s,x,m)=>x>Math.max(a,now)&&x<=b&&h.temperature_2m[m]>=32?s+(h.rain[m]||0)+(h.showers[m]||0):s,0)/25.4*100)/100;
  // the strongest gust while the lifts run, 8 AM to 4 PM
  const blow=t=>{const g=h.time.flatMap((x,m)=>x>Math.max(t+8*3600,now)&&x<=t+16*3600&&h.wind_gusts_10m[m]!=null?[h.wind_gusts_10m[m]]:[]);return g.length?Math.round(Math.max(...g)):null};
  const warm=(t,f)=>{const a=h.temperature_2m.filter((v,m)=>v!=null&&h.time[m]>=t&&h.time[m]<t+86400);return a.length?Math.round(f(...a)):null};
  const day=t=>new Date((t+off)*1000).toISOString().slice(0,10),today=day(now);
  out[r.id]={temp:round(c.temperature_2m),code:c.weather_code,snowing:c.snowfall>0,...(soon&&{soon}),wind:round(c.wind_speed_10m),gust:round(h.wind_gusts_10m[h.time.findLastIndex(t=>t<=now)]),
   h1:sum(-1,0),...behind(r,sum),next24:sum(0,24),next48:sum(0,48),next72:sum(0,72),nws:!!w,...(said[r.id]&&{said:said[r.id]}),
   // today counts only the hours still ahead, so that the days add up to what is yet to fall
   off,days:d.time.map((t,n)=>({date:day(t),snow:inch(h.time.reduce((s,x,m)=>x>Math.max(t,now)&&x<=t+86400?s+(h.snowfall[m]||0):s,0)),hi:warm(t,Math.max),lo:warm(t,Math.min),code:d.weather_code[n],gust:blow(t),...(wet(t,t+86400)>=.05&&{rain:wet(t,t+86400)})})).filter(x=>x.date>=today)}});
 await wait(1500);
}
writeFileSync(at('snow.json'),JSON.stringify({updated:new Date().toISOString(),measured:maps.time,resorts:out}));
console.log('National Weather Service at',Object.values(govt).filter(Boolean).length,'resorts, resort reports from',Object.keys(said).length);
console.log('Wrote',Object.keys(out).length,'resorts. Snowing now at',Object.values(out).filter(x=>x.snowing).length);
