-- Seed the four empty policy fields in test mode only. Never replace existing text or alter live settings.
UPDATE property_settings SET
  terms_hu = CASE WHEN trim(terms_hu) = '' THEN 'Foglalási feltételek – Tópart Nyaraló
[[TERVEZET – tulajdonosi és jogi jóváhagyás előtt nem alkalmazható.]]
Szolgáltató: [[hivatalos név, székhely, adószám és nyilvántartási szám, ha van]]. Szálláshely: 3950 Sárospatak, Berek utca 203. NTAK: MA22042276. Kapcsolat: info@topartnyaralo.hu, +36 20 392 2908.

Foglalás és ár: a teljes ház legfeljebb 6 fő részére foglalható. A foglalási összesítő tartalmazza az éjszakák díját, az esetleges takarítási díjat és az alkalmazandó adót. Az adatokat elküldés előtt ellenőrizni és javítani lehet. Kérés esetén a foglalás a tulajdonos visszaigazolásával válik véglegessé; az időpont addig nem garantált. Azonnali foglalás esetén a rendszer visszaigazolása rögzíti a foglalást.
Fizetés: [[javaslat: 30% előleg banki átutalással a visszaigazolástól számított 3 napon belül, fennmaradó összeg érkezésig; fizetési mód, számlázás, egyéb díjak és IFA-mentesség jóváhagyása szükséges]]. Online bankkártyás fizetés jelenleg nincs.
Lemondás és módosítás: e-mailben, a foglalási azonosító megadásával kérhető. [[javaslat: érkezés előtt legalább 14 nappal díjmentes lemondás, 7–13 nappal korábban a szállásdíj 50%-a, 7 napon belül vagy meg nem jelenés esetén 100%; az előleg beszámítandó, túlfizetés visszatérítendő; jóváhagyandó a határidő, módosítás és szolgáltatói lemondás szabálya]]. A meghatározott időpontra szóló szállásfoglalásra a 45/2014. (II. 26.) Korm. rendelet 29. § (1) l) pontja alapján a 14 napos elállási jog nem vonatkozik.
Érkezés [[javasolt idő: 15:00-tól]]; távozás [[javasolt idő: 10:00-ig]]. 14 éves kortól a vendégnek a jogszabály szerinti személyazonosító okmányt be kell mutatnia.
Házirend: a vendégek és látogatók számát előzetesen egyeztetni kell. Javasolt szabályok: beltéri dohányzás és engedély nélküli rendezvény tilos; a vízpart, stég, csónak és jakuzzi használatánál a biztonsági előírásokat be kell tartani, gyermekeket felügyelni kell. A horgászathoz szükséges engedélyeket előzetesen tisztázni kell. [[háziállatok, csendes időszak, kaució és károk kezelése]].
Panaszok: info@topartnyaralo.hu. Fogyasztói jogvita esetén [[illetékes békéltető testület elérhetősége és további kötelező tájékoztatás]].
Hatálybalépés: [[dátum]].' ELSE terms_hu END,
  terms_en = CASE WHEN trim(terms_en) = '' THEN 'Booking terms – Tópart Nyaraló
[[DRAFT – not applicable until approved by the owner and legally reviewed.]]
Provider: [[legal name, registered address, tax number and registration number, if applicable]]. Property: 3950 Sárospatak, Berek utca 203, Hungary. NTAK: MA22042276. Contact: info@topartnyaralo.hu, +36 20 392 2908.

Booking and price: the entire cabin accommodates up to 6 people. The booking summary shows nightly charges, any cleaning fee and applicable tax. Guests can review and correct their details before submitting. A request becomes final when confirmed by the host; dates are not guaranteed until then. For instant bookings, the system confirmation records the reservation.
Payment: [[proposal: 30% deposit by bank transfer within 3 days of confirmation, balance by arrival; confirm payment method, invoicing, other charges and tourist-tax exemptions]]. Online card payment is not currently available.
Cancellation and changes: contact us by email with your booking reference. [[proposal: free cancellation at least 14 days before arrival; 50% of accommodation charge 7–13 days before arrival; 100% less than 7 days before arrival or no-show; credit the deposit against the fee and refund any excess; approve deadlines, changes and host cancellation rules]]. Under section 29(1)(l) of Hungarian Government Decree 45/2014 (II. 26.), the statutory 14-day withdrawal right does not apply to accommodation booked for specified dates.
Check-in [[proposed: from 15:00]]; check-out [[proposed: by 10:00]]. Guests aged 14 and over must present the identity document required under Hungarian law.
House rules: agree visitor numbers in advance. Suggested rules: no indoor smoking or unauthorized parties; follow safety instructions for the waterside, jetty, boat and hot tub, and supervise children. Confirm any necessary fishing permits in advance. [[pets, quiet hours, security deposit and handling of damage]].
Complaints: info@topartnyaralo.hu. Consumer disputes: [[relevant conciliation body contact details and required disclosures]].
Effective date: [[date]].' ELSE terms_en END,
  privacy_hu = CASE WHEN trim(privacy_hu) = '' THEN 'Adatkezelési tájékoztató – Tópart Nyaraló
