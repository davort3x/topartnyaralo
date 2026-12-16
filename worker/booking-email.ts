// Server-only transactional email. Zoho remains the reply/inbound mailbox.
const CONTACT='info@topartnyaralo.hu';
const SITE='https://topartnyaralo.hu';
const emailPattern=/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
export type MailEvent='requested'|'confirmed'|'cancelled'|'test';
export type BookingMail={reference:string;arrival:string;departure:string;guests:number;nights:number;total:number;name:string;email:string;phone:string;language:string;source:string;mode:string;state:string};
type Outbox={id:string;reference:string;event:MailEvent;audience:'guest'|'owner';state:string;attempts:number;first_attempt:string|null;updated:string;provider_id:string|null;error:string|null;payload:string|null};
export function mailConfig(env:Cloudflare.Env){const from=(env.BOOKING_FROM_EMAIL||'').trim(),owner=(env.BOOKING_OWNER_EMAIL||CONTACT).trim();return {configured:!!env.RESEND_API_KEY&&emailPattern.test(from)&&emailPattern.test(owner),from,owner};}
const escape=(s:unknown)=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const date=(v:string,lang:string)=>new Intl.DateTimeFormat(lang==='en'?'en-GB':'hu-HU',{dateStyle:'long',timeZone:'UTC'}).format(new Date(v+'T12:00:00Z'));
const money=(n:number,lang:string)=>new Intl.NumberFormat(lang==='en'?'en-GB':'hu-HU').format(n)+' Ft';
export function mailContent(event:MailEvent,audience:'guest'|'owner',b:BookingMail|null,env:Cloudflare.Env){
 const config=mailConfig(env),owner=audience==='owner',lang=owner?'hu':b?.language==='en'?'en':'hu',en=lang==='en';
 const tr=(hu:string,eng:string)=>en?eng:hu;
 const title=event==='test'?'Tópart Nyaraló – tesztüzenet':event==='requested'?tr(owner?'Új foglalási kérés':'Foglalási kérés beérkezett','Booking request received'):event==='cancelled'?tr('Foglalás lemondva','Reservation cancelled'):tr(owner?'Új visszaigazolt foglalás':'Foglalás visszaigazolva','Booking confirmed');
 const intro=event==='test'?'Az automatikus foglalási értesítések küldése működik. Ez egy teszt, nem foglalás.':event==='requested'?tr(owner?'Új kérés érkezett. Ellenőrizd az időpontot és a tulajdonosi felületen erősítsd meg vagy utasítsd el.':'Megkaptuk a kérésedet. Az időpont még nincs lefoglalva; külön visszaigazolást küldünk.','We received your request. Your dates are not reserved yet; we will send a separate confirmation.'):event==='cancelled'?tr('A foglalás törölve lett. Kérdés esetén írj nekünk.','Your reservation has been cancelled. Please contact us with any questions.'):tr(owner?'A foglalás visszaigazolva, a naptárban az éjszakák foglaltak.':'Örömmel várunk a Tópart Nyaralóban! A kiválasztott éjszakákat lefoglaltuk.','We look forward to welcoming you! Your selected nights are reserved.');
 const rows:bRows=b?[[tr('Azonosító','Reference'),b.reference],[tr('Érkezés','Check-in'),date(b.arrival,lang)],[tr('Távozás','Check-out'),date(b.departure,lang)],[tr('Éjszakák / vendégek','Nights / guests'),`${b.nights} / ${b.guests}`],[tr('Teljes ár','Total'),money(b.total,lang)]]:[];
 if(owner&&b){rows.push(['Vendég',b.name],['E-mail',b.email]);if(b.phone)rows.push(['Telefon',b.phone]);}
 const link=owner?SITE+'/admin':SITE+(en?'/en':'/'),linkText=owner?'Tulajdonosi felület':tr('Weboldal','Visit website');
 const address=event==='confirmed'&&!owner?tr('Cím: 3950 Sárospatak, Berek utca 203.','Address: 3950 Sárospatak, Berek utca 203, Hungary.'):'';
 const html=`<!doctype html><html lang="${lang}"><body style="margin:0;background:#eff1ef;color:#1b282e;font-family:Arial,sans-serif"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#eff1ef"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background:white;border-radius:4px;overflow:hidden"><tr><td style="padding:24px;background:#1b282e;color:#f3f0e7;text-align:center"><img src="${SITE}/assets/topart-symbol-fish-v2.svg" width="64" height="64" alt="Tópart Nyaraló" style="display:block;margin:auto"><p style="margin:12px 0 0;font-size:20px;letter-spacing:1px">TÓPART NYARALÓ</p></td></tr><tr><td style="padding:30px 24px;font-size:16px;line-height:1.55"><h1 style="font-family:Georgia,serif;font-weight:400;font-size:29px;line-height:1.15;margin:0 0 18px">${escape(title)}</h1>${b&&!owner?`<p>${escape(tr('Kedves','Dear'))} ${escape(b.name)}!</p>`:''}<p>${escape(intro)}</p>${rows.length?`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0;border-top:1px solid #d5ded8">${rows.map(([k,v])=>`<tr><td style="padding:9px 8px 9px 0;border-bottom:1px solid #d5ded8;color:#425650">${escape(k)}</td><td style="text-align:right;padding:9px 0;border-bottom:1px solid #d5ded8;font-weight:bold;overflow-wrap:anywhere">${escape(v)}</td></tr>`).join('')}</table>`:''}${address?`<p>${escape(address)}</p>`:''}<p style="margin:25px 0"><a href="${link}" style="display:inline-block;background:#30483e;padding:13px 20px;text-decoration:none;color:#fff;border-radius:3px;font-weight:bold">${escape(linkText)}</a></p><p style="color:#425650">${escape(tr('Elérhetőség','Contact'))}: <a href="mailto:${CONTACT}" style="color:#30483e">${CONTACT}</a></p></td></tr></table></td></tr></table></body></html>`;
 return {from:`Tópart Nyaraló <${config.from}>`,to:[owner?config.owner:b!.email],reply_to:owner&&b&&emailPattern.test(b.email)?b.email:CONTACT,subject: title+(b?' · '+b.reference:''),html,text:[title,intro,...rows.map(([k,v])=>k+': '+v),address,link,CONTACT].filter(Boolean).join('\n')};
}
type bRows=Array<[string,string]>;
export function notificationStatements(db:D1Database,reference:string,event:MailEvent,mode:string,now:string,guardState?:string){
 if(mode!=='live')return [];
 const audiences=event==='test'?['owner']:['guest','owner'];
 return audiences.map(a=>guardState?db.prepare("INSERT OR IGNORE INTO booking_notifications(id,reference,event,audience,updated) SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM bookings WHERE reference=? AND state=? AND (?='owner' OR email<>''))").bind(`${reference}:${event}:${a}`,reference,event,a,now,reference,guardState,a):db.prepare('INSERT OR IGNORE INTO booking_notifications(id,reference,event,audience,updated) VALUES (?,?,?,?,?)').bind(`${reference}:${event}:${a}`,reference,event,a,now));
}
export async function sendNotification(db:D1Database,env:Cloudflare.Env,id:string,send=fetch):Promise<string>{
 const config=mailConfig(env);if(!config.configured)return 'not_configured';
 const now=new Date().toISOString(),stale=new Date(Date.now()-120000).toISOString(),cutoff=new Date(Date.now()-23*3600000).toISOString();
 const row=await db.prepare('SELECT * FROM booking_notifications WHERE id=?').bind(id).first<Outbox>();if(!row)return 'not_found';if(row.state==='accepted')return 'accepted';if(row.state==='superseded')return 'superseded';
 if(row.first_attempt&&row.first_attempt<cutoff)return 'review_required';
 const b=row.event==='test'?null:await db.prepare('SELECT * FROM bookings WHERE reference=? AND mode=\'live\'').bind(row.reference).first<BookingMail>();if(row.event!=='test'&&!b)return 'not_found';
 if(row.audience==='guest'&&(!b||!emailPattern.test(b.email)))return 'not_found';
 if(b&&((row.event==='requested'&&b.state!=='pending')||(row.event==='confirmed'&&b.state!=='confirmed')||(row.event==='cancelled'&&b.state!=='cancelled'))){await db.prepare("UPDATE booking_notifications SET state='superseded',payload=NULL,updated=? WHERE id=? AND state IN ('pending','failed')").bind(now,id).run();return 'superseded'}
 // Freeze the exact message on the first attempt so retries have the identical payload.
 const payload=row.payload||JSON.stringify(mailContent(row.event,row.audience,b,env));
 const claim=await db.prepare("UPDATE booking_notifications SET state='sending',attempts=attempts+1,first_attempt=COALESCE(first_attempt,?),updated=?,payload=?,error=NULL WHERE id=? AND (state IN ('pending','failed') OR (state='sending' AND updated<?)) AND (first_attempt IS NULL OR first_attempt>=?)").bind(now,now,payload,id,stale,cutoff).run();if(!claim.meta.changes)return 'in_progress';
 let providerId:string|null=null,error:string|null=null;
 try{const response=await send('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${env.RESEND_API_KEY}`,'Content-Type':'application/json','Idempotency-Key':id},body:payload,signal:AbortSignal.timeout(6000)});if(!response.ok)error='http_'+response.status;else{const j=await response.json() as {id?:string};if(typeof j.id==='string'&&j.id)providerId=j.id;else error='invalid_response';}}catch{error='network_or_timeout'}
 await db.prepare('UPDATE booking_notifications SET state=?,provider_id=?,error=?,updated=?,payload=CASE WHEN ?=1 AND event<>\'test\' THEN NULL ELSE payload END WHERE id=? AND state=\'sending\' AND updated=?').bind(providerId?'accepted':'failed',providerId,error,new Date().toISOString(),providerId?1:0,id,now).run();return providerId?'accepted':'failed';
}
export async function sendBookingNotifications(db:D1Database,env:Cloudflare.Env,reference:string,event:MailEvent){
 // Email failure never rolls back the durable booking. The owner can retry it.
 try{const rows=await db.prepare('SELECT id,audience FROM booking_notifications WHERE reference=? AND event=?').bind(reference,event).all<{id:string,audience:string}>();const results=await Promise.all(rows.results.map(async row=>({audience:row.audience,state:await sendNotification(db,env,row.id)})));return results.find(r=>r.audience==='guest')?.state||'not_requested';}catch{return 'pending'}
}
