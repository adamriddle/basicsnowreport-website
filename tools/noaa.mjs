// Reads NOAA's National Gridded Snowfall Analysis: maps of the lower 48 in squares of 0.04 degrees, in inches.
// A resort takes the snowiest of its own square and the eight around it, because the lifts climb away from the base.
// Checked on December 24, 2026 against 15 resorts' own season totals, that came closest: typically within a third.
const DATA='https://www.nohrsc.noaa.gov/snowfall_v2/data/',two=n=>String(n).padStart(2,'0');
const stamp=d=>`${d.getUTCFullYear()}${two(d.getUTCMonth()+1)}${two(d.getUTCDate())}${two(d.getUTCHours())}`,back=(d,h)=>new Date(d-h*36e5);
async function read(name,d){
 const a=await fetch(`${DATA}${stamp(d).slice(0,6)}/sfav2_CONUS_${name}.tif`);if(a.status===404)return null;if(!a.ok)throw Error('NOAA '+a.status);
 return grid(Buffer.from(await a.arrayBuffer()))}
// a small TIFF reader: one band of 32-bit floats in LZW strips
export function grid(b){
 const T={};let p=b.readUInt32LE(4);const n=b.readUInt16LE(p);
 for(let i=0;i<n;i++){const o=p+2+i*12,type=b.readUInt16LE(o+2),c=b.readUInt32LE(o+4),z={1:1,3:2,4:4,12:8}[type];if(!z)continue;const at=z*c>4?b.readUInt32LE(o+8):o+8;T[b.readUInt16LE(o)]=Array.from({length:c},(_,k)=>type===1?b[at+k]:type===3?b.readUInt16LE(at+k*2):type===4?b.readUInt32LE(at+k*4):b.readDoubleLE(at+k*8))}
 const w=T[256][0],h=T[257][0];if(b.readUInt16LE(0)!==0x4949||T[258][0]!==32||T[259][0]!==5||(T[317]?.[0]??1)!==1)throw Error('NOAA changed its file format');
 const out=Buffer.concat(T[273].map((s,i)=>lzw(b.subarray(s,s+T[279][i])).subarray(0,w*4*T[278][0])));if(out.length!==w*h*4)throw Error('NOAA file is cut short');
 return{w,h,step:T[33550][0],west:T[33922][3],north:T[33922][4],v:(x,y)=>out.readFloatLE((y*w+x)*4)}}
function lzw(s){
 let bits=9,buf=0,have=0,prev=null,t;const out=[],fresh=()=>{t=Array.from({length:258},(_,i)=>i<256?Buffer.from([i]):null);bits=9;prev=null};fresh();
 for(const x of s){buf=(buf<<8|x)&0xffffff;have+=8;if(have<bits)continue;have-=bits;const c=buf>>>have&(1<<bits)-1;
  if(c===257)break;if(c===256){fresh();continue}
  const e=c<t.length?t[c]:Buffer.concat([prev,prev.subarray(0,1)]);out.push(e);if(prev)t.push(Buffer.concat([prev,e.subarray(0,1)]));prev=e;if(t.length>=(1<<bits)-1&&bits<12)bits++}
 return Buffer.concat(out)}
// A small hill takes its own square only: it would borrow the snow of the high peaks beside its town.
const small=r=>r.rank>200&&r.vert<1000;
export const pick=(g,r)=>{const x=Math.floor((r.lon-g.west)/g.step),y=Math.floor((g.north-r.lat)/g.step);if(x<1||y<1||x>g.w-2||y>g.h-2)return null;let m=0;const n=small(r)?0:1;for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++)m=Math.max(m,g.v(x+i,y+j));return m};
export async function noaa(resorts){
 const now=new Date(),t=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate(),now.getUTCHours()>=12?12:0));
 // the maps come out at midnight and noon UTC, some hours late; the season map only at noon
 const first=async(f,from,step,max)=>{for(let i=0;i<max;i++){const d=back(from,i*step),g=await f(d);if(g)return[g,d]}throw Error('No NOAA map found')};
 const [day,when]=await first(d=>read('24h_'+stamp(d),d),t,12,6),noon=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate(),12));
 const y=now.getUTCMonth()>8?now.getUTCFullYear():now.getUTCFullYear()-1,whole=d=>read(`${y}093012_to_${stamp(d)}`,d);
 const [pair]=await first(d=>read('48h_'+stamp(d),d),when,12,4),[three]=await first(d=>read('72h_'+stamp(d),d),when,12,4),[season,sw]=await first(whole,noon,24,5);
 const [before]=sw-Date.UTC(y,9,8)>0?await first(whole,back(sw,168),24,2):[null];
 // the season map can be older than the 24 hour map, so add the six hour maps that came after it
 const later=(await Promise.all(Array.from({length:Math.max(0,Math.round((when-sw)/216e5))},(_,i)=>back(sw,-6*(i+1))).map(d=>read('6h_'+stamp(d),d)))).filter(Boolean);
 const total={...season,v:(x,y)=>later.reduce((n,g)=>n+Math.max(0,g.v(x,y)),season.v(x,y))};
 const at={};for(const r of resorts){const s=pick(total,r);if(s!=null)at[r.id]={h24:pick(day,r),h48:pick(pair,r),h72:pick(three,r),season:s,d7:before?weekly(season,before,r):s}}
 return{at,time:when.toISOString()}}
const weekly=(a,b,r)=>pick({...a,v:(x,y)=>Math.max(0,a.v(x,y)-b.v(x,y))},r);
