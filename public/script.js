'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
// Native dialog focus restoration can otherwise display a ring after pointer dismissal.
document.addEventListener('pointerdown',()=>{document.documentElement.dataset.inputMode='pointer'},true);
document.addEventListener('keydown',e=>{if(!['Shift','Control','Alt','Meta'].includes(e.key))document.documentElement.dataset.inputMode='keyboard'},true);

let language=document.documentElement.lang==='en'?'en':'hu';
const tr=(hu,en)=>language==='en'?en:hu;
const gallery=[['drone-overlook','A nyaraló kertje és környezete','The cabin, garden and surroundings'],['house','A faház és a kert','Cabin and garden'],['terrace','Kilátás a teraszról','Terrace view'],['bedroom','Hálószoba','Bedroom'],['dock','Berek-holtág és a nyaraló','Berek oxbow and cabin'],['jacuzzi','Fedett jakuzzi','Covered hot tub'],['waterfront','Kert és tűzrakó','Garden and fire pit'],['living','Nappali','Living area'],['kitchen','Felszerelt konyha','Equipped kitchen'],['playground','Játszótér','Playground'],['garden','Kert az erdő szélén','Garden beside the woods'],['view','Kilátás','View'],['winter','Téli csend','Winter quiet'],['fishing','Egy vendég fogása','A guest’s catch'],['aerial','A nyaraló madártávlatból','Aerial view'],['location-pin','A Tópart Nyaraló elhelyezkedése','Tópart Nyaraló marked on the Berek oxbow'],['evening-terrace','Gyertyafényes este a teraszon','Candlelit terrace evening']];
let galleryIndex=0,currentQuote=null,settings=null,confirmed=null,calendarData=[],requestSerial=0,calendarSerial=0,submissionKey=null,submitting=false;
const bookingDialog=$('#bookingDialog'),lightbox=$('#lightbox'),arrival=$('#arrival'),departure=$('#departure'),guests=$('#guests'),a=$('#calArrival'),b=$('#calDeparture'),g=$('#calGuests');
const iso=d=>d.toISOString().slice(0,10),date=s=>new Date(s+'T12:00:00Z'),add=(s,n)=>iso(new Date(date(s).getTime()+864e5*n));
const dateToday=()=>{const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Budapest',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());return ['year','month','day'].map(k=>parts.find(p=>p.type===k).value).join('-')};
let today=dateToday(),month=today.slice(0,7)+'-01',pickTarget='arrival';
const monthShift=(s,n)=>{const d=date(s);d.setUTCMonth(d.getUTCMonth()+n,1);return iso(d)};
const formatDate=s=>new Intl.DateTimeFormat(tr('hu-HU','en-GB'),{dateStyle:'medium',timeZone:'UTC'}).format(date(s));
const money=n=>new Intl.NumberFormat(tr('hu-HU','en-GB')).format(n)+' Ft';
function el(tag,txt,cls){const x=document.createElement(tag);if(txt!=null)x.textContent=txt;if(cls)x.className=cls;return x}
// Both guest selectors share the same accessible, themed listbox. Native selects
// remain the form data source. A positioned overlay works even without Popover API support.
const guestDropdowns=[];
let openGuestDropdown=null;
function syncGuestDropdowns(){guestDropdowns.forEach(d=>d.sync())}
function closeGuestDropdown(){openGuestDropdown?.close()}
function enhanceGuestSelect(select){
 const field=select.parentElement,label=field.querySelector('label'),base=select.id+'-picker';
 const inCalendar=select===g;
 let nativePopover=inCalendar&&typeof HTMLElement.prototype.showPopover==='function';
 const trigger=el('button',null,'guest-select-trigger'),value=el('span',null,'guest-select-value'),chevron=el('span',null,'guest-select-chevron'),menu=el('div',null,'guest-select-menu');
 const options=[...select.options].sort((x,y)=>Number(x.value)-Number(y.value));
 label.id=base+'-label';label.htmlFor=base;trigger.id=base;value.id=base+'-value';menu.id=base+'-list';
 trigger.type='button';trigger.setAttribute('role','combobox');trigger.setAttribute('aria-haspopup','listbox');trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-controls',menu.id);trigger.setAttribute('aria-labelledby',label.id+' '+value.id);
 chevron.setAttribute('aria-hidden','true');trigger.append(value,chevron);menu.hidden=true;menu.dataset.layout=inCalendar?'calendar':'hero';menu.setAttribute('role','listbox');menu.setAttribute('aria-labelledby',label.id);
 function usePositionedMenu(){nativePopover=false;menu.removeAttribute('popover');menu.classList.add('guest-select-positioned');(inCalendar?bookingDialog:document.body).append(menu)}
 if(nativePopover)menu.setAttribute('popover','manual');else usePositionedMenu();
 const items=options.map((opt,i)=>{const item=el('div',null,'guest-select-option');item.id=base+'-option-'+i;item.setAttribute('role','option');item.append(el('span',null,'guest-option-text'),el('span',null,'guest-option-check'));item.lastChild.setAttribute('aria-hidden','true');item.addEventListener('pointerdown',e=>e.preventDefault());item.addEventListener('click',()=>choose(i));menu.append(item);return item});
 let active=0;
 const guestText=n=>language==='en'?n+' '+(n===1?'guest':'guests'):n+' vendég';
 function sync(){value.textContent=select===g?select.value:guestText(Number(select.value));items.forEach((item,i)=>{item.firstChild.textContent=guestText(Number(options[i].value));item.setAttribute('aria-selected',String(options[i].value===select.value))});trigger.disabled=select.disabled}
 function highlight(i){active=(i+items.length)%items.length;items.forEach((item,j)=>item.classList.toggle('is-active',j===active));trigger.setAttribute('aria-activedescendant',items[active].id);const row=items[active],top=row.offsetTop-menu.scrollTop;if(top<0)menu.scrollTop=row.offsetTop;else if(top+row.offsetHeight>menu.clientHeight)menu.scrollTop=row.offsetTop+row.offsetHeight-menu.clientHeight}
 function close(){if(nativePopover&&menu.dataset.open==='true'){try{menu.hidePopover()}catch{}}menu.hidden=true;delete menu.dataset.open;trigger.setAttribute('aria-expanded','false');trigger.removeAttribute('aria-activedescendant');items.forEach(item=>item.classList.remove('is-active'));if(openGuestDropdown===control)openGuestDropdown=null}
 function open(){
  if(trigger.disabled)return;closeGuestDropdown();sync();openGuestDropdown=control;
  menu.hidden=false;menu.dataset.open='true';
  if(nativePopover){try{menu.showPopover()}catch{usePositionedMenu()}}
  trigger.setAttribute('aria-expanded','true');
  const box=trigger.getBoundingClientRect(),vw=document.documentElement.clientWidth,vh=window.innerHeight,pad=8,gap=5;
  const dialogBox=inCalendar&&!nativePopover?bookingDialog.getBoundingClientRect():null;
  const leftEdge=dialogBox?Math.max(pad,dialogBox.left+pad):pad,rightEdge=dialogBox?Math.min(vw-pad,dialogBox.right-pad):vw-pad;
  const topEdge=dialogBox?Math.max(pad,dialogBox.top+pad):pad,bottomEdge=dialogBox?Math.min(vh-pad,dialogBox.bottom-pad):vh-pad;
  const width=Math.min(rightEdge-leftEdge,Math.max(box.width,156));menu.style.width=width+'px';menu.style.maxHeight='';
  const wanted=menu.offsetHeight,below=bottomEdge-box.bottom-gap,above=box.top-gap-topEdge,useAbove=below<wanted&&above>below,room=Math.max(34,useAbove?above:below);
  menu.style.maxHeight=room+'px';
  const x=Math.max(leftEdge,Math.min(box.right-width,rightEdge-width)),y=useAbove?Math.max(topEdge,box.top-gap-menu.offsetHeight):Math.min(bottomEdge-menu.offsetHeight,box.bottom+gap);
  menu.style.left=(dialogBox?x-dialogBox.left-bookingDialog.clientLeft+bookingDialog.scrollLeft:x)+'px';menu.style.top=(dialogBox?y-dialogBox.top-bookingDialog.clientTop+bookingDialog.scrollTop:y)+'px';
  highlight(Math.max(0,options.findIndex(opt=>opt.value===select.value)));
 }
 function choose(i){if(!options[i])return;const changed=select.value!==options[i].value;select.value=options[i].value;sync();close();trigger.focus({preventScroll:true});if(changed)select.dispatchEvent(new Event('change',{bubbles:true}))}
 const control={sync,close,contains:t=>trigger.contains(t)||menu.contains(t)};
 trigger.addEventListener('click',()=>openGuestDropdown===control?close():open());
 trigger.addEventListener('keydown',e=>{const expanded=openGuestDropdown===control;if(e.key==='Tab'){close();return}if(e.key==='Escape'&&expanded){e.preventDefault();e.stopPropagation();close();return}if(['ArrowDown','ArrowUp','Home','End','Enter',' '].includes(e.key)){e.preventDefault();if(!expanded){open();if(e.key==='Home')highlight(0);if(e.key==='End')highlight(items.length-1);return}if(e.key==='Enter'||e.key===' '){choose(active);return}highlight(e.key==='Home'?0:e.key==='End'?items.length-1:active+(e.key==='ArrowDown'?1:-1))}else if(/^[1-6]$/.test(e.key)&&!e.altKey&&!e.ctrlKey&&!e.metaKey){e.preventDefault();if(!expanded)open();highlight(options.findIndex(opt=>opt.value===e.key))}});
 trigger.addEventListener('blur',e=>{if(openGuestDropdown===control&&e.relatedTarget&&!control.contains(e.relatedTarget))close()});
 select.addEventListener('change',sync);select.hidden=true;select.tabIndex=-1;select.setAttribute('aria-hidden','true');field.append(trigger);if(nativePopover)field.append(menu);guestDropdowns.push(control);sync();
}
enhanceGuestSelect(guests);enhanceGuestSelect(g);
document.addEventListener('pointerdown',e=>{if(openGuestDropdown&&!openGuestDropdown.contains(e.target))closeGuestDropdown()},true);
window.addEventListener('resize',closeGuestDropdown);
document.addEventListener('scroll',e=>{if(openGuestDropdown&&!openGuestDropdown.contains(e.target))closeGuestDropdown()},true);
window.addEventListener('pageshow',syncGuestDropdowns);
bookingDialog.addEventListener('close',closeGuestDropdown);
const datePickerDialog=$('#datePickerDialog');
let datePickerField=null,datePickerTrigger=null;
function syncDateFields(){for(const [field,id] of [[a,'Arrival'],[b,'Departure']]){const trigger=$('#cal'+id+'Picker');$('#cal'+id+'Value').textContent=field.value?formatDate(field.value):tr('Válassz dátumot','Select date');trigger.classList.toggle('has-date',!!field.value)}}
function syncHeroDates(){syncDateFields();for(const field of [arrival,departure]){const display=field.parentElement.querySelector('.hero-date-text');if(!display)continue;display.textContent=field.value?formatDate(field.value):tr('Válassz dátumot','Select date');field.parentElement.classList.toggle('has-date',!!field.value)}}
function dates(){arrival.min=a.min=today;departure.min=arrival.value?add(arrival.value,1):add(today,1);b.min=a.value?add(a.value,1):add(today,1);if(departure.value&&departure.value<departure.min)departure.value='';if(b.value&&b.value<b.min)b.value='';syncHeroDates()}
function setMode(){const t=$('#bookingMode');t.textContent=settings?.mode==='demo'?tr('TESZTÜZEM · Mintaárak és próbaidőpontok. Ez nem valódi foglalás.','DEMO · Sample prices and dates. This is not a real reservation.'):settings?settings.flow==='request'?tr('Foglalási kérés · Az időpontot a tulajdonos erősíti meg.','Booking request · The owner confirms your dates.'):tr('Közvetlenül a nyaralónál foglaltok.','Book directly with Tópart.'):tr('Naptár betöltése…','Loading availability…');t.classList.toggle('demo',settings?.mode==='demo')}
function setStep(which){closeDatePicker();closeGuestDropdown();bookingDialog.dataset.step=which;for(const [n,id] of [['calendar','availabilityStep'],['guest','guestStep'],['confirmed','confirmedStep']])$('#'+id).hidden=n!==which;bookingDialog.scrollTop=0}
function showDialog(d){if(!d.open){d.showModal();document.body.style.overflow='hidden'}}
function closeDialog(d){if(d===bookingDialog&&submitting)return;if(d.open)d.close()}
bookingDialog.addEventListener('cancel',e=>{if(submitting)e.preventDefault()});
for(const d of [bookingDialog,lightbox]){d.addEventListener('close',()=>{document.body.style.overflow=''});d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDialog(d)}})}
function displayPhoto(i){galleryIndex=(i+gallery.length)%gallery.length;const p=gallery[galleryIndex];$('#largePhoto').src='/assets/'+p[0]+'.webp';$('#largePhoto').alt=p[language==='hu'?1:2];$('#photoCaption').textContent=(galleryIndex+1)+' / '+gallery.length+' — '+p[language==='hu'?1:2]}
function showGallery(i){displayPhoto(i);showDialog(lightbox)}
$$('.gallery-image').forEach(x=>x.addEventListener('click',()=>showGallery(Number(x.dataset.index))));$('#allPhotos').onclick=()=>showGallery(0);
$('#prevPhoto').onclick=()=>displayPhoto(galleryIndex-1);$('#nextPhoto').onclick=()=>displayPhoto(galleryIndex+1);$('#closeGallery').onclick=()=>closeDialog(lightbox);
document.addEventListener('keydown',e=>{if(lightbox.open){if(e.key==='ArrowLeft')displayPhoto(galleryIndex-1);if(e.key==='ArrowRight')displayPhoto(galleryIndex+1)}});
function setLanguage(v){language=v;document.documentElement.lang=v;$$('[data-hu][data-en]').forEach(x=>{if(x.hasAttribute('data-html'))x.innerHTML=x.dataset[v];else x.textContent=x.dataset[v]});$$('[data-language]').forEach(x=>{if(x.dataset.language===v)x.setAttribute('aria-current','page');else x.removeAttribute('aria-current')});$('#languagePicker').setAttribute('aria-label',tr('Nyelv','Language'));$('#nav').setAttribute('aria-label',tr('Főmenü','Main navigation'));$('#menu').setAttribute('aria-label',tr('Menü','Menu'));for(const [id,hu,en] of [['closeBooking','Bezárás','Close'],['closeGallery','Bezárás','Close'],['prevPhoto','Előző kép','Previous photo'],['nextPhoto','Következő kép','Next photo'],['prevMonth','Előző hónap','Previous month'],['nextMonth','Következő hónap','Next month'],['datePickerClose','Bezárás','Close'],['datePickerPrev','Előző hónap','Previous month'],['datePickerNext','Következő hónap','Next month']])$('#'+id).setAttribute('aria-label',tr(hu,en));$$('.gallery-image').forEach(x=>x.setAttribute('aria-label',gallery[Number(x.dataset.index)]?.[v==='hu'?1:2]||''));syncHeroDates();syncGuestDropdowns();if(lightbox.open)displayPhoto(galleryIndex);if(bookingDialog.open){setMode();renderCalendar();if(currentQuote){summary($('#quotePreview'),currentQuote);summary($('#bookingSummary'),currentQuote)}if(confirmed)renderConfirmed();policies()}}

