// In-memory SQLite test harness for the D1 surface. No production DB or email calls.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {buildSync} from 'esbuild';
const temp=mkdtempSync(join(tmpdir(),'topart-booking-'));
try{
 const bundle=join(temp,'test.mjs');buildSync({entryPoints:['worker/reservations.ts'],bundle:true,format:'esm',platform:'node',outfile:bundle});
 const {reservationsAPI,nowDay}=await import(pathToFileURL(bundle));
 const sql=new DatabaseSync(':memory:');for(const file of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync('drizzle/'+file,'utf8').replaceAll('--> statement-breakpoint',''));
 class Statement{constructor(q,args=[]){this.q=q;this.args=args}bind(...args){return new Statement(this.q,args)}async first(){return sql.prepare(this.q).get(...this.args)||null}async all(){return {results:sql.prepare(this.q).all(...this.args),success:true}}async run(){return {success:true,meta:{changes:Number(sql.prepare(this.q).run(...this.args).changes)}}}}
 const DB={prepare:q=>new Statement(q),async batch(statements){sql.exec('BEGIN');try{const results=[];for(const s of statements)results.push(await s.run());sql.exec('COMMIT');return results}catch(e){sql.exec('ROLLBACK');throw e}}};
 const env={DB,ADMIN_EMAILS:'owner@example.test',BOOKING_FROM_EMAIL:'booking@mail.topartnyaralo.hu',BOOKING_OWNER_EMAIL:'info@topartnyaralo.hu'};
 const fakeCalls=[];let failure=false;const oldFetch=globalThis.fetch; globalThis.fetch=async (url,options)=>{assert.equal(url,'https://api.resend.com/emails');assert.equal(options.headers.Authorization,'Bearer test-only');const msg=JSON.parse(options.body);fakeCalls.push({id:options.headers['Idempotency-Key'],msg});if(failure)return Response.json({message:'fake'}, {status:503});return Response.json({id:'fake-'+options.headers['Idempotency-Key']})};
 const call=async (path,body,admin=false)=>{const headers=body?{'Content-Type':'application/json','Origin':'https://example.test'}:{};if(admin)Object.assign(headers,{'oai-authenticated-user-email':'owner@example.test','oai-authenticated-user-id':'test-owner'});const r=await reservationsAPI(new Request('https://example.test/api/'+path,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined}),env,false);return {httpStatus:r.status,...await r.json()}};
 const add=(n)=>{const d=new Date(nowDay()+'T12:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
 const booking=async (start,end,mode='demo',name='Test <Guest>',email='guest@example.test')=>{const q=await call('booking/quote',{arrival:add(start),departure:add(end),guests:2});assert.equal(q.httpStatus,200);return {...q,expectedTotal:q.total,mode,name,email,language:'en',accept:true,requestKey:crypto.randomUUID()}};
 // The data-only migration fills blanks; reruns preserve owner edits and never change live settings.
 const seed=readFileSync('drizzle/0003_booking_policy_drafts.sql','utf8');
 const seedDB=new DatabaseSync(':memory:');
 for(const file of readdirSync('drizzle').filter(f=>f.endsWith('.sql')&&!f.startsWith('0003_')).sort())seedDB.exec(readFileSync('drizzle/'+file,'utf8').replaceAll('--> statement-breakpoint',''));
 seedDB.prepare("INSERT INTO property_settings(id,weekday,weekend,cleaning,minimum,city_tax,live_enabled,booking_flow,terms_en) VALUES(1,48000,58000,0,2,0,0,'request','Owner text')").run();
 seedDB.exec(seed);const seeded=seedDB.prepare('SELECT * FROM property_settings WHERE id=1').get();
 assert.equal(seeded.terms_en,'Owner text');for(const key of ['terms_hu','privacy_hu','privacy_en'])assert.ok(seeded[key].includes('[[')&&seeded[key].length<=3000);
 assert.equal(seeded.live_enabled,0);assert.equal(seeded.booking_flow,'request');assert.equal(seeded.weekday,48000);
 seedDB.exec(seed);assert.deepEqual(seedDB.prepare('SELECT * FROM property_settings WHERE id=1').get(),seeded);
 seedDB.prepare("UPDATE property_settings SET live_enabled=1, privacy_en='' WHERE id=1").run();seedDB.exec(seed);assert.equal(seedDB.prepare('SELECT privacy_en FROM property_settings WHERE id=1').get().privacy_en,'');
 seedDB.close();
 assert.equal((await call('admin/data')).httpStatus,401);
 const a=await booking(2,5);const first=await call('booking/reserve',a);assert.equal(first.state,'confirmed');assert.equal(first.emailStatus,'not_requested');assert.equal((await call('booking/reserve',a)).reference,first.reference);assert.equal((await call('booking/quote',{arrival:a.arrival,departure:a.departure,guests:2})).httpStatus,409);assert.equal(fakeCalls.length,0);
 const settings={weekday:48000,weekend:58000,minimum:2,cleaning:0,city_tax:0,live_enabled:0,booking_flow:'request',terms_hu:'test',terms_en:'test',privacy_hu:'test',privacy_en:'test',confirmLive:true};
 assert.equal((await call('admin/settings',settings,true)).httpStatus,200);
 const b=await booking(6,9),c=await booking(6,9,'demo','Other','other@example.test');const req1=await call('booking/reserve',b),req2=await call('booking/reserve',c);assert.equal(req1.state,'pending');assert.equal(req2.state,'pending');assert.equal((await call('booking/quote',{arrival:b.arrival,departure:b.departure,guests:2})).httpStatus,200);assert.equal((await call('admin/confirm',{reference:req1.reference},true)).httpStatus,200);assert.equal((await call('admin/confirm',{reference:req2.reference},true)).httpStatus,409);assert.equal((await call('admin/cancel',{reference:req1.reference},true)).httpStatus,200);assert.equal((await call('admin/confirm',{reference:req2.reference},true)).httpStatus,200);assert.equal(fakeCalls.length,0);
 const manual=await call('admin/manual-quote',{mode:'demo',arrival:add(12),departure:add(14),guests:2},true);const manualResult=await call('admin/manual',{...manual,mode:'demo',source:'phone',name:'Phone Guest',email:'',notifyGuest:false,expectedTotal:manual.total,requestKey:crypto.randomUUID()},true);assert.equal(manualResult.state,'confirmed');
 assert.equal((await call('admin/settings',{...settings,live_enabled:1,terms_hu:'[[DRAFT]]'},true)).error,'live_requirements');assert.equal((await call('admin/settings',{...settings,live_enabled:1},true)).error,'email_required');env.RESEND_API_KEY='test-only';assert.equal((await call('admin/settings',{...settings,live_enabled:1},true)).error,'email_required');assert.equal((await call('admin/email-test',{},true)).httpStatus,200);assert.equal(fakeCalls[0].msg.to[0],'info@topartnyaralo.hu');assert.equal((await call('admin/settings',{...settings,live_enabled:1},true)).httpStatus,200);
 let d=await booking(2,5,'live'),live=await call('booking/reserve',d);assert.equal(live.state,'pending');assert.equal(live.emailStatus,'accepted');assert.equal(fakeCalls.length,3);assert.ok(fakeCalls.find(x=>x.msg.to[0]==='guest@example.test').msg.html.includes('Test &lt;Guest&gt;'));assert.ok(fakeCalls.find(x=>x.msg.to[0]==='guest@example.test').msg.text.includes('Sziklási Szonja'));assert.ok(fakeCalls.find(x=>x.msg.to[0]==='guest@example.test').msg.html.includes('Booking terms'));assert.ok(fakeCalls.find(x=>x.msg.to[0]==='guest@example.test').msg.html.includes('/email/topart-logo.png'));assert.equal((await call('booking/reserve',d)).reference,live.reference);assert.equal(fakeCalls.length,3);
 failure=true;assert.equal((await call('admin/confirm',{reference:live.reference},true)).httpStatus,200);assert.equal((await call('booking/quote',{arrival:d.arrival,departure:d.departure,guests:2})).httpStatus,409);const panel=await call('admin/data',undefined,true);const failed=panel.notifications.filter(x=>x.reference===live.reference&&x.event==='confirmed');assert.equal(failed.length,2);assert.ok(failed.every(n=>n.state==='failed'));assert.ok(!JSON.stringify(panel).includes('test-only'));
 failure=false;const before=fakeCalls.length;assert.equal((await call('admin/email-retry',{id:failed[0].id},true)).ok,true);assert.equal(fakeCalls.length,before+1);assert.equal(fakeCalls.at(-1).id,failed[0].id);assert.equal((await call('admin/email-retry',{id:failed[0].id},true)).httpStatus,409);
 assert.equal((await call('admin/cancel',{reference:live.reference},true)).httpStatus,200);assert.equal((await call('booking/quote',{arrival:d.arrival,departure:d.departure,guests:2})).httpStatus,200);
 assert.equal((await call('admin/settings',{...settings,live_enabled:1,booking_flow:'instant'},true)).httpStatus,200);const i=await booking(15,18,'live','Instant','instant@example.test'),j=await booking(15,18,'live','Second','second@example.test');let r1=await call('booking/reserve',i),r2=await call('booking/reserve',j);assert.equal(r1.state,'confirmed');assert.equal(r2.httpStatus,409);
 assert.equal((await call('booking/reserve',{...i,requestKey:crypto.randomUUID(),website:'bot'})).httpStatus,400);
 // Test the actual notification templates independently of live reservations.
 assert.equal((await call('admin/settings',{...settings,live_enabled:0},true)).httpStatus,200);
 const snapshot=()=>JSON.stringify([sql.prepare('SELECT * FROM bookings ORDER BY reference').all(),sql.prepare('SELECT * FROM inventory ORDER BY mode,day').all()]);
 const beforePreview=snapshot();
 assert.equal((await call('admin/email-test',{event:'requested',language:'en',guestEmail:'guest@example.test'})).httpStatus,401);
 assert.equal((await call('admin/email-test',{event:'invalid',language:'en',guestEmail:'guest@example.test'},true)).httpStatus,400);
 for(const [event,language,subject] of [['requested','en','Booking request received'],['confirmed','hu','Foglalás visszaigazolva'],['cancelled','en','Reservation cancelled']]){
  sql.prepare("UPDATE booking_notifications SET updated='2000-01-01' WHERE event='test'").run();
  sql.prepare("DELETE FROM booking_limits WHERE key LIKE 'owner-mail-test:%'").run();
  const start=fakeCalls.length;const p=await call('admin/email-test',{event,language,guestEmail:'preview@example.test'},true);
  assert.equal(p.ok,true);assert.equal(p.results.length,2);assert.ok(p.results.every(r=>r.status==='accepted'));
  assert.equal(fakeCalls.length,start+2);const sent=fakeCalls.slice(start);const guest=sent.find(x=>x.msg.to[0]==='preview@example.test');const owner=sent.find(x=>x.msg.to[0]==='info@topartnyaralo.hu');
  assert.ok(guest.msg.subject.includes(subject));assert.ok(guest.msg.subject.startsWith('[TESZT / TEST]'));assert.ok(owner.msg.subject.startsWith('[TESZT / TEST]'));assert.ok(guest.msg.html.includes('Sziklási Szonja'));assert.ok(guest.msg.html.includes('width="104" height="104"'));assert.ok(guest.msg.text.includes('Sziklási Szonja'));assert.equal(guest.msg.reply_to,'info@topartnyaralo.hu');assert.equal(owner.msg.reply_to,'info@topartnyaralo.hu');
  assert.equal((await call('admin/email-test',{event,language,guestEmail:'preview@example.test'},true)).httpStatus,429);
  assert.equal(snapshot(),beforePreview);
 }
 // Failed preview can be retried without changing real booking state.
 sql.prepare("UPDATE booking_notifications SET updated='2000-01-01' WHERE event='test'").run();sql.prepare("DELETE FROM booking_limits WHERE key LIKE 'owner-mail-test:%'").run();
 failure=true;const bad=await call('admin/email-test',{event:'confirmed',language:'en',guestEmail:'preview@example.test'},true);assert.equal(bad.ok,false);assert.ok(bad.results.every(r=>r.status==='failed'));failure=false;
 assert.equal((await call('admin/email-retry',{id:bad.reference+':test:guest'},true)).ok,true);assert.equal(snapshot(),beforePreview);
 // Dedicated Telegram bot: validated key, expiring private-chat pairing, explicit test,
 // demo isolation, one notification per live booking, redaction and failure isolation.
 const resendMock=globalThis.fetch;const telegramCalls=[];let updates=[],telegramFailure=false;
 env.TELEGRAM_BOT_API='1234567890:fake-test-token-do-not-use-123456';
 globalThis.fetch=async(url,options)=>{
  if(!url.startsWith('https://api.telegram.org/'))return resendMock(url,options);
  assert.ok(url.startsWith('https://api.telegram.org/bot'+env.TELEGRAM_BOT_API+'/'));
  const method=url.split('/').at(-1),params=options.body?JSON.parse(options.body):{};telegramCalls.push({method,params});
  if(telegramFailure)return Response.json({ok:false},{status:503});
  return Response.json({ok:true,result:method==='getMe'?{is_bot:true,username:'TopartTestBot'}:method==='getUpdates'?updates:{message_id:1}});
 };
 assert.equal((await call('admin/telegram',{action:'check'})).httpStatus,401);
 assert.equal((await call('admin/telegram',{action:'check'},true)).username,'TopartTestBot');
 const previousTelegramMock=globalThis.fetch;
 globalThis.fetch=async(url,options)=>{
  if(url==='https://api.telegram.org/'){assert.equal(options.redirect,'manual');return new Response(null,{status:302})}
  assert.equal(options.method,'GET');assert.equal(options.redirect,'manual');
  throw new Error('Connection blocked by policy '+env.TELEGRAM_BOT_API);
 };
 const diag=await call('admin/telegram',{action:'check'},true);assert.equal(diag.status,'network_blocked');assert.equal(diag.probe,'http_302');assert.ok(!JSON.stringify(diag).includes(env.TELEGRAM_BOT_API));
 globalThis.fetch=previousTelegramMock;

 assert.equal((await call('admin/telegram',{action:'test'},true)).status,'not_connected');
 sql.prepare("DELETE FROM booking_limits WHERE key LIKE 'telegram:test:%'").run();
 const pair=await call('admin/telegram',{action:'pair'},true);
 assert.ok(pair.link.startsWith('https://t.me/TopartTestBot?start='));
 const pairCode=new URL(pair.link).searchParams.get('start');
 assert.ok(!JSON.stringify(await call('admin/data',undefined,true)).includes(pairCode));
 assert.equal((await call('admin/telegram',{action:'confirm'},true)).status,'pair_waiting');
 updates=[{message:{text:'/start '+pairCode,date:Math.floor(Date.now()/1000),chat:{type:'group',id:1234},from:{is_bot:false}}}];
 assert.equal((await call('admin/telegram',{action:'confirm'},true)).status,'pair_waiting');
 updates[0].message.chat.type='private';
 assert.equal((await call('admin/telegram',{action:'confirm'},true)).status,'connected');
 assert.equal((await call('admin/telegram',{action:'confirm'},true)).status,'pair_expired');
 const state=await call('admin/data',undefined,true);
 assert.equal(state.telegram.connected,true);assert.ok(!JSON.stringify(state).includes(env.TELEGRAM_BOT_API));assert.ok(!Object.hasOwn(state.telegram,'chat_id'));
 assert.equal((await call('admin/telegram',{action:'test'},true)).status,'sent');
 let sent=telegramCalls.filter(c=>c.method==='sendMessage');assert.equal(sent.length,1);assert.ok(sent[0].params.text.includes('TESZT'));
 const demoTelegram=await booking(30,33,'demo');assert.equal((await call('booking/reserve',demoTelegram)).httpStatus,201);assert.equal(telegramCalls.filter(c=>c.method==='sendMessage').length,1);
 assert.equal((await call('admin/settings',{...settings,live_enabled:1},true)).httpStatus,200);
 const liveTelegram=await booking(35,38,'live','Private Name','private@example.test');
 const bookedTelegram=await call('booking/reserve',liveTelegram);assert.equal(bookedTelegram.httpStatus,201);
 const sentBooking=telegramCalls.filter(c=>c.method==='sendMessage').at(-1);assert.ok(sentBooking.params.text.includes(bookedTelegram.reference));assert.ok(!sentBooking.params.text.includes('Private Name'));assert.ok(!sentBooking.params.text.includes('private@example.test'));
 assert.equal((await call('booking/reserve',liveTelegram)).reference,bookedTelegram.reference);assert.equal(telegramCalls.filter(c=>c.method==='sendMessage').length,2);
 telegramFailure=true;const failedTelegram=await booking(40,43,'live','Other','other2@example.test');const failedResult=await call('booking/reserve',failedTelegram);assert.equal(failedResult.httpStatus,201);assert.equal(failedResult.emailStatus,'accepted');assert.equal((await call('admin/data',undefined,true)).telegramLog.find(x=>x.reference===failedResult.reference).status,'api_error');
 telegramFailure=false;
 assert.equal((await call('admin/telegram',{action:'disconnect'},true)).status,'disconnected');assert.equal((await call('admin/data',undefined,true)).telegram.connected,false);
 globalThis.fetch=oldFetch;console.log('PASS: migrations, admin authentication, demo isolation, instant booking, request/approval, conflict prevention, cancellation, phone booking, live gate, mock Resend success/failure/retry, idempotency, escaping, spam trap, paired email previews, signature, policy snapshots, rate limiting and Telegram pairing, test, demo isolation, delivery, redaction and failure isolation.');
}finally{rmSync(temp,{recursive:true,force:true})}
