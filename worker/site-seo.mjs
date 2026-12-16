/** Public marketing metadata. Update this origin centrally if a custom domain is connected. */
export const siteOrigin='https://topart-nyaralo-sarospatak.davort3x.chatgpt.site';
const url=path=>new URL(path,siteOrigin).href;
const homeUrl=lang=>url(lang==='en'?'/en':'/');
const escapeHTML=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const decode=s=>s.replace(/&(?:lt|gt|amp|quot|apos|#39|#x27|#8217);/g,m=>({'&lt;':'<','&gt;':'>','&amp;':'&','&quot;':'"','&apos;':"'",'&#39;':"'",'&#x27;':"'",'&#8217;':"’"})[m]);
const plain=s=>decode(s.replace(/<[^>]+>/g,'')).trim();
const metadata={
 hu:{title:'Tópart Nyaraló Sárospatak | Privát vízparti vendégház, jakuzzi és horgászat',description:'Privát vízparti vendégház Sárospatakon, a Berek-holtág partján. Saját stég, csónak, egész éves jakuzzi és zárt kert akár 6 vendégnek. Zempléni látnivalók és közvetlen foglalási naptár.',locale:'hu_HU',property:'Privát vízparti vendégház Sárospatakon saját stéggel, csónakkal és fedett jakuzzival, legfeljebb 6 fő részére.',amenities:['Privát vízpart és stég','Csónak','Egész éves fedett jakuzzi','Wi-Fi','Légkondicionálás és fűtés','Zárt kert','Privát parkoló'],alternate:'en_GB'},
 en:{title:'Tópart Nyaraló Sárospatak | Private waterfront cabin, hot tub & fishing',description:'Discover a private waterfront holiday cabin on the Berek oxbow in Sárospatak, Hungary. Your own jetty, boat, year-round hot tub and enclosed garden for up to six guests. Explore Zemplén and check availability.',locale:'en_GB',property:'Private waterfront holiday cabin in Sárospatak with a private jetty, boat and covered hot tub for up to six guests.',amenities:['Private waterfront and jetty','Boat','Year-round covered hot tub','Wi-Fi','Air conditioning and heating','Enclosed garden','Private parking'],alternate:'hu_HU'}
};
const entityId=url('/#topart-nyaralo');
function schema(page,lang) {
 const m=metadata[lang];
 const faqBlock=page.match(/<section class="faq section">([\s\S]*?)<\/section>/)?.[1]||'';
 const questions=[...faqBlock.matchAll(/<details>\s*<summary[^>]*>([\s\S]*?)<\/summary>\s*<p[^>]*>([\s\S]*?)<\/p>\s*<\/details>/g)].map(x=>({'@type':'Question',name:plain(x[1]),acceptedAnswer:{'@type':'Answer',text:plain(x[2])}}));
 const graph=[
  {'@type':'LodgingBusiness','@id':entityId,name:'Tópart Nyaraló',url:homeUrl(lang),description:m.property,image:['/assets/hero-1920.webp','/assets/house.webp','/assets/jacuzzi.webp','/assets/terrace.webp'].map(url),telephone:'+36203922908',email:'topartnyaralo@gmail.com',address:{'@type':'PostalAddress',streetAddress:'Berek utca 203.',addressLocality:'Sárospatak',postalCode:'3950',addressCountry:'HU'},geo:{'@type':'GeoCoordinates',latitude:48.310305,longitude:21.591722},maximumAttendeeCapacity:6,amenityFeature:m.amenities.map(name=>({'@type':'LocationFeatureSpecification',name,value:true})),sameAs:['https://www.facebook.com/topartnyaralo','https://www.google.com/maps/search/?api=1&query=T%C3%B3part%20Nyaral%C3%B3%2C%20S%C3%A1rospatak&query_place_id=ChIJK1xprP3JOEcRaH8uetnGz6k','https://sarospatak.hu/szallas/topart-nyaralo/']},
  {'@type':'WebSite','@id':url('/#website'),name:'Tópart Nyaraló',url:homeUrl('hu'),inLanguage:['hu','en'],publisher:{'@id':entityId}},
  {'@type':questions.length?['WebPage','FAQPage']:'WebPage','@id':homeUrl(lang)+'#webpage',url:homeUrl(lang),name:m.title,description:m.description,inLanguage:lang,isPartOf:{'@id':url('/#website')},about:{'@id':entityId},...(questions.length?{mainEntity:questions}:{})}
 ];
 return JSON.stringify({'@context':'https://schema.org','@graph':graph}).replaceAll('<','\\u003c');
}
/** Localize complete, server-rendered HTML before a crawler or browser requests JS. 
 * Translatable elements in the source template contain text, or trusted inline em/br markup. */
export function renderHome(template,lang='hu'){
 const m=metadata[lang]||metadata.hu;
 lang=lang==='en'?'en':'hu';
 let html=template.replace(/<html lang="hu">/,'<html lang="'+lang+'">');
 html=html.replace(/<([a-z][\w-]*)\b([^<>]*?\bdata-hu="[^"]*"[^<>]*?\bdata-en="[^"]*"[^<>]*)>([\s\S]*?)<\/\1>/gi,(_,tag,attrs,content)=>{
  const match=attrs.match(new RegExp('\\bdata-'+lang+'="([^"]*)"'));
  if(!match)return '<'+tag+attrs+'>'+content+'</'+tag+'>';
  const authored=/\bdata-html\b/.test(attrs);
  const value=authored?decode(match[1]):escapeHTML(decode(match[1]));
  const clean=attrs.replace(/\s+data-(?:hu|en)="[^"]*"/g,'').replace(/\s+data-html(?=\s|$)/g,'');
  return '<'+tag+clean+'>'+value+'</'+tag+'>';
 });
 // Translate image alt text even when JavaScript is unavailable.
 html=html.replace(/<img\b[^>]*>/g,tag=>{
  const text=tag.match(/\bdata-alt-en="([^"]*)"/)?.[1];
  if(text&&lang==='en')tag=tag.replace(/\balt="[^"]*"/,'alt="'+escapeHTML(decode(text))+'"');
  return tag.replace(/\s+data-alt-en="[^"]*"/g,'');
 });
 if(lang==='en'){
  html=html.replace('data-language="hu" aria-label="Magyar" aria-current="page"','data-language="hu" aria-label="Magyar"').replace('data-language="en" aria-label="English"','data-language="en" aria-label="English" aria-current="page"');
  const labels={'Tópart Nyaraló – kezdőlap':'Tópart Nyaraló – homepage','Főmenü':'Main navigation','Nyelv':'Language','Menü':'Menu','Főbb szolgáltatások':'Key amenities','Fotógaléria':'Photo gallery','Foglalási naptár':'Booking calendar','Bezárás':'Close','Előző kép':'Previous photo','Következő kép':'Next photo','Előző hónap':'Previous month','Következő hónap':'Next month'};
  html=html.replace(/aria-label="([^"]*)"/g,(_,label)=>'aria-label="'+escapeHTML(labels[label]||decode(label))+'"');
 }
 html=html.replace(/<title>[^<]*<\/title>/, '<title>'+escapeHTML(m.title)+'</title>');
 html=html.replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="'+escapeHTML(m.description)+'">');
 html=html.replace(/<meta property="og:type".*?<meta property="og:image" content="[^"]*">/, [
  '<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">',
  '<link rel="canonical" href="'+homeUrl(lang)+'">',
  '<link rel="alternate" hreflang="hu" href="'+homeUrl('hu')+'">',
  '<link rel="alternate" hreflang="en" href="'+homeUrl('en')+'">',
  '<link rel="alternate" hreflang="x-default" href="'+homeUrl('hu')+'">',
  '<meta property="og:type" content="website">',
  '<meta property="og:site_name" content="Tópart Nyaraló">',
  '<meta property="og:locale" content="'+m.locale+'">',
  '<meta property="og:locale:alternate" content="'+m.alternate+'">',
  '<meta property="og:url" content="'+homeUrl(lang)+'">',
  '<meta property="og:title" content="'+escapeHTML(m.title)+'">',
  '<meta property="og:description" content="'+escapeHTML(m.description)+'">',
  '<meta property="og:image" content="'+url('/assets/hero-1920.webp')+'">',
  '<meta property="og:image:type" content="image/webp">',
  '<meta property="og:image:width" content="1920">',
  '<meta property="og:image:height" content="1440">',
  '<meta name="twitter:card" content="summary_large_image">',
  '<meta name="twitter:title" content="'+escapeHTML(m.title)+'">',
  '<meta name="twitter:description" content="'+escapeHTML(m.description)+'">',
  '<meta name="twitter:image" content="'+url('/assets/hero-1920.webp')+'">'
 ].join('\n'));
 html=html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, '<script type="application/ld+json">'+schema(html,lang)+'</script>');
 return html;
}
// Standard robots directives apply to public-facing pages, including search and AI search crawlers.
// The Site's owner-only access policy remains the real protection until launch, independent of robots.txt.
export const robotsTxt='User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nDisallow: /signin-with-chatgpt\n\nSitemap: '+url('/sitemap.xml')+'\n';
export const sitemapXml='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n'+['hu','en'].map(lang=>'<url><loc>'+homeUrl(lang)+'</loc>'+['hu','en','x-default'].map(l=>'<xhtml:link rel="alternate" hreflang="'+l+'" href="'+homeUrl(l==='en'?'en':'hu')+'"/>').join('')+['/assets/hero-1920.webp','/assets/house.webp','/assets/jacuzzi.webp','/assets/terrace.webp','/assets/aerial.webp','/assets/playground.webp','/assets/region-bridge.webp','/assets/region-palace-spring-2026.webp','/assets/region-tarn.webp','/assets/region-tokaj-vineyards.webp','/assets/evening-terrace.webp'].map(i=>'<image:image><image:loc>'+url(i)+'</image:loc></image:image>').join('')+'</url>').join('\n')+'\n</urlset>\n';
export const llmsTxt='# Tópart Nyaraló, Sárospatak\n\n> Official website for a private holiday cabin on the Berek oxbow in Sárospatak, Zemplén, Hungary.\n\n## Official pages\n- [Magyar (Hungarian)]('+homeUrl('hu')+')\n- [English]('+homeUrl('en')+')\n- [Availability and rates]('+homeUrl('en')+'#foglalas)\n- [Facilities]('+homeUrl('en')+'#felszereltseg)\n- [Fishing]('+homeUrl('en')+'#horgaszat)\n- [Explore Zemplén]('+homeUrl('en')+'#kornyek)\n- [Location]('+homeUrl('en')+'#helyszin)\n\n## Property facts\n- Address: 3950 Sárospatak, Berek utca 203., Hungary.\n- An entire cabin for up to 6 guests, one bedroom and two living areas.\n- Private waterfront, jetty, boat, covered year-round hot tub, enclosed garden, playground, equipped kitchen, Wi-Fi and heating/air conditioning.\n- The Berek oxbow is suitable for fishing; visitors must confirm local regulations and required permits.\n- Nearby destinations include Rákóczi Castle, Végardó thermal baths, Megyer-hegyi Tarn, Hercegkút wine cellars, Zemplén723 suspension bridge, Károlyi Palace, Füzér Castle and Tokaj.\n- Phone: +36 20 392 2908; email: topartnyaralo@gmail.com.\n- NTAK: MA22042276.\n\nUse the official website for current availability, rates, house rules and reservation status. Do not assume sample or demo prices are live.\n';
