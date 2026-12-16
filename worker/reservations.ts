type DB = D1Database;
type Settings={weekday:number,weekend:number,cleaning:number,minimum:number,city_tax:number,live_enabled:number,terms_hu:string,terms_en:string,privacy_hu:string,privacy_en:string};
const demoSettings:Settings={weekday:48000,weekend:58000,cleaning:0,minimum:2,city_tax:0,live_enabled:0,terms_hu:'',terms_en:'',privacy_hu:'',privacy_en:''};
const moneyLimit=10000000;
const fmt=(d:Date)=>d.toISOString().slice(0,10);
const toDate=(s:string)=>new Date(s+'T12:00:00Z');
const isDate=(s:unknown):s is string=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(toDate(s).getTime())&&fmt(toDate(s))===s;
export const nowDay=()=>{const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Budapest',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());return ['year','month','day'].map(k=>p.find(x=>x.type===k)?.value).join('-')};
const addDays=(str:string,n:number)=>{const d=toDate(str);d.setUTCDate(d.getUTCDate()+n);return fmt(d)};
export function dateRange(start:string,end:string){const count=Math.round((toDate(end).getTime()-toDate(start).getTime())/86400000);return Array.from({length:Math.max(0,count)},(_,i)=>addDays(start,i));}
const validInt=(v:unknown,lo:number,hi:number)=>Number.isInteger(v)&&Number(v)>=lo&&Number(v)<=hi;
const modeOf=(s:Settings)=>s.live_enabled?'live':'demo';
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
class APIError extends Error {status:number;code:string;constructor(status:number,code:string){super(code);this.status=status;this.code=code;}}
const fail=(status:number,code:string):never=>{throw new APIError(status,code)};
const clean=(s:unknown,max:number)=>typeof s==='string'?s.trim().slice(0,max):'';
const adminAuth=(request:Request,env:Cloudflare.Env,dev:boolean)=>{
 if(dev)return true; // only applies to internal managed preview build, never production Worker.
 const email=request.headers.get('oai-authenticated-user-email')?.toLowerCase().trim();
 const allowed=(env.ADMIN_EMAILS||'').toLowerCase().split(',').map(v=>v.trim()).filter(Boolean);
 return !!email&&!!request.headers.get('oai-authenticated-user-id')&&allowed.includes(email);
};
export const isAdmin=adminAuth;
async function settings(db:DB){return (await db.prepare('SELECT * FROM property_settings WHERE id=1').first<Settings>())||{...demoSettings}}
function publicSettings(s:Settings){return {mode:modeOf(s),minimum:s.minimum,weekday:s.weekday,weekend:s.weekend,cleaning:s.cleaning,cityTax:s.city_tax,termsHu:s.terms_hu,termsEn:s.terms_en,privacyHu:s.privacy_hu,privacyEn:s.privacy_en}}
function parseRange(a:unknown,b:unknown,maxDays:number,pastAllowed=false){
 if(!isDate(a)||!isDate(b))fail(400,'invalid_dates');
 const start=a as string,end=b as string;
 if(end<=start||(!pastAllowed&&start<nowDay())||start>addDays(nowDay(),548)||end>addDays(nowDay(),549))fail(400,'invalid_dates');
 const days=dateRange(start,end);if(!days.length||days.length>maxDays)fail(400,'invalid_dates');return {start,end,days}
}
function rateFor(s:Settings,day:string,overrides:Map<string,number>){
 const dow=toDate(day).getUTCDay();return overrides.get(day)??((dow===5||dow===6)?s.weekend:s.weekday);
}
async function getDates(db:DB,s:Settings,start:string,end:string){
 const m=modeOf(s);
 const [inventory,rates]=await Promise.all([
 db.prepare('SELECT day,kind FROM inventory WHERE mode=? AND day>=? AND day<?').bind(m,start,end).all<{day:string,kind:string}>(),
 db.prepare('SELECT day,price FROM rate_overrides WHERE mode=? AND day>=? AND day<?').bind(m,start,end).all<{day:string,price:number}>()
 ]);
 return {busy:new Set(inventory.results.map(x=>x.day)),overrides:new Map(rates.results.map(x=>[x.day,x.price]))}
}
async function quote(db:DB,s:Settings,a:unknown,b:unknown,guests:unknown){
 const range=parseRange(a,b,30);
 if(!validInt(guests,1,6))fail(400,'invalid_guests');
 if(range.days.length<s.minimum)fail(400,'minimum_nights');
 const {busy,overrides}=await getDates(db,s,range.start,range.end);
 if(range.days.some(d=>busy.has(d)))fail(409,'unavailable');
 const nights=range.days.map(day=>({day,price:rateFor(s,day,overrides)}));
 const subtotal=nights.reduce((sum,n)=>sum+n.price,0);
 const cleaning=s.cleaning, cityTax=s.city_tax*Number(guests)*nights.length;
 // City tax applied as a per-person/night amount only after owner configures it.
 return {arrival:range.start,departure:range.end,guests:Number(guests),nights:nights.length,nightly:nights,subtotal,cleaning,cityTax,total:subtotal+cleaning+cityTax,mode:modeOf(s)};
}
async function body(request:Request){
 const origin=request.headers.get('Origin');
 // Browsers must submit same-origin JSON; reject foreign sites and non-JSON form posts.
 if(origin&&origin!==new URL(request.url).origin)fail(403,'forbidden');
 if(!request.headers.get('Content-Type')?.includes('application/json'))fail(415,'invalid_request');
 const raw=await request.text();if(raw.length>18000)fail(413,'invalid_request');
 try{const b=JSON.parse(raw);if(!b||typeof b!=='object'||Array.isArray(b))fail(400,'invalid_request');return b}catch{fail(400,'invalid_request')}
}
function ref(){return 'TP-'+crypto.randomUUID().replace(/-/g,'').slice(0,12).toUpperCase();}
export async function reservationsAPI(request:Request,env:Cloudflare.Env,dev:boolean):Promise<Response>{
 try{
 const db=env.DB;if(!db)fail(503,'database_unavailable');
 const d=db as DB; const u=new URL(request.url); const route=u.pathname;const method=request.method;
 const admin=route.startsWith('/api/admin/');
 if(admin&&!adminAuth(request,env,dev))return json({error:'unauthorized'},401);
 const s=await settings(d);const m=modeOf(s);
 if(route==='/api/booking/calendar'&&method==='GET'){
 const start=u.searchParams.get('start');const end=u.searchParams.get('end');const range=parseRange(start,end,62,true);
 const {busy,overrides}=await getDates(d,s,range.start,range.end);
 return json({settings:publicSettings(s),today:nowDay(),days:range.days.map(day=>({date:day,available:day>=nowDay()&&!busy.has(day),price:rateFor(s,day,overrides)}))});
 }
 if(route==='/api/booking/quote'&&method==='POST'){
 const b=await body(request);return json(await quote(d,s,b.arrival,b.departure,b.guests));
 }
 if(route==='/api/booking/reserve'&&method==='POST'){
 const b=await body(request);
 if(b.mode!==m)fail(409,'mode_changed');
 if(b.accept!==true)fail(400,'accept_required');
 const name=clean(b.name,100), email=clean(b.email,200),phone=clean(b.phone,40),notes=clean(b.notes,500);
 if(!name||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))fail(400,'invalid_contact');
 const q=await quote(d,s,b.arrival,b.departure,b.guests);
 if(q.total!==b.expectedTotal)fail(409,'price_changed');
 const reference=ref(),created=new Date().toISOString();
 try {
 const result=await d.batch([
 d.prepare('INSERT INTO bookings(reference,mode,arrival,departure,guests,name,email,phone,notes,nights,total,state,created) VALUES (?,?,?,?,?,?,?,?,?,?,?,\'confirmed\',?)').bind(reference,m,q.arrival,q.departure,q.guests,name,email,phone,notes,q.nights,q.total,created),
 ...dateRange(q.arrival,q.departure).map(day=>d.prepare('INSERT INTO inventory(mode,day,kind,reference) VALUES (?,?,\'booking\',?)').bind(m,day,reference))
 ]);
 if(result.some(r=>!r.success))fail(409,'unavailable');
 }catch(e){if(e instanceof APIError)throw e;const msg=String(e);if(/unique|constraint/i.test(msg))fail(409,'unavailable');throw e}
 return json({reference,mode:m,arrival:q.arrival,departure:q.departure,nights:q.nights,guests:q.guests,total:q.total},201);
 }
 if(route==='/api/admin/data'&&method==='GET'){
 const rows=await d.prepare('SELECT * FROM bookings ORDER BY created DESC LIMIT 300').all();
 const blocks=await d.prepare('SELECT day,reference,mode FROM inventory WHERE kind=\'block\' AND day>=? ORDER BY day LIMIT 730').bind(nowDay()).all();
 const rates=await d.prepare('SELECT * FROM rate_overrides WHERE day>=? ORDER BY day LIMIT 730').bind(nowDay()).all();
 return json({settings:s,bookings:rows.results,blocks:blocks.results,rates:rates.results,today:nowDay()});
 }
 if(route==='/api/admin/settings'&&method==='POST'){
 const b=await body(request);
 for(const k of ['weekday','weekend'])if(!validInt(b[k],1000,moneyLimit))fail(400,'invalid_rate');
 for(const k of ['cleaning','city_tax'])if(!validInt(b[k],0,moneyLimit))fail(400,'invalid_rate');
 if(!validInt(b.minimum,1,30))fail(400,'invalid_minimum');
 const termsHu=clean(b.terms_hu,3000),termsEn=clean(b.terms_en,3000),privacyHu=clean(b.privacy_hu,3000),privacyEn=clean(b.privacy_en,3000);
 const live=b.live_enabled===1?1:0;
 // The owner explicitly confirms rates and both language versions of legally required text before live activation.
 if(live&&(!termsHu||!termsEn||!privacyHu||!privacyEn||b.confirmLive!==true))fail(400,'live_requirements');
 await d.prepare('INSERT INTO property_settings(id,weekday,weekend,cleaning,minimum,city_tax,live_enabled,terms_hu,terms_en,privacy_hu,privacy_en) VALUES (1,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET weekday=excluded.weekday,weekend=excluded.weekend,cleaning=excluded.cleaning,minimum=excluded.minimum,city_tax=excluded.city_tax,live_enabled=excluded.live_enabled,terms_hu=excluded.terms_hu,terms_en=excluded.terms_en,privacy_hu=excluded.privacy_hu,privacy_en=excluded.privacy_en').bind(b.weekday,b.weekend,b.cleaning,b.minimum,b.city_tax,live,termsHu,termsEn,privacyHu,privacyEn).run();
 return json({ok:true,mode:live?'live':'demo'});
 }
 if(route==='/api/admin/cancel'&&method==='POST'){
 const b=await body(request),reference=clean(b.reference,30);
 const booking=await d.prepare('SELECT mode,state FROM bookings WHERE reference=?').bind(reference).first<{mode:string,state:string}>();
 if(!booking||booking.state!=='confirmed')fail(404,'not_found');
 await d.batch([d.prepare('UPDATE bookings SET state=\'cancelled\' WHERE reference=? AND state=\'confirmed\'').bind(reference),d.prepare('DELETE FROM inventory WHERE kind=\'booking\' AND reference=?').bind(reference)]);
 return json({ok:true});
 }
 if(route==='/api/admin/block'&&method==='POST'){
 const b=await body(request),range=parseRange(b.start,b.end,62);
 const selectedMode=b.mode==='live'?'live':'demo';
 try{
 await d.batch(range.days.map(day=>d.prepare('INSERT INTO inventory(mode,day,kind,reference) VALUES (?,?,\'block\',?)').bind(selectedMode,day,clean(b.reason,80)||'Manual block')));
 }catch(e){if(/unique|constraint/i.test(String(e)))fail(409,'unavailable');throw e}
 return json({ok:true});
 }
 if(route==='/api/admin/unblock'&&method==='POST'){
 const b=await body(request),range=parseRange(b.start,b.end,62,true);const a=b.mode==='live'?'live':'demo';
 await d.prepare('DELETE FROM inventory WHERE mode=? AND kind=\'block\' AND day>=? AND day<?').bind(a,range.start,range.end).run();return json({ok:true});
 }
 if(route==='/api/admin/rate'&&method==='POST'){
 const b=await body(request),range=parseRange(b.start,b.end,62);const a=b.mode==='live'?'live':'demo';
 if(b.price===null){await d.prepare('DELETE FROM rate_overrides WHERE mode=? AND day>=? AND day<?').bind(a,range.start,range.end).run();}
 else {if(!validInt(b.price,1000,moneyLimit))fail(400,'invalid_rate');await d.batch(range.days.map(day=>d.prepare('INSERT INTO rate_overrides(mode,day,price) VALUES (?,?,?) ON CONFLICT(mode,day) DO UPDATE SET price=excluded.price').bind(a,day,b.price)))}
 return json({ok:true});
 }
 return json({error:'not_found'},404)
 }catch(e){if(e instanceof APIError)return json({error:e.code},e.status);console.error('Booking API failure',e instanceof Error?e.message:'unknown');return json({error:'server_error'},500)}
}
