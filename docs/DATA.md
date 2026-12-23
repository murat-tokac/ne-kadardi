# Data guide

`data/prices.json` is the only data source of the game. Correctness matters more than coverage.

## Schema

```jsonc
{
  "meta": { "currency": "TRY", "schema_version": 1, "updated": "2026-10" },
  "products": [{
    "id": "benzin",                    // stable kebab-case id
    "name": "Benzin (kurşunsuz 95)",   // shown in the UI (Turkish)
    "unit": "1 litre",                 // default unit, shown in the UI
    "region": "İstanbul (Avrupa)",     // null if national
    "explain": "...",                  // optional: one-line plain-Turkish gloss for jargon names (max 90 chars, no prices)
    "source_hint": "...",              // where to look; not shown in the UI
    "image": { "src": "img/benzin.svg", "alt": "Benzin pompası", "credit": "Original illustration, CC0" }, // optional
    "current": { /* entry: today's price */ },
    "upcoming": [ /* optional: announced entries plus "effective_from": "2027-01-01" */ ],
    "prices": [ /* entries */ ]
  }]
}
```

Entry:

```jsonc
{
  "date": "2012-01",          // "YYYY" for fixed yearly values, "YYYY-MM" when price changes often
  "price": 3.85,              // number in TRY, or null when status is "todo"
  "status": "verified",       // "verified" | "todo"; only verified entries are playable
  "label": "iPhone 5",        // optional, shown next to the product name
  "unit": "250 gr",           // optional, overrides the product unit
  "note": "Monthly average of ...",  // optional; required for derived values; "TODO: kaynak gerekli" for todo
  "source": {
    "title": "EPDK Akaryakıt Fiyat Bülteni, Ocak 2012",
    "url": "https://...",
    "archive_url": "https://web.archive.org/...",   // recommended
    "accessed": "2026-10-03"
  }
}
```

`tests/data.test.js` enforces this. Fake fixture data belongs only in tests.

## Rules

- A value is `verified` only if you opened the source and read the number there.
- Prefer primary/official sources (TCMB EVDS, EPDK, Resmî Gazete, official announcements)
  over news. If only news exists, prefer two independent articles agreeing.
- Fast-changing prices (fuel, gold, USD) must be tied to a month (`YYYY-MM`); write in `note`
  whether it is a specific day or a monthly average.
- Prices from 2005 to 2008 were in YTL; 1 YTL = 1 TL today, so no conversion is needed.
  Nothing before 2005.
- `current` is "today's price" and goes stale. Update it with its date; the UI shows the date.
- A price announced before it takes effect goes in `upcoming` with `effective_from`. The archive mentions it,
  and on that local day the game turns it into `current` and a history row by itself (`js/upcoming.js`).
  Add only officially announced values; move them into `prices`/`current` at the next data update.

## Source kind

`source.kind` is optional and tells players what type of source backs a price. The UI shows a short
Turkish label next to the source; a missing or unknown value shows nothing.

| `kind` | Label | Use when |
|---|---|---|
| `official` | resmî kayıt | A public institution published it: Resmî Gazete, ministries, EPDK, TCMB, ÇSGB, KGM, İBB. |
| `dataset` | yayımlanan tablodan | A published third-party dataset, e.g. the Economist Big Mac Index. |
| `news` | haber kaynaklı | News articles, only when no official source exists; two independent outlets (different domains) must agree, and the second one's link goes in the `note` (enforced by `tests/data.test.js`; the site promises "en az iki ayrı haber"). |
| `derived` | hesaplanmış değer | Computed from sourced inputs; the method and inputs go in `note`. |

## Product images

The `image` field in a product is optional. When present, it shows an icon on the question card.
- Icons are original, brand-free SVG files stored in `img/`. No logos, no text elements.
- Each SVG must be `viewBox="0 0 96 96"`, under 3 KB, with no scripts or external references.

## Candidate products and sources

