import { telegramAction, telegramStatus, notifyTelegramBooking } from "./booking-telegram";
import { mailConfig, mailContent, notificationStatements, sendBookingNotifications, sendNotification, type MailEvent, type BookingMail } from "./booking-email";
type DB = D1Database;
type Settings={weekday:number,weekend:number,cleaning:number,minimum:number,city_tax:number,live_enabled:number,booking_flow:string,terms_hu:string,terms_en:string,privacy_hu:string,privacy_en:string};
const demoSettings:Settings={weekday:48000,weekend:58000,cleaning:0,minimum:2,city_tax:0,live_enabled:0,booking_flow:'instant',terms_hu:'',terms_en:'',privacy_hu:'',privacy_en:''};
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
function fail(status:number,code:string):never{throw new APIError(status,code)}
const clean=(s:unknown,max:number)=>typeof s==='string'?s.trim().slice(0,max):'';
const adminAuth=(request:Request,env:Cloudflare.Env,dev:boolean)=>{
 if(dev)return true; // only applies to internal managed preview build, never production Worker.
 const email=request.headers.get('oai-authenticated-user-email')?.toLowerCase().trim();
 const allowed=(env.ADMIN_EMAILS||'').toLowerCase().split(',').map(v=>v.trim()).filter(Boolean);
 return !!email&&!!request.headers.get('oai-authenticated-user-id')&&allowed.includes(email);
};
export const isAdmin=adminAuth;
async function settings(db:DB){return (await db.prepare('SELECT * FROM property_settings WHERE id=1').first<Settings>())||{...demoSettings}}
function publicSettings(s:Settings){return {mode:modeOf(s),flow:s.booking_flow,minimum:s.minimum,weekday:s.weekday,weekend:s.weekend,cleaning:s.cleaning,cityTax:s.city_tax,termsHu:s.live_enabled?s.terms_hu:"",termsEn:s.live_enabled?s.terms_en:"",privacyHu:s.live_enabled?s.privacy_hu:"",privacyEn:s.live_enabled?s.privacy_en:""}}
function parseRange(a:unknown,b:unknown,maxDays:number,pastAllowed=false){
 if(!isDate(a)||!isDate(b))fail(400,'invalid_dates');
 const start=a as string,end=b as string;
 if(end<=start||(!pastAllowed&&start<nowDay())||start>addDays(nowDay(),548)||end>addDays(nowDay(),549))fail(400,'invalid_dates');
 const count=Math.round((toDate(end).getTime()-toDate(start).getTime())/86400000);if(!count||count>maxDays)fail(400,'invalid_dates');const days=dateRange(start,end);return {start,end,days}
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
 return {policyHash:await hash(JSON.stringify([s.terms_hu,s.terms_en,s.privacy_hu,s.privacy_en])),arrival:range.start,departure:range.end,guests:Number(guests),nights:nights.length,nightly:nights,subtotal,cleaning,cityTax,total:subtotal+cleaning+cityTax,mode:modeOf(s),flow:s.booking_flow};
}
async function body(request:Request){
 const origin=request.headers.get('Origin');
 // Browsers must submit same-origin JSON; reject foreign sites and non-JSON form posts.
 if(origin&&origin!==new URL(request.url).origin)fail(403,'forbidden');
 if(!request.headers.get('Content-Type')?.includes('application/json'))fail(415,'invalid_request');
 if(Number(request.headers.get('Content-Length')||0)>18000)fail(413,'invalid_request');
 const raw=await request.text();if(raw.length>18000)fail(413,'invalid_request');
 try{const b=JSON.parse(raw);if(!b||typeof b!=='object'||Array.isArray(b))fail(400,'invalid_request');return b}catch{fail(400,'invalid_request')}
}
function ref(){return 'TP-'+crypto.randomUUID().replace(/-/g,'').slice(0,12).toUpperCase();}
type BookingRow={reference:string;mode:string;arrival:string;departure:string;guests:number;name:string;email:string;phone:string;notes:string;nights:number;total:number;state:string;language:string;source:string;quote_json:string|null;request_key:string|null};
async function testPassed(db:DB,env:Cloudflare.Env){const config=mailConfig(env);if(!config.configured)return false;return !!await db.prepare("SELECT id FROM booking_notifications WHERE event='test' AND audience='owner' AND state='accepted' AND json_extract(payload,'$.from')=? AND json_extract(payload,'$.to[0]')=? LIMIT 1").bind(`Tópart Nyaraló <${config.from}>`,config.owner).first()}
const emailValid=(s:string)=>/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(s);
const hash=async(s:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))).map(n=>n.toString(16).padStart(2,'0')).join('');
async function limit(db:DB,request:Request,email:string){
 const now=new Date(),hour=now.toISOString().slice(0,13),expires=new Date(now.getTime()+7200000).toISOString();
 const keys:[string,number][]=[['mail:'+await hash(email.toLowerCase()),3]];
 const ip=request.headers.get('CF-Connecting-IP');if(ip)keys.push(['ip:'+await hash(ip),8]);
 for(const [key,max] of keys){const count=await db.prepare('INSERT INTO booking_limits(key,count,expires) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1 RETURNING count').bind(hour+':'+key,expires).first<{count:number}>();if(!count||count.count>max)fail(429,'too_many_requests')}
 await db.prepare('DELETE FROM booking_limits WHERE expires<?').bind(now.toISOString()).run();
}
const eventFor=(state:string):MailEvent=>state==='pending'?'requested':state==='cancelled'?'cancelled':'confirmed';
function resultOf(b:BookingRow,emailStatus:string){let saved={};try{saved=b.quote_json?JSON.parse(b.quote_json):{}}catch{}delete (saved as any).policyText;return {...saved,reference:b.reference,mode:b.mode,arrival:b.arrival,departure:b.departure,nights:b.nights,guests:b.guests,total:b.total,state:b.state,emailStatus};}
async function existingRequest(db:DB,key:string,body:any,email:string){const row=await db.prepare('SELECT * FROM bookings WHERE request_key=?').bind(key).first<BookingRow>();if(!row)return null;if(row.email.toLowerCase()!==email.toLowerCase()||row.arrival!==body.arrival||row.departure!==body.departure||row.guests!==body.guests||row.total!==body.expectedTotal)fail(409,'request_conflict');const status=await db.prepare('SELECT state FROM booking_notifications WHERE reference=? AND event=? AND audience=\'guest\'').bind(row.reference,eventFor(row.state)).first<{state:string}>();return resultOf(row,status?.state||'not_requested')}
async function createBooking(db:DB,env:Cloudflare.Env,s:Settings,b:any,source:string,request?:Request,ctx?:ExecutionContext){
 const m=modeOf(s),name=clean(b.name,100),email=clean(b.email,200),phone=clean(b.phone,40),notes=clean(b.notes,500),lang=b.language==='en'?'en':'hu';
 if(!name||(source==='website'?!emailValid(email):!!email&&!emailValid(email)))fail(400,'invalid_contact');
 if(source==='website'&&(b.accept!==true||clean(b.website,200)))fail(400,'accept_required');
 const key=typeof b.requestKey==='string'&&/^[a-f0-9-]{36}$/i.test(b.requestKey)?b.requestKey:crypto.randomUUID();
 const prior=await existingRequest(db,key,b,email);if(prior)return prior;
 if(b.mode!==m)fail(409,'mode_changed');
 if(source==='website'&&b.flow&&b.flow!==s.booking_flow)fail(409,'mode_changed');
 const q=await quote(db,s,b.arrival,b.departure,b.guests);if(q.total!==b.expectedTotal)fail(409,'price_changed');
 if(request&&m==='live')await limit(db,request,email);
 const reference=ref(),created=new Date().toISOString(),state=source==='website'&&s.booking_flow==='request'?'pending':'confirmed',event=eventFor(state);
 const policy=source==='website'?await hash(JSON.stringify([s.terms_hu,s.terms_en,s.privacy_hu,s.privacy_en])):null;
 if(source==='website'&&((m==='live'&&b.policyHash!==policy)||(b.policyHash&&b.policyHash!==policy)))fail(409,'policies_changed');
 const notify=source==='website'||(b.notifyGuest===true&&emailValid(email));
 const storedQuote={...q,...(source==='website'&&m==='live'?{policyText:{terms:lang==='en'?s.terms_en:s.terms_hu,privacy:lang==='en'?s.privacy_en:s.privacy_hu}}:{})};
 try {
 const statements=[db.prepare('INSERT INTO bookings(reference,mode,arrival,departure,guests,name,email,phone,notes,nights,total,state,created,language,source,request_key,quote_json,policy_hash) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(reference,m,q.arrival,q.departure,q.guests,name,email,phone,notes,q.nights,q.total,state,created,lang,source,key,JSON.stringify(storedQuote),policy),
 ...(state==='confirmed'?dateRange(q.arrival,q.departure).map(day=>db.prepare("INSERT INTO inventory(mode,day,kind,reference) VALUES (?,?,\'booking\',?)").bind(m,day,reference)):[]),
 ...(notify?notificationStatements(db,reference,event,m,created):[])];
 const result=await db.batch(statements);if(result.some(r=>!r.success))fail(409,'unavailable');
 }catch(e){if(e instanceof APIError)throw e;const duplicate=await existingRequest(db,key,b,email);if(duplicate)return duplicate;if(/unique|constraint/i.test(String(e)))fail(409,'unavailable');throw e}
 if(m==='live'&&source==='website'){
  const delivery=notifyTelegramBooking(db,env,{reference,arrival:q.arrival,departure:q.departure,guests:q.guests,total:q.total,state});
  if(ctx)ctx.waitUntil(delivery);else await delivery;
 }
 const emailStatus=notify&&m==='live'?await sendBookingNotifications(db,env,reference,event):'not_requested';
 return {...q,reference,state,emailStatus};
}
export async function reservationsAPI(request:Request,env:Cloudflare.Env,dev:boolean,ctx?:ExecutionContext):Promise<Response>{
 try{
 const db=env.DB;if(!db)fail(503,'database_unavailable');
 const d=db as DB; const u=new URL(request.url); const route=u.pathname;const method=request.method;
 const admin=route.startsWith('/api/admin/');
 if(admin&&!adminAuth(request,env,dev))return json({error:'unauthorized'},401);
 const s=await settings(d);const m=modeOf(s);
 if(route==='/api/booking/calendar'&&method==='GET'){
 const start=u.searchParams.get('start');const end=u.searchParams.get('end');const range=parseRange(start,end,62,true);
 const {busy,overrides}=await getDates(d,s,range.start,range.end);
 return json({settings:{...publicSettings(s),policyHash:await hash(JSON.stringify([s.terms_hu,s.terms_en,s.privacy_hu,s.privacy_en]))},today:nowDay(),days:range.days.map(day=>({date:day,available:day>=nowDay()&&!busy.has(day),price:rateFor(s,day,overrides)}))});
 }
 if(route==='/api/booking/quote'&&method==='POST'){
 const b=await body(request);return json(await quote(d,s,b.arrival,b.departure,b.guests));
 }
 if(route==='/api/booking/reserve'&&method==='POST'){
 const b=await body(request);return json(await createBooking(d,env,s,b,'website',request,ctx),201);
 }
 if(route==='/api/admin/telegram'&&method==='POST'){
 const b=await body(request);if(!['check','pair','confirm','test','disconnect'].includes(b.action))fail(400,'invalid_request');
 return json(await telegramAction(d,env,b.action));
 }
 if(route==='/api/admin/manual-quote'&&method==='POST'){const b=await body(request);return json(await quote(d,{...s,live_enabled:b.mode==='live'?1:0},b.arrival,b.departure,b.guests));}
 if(route==='/api/admin/manual'&&method==='POST'){
 const b=await body(request);const selected=b.mode==='live'?'live':'demo';const source=['phone','facebook','other'].includes(b.source)?b.source:'other';return json(await createBooking(d,env,{...s,live_enabled:selected==='live'?1:0},b,source),201);
 }
 if(route==='/api/admin/data'&&method==='GET'){
 const rows=await d.prepare('SELECT reference,mode,arrival,departure,guests,name,email,phone,notes,nights,total,state,created,language,source FROM bookings ORDER BY (state=\'pending\') DESC,created DESC LIMIT 300').all();
 const blocks=await d.prepare('SELECT day,reference,mode FROM inventory WHERE kind=\'block\' AND day>=? ORDER BY day LIMIT 730').bind(nowDay()).all();
 const rates=await d.prepare('SELECT * FROM rate_overrides WHERE day>=? ORDER BY day LIMIT 730').bind(nowDay()).all();
 const notifications=await d.prepare('SELECT id,reference,event,audience,state,attempts,first_attempt,updated,provider_id,error FROM booking_notifications ORDER BY updated DESC LIMIT 1000').all();
 const test=await testPassed(d,env);const telegram=await telegramStatus(d,env);const telegramLog=await d.prepare("SELECT reference,status,updated FROM telegram_booking_log ORDER BY updated DESC LIMIT 300").all();
 return json({settings:s,bookings:rows.results,blocks:blocks.results,rates:rates.results,today:nowDay(),notifications:notifications.results,telegram,telegramLog:telegramLog.results,email:{...mailConfig(env),testPassed:!!test}});
 }
 if(route==='/api/admin/settings'&&method==='POST'){
 const b=await body(request);
 for(const k of ['weekday','weekend'])if(!validInt(b[k],1000,moneyLimit))fail(400,'invalid_rate');
 for(const k of ['cleaning','city_tax'])if(!validInt(b[k],0,moneyLimit))fail(400,'invalid_rate');
 if(!validInt(b.minimum,1,30))fail(400,'invalid_minimum');
 const termsHu=clean(b.terms_hu,3000),termsEn=clean(b.terms_en,3000),privacyHu=clean(b.privacy_hu,3000),privacyEn=clean(b.privacy_en,3000);
 const live=b.live_enabled===1?1:0,flow=b.booking_flow==='request'?'request':'instant';
 // The owner explicitly confirms rates and both language versions of legally required text before live activation.
 if(live&&(!termsHu||!termsEn||!privacyHu||!privacyEn||[termsHu,termsEn,privacyHu,privacyEn].some(v=>/\[\[|\]\]/.test(v))||b.confirmLive!==true))fail(400,'live_requirements');
 if(live&&!s.live_enabled&&!await testPassed(d,env))fail(400,'email_required');
 await d.prepare('INSERT INTO property_settings(id,weekday,weekend,cleaning,minimum,city_tax,live_enabled,terms_hu,terms_en,privacy_hu,privacy_en,booking_flow) VALUES (1,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET weekday=excluded.weekday,weekend=excluded.weekend,cleaning=excluded.cleaning,minimum=excluded.minimum,city_tax=excluded.city_tax,live_enabled=excluded.live_enabled,terms_hu=excluded.terms_hu,terms_en=excluded.terms_en,privacy_hu=excluded.privacy_hu,privacy_en=excluded.privacy_en,booking_flow=excluded.booking_flow').bind(b.weekday,b.weekend,b.cleaning,b.minimum,b.city_tax,live,termsHu,termsEn,privacyHu,privacyEn,flow).run();
 return json({ok:true,mode:live?'live':'demo'});
 }
 if(route==='/api/admin/confirm'&&method==='POST'){
 const b=await body(request),reference=clean(b.reference,30),booking=await d.prepare('SELECT * FROM bookings WHERE reference=?').bind(reference).first<BookingRow>();
 if(!booking||booking.state!=='pending')fail(404,'not_found');
 const stay=parseRange(booking.arrival,booking.departure,30),now=new Date().toISOString();
 try{const changes=await d.batch([
 ...stay.days.map(day=>d.prepare("INSERT INTO inventory(mode,day,kind,reference) SELECT ?,?,'booking',? WHERE EXISTS(SELECT 1 FROM bookings WHERE reference=? AND state='pending')").bind(booking.mode,day,reference,reference)),
 d.prepare("UPDATE bookings SET state='confirmed' WHERE reference=? AND state='pending'").bind(reference),
 d.prepare("UPDATE booking_notifications SET state='superseded',updated=? WHERE reference=? AND event='requested' AND state IN ('pending','failed')").bind(now,reference),
 ...notificationStatements(d,reference,'confirmed',booking.mode,now,'confirmed')]);
 if(!changes[stay.days.length].meta.changes)fail(409,'state_changed');
 }catch(e){if(e instanceof APIError)throw e;if(/unique|constraint/i.test(String(e)))fail(409,'unavailable');throw e}
 await sendBookingNotifications(d,env,reference,'confirmed');return json({ok:true});
 }
 if(route==='/api/admin/cancel'&&method==='POST'){
 const b=await body(request),reference=clean(b.reference,30),booking=await d.prepare('SELECT * FROM bookings WHERE reference=?').bind(reference).first<BookingRow>();
 if(!booking||!['confirmed','pending'].includes(booking.state))fail(404,'not_found');
 const notify=booking.source==='website'||!!await d.prepare("SELECT id FROM booking_notifications WHERE reference=? AND audience='guest' LIMIT 1").bind(reference).first();
 const now=new Date().toISOString();const result=await d.batch([d.prepare("UPDATE bookings SET state='cancelled' WHERE reference=? AND state IN ('confirmed','pending')").bind(reference),d.prepare("DELETE FROM inventory WHERE kind='booking' AND reference=? AND EXISTS(SELECT 1 FROM bookings WHERE reference=? AND state='cancelled')").bind(reference,reference),d.prepare("UPDATE booking_notifications SET state='superseded',updated=? WHERE reference=? AND event IN ('requested','confirmed') AND state IN ('pending','failed')").bind(now,reference),...(notify?notificationStatements(d,reference,'cancelled',booking.mode,now,'cancelled'):[])]);
 if(!result[0].meta.changes)fail(409,'state_changed');
 await sendBookingNotifications(d,env,reference,'cancelled');return json({ok:true});
 }
 if(route==='/api/admin/email-test'&&method==='POST'){
 const b=await body(request);if(!mailConfig(env).configured)fail(400,'email_required');
 const event=b.event,preview=event!==undefined;
 if(preview&&(!['requested','confirmed','cancelled'].includes(event)||typeof b.guestEmail!=='string'||b.guestEmail.length>200||!emailValid(b.guestEmail.trim())||!['hu','en'].includes(b.language)))fail(400,'invalid_contact');
 const recent=await d.prepare("SELECT id FROM booking_notifications WHERE event='test' AND updated>? LIMIT 1").bind(new Date(Date.now()-30000).toISOString()).first();if(recent)fail(429,'too_many_requests');
 // Limit test messages globally, including concurrent requests. No reservations or inventory writes.
 const bucket='owner-mail-test:'+Math.floor(Date.now()/30000),expires=new Date(Date.now()+120000).toISOString();
 const claim=await d.prepare('INSERT INTO booking_limits(key,count,expires) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1 RETURNING count').bind(bucket,expires).first<{count:number}>();
 if(!claim||claim.count>1)fail(429,'too_many_requests');
 await d.prepare('DELETE FROM booking_limits WHERE expires<?').bind(new Date().toISOString()).run();
 if(!preview){
 const reference='TEST-'+crypto.randomUUID(),id=reference+':test:owner';await d.batch(notificationStatements(d,reference,'test','live',new Date().toISOString()));const status=await sendNotification(d,env,id);return json({ok:status==='accepted',status});
 }
 const reference='TEST-'+event.toUpperCase()+'-'+crypto.randomUUID(),sample:BookingMail={reference:'TESZT-'+reference.slice(-8).toUpperCase(),arrival:addDays(nowDay(),14),departure:addDays(nowDay(),16),guests:2,nights:2,total:96000,name:b.language==='en'?'Sample Guest':'Teszt Vendég',email:b.guestEmail.trim(),phone:'',language:b.language,source:'website',mode:'demo',state:event==='requested'?'pending':event==='confirmed'?'confirmed':'cancelled'};
 const audiences=['guest','owner'] as const,now=new Date().toISOString();
 await d.batch(audiences.map(a=>d.prepare('INSERT INTO booking_notifications(id,reference,event,audience,updated,payload) VALUES (?,?,?,?,?,?)').bind(reference+':test:'+a,reference,'test',a,now,JSON.stringify(mailContent(event,a,sample,env,true)))));
 const results=await Promise.all(audiences.map(async audience=>({audience,status:await sendNotification(d,env,reference+':test:'+audience)})));
 return json({ok:results.every(r=>r.status==='accepted'),status:results.every(r=>r.status==='accepted')?'accepted':'failed',results,reference});
 }
 if(route==='/api/admin/email-retry'&&method==='POST'){
 const b=await body(request),id=clean(b.id,150);const row=await d.prepare('SELECT state FROM booking_notifications WHERE id=?').bind(id).first<{state:string}>();if(!row||!['failed','pending','sending'].includes(row.state))fail(409,'state_changed');const status=await sendNotification(d,env,id);return json({ok:status==='accepted',status});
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
