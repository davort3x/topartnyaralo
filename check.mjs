import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const paths=['content/home.html','content/admin.html','public/style.css','public/script.js','public/admin.js'];
const refs=new Set();
for(const f of paths){const s=fs.readFileSync(f,'utf8');for(const m of s.matchAll(/assets\/[a-zA-Z0-9_-]+\.(?:webp|avif|woff2?|svg)/g))refs.add(m[0])}
for(const ref of refs)if(!fs.existsSync('public/'+ref))throw Error('Missing '+ref);
for(const m of fs.readFileSync('public/script.js','utf8').split('const gallery=')[1].split(';')[0].matchAll(/\['([a-z0-9-]+)','[^']*','[^']*'\]/g)){if(!fs.existsSync('public/assets/'+m[1]+'.webp'))throw Error('Missing gallery '+m[1])}
const html=fs.readFileSync('content/home.html','utf8');
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);if(new Set(ids).size!==ids.length)throw Error('Duplicate IDs');
if(/booking\.com/i.test(html+fs.readFileSync('public/script.js','utf8')))throw Error('Unexpected OTA redirect');
JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);
for(const f of ['public/script.js','public/admin.js'])execFileSync('node',['--check',f],{stdio:'inherit'});
if(!fs.existsSync('drizzle/0000_supreme_venus.sql'))throw Error('Missing migration');
console.log('Validated',refs.size,'static assets, JS syntax, markup IDs, metadata and schema migration.');
const galleryEntries=[...fs.readFileSync('public/script.js','utf8').split('const gallery=')[1].split(';')[0].matchAll(/\['([a-z0-9-]+)','[^']*','[^']*'\]/g)].map(m=>m[1]);
for(const m of html.matchAll(/data-index="(\d+)"[\s\S]*?<img src="\/?assets\/([\w-]+)\.webp"/g))if(galleryEntries[+m[1]]!==m[2])throw Error('Gallery index mismatch '+m[1]+': '+m[2]);
if(!html.includes('View all '+galleryEntries.length+' photos')||!html.includes('Mind a '+galleryEntries.length+' fotó megtekintése'))throw Error('Gallery count mismatch');
console.log('Validated all '+galleryEntries.length+' gallery entries and visible links.');
const region=html.match(/<section class="region section"[\s\S]*?<\/section>/)?.[0];
if(!region||!html.includes('href="#kornyek"')||!html.includes('data-language="hu"')||!html.includes('data-language="en"'))throw Error('Missing regional guide or bilingual navigation');
const routeLinks=[...region.matchAll(/class="region-node" href="([^"]+)"/g)].map(m=>new URL(m[1].replaceAll('&amp;','&')));
if(routeLinks.length!==8||new Set(routeLinks.map(x=>x.searchParams.get('destination'))).size!==8||routeLinks.some(x=>x.searchParams.get('origin_place_id')!=='ChIJK1xprP3JOEcRaH8uetnGz6k'||x.searchParams.get('travelmode')!=='driving'))throw Error('Invalid destination route');
console.log('Validated 8 unique driving routes, both language controls, and destination links.');
const sketch=region.match(/<div class="region-map-stage region-sketch">[\s\S]*?<p class="region-map-note"/)?.[0];
const landmarks=sketch?[...sketch.matchAll(/data-landmark="([^"]+)"/g)].map(x=>x[1]):[];
if(!sketch||new Set(landmarks).size!==9||landmarks.length!==9||!landmarks.includes('home')||(sketch.match(/class="region-illustration"/g)||[]).length!==9||!sketch.includes('sketch-wide')||!sketch.includes('sketch-narrow'))throw Error('Missing sketch illustration, landmark or responsive background');
console.log('Verified nine illustrated map landmarks and both responsive layouts.');
const returnHref=sketch.match(/<a class="region-node region-home" href="([^"]+)"/)?.[1];
if(!returnHref)throw Error('Missing clickable home return route');
const returnRoute=new URL(returnHref.replaceAll('&amp;','&'));
if(returnRoute.hostname!=='www.google.com'||returnRoute.pathname!=='/maps/dir/'||returnRoute.searchParams.get('api')!=='1'||returnRoute.searchParams.get('destination_place_id')!=='ChIJK1xprP3JOEcRaH8uetnGz6k'||returnRoute.searchParams.has('origin')||returnRoute.searchParams.has('origin_place_id')||returnRoute.searchParams.get('travelmode')!=='driving')throw Error('Incorrect home return route');
console.log('Verified home links to the confirmed cabin place ID with current location as route origin.');
const {renderHome,robotsTxt,sitemapXml,llmsTxt,siteOrigin}=await import('./worker/site-seo.mjs');
for(const lang of ['hu','en']){
 const page=renderHome(html,lang),canonical=siteOrigin+(lang==='en'?'/en':'/');
 if(!page.includes('<html lang="'+lang+'">')||!page.includes('rel="canonical" href="'+canonical+'"')||!page.includes('hreflang="en" href="'+siteOrigin+'/en"')||!page.includes('hreflang="hu" href="'+siteOrigin+'/"'))throw Error('Locale metadata missing '+lang);
 if(/data-(hu|en)="/.test(page))throw Error('Unlocalized visible content '+lang);
 if(!page.includes(lang==='en'?'A waterfront<br><em>all to yourselves.</em>':'Itt a vízpart<br><em>csak a tiétek.</em>'))throw Error('SSR hero missing '+lang);
 const structured=JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
 if(structured['@graph'][0]['@type']!=='LodgingBusiness'||structured['@graph'][2].mainEntity.length!==5)throw Error('Missing property/FAQ structured data '+lang);
 if([...page.matchAll(/<img[^>]*\bsrc="([^"]+)"/g)].some(m=>!m[1].endsWith('.webp')&&m[1]!=='/assets/topart-symbol-fish-v2.svg'))throw Error('Non-WebP photo in locale '+lang);
 if((page.match(/aria-current="page"/g)||[]).length!==1)throw Error('Language indicator');
}
const photos=fs.readdirSync('public/assets').filter(f=>/\.(webp|png|jpe?g|gif|avif|bmp|tiff?)$/i.test(f));
for(const f of photos){const b=fs.readFileSync('public/assets/'+f);if(f.endsWith('.avif')){if(b.toString('ascii',4,8)!=='ftyp'||!b.subarray(8,40).includes(Buffer.from('avif')))throw Error('Not actual AVIF: '+f)}else if(!f.endsWith('.webp')||b.toString('ascii',0,4)!=='RIFF'||b.toString('ascii',8,12)!=='WEBP')throw Error('Not actual WebP: '+f);}
if(!robotsTxt.includes('Allow: /\nDisallow: /admin\nDisallow: /api/')||!sitemapXml.includes(siteOrigin+'/en')||!llmsTxt.includes(siteOrigin+'/en'))throw Error('Crawler files missing');
console.log('Verified',photos.length,'actual WebP/AVIF image files, two server-rendered locales, metadata, structured data, crawler resources and locale navigation.');
const firstHero=html.match(/<section class="hero hero-v3"[\s\S]*?<\/section>/)?.[0];
if(!firstHero?.includes('id="bookingBar"')||firstHero.includes('class="button hero-book"'))throw Error('Booking form must be visible directly in hero');
if(html.includes('No itinerary required.'))throw Error('Obsolete experiences copy');
const introPhoto=html.match(/<div class="intro-image">(?:<picture><source[^>]*>)?<img src="([^"]+)"/)?.[1];
if(introPhoto!=='/assets/aerial.webp'||galleryEntries[0]!=='drone-overlook'||galleryEntries[14]!=='aerial')throw Error('Intro/galleried aerial swap mismatch');
const curated=html.match(/<div class="gallery-grid" id="galleryGrid">[\s\S]*?<div class="gallery-action">/)?.[0];
if(!curated||!curated.includes('/assets/house.webp')||!curated.includes('/assets/waterfront.webp')||curated.includes('/assets/drone-overlook.webp')||['night','drone-cabin','drone-river','playground','fishing'].some(x=>curated.includes('/assets/'+x+'.webp')))throw Error('Curated gallery mismatch');
const experiences=html.match(/<section class="experiences section"[\s\S]*?<\/section>/)?.[0];
if(!experiences||[...experiences.matchAll(/<article class="experience-card">/g)].length!==3||!experiences.includes('/assets/playground.webp')||!experiences.includes('/assets/jacuzzi.webp')||experiences.includes('experience-feature'))throw Error('Expected three experience cards including hot tub and playground');
const homeMain=html.match(/<main id="main">[\s\S]*?<\/main>/)[0];
const visiblePhotos=[...homeMain.matchAll(/<img[^>]*\bsrc="([^"]+\.webp)"/g)].map(x=>x[1]);
if(new Set(visiblePhotos).size!==visiblePhotos.length)throw Error('Duplicate homepage images');
if(!/class="fishing-section section"[\s\S]*?<\/section>\s*<section class="region section"/.test(homeMain))throw Error('Map must immediately follow fishing');
const mark=fs.readFileSync('public/assets/topart-symbol-fish-v2.svg','utf8');
if((mark.match(/<path d="M89 180/g)||[]).length!==4||(mark.match(/<circle[^>]*r="3.1"/g)||[]).length!==4||!mark.includes('id="fish"'))throw Error('Four reeds, four bubbles and fish required');
if((html.match(/<img class="original-brand" src="\/assets\/topart-symbol-fish-v2.svg"/g)||[]).length!==2||!fs.readFileSync('content/admin.html','utf8').includes('/assets/topart-symbol-fish-v2.svg'))throw Error('Inconsistent branding');
const photoNames=(x)=>[...x.matchAll(/<img src="\/assets\/([a-z0-9-]+)\.webp"/g)].map(m=>m[1]);
if(photoNames(experiences).join(',')!=='jacuzzi,playground,evening-terrace')throw Error('Experience photo order');
if(photoNames(curated).slice(0,2).join(',')!=='house,waterfront'||['living','kitchen'].some(p=>photoNames(curated).includes(p)||!galleryEntries.includes(p)))throw Error('Gallery preview/full gallery mismatch');
if(region.includes('class="region-credits"')||!/<section class="last-cta">[\s\S]*?<\/section>\s*<div class="section credits-section"><details class="region-credits">[\s\S]*?<\/details><\/div>\s*<\/main>\s*<footer class="footer">/.test(html))throw Error('Photo credits must sit immediately above footer');
if(!experiences.includes('Romantikus esték')||!experiences.includes('Romantic evenings'))throw Error('Romantic evening heading mismatch');
const featuredRegion=region.match(/<div class="region-cards">[\s\S]*?<div class="region-more">/)[0];
if(photoNames(featuredRegion).join(',')!=='region-palace-spring-2026,region-tarn,region-tokaj-vineyards')throw Error('Featured destination order');
const moreRegion=region.match(/<div class="region-more">[\s\S]*?<div class="region-foot">/)[0];
for(const name of ['Végardó thermal baths','Rákóczi Castle, Sárospatak','Füzér Castle','Hercegkút wine cellars'])if(!moreRegion.includes('data-en="'+name+'"'))throw Error('Missing secondary destination '+name);
if(!fs.readFileSync('public/style.css','utf8').includes('.region-travel::before')||!fs.existsSync('public/assets/car.svg'))throw Error('Missing driving icon');
console.log('Verified first-screen booking, compact experience grid, '+visiblePhotos.length+' unique homepage photos, regional order and updated four-reed logo.');

for(const lang of ['hu','en']){
 const page=renderHome(html,lang);
 for(const field of ['arrival','departure']){
  if(!page.includes('id="'+field+'Picker" class="hero-date-picker" type="button" aria-haspopup="dialog"')||!page.includes('id="'+field+'" name="'+field+'" type="date" hidden'))throw Error('Hero must use the priced booking calendar: '+field);
 }
 if(!page.includes(lang==='hu'?'Ft / éjszaka':'HUF / night'))throw Error('Missing per-night currency label');
}
console.log('Verified both localized hero date-picker buttons and nightly price unit.');