| id | Unit | Candidate source | Expected reliability |
|---|---|---|---|
| gram-altin | 1 g, 24k | World Bank gold price x TCMB rate (derived, see below) | high (market value) |
| dolar | 1 USD | TCMB EVDS exchange rates | very high |
| euro | 1 EUR | TCMB exchange-rate XML files (same dates as dolar) | very high |
| sterlin | 1 GBP | TCMB exchange-rate XML files (same dates as euro; the script re-read every stored EUR value first) | very high |
| ales | ALES exam fee, first session of the year (ALES/1), excluding the separate application service fee | news reports of the ÖSYM guide, two domains each (2019, 2021-2022, 2024-2026; 2020 and 2023 left out) | high |
| osmangazi-koprusu | Osmangazi Bridge, one car crossing, tariff from its start month | news reports of the KGM tariff, two domains each (2016-07, 2017, 2021, 2022, 2025, 2026-01, 2026-07) | high |
| avrasya-tuneli | Avrasya Tunnel, one car crossing, daytime tariff, VAT included, from its start month | ATAŞ tariff notices on avrasyatuneli.com (official); 2016-12 from an archived copy of its fee page. Left out: 19,20 (2018-02, press only), 32,10 (2019, never applied), 228 (2026-01, press error) | high |
| mektup-pulu | PTT domestic letter up to 20 g, basic fee incl. KDV | BTK board decisions (2022, 2024) and PTT tariff PDFs (2025-2026, effective date in the file name), 2019 from two news sites | high |
| ceyrek-altin | 1 coin, 1.75 g, 22 carat | derived from gram-altin x 1.604 g pure gold | high (market value) |
| gram-gumus | 1 g, pure silver | World Bank silver price x TCMB rate (same method as gram-altin) | high (market value) |
| bitcoin | 1 BTC, exchange price | Bitstamp public API daily BTC/USD close (`/api/v2/ohlc/btcusd/?step=86400&limit=1&start=<unix day>`, UTC day) x TCMB USD selling rate of the same day; the dollar entries' days (first business day of January and July, 2013+) and today's dollar date; whole lira from 100 TL. Exchange commission not included. Script-built and reproducible. | high (market value) |
| otogaz | 1 L autogas, İstanbul (Avrupa) | EPDK LPG bayi satış fiyatı bulletin (from 2016) | high (date it) |
| asgari-ucret | net, AGİ dahil (2022 öncesi) | ÇSGB, Resmî Gazete (bekâr işçi ele geçen tutar) | very high |
| big-mac | 1 sandwich | The Economist big-mac-data (GitHub) | high |
| benzin / motorin | 1 L, İstanbul | EPDK bulletins, distributor price archives | high (date it) |
| iphone | launch price, base storage | Apple TR, news archives | medium-high |
| istanbul-ulasim | 1 full fare ride | İBB UKOME decisions, news | medium-high |
| istanbul-ogrenci-bileti | İstanbul student fare (İstanbulkart, discounted tariff), one ride, month of the UKOME rise, 2016-2026 | news, two domains each; 2011, 2014, 2022-01 (2,66 vs 2,67), 2023-08, 2024-01, 2024-07 (12 TL claim) and 2025-01 left out (single source or conflicting reports) | medium-high |
| ekmek | Halk Ekmek (İBB) 250 gr, İstanbul | İBB Halk Ekmek price-rise news (AA, Dünya, Sözcü ...) | high from 2019 |
| kopru | Bosphorus bridge car toll | KGM announcements via news | high; direction rule changed 2022 |
| cay | Çaykur Rize Turist 1 kg | Çaykur announcements, news | medium |
| yks | YKS fee per session | ÖSYM guide via news | high |
| emekli-en-dusuk-aylik | minimum retiree pension per month | law changes via news (2019+) | high |
| trafik-cezasi | red-light fine (47/1-b); first offence fixed at 5.000 TL by Law 7574 from 27.02.2026 | yearly revaluation via news | high |
| disney-plus | Disney+ Turkey cheapest monthly plan (ad-supported from Feb 2025), new-member price | price-rise news, two domains each | high |
| amazon-prime | Amazon Prime Turkey monthly membership, new-member price | price-rise news, two domains each | high |
| alkol-cezasi | drunk-driving fine, private car over 0.50 promil, first offence (48) | yearly revaluation via news; Law 7574 fixed amount from 27.02.2026 | high |
| fitre | per-person fitre | Diyanet announcement via news | high |
| taksi-acilis | Istanbul yellow taxi opening fee | UKOME decisions via news (2023+) | high |
| playstation | console launch price (PS4, PS5, PS5 Pro) | launch news | high |
| gta | GTA IV, V and VI, standard edition, undiscounted TL price | launch news (two sites), playstation.com/tr | high |
| yumurta, tavuk | TÜİK average consumer price, January and July rows until April 2022 (TÜİK stopped publishing item prices after that) | TEPGE Kümes Hayvancılığı report, Ek Tablo 45 (2025 and 2026 editions agree); current: median undiscounted shelf price of the chains on marketfiyati.org.tr | high |
| dana-eti | TÜİK yearly average consumer price; 2022 left out because it only covers January-April | TEPGE Kırmızı Et report, section 2.7 and Tablo 10; current: median price of fresh diced beef on marketfiyati.org.tr | medium |
| airpods | basic AirPods launch price (AirPods 1-5) | Apple Turkey launch news; AirPods 5 from apple.com/tr | high |
| dogum-yardimi | first-child birth grant | ministry announcements via news | high |
| bedelli-askerlik | paid military service fee per period | MSB figures via news (2019+) | high |
| kpss-lisans | KPSS Lisans GY-GK session fee | ÖSYM guide via news (2014+) | medium-high |
| kyk-burs | KYK monthly undergraduate scholarship | yearly tables and announcements via news | high |
| pasaport-harci | 10-year passport fee (over-3-years tariff), booklet fee excluded | Harçlar Kanunu tariff via news (2017+, incl. July 2023 mid-year rise) | high |
| ehliyet-harci | B-class driving licence fee, fee only (card and foundation fees excluded) | Harçlar Kanunu via news (2019+) | high |
| schengen-vize | Schengen visa fee for one adult, TL equivalent | derived: EU Visa Code fee in euro × TCMB euro rate (2010+) | high |
| netflix | Netflix Standard plan, monthly (2016 HD tier) | price-rise news (2019+) | high |
| spotify | Spotify Premium Individual, monthly | price-rise news (2013+) | high |
| youtube-premium | YouTube Premium Individual, monthly, Türkiye | price-rise news, two domains each (2019-07 launch, 2022-11, 2023-11, 2024-11, 2026-06); no official TL page | high |
| iski-su | İSKİ household water, 1 m³, lowest tier, water + wastewater, VAT excluded, first tariff of each year (2012+); current is the monthly tariff | İSKİ tariff PDFs and tariff page (official). 2010-2011 left out (wastewater fee listed separately) | high |
| togg-t10x | Togg T10X cheapest version (V1 RWD Standard Range), list price without campaigns | Togg price list (official, web.archive.org copies with "valid from" dates, 2024+); 2023 from two news domains each | high |
| okul-servisi | İstanbul school bus, monthly ceiling fee set by UKOME, shortest band (0-1 km), VAT included, value in force at school start (September), 2015-2026 | İBB tariff PDFs (2018, 2024, 2026, official) and news, two domains each; 2023 left out (1.200 vs 1.300), 2014 single source | medium |
| mtv | Yearly motor vehicle tax, car 1301-1600 cm³, 7-11 years old, registered by 31.12.2017 (table without value brackets), January amount, 2010-2026 | MTV genel tebliğ text (Resmî Gazete) via alomaliye / Lexpera / TÜRMOB / KPMG, two copies each | high |
| ehliyet-esinav | Driving licence written e-exam fee per sitting, VAT included, from MEB's yearly MTSK e-sınav guide (2016-2026; 2022 and January 2025 not stated) | MEB guide PDFs (official) | high |
| kidem-tavani | Severance pay ceiling per year of service (gross), every half-year from 2010 (plus 2015-09) | ÇSGB table kidem-tazminati-yillar-1980-2026.pdf (official) | high |
| tmo-bugday | Wheat (bread wheat, reference class) purchase price announced by TMO at harvest, per kg (ton price / 1000); 2017, 2018, 2021, 2023-2026 | news, two domains each (2021 one shared text); 2022 left out (6.050 announced, 6.450 applied) | medium |
| cig-sut | Raw cow's milk recommended sale price set by the National Dairy Council (USK), per litre, 3.6% fat / 3.2% protein, support premium excluded ("üreticinin eline net" since late 2022); 2021-2026, month the price took effect | news, two domains each; 2017-2020 left out (class/period prices, other definition), 2022-05, 2024-09, 2025-08 single source | medium |
| findik-alim | State purchase price for Levant in-shell hazelnuts, per kg, announced at harvest; 2018, 2020, 2022, 2024-2026 | news, two domains each | medium |
| anadolu-otoyolu | Anadolu Otoyolu (İstanbul-Ankara) Çamlıca-Akıncı one-way car toll, 2010-2026 (2010-2018 dated by the archived copy: the tariff in force that month) | KGM tariff PDFs (official, archived copies) and two news domains for 2024-08 | high |
| imei-kayit-harci | IMEI registration fee for a phone brought from abroad | Harçlar Kanunu via news (2012+, incl. mid-year rises) | high |
| aclik-siniri | Türk-İş hunger line, monthly food spending of a family of four, January | union survey via news (2019+); not official data, title says Türk-İş | medium-high |
| ankara-ulasim | Ankara EGO bus/metro/Ankaray full fare, one ride (Ankarakart single ride from 2019), month of the UKOME rise, 2014-2026 | news, two domains each; 2010-2013 and 2016 left out (no two independent sources found) | high |
| izmir-ulasim | Izmir full boarding fare with Izmirim Kart (ESHOT bus, metro, tram; not IZBAN), month of the rise, 2022-2026 | news, two domains each; small monthly PPI steps in 2022-2023 skipped, 2014-2021 and 2024-10 left out (no two independent sources found) | high |
| yemek-karti | Daily meal-allowance tax exemption (what an employer may give for meals without tax), per day, VAT excluded (GVK 23/8, set yearly by a Gelir Vergisi Genel Tebliği); 2010, 2011, 2012, 2014, 2016, 2018, 2020-2021, 2022-01 and 2022-07 (mid-year rise), 2023-2026. The game uses the VAT-excluded 240 (2025) and 300 (2026), not the 264/330 TL with VAT seen on meal cards | Genel Tebliğ texts via lexpera / alomaliye (official) and, for the other years, muhasebenews table plus multinet / news, two domains each | high |