// Responsive navigation: the disclosure closes on a tap outside, without consuming that tap.
const navMenu=$('#nav'),navToggle=$('#menu');
const navCompact=window.matchMedia('(max-width: 1280px)');
function setNavOpen(open){
 navMenu.classList.toggle('open',open);
 navToggle.setAttribute('aria-expanded',String(open));
}
navToggle.addEventListener('click',()=>setNavOpen(!navMenu.classList.contains('open')));
navMenu.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>setNavOpen(false)));
document.addEventListener('click',e=>{
 if(navMenu.classList.contains('open')&&!navMenu.contains(e.target)&&!navToggle.contains(e.target))setNavOpen(false);
},true);
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&navMenu.classList.contains('open')){setNavOpen(false);navToggle.focus({preventScroll:true})}
});
navCompact.addEventListener('change',()=>setNavOpen(false));
async function api(path,data){const r=await fetch('/api/'+path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{cache:'no-store'});let out;try{out=await r.json()}catch{throw Error('server_error')}if(!r.ok)throw Error(out.error||'server_error');return out}
function errorText(k){return ({invalid_dates:tr('Érvénytelen dátumok. Válasszatok jövőbeli, legfeljebb 30 éjszakás tartózkodást.','Select valid future dates for a stay of up to 30 nights.'),minimum_nights:tr('A minimum tartózkodás '+(settings?.minimum||2)+' éjszaka.','Minimum stay is '+(settings?.minimum||2)+' nights.'),unavailable:tr('Ezek között a dátumok között már foglalt éjszaka van. Válasszatok más időpontot.','These dates include an unavailable night. Please choose different dates.'),price_changed:tr('Az ár megváltozott. Kérjük, ellenőrizzétek újra.','The price changed. Please check the new quote.'),mode_changed:tr('A foglalási mód megváltozott. Nyissátok meg újra a naptárt.','Booking mode changed. Please reopen the calendar.'),invalid_contact:tr('Ellenőrizzétek a nevet és az e-mail-címet.','Check your name and email address.'),accept_required:tr('Fogadjátok el a feltételeket.','Please accept the terms.'),too_many_requests:tr('Túl sok kérés. Próbálkozzatok később.','Too many requests. Please try again later.'),policies_changed:tr('A feltételek változtak. Ellenőrizzétek újra.','The terms changed. Please review them again.'),request_conflict:tr('A kérés megváltozott. Ellenőrizzétek a dátumokat.','Your request changed. Please review the dates.')})[k]||tr('Nem sikerült betölteni. Próbáljátok újra.','Unable to load. Please try again.')}
function datePickerTarget(){return datePickerField===b&&a.value?'departure':'arrival'}
function monthTitleText(){return new Intl.DateTimeFormat(tr('hu-HU','en-GB'),{month:'long',year:'numeric',timeZone:'UTC'}).format(date(month))}
function renderGrid(calendar,target,popup=false){
 const dateFormat=new Intl.DateTimeFormat(tr('hu-HU','en-GB'),{dateStyle:'medium',timeZone:'UTC'}),numberFormat=new Intl.NumberFormat(tr('hu-HU','en-GB'));
 const focused=calendar.contains(document.activeElement)?document.activeElement.dataset.date:null;
 calendar.replaceChildren();
 for(const day of tr('H,K,Sze,Cs,P,Szo,V','Mon,Tue,Wed,Thu,Fri,Sat,Sun').split(','))calendar.append(el('div',day,'day-heading'));
 for(let i=0;i<(date(month).getUTCDay()+6)%7;i++)calendar.append(el('span','','day-spacer'));
 const map=new Map(calendarData.map(x=>[x.date,x]));
 for(let day=month;day<monthShift(month,1);day=add(day,1)){
  const info=map.get(day),c=el('button',null,'calendar-day');c.type='button';c.dataset.date=day;
  c.append(el('span',String(date(day).getUTCDate()),'day-number'));
  const past=day<today,available=info?.available===true&&!past,canCheckout=target==='departure'&&!!a.value&&day>a.value&&!past&&!!info;
  const selected=day===a.value||day===b.value;
  c.disabled=past||(!available&&!canCheckout)||(popup&&target==='departure'&&!canCheckout);
  c.classList.toggle('busy',!available);c.classList.toggle('selected',selected);
  c.classList.toggle('in-range',!!a.value&&!!b.value&&day>a.value&&day<b.value);
  c.classList.toggle('checkout-only',!available&&canCheckout);
  c.classList.toggle('today',day===today);if(day===today)c.setAttribute('aria-current','date');
  const amount=available?numberFormat.format(info.price):'—';
  c.setAttribute('aria-label',dateFormat.format(date(day))+' · '+(available?amount+' '+tr('Ft / éjszaka','HUF per night'):canCheckout?tr('csak távozás','check-out only'):tr('nem elérhető','unavailable')));
  c.setAttribute('aria-pressed',String(selected));
  c.append(el('small',amount,'day-price'));
  c.onclick=()=>{if(target==='departure'&&a.value&&day>a.value){b.value=day;pickTarget='complete'}else{if(!available)return;a.value=day;b.value='';pickTarget='departure'}dates();if(popup)closeDatePicker();renderCalendar();refreshQuote();if(!popup)calendar.querySelector('[data-date="'+day+'"]')?.focus({preventScroll:true})};
  calendar.append(c)
 }
 if(focused)calendar.querySelector('[data-date="'+focused+'"]:not(:disabled)')?.focus({preventScroll:true});
}
function renderCalendar(){
 const calendar=$('#calendar');if(!calendar)return;
 $('#calendarSelection').textContent=pickTarget==='departure'&&a.value?tr('Válasszátok ki a távozást','Select check-out'):pickTarget==='complete'&&a.value&&b.value?tr('Kiválasztott időpont','Selected dates'):tr('Válasszátok ki az érkezést','Select check-in');
 $('#monthTitle').textContent=monthTitleText();
 renderGrid(calendar,pickTarget);
 $('#prevMonth').disabled=month<=today.slice(0,7)+'-01';$('#nextMonth').disabled=monthShift(month,1)>add(today,518).slice(0,7)+'-01';
 if(datePickerDialog.open){
  const target=datePickerTarget();
  $('#datePickerTitle').textContent=target==='departure'?tr('Távozás','Check-out'):tr('Érkezés','Check-in');
  $('#datePickerMonth').textContent=monthTitleText();
  renderGrid($('#datePickerGrid'),target,true);
  const minMonth=(target==='departure'?add(a.value,1):today).slice(0,7)+'-01';
  $('#datePickerPrev').disabled=month<=minMonth;$('#datePickerNext').disabled=$('#nextMonth').disabled;
  $('#datePickerClear').disabled=!(target==='departure'?b.value:a.value);
 }
}
function positionDatePicker(){
 if(!datePickerDialog.open||!datePickerTrigger)return;
 const box=datePickerTrigger.getBoundingClientRect(),vw=document.documentElement.clientWidth,vh=window.innerHeight,pad=8,gap=7,w=datePickerDialog.offsetWidth,h=datePickerDialog.offsetHeight;
 const below=vh-pad-box.bottom-gap,above=box.top-pad-gap;
 let x=(vw-w)/2,y=(vh-h)/2;
 if(vw>560&&(below>=h||above>=h)){x=Math.max(pad,Math.min(box.left,vw-pad-w));y=below>=h?box.bottom+gap:box.top-gap-h}
 datePickerDialog.style.left=Math.max(pad,x)+'px';datePickerDialog.style.top=Math.max(pad,y)+'px';
}
function closeDatePicker(){if(!datePickerDialog.open)return;datePickerDialog.close()}
function openDatePicker(field,trigger){
 closeGuestDropdown();datePickerField=field;datePickerTrigger=trigger;trigger.setAttribute('aria-expanded','true');
 const target=datePickerTarget(),min=target==='departure'?add(a.value,1):today,desired=(target==='departure'?b.value:a.value)||min;
 const wanted=(desired<min?min:desired).slice(0,7)+'-01',changed=month!==wanted;month=wanted;
 datePickerDialog.showModal();renderCalendar();positionDatePicker();$('#datePickerClose').focus({preventScroll:true});
 if(changed||!calendarData.length)loadCalendar();
}
for(const [field,id] of [[a,'Arrival'],[b,'Departure']])$('#cal'+id+'Picker').onclick=()=>openDatePicker(field,$('#cal'+id+'Picker'));
$('#datePickerClose').onclick=closeDatePicker;
$('#datePickerPrev').onclick=()=>{month=monthShift(month,-1);loadCalendar()};
$('#datePickerNext').onclick=()=>{month=monthShift(month,1);loadCalendar()};
$('#datePickerClear').onclick=()=>{if(datePickerTarget()==='departure'){b.value='';pickTarget='departure'}else{a.value=b.value='';pickTarget='arrival'}dates();closeDatePicker();renderCalendar();refreshQuote()};
datePickerDialog.addEventListener('close',()=>{const trigger=datePickerTrigger;trigger?.setAttribute('aria-expanded','false');datePickerField=datePickerTrigger=null;if(bookingDialog.open)trigger?.focus({preventScroll:true})});
datePickerDialog.addEventListener('click',e=>{if(e.target===datePickerDialog){const r=datePickerDialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDatePicker()}});
bookingDialog.addEventListener('close',closeDatePicker);
window.addEventListener('resize',positionDatePicker);
$('#datePickerGrid').addEventListener('keydown',e=>{
 const day=e.target.dataset.date;if(!day)return;
 const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[e.key];if(!delta)return;
 e.preventDefault();const grid=$('#datePickerGrid');let next=add(day,delta);
 for(let i=0;i<31&&next>=month&&next<monthShift(month,1);i++,next=add(next,Math.sign(delta))){const candidate=grid.querySelector('[data-date="'+next+'"]:not(:disabled)');if(candidate){candidate.focus({preventScroll:true});break}}
});
async function loadCalendar(){const serial=++calendarSerial;calendarData=[];renderCalendar();$('#calendar').setAttribute('aria-busy','true');$('#datePickerGrid').setAttribute('aria-busy','true');try{const data=await api('booking/calendar?start='+month+'&end='+monthShift(month,1));if(serial!==calendarSerial)return;today=data.today;settings=data.settings;calendarData=data.days;dates();setMode();renderCalendar();policies();if(currentQuote)$('#continueBooking').disabled=!quoteMatchesSettings(currentQuote)}catch(e){if(serial!==calendarSerial)return;$('#quoteStatus').textContent=errorText(e.message)}finally{if(serial===calendarSerial){$('#calendar').setAttribute('aria-busy','false');$('#datePickerGrid').setAttribute('aria-busy','false');positionDatePicker()}}}
function summary(target,q){target.replaceChildren();if(target.id==='quotePreview'){const total=el('div',null,'calendar-quote-total');total.append(el('span',tr('Teljes ár','Total')+' · '+q.nights+' '+tr('éj','nights')),el('strong',money(q.total)));target.append(total);target.hidden=false;return}const box=el('div',null,'quote-card');box.append(el('strong',formatDate(q.arrival)+' – '+formatDate(q.departure)),el('p',q.nights+' '+tr('éjszaka','nights')+' · '+q.guests+' '+tr('vendég','guests'),'quote-dates'));for(const [label,value] of [[tr('Szállásdíj','Accommodation'),q.subtotal],[tr('Takarítás','Cleaning'),q.cleaning],[tr('Idegenforgalmi adó','Tourist tax'),q.cityTax],[tr('Teljes ár','Total'),q.total]]){if(value===undefined||value===0&&label!==tr('Teljes ár','Total'))continue;const line=el('div',null,'quote-line');line.append(el('span',label),el('strong',money(value)));if(label===tr('Teljes ár','Total'))line.classList.add('total');box.append(line)}target.append(box);target.hidden=false}
function quoteMatchesSettings(q){return !!settings&&q.mode===settings.mode&&q.flow===settings.flow&&q.policyHash===settings.policyHash}
async function refreshQuote(){const serial=++requestSerial;currentQuote=null;$('#continueBooking').disabled=true;$('#quotePreview').hidden=true;$('#quoteStatus').textContent='';arrival.value=a.value;departure.value=b.value;guests.value=g.value;syncGuestDropdowns();dates();if(!a.value||!b.value)return;
$('#quoteStatus').textContent=tr('Ár ellenőrzése…','Checking price…');try{const q=await api('booking/quote',{arrival:a.value,departure:b.value,guests:Number(g.value)});if(serial!==requestSerial)return;currentQuote=q;$('#quoteStatus').textContent='';summary($('#quotePreview'),q);$('#continueBooking').disabled=!quoteMatchesSettings(q)}catch(e){if(serial===requestSerial)$('#quoteStatus').textContent=errorText(e.message)}}
function policies(){const requestFlow=(currentQuote?.flow||settings?.flow)==='request';$('#reserveButton').textContent=requestFlow?tr('Foglalási kérés elküldése','Send booking request'):tr('Foglalás véglegesítése','Confirm booking');const p=$('#policyDisplay');p.replaceChildren();if(settings?.mode==='demo'){$('#consentText').textContent=tr('Megértettem, hogy ez csak próba, nem valódi foglalás.','I understand this is a demonstration, not a real booking.');p.append(el('p',tr('Teszteléshez fiktív adatokat adjatok meg.','Please use fictitious information for this demo.')));return}
for(const [label,body] of [[tr('Foglalási feltételek','Booking terms'),settings?.[tr('termsHu','termsEn')]],[tr('Adatkezelési tájékoztató','Privacy notice'),settings?.[tr('privacyHu','privacyEn')]]]){const d=el('details');d.append(el('summary',label),el('p',body||''));p.append(d)}$('#consentText').textContent=tr('Elfogadom a foglalási feltételeket, és megismertem az adatkezelési tájékoztatót.','I accept the booking terms and acknowledge the privacy notice.')}
function renderConfirmed(){const q=confirmed;if(!q)return;const pending=q.state==='pending',demo=q.mode==='demo',cancelled=q.state==='cancelled';$('#confirmedTitle').textContent=cancelled?tr('Foglalás lemondva','Reservation cancelled'):demo?(pending?tr('Próbakérés elkészült!','Demo request complete!'):tr('Próbafoglalás elkészült!','Demo booking complete!')):pending?tr('Foglalási kérés elküldve!','Booking request sent!'):tr('Foglalás visszaigazolva!','Booking confirmed!');$('#confirmedDescription').textContent=cancelled?tr('Ez az időpont már nincs lefoglalva.','These dates are no longer reserved.'):demo?tr('Ez csak teszt. Nem jött létre valódi foglalás, e-mail sem kerül kiküldésre.','This is only a demo. No actual stay is booked and no email is sent.'):pending?tr('A tulajdonos ellenőrzi a kérést. Az időpont csak a külön visszaigazolás után biztosított.','The owner will review your request. Your dates are secured only after a separate confirmation.'):tr('A kiválasztott éjszakákat lefoglaltuk.','Your selected nights are reserved.');summary($('#confirmedSummary'),q);$('#referenceNumber').textContent=q.reference;$('#saveReference').textContent=demo?tr('Mentsétek el a tesztazonosítót.','Save your demo reference.'):q.emailStatus==='accepted'?tr('Az e-mailt továbbítottuk a levelezőszolgáltatónak. Ellenőrizzétek a beérkező leveleket és a spam mappát.','Your email was submitted to our mail provider. Please check your inbox and spam folder.'):tr('Mentsétek el az azonosítót. Az e-mail küldése még nem igazolt. Kérdés esetén: info@topartnyaralo.hu.','Save your reference. Email delivery has not been confirmed. Questions: info@topartnyaralo.hu.');}
function openBooking(target){if(submitting)return;settings=null;a.value=arrival.value;b.value=departure.value;g.value=guests.value;syncGuestDropdowns();dates();pickTarget=a.value&&(target==='departure'||(!target&&!b.value))?'departure':!target&&a.value&&b.value?'complete':'arrival';month=(pickTarget==='departure'?(b.value||a.value):(a.value||today)).slice(0,7)+'-01';setStep('calendar');$('#requestForm').reset();confirmed=null;submissionKey=null;setMode();showDialog(bookingDialog);loadCalendar();refreshQuote()}
$('#bookingBar').onsubmit=e=>{e.preventDefault();openBooking()};
$('#arrivalPicker').onclick=()=>openBooking('arrival');
$('#departurePicker').onclick=()=>openBooking('departure');
$('#closeBooking').onclick=()=>closeDialog(bookingDialog);$('#finishBooking').onclick=()=>closeDialog(bookingDialog);arrival.addEventListener('input',dates);arrival.onchange=dates;departure.addEventListener('input',syncHeroDates);departure.onchange=syncHeroDates;
$('#prevMonth').onclick=()=>{month=monthShift(month,-1);loadCalendar()};$('#nextMonth').onclick=()=>{month=monthShift(month,1);loadCalendar()};
for(const field of [a,b,g])field.onchange=()=>{dates();if(field===a)pickTarget=a.value?'departure':'arrival';if(field===b)pickTarget=b.value?'complete':(a.value?'departure':'arrival');if(field===a&&a.value){month=a.value.slice(0,7)+'-01';loadCalendar()}else renderCalendar();refreshQuote()};
$('#continueBooking').onclick=()=>{if(!currentQuote||!quoteMatchesSettings(currentQuote))return;submissionKey=crypto.randomUUID();summary($('#bookingSummary'),currentQuote);policies();$('#reserveStatus').textContent='';setStep('guest')};
$('#changeDates').onclick=()=>{setStep('calendar');loadCalendar();refreshQuote()};
$('#requestForm').onsubmit=async e=>{e.preventDefault();if(!currentQuote||submitting)return;submitting=true;$('#closeBooking').disabled=true;$('#changeDates').disabled=true;const button=$('#reserveButton'),status=$('#reserveStatus');const q=currentQuote,f=new FormData(e.target);button.disabled=true;status.textContent=tr('Foglalás rögzítése…','Saving reservation…');try{confirmed=await api('booking/reserve',{arrival:q.arrival,departure:q.departure,guests:q.guests,mode:q.mode,flow:q.flow,policyHash:q.policyHash,requestKey:submissionKey||(submissionKey=crypto.randomUUID()),language,expectedTotal:q.total,website:f.get('website'),name:f.get('name'),email:f.get('email'),phone:f.get('phone'),notes:f.get('message'),accept:f.get('accept')==='on'});renderConfirmed();setStep('confirmed');arrival.value=departure.value=a.value=b.value='';currentQuote=null;dates()}catch(error){status.textContent=errorText(error.message);if(['unavailable','price_changed','mode_changed','policies_changed','request_conflict'].includes(error.message)){$('#changeDates').focus();currentQuote=null}}finally{submitting=false;button.disabled=false;$('#closeBooking').disabled=false;$('#changeDates').disabled=false}};
dates();$('#year').textContent=today.slice(0,4);setLanguage(language);
