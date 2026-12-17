// Dedicated opt-in Telegram channel. Token stays solely in the runtime secret.
type DB = D1Database;
type Connection = {id:number; chat_id:string|null; token_hash:string|null; pair_hash:string|null; pair_token_hash:string|null; pair_expires:number|null; username:string|null; last_status:string|null; last_sent:string|null};
const tokenOf=(env:Cloudflare.Env)=>env.TELEGRAM_BOT_API?.trim()||'';
const validToken=(token:string)=>/^\d+:[A-Za-z0-9_-]{20,}$/.test(token);
const digest=async(s:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))).map(n=>n.toString(16).padStart(2,'0')).join('');
// Return only fixed diagnostic categories, never exception text or a URL containing a token.
function networkCategory(error:unknown){
 const msg=error instanceof Error?error.name+' '+error.message:'';
 if(/timeout|abort/i.test(msg))return 'timeout';
 if(/block|denied|not allowed|restrict|forbidden|egress|disallowed|prohibit/i.test(msg))return 'network_blocked';
 if(/dns|resolve|enotfound/i.test(msg))return 'dns_error';
 if(/tls|certificate|ssl/i.test(msg))return 'tls_error';
 if(/redirect/i.test(msg))return 'unexpected_redirect';
 if(/connection|connect|fetch|network|socket/i.test(msg))return 'network_error';
 return 'request_error';
}
async function publicProbe(){
 try{
  const response=await fetch('https://api.telegram.org/',{method:'GET',signal:AbortSignal.timeout(6000),redirect:'manual'});
  return 'http_'+response.status;
 }catch(error){return networkCategory(error)}
}
async function telegram(env:Cloudflare.Env,method:string,params:Record<string,unknown>={}){
 const token=tokenOf(env);
 if(!token)return {ok:false,status:'not_configured'};
 if(!validToken(token))return {ok:false,status:'invalid_token'};
 try{
  // getMe is read-only and supports GET. Never follow a redirect carrying a bot token.
  const options:RequestInit=method==='getMe'?{method:'GET',signal:AbortSignal.timeout(8000),redirect:'manual'}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(params),signal:AbortSignal.timeout(8000),redirect:'manual'};
  const response=await fetch('https://api.telegram.org/bot'+token+'/'+method,options);
  if(response.status===401||response.status===404)return {ok:false,status:'invalid_token'};
  if(response.status===409)return {ok:false,status:'webhook_conflict'};
  if(response.status===429)return {ok:false,status:'rate_limited'};
  if(response.status>=300&&response.status<400)return {ok:false,status:'unexpected_redirect'};
  if(!response.ok){console.warn('Telegram HTTP',method,response.status);return {ok:false,status:response.status===403?'api_forbidden':'api_error',httpStatus:response.status}}
  let payload:any;
  try{payload=await response.json()}catch{return {ok:false,status:'invalid_response'}}
  return payload.ok===true?{ok:true,status:'verified',result:payload.result}:{ok:false,status:'api_error'};
 }catch(error){
  const status=networkCategory(error);
  const probe=method==='getMe'?await publicProbe():undefined;
  // Both values are restricted enums/status codes; never log the original exception.
  console.warn('Telegram transport diagnostic',method,status,probe||'not_checked');
  return {ok:false,status,probe};
 }
}
const row=(db:DB)=>db.prepare('SELECT * FROM telegram_connection WHERE id=1').first<Connection>();
async function connection(db:DB,env:Cloudflare.Env){
 const c=await row(db);const token=tokenOf(env);
 return {c,connected:!!(c?.chat_id&&validToken(token)&&c.token_hash===await digest(token))};
}
export async function telegramStatus(db:DB,env:Cloudflare.Env){
 const {c,connected}=await connection(db,env);
 return {configured:!!tokenOf(env),connected,username:connected?c?.username:null,pairPending:!!(c?.pair_hash&&c.pair_expires&&c.pair_expires>Date.now()),lastStatus:c?.last_status||null,lastSent:c?.last_sent||null};
}
async function check(env:Cloudflare.Env){
 const r=await telegram(env,'getMe');
 if(!r.ok)return {ok:false,status:r.status,probe:r.probe,httpStatus:r.httpStatus};
 const username=r.result?.username;
 if(r.result?.is_bot!==true||typeof username!=='string'||!/^\w{5,32}$/.test(username))return {ok:false,status:'api_error'};
 return {ok:true,status:'verified',username};
}
async function rate(db:DB,key:string,seconds:number){
 const now=Date.now(),bucket='telegram:'+key+':'+Math.floor(now/(seconds*1000));
 const c=await db.prepare('INSERT INTO booking_limits(key,count,expires) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1 RETURNING count').bind(bucket,new Date(now+120000).toISOString()).first<{count:number}>();
 await db.prepare('DELETE FROM booking_limits WHERE expires<?').bind(new Date(now).toISOString()).run();
 return c?.count===1;
}
async function send(db:DB,env:Cloudflare.Env,text:string){
 const {c,connected}=await connection(db,env);
 if(!connected||!c?.chat_id)return {ok:false,status:'not_connected'};
 const r=await telegram(env,'sendMessage',{chat_id:c.chat_id,text,link_preview_options:{is_disabled:true}});
 const status=r.ok?'sent':r.status;
 await db.prepare('UPDATE telegram_connection SET last_status=?,last_sent=CASE WHEN ? THEN ? ELSE last_sent END WHERE id=1 AND token_hash=? AND chat_id=?').bind(status,r.ok?1:0,new Date().toISOString(),c.token_hash,c.chat_id).run();
 return {ok:r.ok,status};
}
export async function telegramAction(db:DB,env:Cloudflare.Env,action:string){
 if(action==='disconnect'){
  await db.prepare('DELETE FROM telegram_connection WHERE id=1').run();return {ok:true,status:'disconnected'};
 }
 if(action==='check')return check(env);
 if(action==='test'){
  if(!await rate(db,'test',20))return {ok:false,status:'rate_limited'};
  return send(db,env,'TESZT · Tópart Nyaraló\nA Telegram értesítések működnek. Ez nem valódi foglalás.\nhttps://topartnyaralo.hu/admin');
 }
 if(action==='pair'){
  if(!await rate(db,'pair',5))return {ok:false,status:'rate_limited'};
  const checked=await check(env);if(!checked.ok)return checked;
  const code=crypto.randomUUID().replaceAll('-',''),expires=Date.now()+600000;
  await db.prepare('INSERT INTO telegram_connection(id,pair_hash,pair_token_hash,pair_expires) VALUES(1,?,?,?) ON CONFLICT(id) DO UPDATE SET pair_hash=excluded.pair_hash,pair_token_hash=excluded.pair_token_hash,pair_expires=excluded.pair_expires').bind(await digest(code),await digest(tokenOf(env)),expires).run();
  return {...checked,status:'pair_pending',link:'https://t.me/'+checked.username+'?start='+code};
 }
 if(action==='confirm'){
  const c=await row(db),token=tokenOf(env);
  if(!c?.pair_hash||!c.pair_expires||c.pair_expires<=Date.now()||c.pair_token_hash!==await digest(token))return {ok:false,status:'pair_expired'};
  const checked=await check(env);if(!checked.ok)return checked;
  const update=await telegram(env,'getUpdates',{limit:100,timeout:0,allowed_updates:['message']});
  if(!update.ok)return {ok:false,status:update.status};
  let chatId:string|null=null;
  for(const u of Array.isArray(update.result)?update.result:[]){
   const msg=u?.message,match=typeof msg?.text==='string'&&/^\/start ([a-f0-9]{32})$/.exec(msg.text);
   if(msg?.chat?.type!=='private'||msg?.from?.is_bot!==false||!Number.isSafeInteger(msg?.chat?.id)||!match||msg.date*1000<c.pair_expires-600000-2000)continue;
   if(await digest(match[1])===c.pair_hash){chatId=String(msg.chat.id);break}
  }
  if(!chatId)return {ok:false,status:'pair_waiting'};
  const changed=await db.prepare('UPDATE telegram_connection SET chat_id=?,token_hash=pair_token_hash,username=?,pair_hash=NULL,pair_token_hash=NULL,pair_expires=NULL,last_status=NULL,last_sent=NULL WHERE id=1 AND pair_hash=? AND pair_token_hash=? AND pair_expires>?').bind(chatId,checked.username,c.pair_hash,c.pair_token_hash,Date.now()).run();
  return changed.meta.changes===1?{ok:true,status:'connected',username:checked.username}:{ok:false,status:'pair_expired'};
 }
 return {ok:false,status:'unknown_action'};
}
type Booking={reference:string;arrival:string;departure:string;guests:number;total:number;state:string};
// A booking is already committed before delivery. Failure never rolls back booking or email.
// No guest name, email, telephone or notes are transferred to Telegram.
export async function notifyTelegramBooking(db:DB,env:Cloudflare.Env,b:Booking){
 try{
  const {connected}=await connection(db,env);if(!connected)return;
  const inserted=await db.prepare('INSERT INTO telegram_booking_log(reference,status,updated) VALUES(?,?,?) ON CONFLICT(reference) DO NOTHING').bind(b.reference,'sending',new Date().toISOString()).run();
  if(!inserted.meta.changes)return;
  const total=new Intl.NumberFormat('hu-HU').format(b.total)+' Ft';
  const status=b.state==='pending'?'Új foglalási kérés':'Új foglalás';
  const result=await send(db,env,`Tópart Nyaraló · ${status}\nAzonosító: ${b.reference}\nÉrkezés: ${b.arrival}\nTávozás: ${b.departure}\nVendégek: ${b.guests} fő\nÖsszesen: ${total}\nhttps://topartnyaralo.hu/admin`);
  await db.prepare('UPDATE telegram_booking_log SET status=?,updated=? WHERE reference=?').bind(result.status,new Date().toISOString(),b.reference).run();
 }catch{/* Never expose credentials or interfere with confirmed bookings. */}
}