Dropped on purpose: simit and "computer" (vary too much by place/model to source reliably).
The start year of the game is whatever the verified data supports; target 2010, 2005 where possible.

## EPDK fuel bulletin (benzin, motorin)

Source: EPDK "Petrol Piyasası Bayi Satış Fiyatı Bülteni"
(https://bildirim.epdk.gov.tr/bildirim-portal/faces/pages/tarife/petrol/yonetim/bultenSorgula.xhtml).

- Enter a report date in the query form; the page returns that day's bulletin. The portal only
  serves dates from 2016-01-01. For 2010-2015 (January and July) the entries use single-distributor archives instead:
  benzin and motorin from the Petrol Ofisi price archive (https://www.petrolofisi.com.tr/arsiv-fiyatlari, İstanbul / Bakırköy, VAT included;
  rows "V/Max Kurşunsuz 95" and "V/Pro Diesel", the latter empty before 2011-02-24, so motorin starts 2011-07), otogaz from the Aygaz
  ceiling-price archive (İstanbul Avrupa, dated at the price-change day). Cross-check: PO matches the EPDK bulletin within 2 kuruş on
  02.01.2016, 01.07.2016, 01.01.2017, 01.07.2017 and the PETDER Dec 2013 chart (EPDK data) on 31.12.2013. Each note says it is one distributor, not the EPDK average.
- The value is the average of the prices that distributors declared for their İstanbul (Avrupa
  yakası) dealers, taxes included. It is a daily value, not a monthly average.
- Take the standard rows "Kurşunsuz Benzin 95 Oktan" and "Motorin". Older bulletins also list
  "(Diğer)" rows (differentiated fuels); do not use them.
- The URL does not encode the date, so the entry title and `note` carry the bulletin date.

## TCMB exchange rates (dolar, euro, sterlin)

- File per day: `https://www.tcmb.gov.tr/kurlar/YYYYMM/DDMMYYYY.xml`. The files are ISO-8859-9 encoded.
- Take `ForexSelling` ("döviz satış") of USD, EUR or GBP (`Unit` is 1 for all three). Weekends and holidays have no file, so the entry uses the
  first business day of January and its real date.

## ÇSGB minimum wage

- One PDF per period on https://www.csgb.gov.tr/poco-pages/asgari-ucret/ . Take the net amount of a
  single worker. Up to 2021 the PDF marks it "(**) Net ele geçen asgari ücrete X TL asgari geçim
  indirimi ilave edilmiştir", so the number is net with AGİ. From 2022 no income or stamp tax is
  calculated, so net is simply gross minus SGK and unemployment premiums.
- 2016-2021 PDFs cover the whole year, earlier ones and 2022/2023 cover the first half. July
  values (`YYYY-07`, the `ikincialtiay` / `tem` PDFs) are in for 2010-2015, 2022 and 2023; each
  note names an independent second publisher. The result's purchasing-power line uses the wage
  in force on the question's date (the latest raise of that year), the hint uses the first value of the year.

## Economist Big Mac Index (Türkiye)

- The Turkey series repeats the same price for several consecutive observations (for example
  10.75 from 2017 to 2019). We cannot tell a real unchanged price from a carried-forward value,
  so only January and July observations that differ from the previous observation are used
  (July added in v0.56.0). 2014-07 (9.25) is left out because the existing 2015-01 entry has the
  same value. Existing entries stay.

## Gram altın (derived value)

There is no free, primary daily source for the Turkish gram gold price (TCMB EVDS needs a personal
API key, Kapalıçarşı and jeweller prices are only in news). So the value is derived, as the data
policy allows when the method and both sources are documented:

`gram altın (TL) = ons altın ($/troy ons) / 31.1034768 x TCMB döviz satış kurunun aylık ortalaması`

- Gold: World Bank Commodity Price Data ("Pink Sheet"), sheet "Monthly Prices", column Gold, in $/troy
  oz. The workbook describes it as the average of daily rates (London afternoon fixing, 99.5% fine,
  until May 2025; spot average from June 2025). Whole dollars. Download page:
  https://www.worldbank.org/en/research/commodity-markets
- Exchange rate: average of the TCMB USD "ForexSelling" over every business day of the same month,
  from the daily XML files (see the TCMB section above); the entry note lists the number of days.
- It is a market value, not a jeweller's selling price (which adds a spread). With ratio-based
  scoring this difference does not matter for the game, and the product unit says "piyasa değeri".
- The XLSX link in the entries is versioned by the World Bank and may change; the download page above
  stays valid.

## Gram gümüş (derived value)

Same formula and exchange-rate months as gram altın, with the Pink Sheet "Silver" column ($/troy oz,
one decimal) instead of gold. The derivation script reproduced every existing gram-altin value to
the cent before the silver series was built. Market value, not a jeweller's price.

## Otogaz (EPDK LPG bulletin)

EPDK publishes an LPG counterpart of the fuel bulletin:
`https://bildirim.epdk.gov.tr/bildirim-portal/faces/pages/tarife/lpg/yonetim/bultenSorgula.xhtml`.
It is queried the same way (PrimeFaces ajax POST with the date). The "Otogaz" row is the average of
the prices distributors declared for İstanbul Avrupa Yakası dealers, taxes included, in TL/litre.
The portal starts on 01.01.2016.

## Tax estimate (derived value)

For products with compound indirect taxes (currently `iphone`), the result screen computes an estimated tax breakdown matching what a shopper pays at shelf price.

```
shelf = base * (1 + kultur + trt) * (1 + otv) * (1 + kdv)
base = shelf / ((1 + kultur + trt) * (1 + otv) * (1 + kdv))
kulturTL = base * kultur
trtTL = base * trt
otvTL = base * (1 + kultur + trt) * otv
kdvTL = base * (1 + kultur + trt) * (1 + otv) * kdv
totalTax = shelf - base
share = totalTax / shelf
```

- **Order of taxation**: 1% culture share (Kültür Bakanlığı payı) and TRT bandrol are computed directly on the tax-free base price. Special consumption tax (ÖTV) is levied on the base plus culture share and TRT bandrol. Value-added tax (KDV) is levied on the subtotal of everything (base + culture + TRT + ÖTV).
- **Caveats (Estimate, "yaklaşık")**: Retail margins (distributor and store markup) are not separated from the taxable base; the entire shelf price is treated as the taxable amount, making this an estimate ("yaklaşık"). IMEI registration fees are not included.
- **Top tax bracket**: Mobile phones face a tiered ÖTV schedule based on tax base thresholds (matrah). Every iPhone base model listed in the data has a pre-tax value substantially exceeding the highest bracket ceiling, placing it squarely in the 50% ÖTV bracket.
- **Worked example**: iPhone 15 Pro Max at 92,999 TL shelf price in October 2023 (Kültür %1, TRT %12, ÖTV %50, KDV %20) yields: tax-free base 45,722 TL, total tax 47,277 TL = 50.8% tax share.
- **Periods**: Applied only from May 2019 onwards, where verified rates are available:
  - `2019-05` to `2020-02`: KDV 18%, ÖTV 50%, TRT 10%, Kültür 0%
  - `2020-03` to `2022-04`: KDV 18%, ÖTV 50%, TRT 10%, Kültür 1%
  - `2022-05` to `2023-06`: KDV 18%, ÖTV 50%, TRT 12%, Kültür 1%
  - `2023-07` to present: KDV 20%, ÖTV 50%, TRT 12%, Kültür 1%
- Dates outside these periods (e.g. 2014–2018 iPhones) do not show a tax estimate line or breakdown.
- **Display**: The main sentence rounds the share to the nearest whole percent and amounts to the nearest 100 TL via the price formatter. A tap-to-open breakdown details table displays individual amounts rounded to whole TL along with caveat and sourced links.