[[TERVEZET – az adatkezelő jóváhagyása és ellenőrzése szükséges.]]
Adatkezelő: [[hivatalos név, székhely, elérhetőség, adatvédelmi tisztviselő ha szükséges]]. Kapcsolat: info@topartnyaralo.hu.

Foglalási adatok: név, e-mail, opcionálisan telefonszám és megjegyzés, dátumok, vendégszám, ár és foglalási azonosító. Cél: kérés kezelése, szerződéskötés és teljesítés, kapcsolattartás; jogalap: GDPR 6. cikk (1) b). A számlázási és a kötelező vendégnyilvántartási adatok kezelése jogi kötelezettségen alapul (6. cikk (1) c)). Érkezéskor a jogszabály szerinti VIZA-adatrögzítés külön történik; okmánymásolatot a webes űrlap nem kér. A biztonsági és visszaélés-megelőzési adatkezelés jogalapja a jogos érdek (6. cikk (1) f)); [[érdekmérlegelés és adatfajták]].
Kötelező adatok nélkül a foglalás nem teljesíthető; az opcionális megjegyzésben ne adj meg érzékeny adatot. Megőrzés: [[foglalási, számlázási, e-mail és biztonsági adatok konkrét határideje vagy kritériuma]].
Címzettek: szálláshely üzemeltetője, tárhely/adatbázis (ChatGPT Sites / Cloudflare), foglalási e-mailek (Resend), postafiók (Zoho), illetve jogszabály alapján illetékes szervek. [[pontos adatfeldolgozói adatok, szerződések, esetleges EGT-n kívüli adattovábbítás és garanciák; egyéb címzettek, sütik és analitika ellenőrzése]].
Jogok: hozzáférés, helyesbítés, törlés, korlátozás, adathordozhatóság és tiltakozás a GDPR feltételei szerint; panasz az adatkezelőhöz vagy a NAIH-hoz (naih.hu), illetve bírósági jogorvoslat. [[automatizált döntések, esetleges további adatkezelések ellenőrzése]].
Hatálybalépés: [[dátum]].' ELSE privacy_hu END,
  privacy_en = CASE WHEN trim(privacy_en) = '' THEN 'Privacy notice – Tópart Nyaraló
[[DRAFT – subject to controller approval and review.]]
Controller: [[legal name, registered address, contact details and data protection officer if applicable]]. Contact: info@topartnyaralo.hu.

Booking information: name, email, optional telephone and notes, dates, guest count, price and booking reference. Purpose: handling requests, entering into and performing the contract and communicating about your stay; legal basis: GDPR Article 6(1)(b). Billing and mandatory guest registration are based on legal obligation (Article 6(1)(c)). Statutory VIZA guest registration takes place separately at check-in; the website form does not request identity document copies. Security and abuse prevention rely on legitimate interests (Article 6(1)(f)); [[balancing assessment and data categories]].
Without required information, we cannot process the reservation. Please do not include sensitive data in optional notes. Retention: [[specific retention periods or criteria for booking, billing, email and security data]].
Recipients: accommodation operator, hosting/database (ChatGPT Sites / Cloudflare), transactional email (Resend), mailbox (Zoho) and competent authorities where required by law. [[exact processor details, agreements, any transfers outside the EEA and safeguards, other recipients, cookies and analytics check]].
Rights: access, rectification, erasure, restriction, portability and objection when the GDPR conditions apply; complain to the controller or Hungarian data protection authority NAIH (naih.hu), or seek judicial remedies. [[verify automated decisions and any additional processing]].
Effective date: [[date]].' ELSE privacy_en END
WHERE id = 1 AND live_enabled = 0;
