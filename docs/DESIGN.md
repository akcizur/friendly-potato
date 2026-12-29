# DESIGN.md — Základ herního světa

> **Verze:** 1.1  
> **Status:** základní rozšíření města implementováno; obecný procedurální generátor zůstává návrhem  
> **Umístění:** `docs/DESIGN.md`  
> **Navazuje na:** `docs/README.md`, `docs/ARCHITEKTURA.md`, `docs/MAPA-A-GPS.md`  
> **Klíčové moduly:** `src/core/locomotion.ts`, `src/core/livingWorld.ts`, `src/core/vehicleSystem.ts`, `src/core/isometricGrid.ts`

---

## Účel a stav dokumentu

Tento dokument definuje podobu herního světa, jeho hlavní systémy, pravidla jejich spolupráce a směr dalšího rozvoje. Je určen jako společný návrhový základ pro úpravy prostředí, dopravy, obyvatel a prostorových dat.

Dokument rozlišuje tři úrovně:

- **Implementováno** — funkce nebo datová struktura existuje v aktuálním repozitáři a lze ji ověřit ve zdrojovém kódu.
- **Částečně implementováno** — základ systému existuje, ale nepokrývá celý cílový návrh.
- **Návrh** — cílová vlastnost nebo rozhraní určené pro další vývoj.

Návrhové rozhraní uvedené v tomto dokumentu není automaticky existujícím API. Před jeho použitím v kódu je nutné ověřit aktuální implementaci v příslušném modulu.

### Výchozí stav projektu

- Hratelná oblast má aktuálně rozměry 216 × 168 m (216 m v ose X, 168 m v ose Z), tedy 4× plochu předchozí mapy. Sdílené parametry jsou v `src/core/locomotion.ts`.
- Uliční síť obsahuje hlavní komunikaci, osm vodorovných a osm svislých obytných ulic. Všech 16 lokálních tras je napojených do společné dopravní sítě a mají obousměrný ambientní provoz.
- Původní obytná část zachovává deset panelových domů s individuálními parametry a funkčními vstupy. Dvanáct dalších budov doplňuje rodinné domy, školu, obchody, ordinaci, administrativu, dílnu a garážový blok.
- Nová okrajová zástavba má odpovídající kolize a je zobrazena v GPS. Tyto budovy zatím nemají přístupné interiéry; původní vstupní paneláky a obchody zůstávají zachované.
- `src/core/isometricGrid.ts` implementuje izometrickou projekci a mřížku pro stavební režim. Nejde o obecný generátor městské uliční sítě.
- `src/core/livingWorld.ts` simuluje obyvatele, psy, kočky, holuby a ambientní automobilovou dopravu.
- `src/core/vehicleSystem.ts` řídí samostatná hráčem ovládaná vozidla, jejich jízdní model, kolize a jízdní režimy.
- `src/core/eventBus.ts` poskytuje typovaný aplikační EventBus. Živý svět a vozidla mají vedle něj vlastní události a návratové datové struktury.
- Celé sídliště zatím není generováno jedním globálním seedem. Některé procedurální prvky, například panelové domy, mají vlastní lokální parametry a seed.
- Obecná datová konfigurace v samostatných souborech `config/*.json`, univerzální typ `StreetNetwork` ani funkce `generateWorld(config)` zatím nejsou součástí aktuální implementace.

Cílem dalšího vývoje je rozšiřovat existující sdílený model čtvrti a jeho návazné systémy. Nové obecné abstrakce se mají zavádět tehdy, když řeší konkrétní potřebu, mají jasného vlastníka dat a lze je testovat.

---

## Obsah

1. [Vize a účel](#1-vize-a-účel)
2. [Cíle a non-cíle](#2-cíle-a-non-cíle)
3. [Slovník pojmů](#3-slovník-pojmů)
4. [Město a procedurální zástavba](#4-město-a-procedurální-zástavba)
5. [Ulice a doprava](#5-ulice-a-doprava)
6. [Vozidla a parkování](#6-vozidla-a-parkování)
7. [Živý svět a chování](#7-živý-svět-a-chování)
8. [Architektura a datový model](#8-architektura-a-datový-model)
9. [Rozšiřitelnost a roadmapa](#9-rozšiřitelnost-a-roadmapa)
10. [Akceptační kritéria dema](#10-akceptační-kritéria-dema)
11. [Přílohy](#11-přílohy)

---

## 1. Vize a účel

**Vize.** Vytvořit stabilní, čitelné a rozšiřitelné herní město inspirované českým prostředím. Výsledkem má být hratelné demo, které tvoří základ pro další vývoj. Základ není hotová hra. Je to kostra světa, na kterou lze přidávat nové systémy bez přepisování pohybu, kolizí, prostorových dat a existujícího runtime.

**Účel.** Demo má za cíl:

- **Ověřit** technickou proveditelnost rozšířeného města, uliční sítě, různých typů budov a chování obyvatel.
- **Ukázat** české městské prostředí — panelové domy, bytové domy, rodinné domy, obchody, služby, veřejné budovy, parky, parkoviště a každodenní provoz.
- **Propojit** prostorová data s pohybem hráče, vozidel, NPC, kolizemi a herní GPS.
- **Poskytnout** jasné datové kontrakty a konfigurační body pro budoucí interakce, ekonomiku, denní režim, počasí, zvuk a příběh.
- **Zdokumentovat** rozhodnutí tak, aby se další vývojář mohl zapojit bez znalosti historie projektu.

**Filozofie návrhu:**

> „Město má působit jako propojené místo, ne jako sada náhodně rozložených modelů. Každá ulice, budova a veřejný prostor mají funkci, adresu v prostoru a vazbu na okolí.“

Tři pilíře:

| Pilíř | Co znamená | Kde se projeví |
|---|---|---|
| **Logika místa** | Budovy, ulice a veřejné prostory odpovídají své funkci a typologii. | `locomotion.ts`, prostorová data, budoucí generátor |
| **Živý svět** | Obyvatelé, doprava a ambientní prvky mají vlastní rutiny a reagují na okolí. | `livingWorld.ts`, `vehicleSystem.ts` |
| **Otevřenost** | Systémy mají jasné odpovědnosti, datové kontrakty a testovatelné hranice. | `src/core/*`, budoucí `config/*` |

---

## 2. Cíle a non-cíle

### 2.1 Cíle rozšířeného základu

| ID | Cíl | Význam |
|---|---|---|
| **G1** | Čtyřnásobná plocha | Zvětšit současnou hrací plochu na 4× její původní rozlohu bez zvětšování měřítka objektů. |
| **G2** | Rozmanité čtvrti | Vytvořit několik odlišných částí města s vlastní funkcí a charakterem. |
| **G3** | Více typů budov | Panelové domy, bytové domy, rodinné domy, obchody, služby, veřejné a průmyslové objekty. |
| **G4** | Více typů ulic | Hlavní třídy, sběrné, obytné, jednosměrné a servisní komunikace, pěší zóny a cyklostezky. |
| **G5** | Propojená infrastruktura | Ulice, chodníky, parkování, vstupy a vnitrobloky tvoří souvislou síť. |
| **G6** | Funkční vozidla | Vozidla umí akcelerovat, brzdit, zatáčet a reagovat na překážky a typ komunikace. |
| **G7** | Živý svět | NPC, zvířata a ambientní doprava vytvářejí každodenní provoz. |
| **G8** | Datová konzistence | Poloha a geometrie objektů jsou sdílené mezi renderováním, pohybem, kolizemi a mapou. |
| **G9** | Hratelnost a čitelnost | Demo je ovladatelné a srozumitelné v izometrii i dalších režimech kamery. |
| **G10** | Rozšiřitelnost | Nové systémy lze připojit bez těsného provázání s renderovací vrstvou. |

### 2.2 Non-cíle hranice základu

Následující body nejsou podmínkou dokončení základního světa. Některé již mají v aplikaci dílčí implementaci; tato specifikace z nich nedělá kompletní produkční systémy.

- **N1 — Plnohodnotná fyzika:** univerzální fyzikální engine, realistické deformace karoserie, destrukce a komplexní ragdoll simulace.
- **N2 — Ekonomika:** kompletní ekonomická simulace, obchodní řetězce, mzdy, nájem a ekonomika domácností.
- **N3 — Příběh:** rozsáhlá kampaň, questy a dialogový strom.
- **N4 — Multiplayer:** síťová synchronizace, dedikovaný server, predikce a řešení konfliktů.
- **N5 — Plná dopravní infrastruktura:** kompletní dopravní předpisy, semafory, přednosti, parkovací automaty a pokročilá navigace.
- **N6 — Pokročilá simulace prostředí:** plnohodnotné počasí, roční období, destrukce vegetace a komplexní denní režim.
- **N7 — Finální optimalizace:** garance výkonu na všech cílových zařízeních a finální produkční assety.

Non-cíle znamenají hranici základní verze, nikoli zákaz budoucí implementace.

---

## 3. Slovník pojmů

| Pojem | Význam |
|---|---|
| **Město / svět** | Celkový herní prostor tvořený několika propojenými čtvrtěmi. |
| **Čtvrť** | Část města s vlastní funkcí, zástavbou a uliční strukturou. |
| **Blok** | Prostor vymezený ulicemi nebo pěšími komunikacemi; může obsahovat domy, zeleň, parkování a vybavení. |
| **Parcela** | Pozemek nebo půdorysná plocha určená pro konkrétní budovu či veřejný objekt. |
| **Typologie budovy** | Klasifikace budovy podle funkce, výšky, půdorysu a okolního prostředí. |
| **Uliční síť** | Prostorové propojení silnic, chodníků, cyklostezek a přístupových cest. |
| **Uzel** | Bod propojení komunikací, například křižovatka nebo vjezd. |
| **Hrana** | Úsek komunikace mezi dvěma uzly s parametry šířky, povrchu a průjezdnosti. |
| **Waypoint** | Cílový bod trasy NPC nebo vozidla. |
| **Living world** | Systém řízení NPC, zvířat, ambientních vozidel a jejich reakcí. |
| **Vehicle system** | Systém hráčem ovládaných vozidel, fyzikálního modelu jízdy a jízdních režimů. |
| **Ambientní doprava** | Vozidla řízená autonomní simulací živého světa, nikoli hráčským ovládáním. |
| **Isometric grid** | Izometrická projekce a stavební mřížka pro umisťování objektů. |
| **Seed** | Počáteční hodnota deterministického generátoru náhodných hodnot. |
| **Konfigurace** | Data určující parametry světa, objektů nebo chování. |
| **EventBus** | Typovaný mechanismus pro publikování a odběr aplikačních událostí. |

---

## 4. Město a procedurální zástavba

### 4.1 Zvětšení města na 4× plochu

**Implementovaný stav:** město má čtyřnásobnou hratelnou plochu vůči předchozí mapě. Oba rozměry byly zvětšeny 2×, herní měřítko objektů zůstalo zachováno.

To znamená zvětšit oba rozměry mapy 2×, nikoli roztáhnout modely nebo vzdálenosti mezi jednotlivými detaily bez zachování měřítka.

| Parametr | Před rozšířením | Aktuální implementace |
|---|---:|---:|
| X | −54 až +54 m | −108 až +108 m |
| Z | −42 až +42 m | −84 až +84 m |
| Šířka mapy | 108 m | 216 m |
| Výška mapy | 84 m | 168 m |
| Plocha | 9 072 m² | 36 288 m² |
| Poměr plochy | 1× | **4×** |

Jedna herní jednotka nadále odpovídá přibližně jednomu metru. Budovy, vozidla, chodníky a další objekty si ponechají reálné vzájemné měřítko. Zvětšuje se město, nikoli velikost jeho obsahu.

Rozšíření je realizováno jako skutečná geometrie: prodloužená hlavní komunikace, 16 obytných ulic, chodníky, křižovatky, nová budovová zástavba, kolize, ambientní provoz a GPS. Obecný generátor libovolných bloků a parcel ale zatím implementován není.

### 4.2 Struktura města

Město se rozdělí do několika logických čtvrtí. Výchozí návrh:

| Čtvrť | Charakter | Typická zástavba |
|---|---|---|
| **A — Panelové sídliště** | Hustší obytná část s vnitrobloky a parkováním. | Panelové domy, menší služby, dětská hřiště. |
| **B — Obytná čtvrť** | Nižší a klidnější zástavba. | Bytové domy, řadové a rodinné domy, zahrady. |
| **C — Centrum služeb** | Vyšší pěší aktivita a obslužná doprava. | Obchody, pekárna, lékárna, restaurace, pošta, úřad. |
| **D — Veřejná vybavenost** | Budovy s větším dosahem pro obyvatele. | Škola, školka, zdravotní středisko, kulturní dům, sportoviště. |
| **E — Průmyslová a servisní zóna** | Provozní a zásobovací část města. | Dílny, sklady, garáže, servis, menší průmyslové haly. |
| **F — Rekreační a zelená zóna** | Klidový veřejný prostor. | Park, hřiště, pěší cesty, zeleň, vodní prvek. |

Čtvrti nemusí mít pevně dané hranice podle světových stran. Rozmístění určí generátor a konfigurace. Každá čtvrť však musí mít jasné napojení na okolní uliční síť.

### 4.3 Topologie ulic a bloků

**Cílový návrh.** Uliční síť bude reprezentována grafem:

- **Uzly** — křižovatky, konce ulic, vjezdy, napojení parkovišť a pěší přechody.
- **Hrany** — silnice, chodníky, cyklostezky a servisní trasy mezi uzly.
- **Bloky** — plochy vymezené hranami, uvnitř kterých vzniká zástavba, zeleň a veřejný prostor.
- **Parcely** — místa určená pro konkrétní typ budovy nebo veřejného objektu.

Pravidla topologie:

1. **Kompaktnost** — několik navazujících ulic tvoří jeden čitelný městský celek.
2. **Hierarchie** — hlavní třídy, sběrné komunikace, místní ulice a pěší prostory mají odlišnou funkci.
3. **Návaznost** — každá obslužná větev má vazbu na síť nebo jasný důvod, proč končí.
4. **Průchodnost** — silnice, chodníky, přechody a vstupy navazují bez nechtěných bariér.
5. **Determinismus** — stejná konfigurace a seed mají vytvořit stejný výsledek.
6. **Konzistence** — renderování, kolize, doprava a GPS vycházejí ze stejných prostorových dat.
7. **Čitelnost** — hráč se dokáže orientovat podle charakteru čtvrtí, ulic a orientačních bodů.

**Návrhové schéma:**

~~~text
┌──────────────────────┐       ┌──────────────────────┐
│  A — PANELOVÉ DOMY   │───────│  B — BYTOVÁ ČTVRŤ   │
│  vnitrobloky, služby │       │  nízká zástavba      │
└──────────┬───────────┘       └──────────┬───────────┘
           │                              │
═══════════╪══════════════════════════════╪═══════════
             HLAVNÍ MĚSTSKÁ TŘÍDA
═══════════╪══════════════════════════════╪═══════════
           │                              │
┌──────────┴───────────┐       ┌──────────┴───────────┐
│ C — CENTRUM SLUŽEB   │───────│ D — VEŘEJNÁ VYBAV. │
│ obchody, restaurace  │       │ škola, zdravotnictví│
└──────────┬───────────┘       └──────────┬───────────┘
           │                              │
       ┌───┴───────────────┐      ┌───────┴────────────┐
       │ E — SERVIS /      │──────│ F — PARK A ZELEŇ  │
       │ PRŮMYSL           │      │ pěší trasy, hřiště │
       └───────────────────┘      └────────────────────┘
~~~

### 4.4 Typy budov

Město musí používat několik odlišných typů budov. Typ budovy určuje její funkci, půdorys, výšku, vstupy, okolí, kolize a případnou interakci.

| Kategorie | Typ budovy | Typické vlastnosti |
|---|---|---|
| **Obytná** | Panelový dům | 4–12 podlaží, opakované sekce, balkony, vstupní lobby. |
| **Obytná** | Věžový bytový dům | Menší půdorys, větší výška, výrazná vertikální silueta. |
| **Obytná** | Nízký bytový dům | 2–4 podlaží, menší počet bytů, vstup z ulice nebo dvora. |
| **Obytná** | Řadový dům | Opakované úzké parcely, sdílené boční stěny, malé předzahrádky. |
| **Obytná** | Rodinný dům | Samostatný půdorys, zahrada, plot a příjezd. |
| **Občanská vybavenost** | Škola | Větší půdorys, vstupní prostor, hřiště a oplocení. |
| **Občanská vybavenost** | Mateřská škola | Nižší budova, bezpečný dvůr a zahrada. |
| **Občanská vybavenost** | Zdravotní středisko | Přístup z hlavní nebo sběrné ulice, vyhrazené parkování. |
| **Občanská vybavenost** | Úřad / pošta | Veřejný vstup, obslužná plocha a orientační značení. |
| **Občanská vybavenost** | Kulturní dům | Větší veřejný prostor, sál a předprostor. |
| **Komerční** | Samostatný obchod | Výloha, vstup z chodníku, zásobovací přístup. |
| **Komerční** | Obchodní řadový blok | Několik provozoven v jednom uličním parteru. |
| **Komerční** | Restaurace / kavárna | Vstup, výloha a možnost venkovního posezení. |
| **Komerční** | Supermarket | Větší půdorys a parkoviště. |
| **Servisní** | Autoservis / dílna | Vrata, manipulační plocha a příjezd vozidel. |
| **Servisní** | Garážový blok | Opakované garážové jednotky a přístupová komunikace. |
| **Průmyslová** | Skladová hala | Velký jednoduchý půdorys, zásobovací rampa. |
| **Průmyslová** | Menší výrobní hala | Provozní vstupy a oddělená obslužná doprava. |
| **Veřejný prostor** | Zastávka / přístřešek | Přístup z chodníku a místo pro čekání. |
| **Veřejný prostor** | Parkovací dům | Vertikální nebo plošné parkování s vjezdem. |

Každý typ budovy musí být definován samostatnou specifikací. Generátor nemá vytvářet všechny budovy jako jednu univerzální krabici s náhodnou výškou.

#### Parametry budovy

| Atribut | Význam |
|---|---|
| `id` | Stabilní identifikátor objektu |
| `type` | Typ budovy z katalogu |
| `function` | Obytná, komerční, veřejná, servisní nebo průmyslová funkce |
| `footprint` | Půdorys a rozměry |
| `floors` | Počet podlaží |
| `orientation` | Natočení vůči parcele nebo ulici |
| `entrances` | Jeden nebo více vstupů a jejich orientace |
| `roofType` | Typ střechy |
| `facadeVariant` | Varianta fasády |
| `parkingDemand` | Odhad potřeby parkování |
| `accessType` | Pěší, osobní automobil, zásobování nebo kombinace |
| `seed` | Lokální seed vizuální variace |

### 4.5 Pravidla umisťování budov

1. **Vazba na ulici** — hlavní vstup směřuje k chodníku, cestě nebo vstupnímu prostoru.
2. **Odstupy** — mezi domy zůstávají průchody, průhledy a přístup pro údržbu.
3. **Veřejný vnitroblok** — vnitřní prostor bloku není automaticky zastavěn.
4. **Nekolidování** — půdorysy domů nesmí kolidovat s komunikací ani s jinou budovou.
5. **Funkční sousedství** — škola má mít bezpečný přístup, obchod pěší vazbu a průmyslová hala zásobovací trasu.
6. **Variace** — výška, délka, fasáda a detaily se mohou lišit, ale zachovávají místní typologii.
7. **Přístupnost** — vstupy, chodníky a bezbariérové trasy musí tvořit souvislou cestu.
8. **Parkování** — potřeba parkování se odvozuje od typu objektu a jeho funkce.

### 4.6 Veřejný prostor a zeleň

Každá čtvrť může obsahovat:

- menší náměstí nebo rozšířený uliční prostor,
- park a stromové aleje,
- dětské hřiště,
- pěší spojky mezi bloky,
- lavičky, odpadkové koše a veřejné osvětlení,
- kontejnery a recyklační místa,
- zastávky veřejné dopravy,
- cyklostojany a parkovací místa.

Objekty veřejného prostoru musí mít samostatná data a kolizní pravidla. Vizuální model nesmí být jediným zdrojem informace o průchodnosti.

---

## 5. Ulice a doprava

### 5.1 Katalog typů ulic

Město musí používat více typů ulic. Typ určuje šířku, počet pruhů, provoz, rychlost, okolní vybavení a povolené účastníky.

| Typ ulice | Návrhová šířka | Provoz | Typické okolí |
|---|---:|---|---|
| **Hlavní městská třída** | 12–18 m | Dva směry, zpravidla dva až čtyři pruhy | Obchody, zastávky, výrazná zástavba |
| **Sběrná komunikace** | 9–13 m | Dva směry, napojení čtvrtí | Bytové domy, veřejné budovy |
| **Obytná ulice** | 6–8 m | Dva směry, nízká rychlost | Bytové domy, rodinné domy |
| **Klidná / sdílená ulice** | 4,5–6 m | Přednost pěších, pomalý provoz | Vnitrobloky, obytné zóny |
| **Jednosměrná ulice** | 4–6 m | Jeden směr | Centrum, hustá zástavba |
| **Servisní komunikace** | 4–7 m | Omezený provoz | Garáže, sklady, zásobování |
| **Parkovací komunikace** | 5–7 m | Nízká rychlost, manévrování | Parkoviště a garážové bloky |
| **Pěší zóna** | 3–10 m | Pěší, servisní vozidla s omezením | Centrum a veřejné prostory |
| **Chodník** | 1,8–3,5 m | Pěší | Po obou stranách ulic podle typu |
| **Cyklostezka** | 2–4 m | Cyklisté, případně pěší dle režimu | Parky, hlavní spojení čtvrtí |

Rozměry jsou návrhové rozsahy pro herní geometrii, nikoli právní nebo projektové normy. Konkrétní šířka závisí na počtu pruhů, parkování, chodnících a okolní zástavbě.

### 5.2 Atributy uliční hrany

| Atribut | Význam |
|---|---|
| `id` | Stabilní identifikátor úseku |
| `from` / `to` | Identifikátory počátečního a koncového uzlu |
| `streetType` | Typ ulice z katalogu |
| `width` | Celková šířka |
| `lanes` | Počet jízdních pruhů |
| `direction` | Obousměrná / jednosměrná |
| `speedLimit` | Cílová nebo maximální rychlost |
| `surface` | Povrch vozovky |
| `sidewalks` | Chodníky a jejich šířky |
| `bikeAccess` | Povolení cyklistické dopravy |
| `vehicleAccess` | Typy povolených vozidel |
| `parking` | Režim parkování |
| `priority` | Dopravní priorita úseku |

### 5.3 Pravidla uliční sítě

1. Hlavní třída propojuje hlavní části města.
2. Sběrné komunikace přivádějí dopravu do jednotlivých čtvrtí.
3. Obytné ulice obsluhují bloky a parkování.
4. Jednosměrky musí mít jasné napojení a značení.
5. Servisní komunikace nesmí být automaticky používána běžnou dopravou jako zkratka.
6. Pěší zóny nesmí být průjezdné pro běžný automobilový provoz.
7. Cyklostezky tvoří souvislé úseky a bezpečná napojení.
8. Každý uzel musí definovat povolené návaznosti hran.
9. Křižovatky musí mít jednoznačné směrové vazby.
10. Trasy NPC, vozidel a GPS musí vycházet z jednoho zdroje prostorových dat.

### 5.4 Dopravní prvky

Ulice mohou obsahovat:

- přechody pro chodce,
- semafory,
- zastávky autobusů,
- dopravní značky a vodorovné značení,
- ostrůvky a zpomalovací prvky,
- parkovací zálivy,
- nakládací a vykládací místa,
- cyklopruhy,
- veřejné osvětlení.

Základní demo může používat zjednodušené chování. Důležité je, aby geometrie a datový model už umožňovaly pozdější rozšíření pravidel.

### 5.5 Současný stav dopravy

**Částečně implementováno.** Geometrie, povrchy a dopravní trasy jsou z velké části sdílené přes `src/core/locomotion.ts`. Ambientní automobily jedou pravou stranou po vybraných vodorovných trasách, zpomalují a reagují na některé překážky a přechody. Svislé ulice zatím netvoří plně průjezdnou síť s autonomním zatáčením do všech směrů.

**Návrh dalšího kroku:** vytvořit graf uzlů a hran nad současnou geometrií. Nejdříve namapovat stávající komunikace na graf, poté doplnit chybějící spojnice a teprve následně přidávat nové čtvrti. Tím se omezí riziko, že se současné ulice, kolize a GPS rozejdou.

---

## 6. Vozidla a parkování

### 6.1 Dva typy vozidel

Projekt rozlišuje dvě nezávislé skupiny vozidel. Nesmí se zaměňovat jejich stav ani způsob aktualizace.

| Systém | Modul | Funkce |
|---|---|---|
| Ambientní doprava | `src/core/livingWorld.ts` | Autonomní vozidla jedoucí po trasách čtvrti |
| Hráčem řízená vozidla | `src/core/vehicleSystem.ts` | Nastoupení, řízení, fyzika, kolize, garáž, závody a drift |

Ambientní doprava aktuálně obsahuje osm vozidel. Systém hráčem řízených vozidel definuje čtyři samostatné typy: Škoda 105 L, Škoda Favorit 136 L, Škoda 120 L ve služebním provedení a Tatra 815 S1.

### 6.2 Hráčem řízená vozidla

Hráčem řízené vozidlo má definici typu (`VehicleSpec`) a runtime stav (`VehicleState`).

Důležité vlastnosti:

- Rozměry, hmotnost, rozvor a poloměr kol.
- Výkon, točivý moment a maximální rychlost.
- Typ pohonu a parametry řízení.
- Rychlost, boční rychlost, natočení, otáčky a převod.
- Plyn, brzda, ruční brzda a boost.
- Stav motoru, světel, výstražných světel a poškození.
- Asistenční systémy a údaje pro jízdní statistiky.

**Koncepční průběh jízdy:**

~~~text
IDLE → ACCELERATE → CRUISE → BRAKE → STOPPED
                 ↘ AVOIDING ↗
~~~

Jde o vysvětlující diagram, nikoli o výčet samostatných enum hodnot v aktuálním kódu.

### 6.3 Základní jízdní pravidla

1. Vozidlo reaguje na plyn, brzdu a řízení.
2. Brzdná síla a přilnavost se mění podle povrchu a parametrů vozidla.
3. Vozidlo respektuje vlastní rozměry při kolizích se statickými objekty.
4. Vozidlo používá podepsanou podélnou rychlost — jízda vpřed a vzad jsou odlišné směry.
5. Zpátečka se aktivuje po odpovídajícím brzdném vstupu a vozidlo musí nejprve zpomalit.
6. Při změně směru se nesmí převodovka přepínat nekontrolovaně během pohybu.
7. Světla, brzdové lampy, obrysová a couvací světla reagují na stav vozidla.
8. Oprava nebo reset vozidla nesmí zanechat staré hodnoty rychlosti a natočení.
9. Ambientní doprava a hráčem řízená vozidla používají vlastní logiku; vzájemné kolize musí být řešeny přes jasně určené rozhraní.

### 6.4 Ambientní doprava

Ambientní vozidla jsou součástí živého světa. Jejich základní chování:

- Drží přidělený jízdní směr a trasu.
- Udržují cílovou rychlost.
- Reagují na chodce a některé překážky.
- Při zpomalení nebo zastavení aktualizují vlastní stav brzdění.
- Pohyb kol a vizuální reakce navazují na rychlost.

**Budoucí rozšíření:** grafová navigace, změna jízdního pruhu, zatáčení na křižovatkách, parkování, přednost a koordinace s vozidly ovládanými hráčem.

### 6.5 Parkování a logistika

Parkovací místa mají být samostatná prostorová data. Každé místo má:

- stabilní identifikátor,
- polohu a orientaci,
- rozměry,
- přístupovou komunikaci,
- stav obsazenosti,
- volitelnou kategorii (rezidentní, návštěvnické, servisní, vyhrazené).

Potřeba parkování se odvozuje od typu budovy. Rodinné domy mají individuální stání nebo garáž; panelové domy a bytové bloky sdílená parkoviště; obchodní a veřejné budovy návštěvnická stání; průmyslové provozy manipulační a zásobovací plochy.

Vozidlo může dostat parkovací místo jako cíl. Samotné parkování má být samostatný manévr s kontrolou kolizí, nikoli teleportace do cílové polohy.

---

## 7. Živý svět a chování

### 7.1 NPC

NPC jsou řízena modulem `src/core/livingWorld.ts`. Základní datový model `NpcEntity` obsahuje identitu, vzhled, polohu, rychlost, aktivitu, waypointy a časování rutiny.

Aktuální aktivity zahrnují chůzi, nakupování, odpočinek, rozhovor, venčení psa, prodej novin, telefonování, čtení, kontrolu okolí, čekání, zametání, kouření, krmení holubů a pozdrav.

**Koncepční stavový automat:**

~~~text
IDLE → WALKING → ARRIVED → IDLE
          │
          └──→ REACTING → WALKING
~~~

| Stav | Chování |
|---|---|
| `IDLE` | NPC stojí, čeká nebo odpočívá. |
| `WALKING` | NPC se pohybuje k dalšímu waypointu. |
| `ARRIVED` | NPC dosáhlo cíle a provádí aktivitu nebo čeká. |
| `REACTING` | NPC reaguje na hráče, překážku nebo jiný podnět. |

Tento diagram je návrhové zjednodušení; aktuální aktivity a waypointy jsou reprezentovány konkrétními datovými poli, nikoli tímto jednotným enumem.

Pravidla:

1. NPC se pohybují po chodnících a pěších trasách.
2. Trasa může obsahovat zastávky u obchodů, domu, přechodu nebo veřejného prostoru.
3. Pohyb respektuje statické překážky a další účastníky světa.
4. NPC reaguje na hráče a vybrané události.
5. Rychlost, vzhled a rutina jsou součástí datové entity nebo specifikace.
6. Rutiny musí zohledňovat nové čtvrti, jinak hrozí, že NPC budou chodit pouze v původním malém prostoru.

**Aktuální rozsah:** živý svět obsahuje 15 NPC s denními rutinami a aktivitami. Přesné počty a trasy ověřuj proti `createInitialLivingWorld()`, protože se mohou vývojem měnit.

### 7.2 Zvířata

Aktuální svět obsahuje:

| Druh | Počet | Základní chování |
|---|---:|---|
| Psi | 2 | Vazba na majitele, chůze a reakce |
| Kočky | 3 | Sezení, chůze a odpočinek v okolí domova |
| Holubi | 12 | Zobání, chůze a rozlet při vyrušení |

Zvířata mají vlastní datové entity a časování. Jejich chování nemá být pevně svázáno s vykreslením modelu.

### 7.3 Rutiny mezi čtvrtěmi

Po rozšíření mapy musí NPC dostat cíle napříč novým městem. Rutiny mohou propojit:

- bydliště a zaměstnání,
- bydliště a školu,
- bydliště a obchody,
- zastávku a veřejné instituce,
- park, hřiště a rekreační zónu,
- servisní a průmyslové provozy.

Trasy nesmějí být pouze přímé spojnice přes geometrii. Mají využívat chodníky, přechody a veřejné průchody. Pro delší město je vhodné oddělit plánování trasy od samotného pohybu.

### 7.4 Systémová připravenost

**Návrhové rozhraní:**

~~~ts
interface BehaviorContext {
  deltaTime: number;
  worldTime: number;
  events: readonly WorldEvent[];
}

interface Behavior {
  readonly type: string;
  update(context: BehaviorContext): void;
  onEvent?(event: WorldEvent): void;
}

interface BehaviorFactory {
  create(config: BehaviorConfig): Behavior;
}
~~~

Toto rozhraní je cílová abstrakce, nikoli aktuální export z `livingWorld.ts`. Nový registr chování zaváděj až tehdy, kdy bude potřeba skutečně vyměňovat nebo skládat více typů chování bez úpravy hlavního simulačního modulu.

---

## 8. Architektura a datový model

### 8.1 Oddělení odpovědností

| Modul | Odpovědnost | Stav |
|---|---|---|
| `src/core/locomotion.ts` | Prostorové konstanty čtvrti, překážky, povrchy, pohyb postavy a interakce | Implementováno |
| `src/core/isometricGrid.ts` | Izometrická projekce, grid, umisťování a validace stavebních prvků | Implementováno |
| `src/core/livingWorld.ts` | NPC, zvířata, ambientní doprava, rutiny a interakce | Implementováno |
| `src/core/vehicleSystem.ts` | Hráčem řízená vozidla, jízdní model, kolize a jízdní režimy | Implementováno |
| `src/core/physics.ts` | Sdílené výpočty pohybu, tření, kolizí a impulsů | Implementováno |
| `src/core/eventBus.ts` | Typovaný aplikační EventBus | Implementováno |
| `src/scene/*` | Three.js vykreslení, geometrie, světla, modely a vizuální synchronizace | Implementováno |
| Budoucí generátor města | Generace grafu ulic, bloků, parcel a zástavby z konfigurace | Návrh |
| Budoucí konfigurační vrstva | Načítání a validace konfigurace města | Návrh |

### 8.2 Tok dat

~~~text
              WORLD CONFIG / SEED
                       │
                       ▼
              CITY GENERATOR
                       │
             WORLD DEFINITION
                       │
          ┌────────────┼─────────────┐
          ▼            ▼             ▼
      LOCOMOTION   LIVING WORLD  VEHICLE SYSTEM
          │            │             │
          └────────────┼─────────────┘
                       ▼
                SANDBOX VIEWPORT
                       │
            ┌──────────┴──────────┐
            ▼                     ▼
        THREE.JS SCENE        REACT HUD / UI
            │                     │
            └──────────┬──────────┘
                       ▼
                PLAYER INTERACTION
~~~

Zásady:

- Core moduly vlastní simulační data a pravidla.
- Scene vrstva vykresluje stav a převádí uživatelský vstup na příslušné příkazy.
- React komponenty zobrazují stav a vyvolávají callbacky; nemají samostatně simulovat fyziku.
- Stejná prostorová data se mají používat pro scénu, kolize, navigaci a GPS.
- Dlouhodobé ukládání nesmí být závislé na referencích na Three.js objekty.

### 8.3 Budoucí topologický model

~~~ts
type StreetType =
  | 'arterial'
  | 'collector'
  | 'residential'
  | 'shared'
  | 'one_way'
  | 'service'
  | 'parking'
  | 'pedestrian'
  | 'cycleway';

type BuildingType =
  | 'panel_block'
  | 'tower_block'
  | 'low_rise_apartment'
  | 'row_house'
  | 'family_house'
  | 'shop'
  | 'supermarket'
  | 'restaurant'
  | 'school'
  | 'kindergarten'
  | 'clinic'
  | 'office'
  | 'cultural'
  | 'garage'
  | 'workshop'
  | 'warehouse'
  | 'industrial_hall';

interface StreetNode {
  id: string;
  x: number;
  z: number;
  kind: 'junction' | 'dead_end' | 'entrance' | 'parking';
}

interface StreetEdge {
  id: string;
  from: string;
  to: string;
  type: StreetType;
  width: number;
  lanes: number;
  speedLimit: number;
  oneWay: boolean;
  surface: string;
}

interface CityBlock {
  id: string;
  districtId: string;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  parcelIds: string[];
}

interface BuildingDefinition {
  id: string;
  blockId: string;
  type: BuildingType;
  x: number;
  z: number;
  orientation: 0 | 90 | 180 | 270;
  width: number;
  depth: number;
  floors: number;
  entranceSide: 'north' | 'east' | 'south' | 'west';
  seed: number;
}
~~~

Jde o budoucí kontrakty. Před implementací je nutné určit autoritativního vlastníka dat, validaci a migrace.

### 8.4 Cílové konfigurační schéma

Následující JSON je návrhový příklad. Není současným souborem z repozitáře.

~~~json
{
  "schemaVersion": 1,
  "world": {
    "seed": 12345,
    "scale": 1,
    "bounds": {
      "minX": -108,
      "maxX": 108,
      "minZ": -84,
      "maxZ": 84
    },
    "targetAreaMultiplier": 4
  },
  "districts": {
    "panelHousing": true,
    "lowRiseHousing": true,
    "cityCenter": true,
    "publicFacilities": true,
    "industrial": true,
    "parks": true
  },
  "streets": {
    "mainArterials": 2,
    "collectors": 4,
    "residentialLoops": 8,
    "serviceRoads": 4,
    "pedestrianLinks": true,
    "cycleways": true
  },
  "traffic": {
    "ambientVehicleCount": 24,
    "rightHandTraffic": true
  },
  "livingWorld": {
    "npcCount": 45,
    "dogs": true,
    "cats": true,
    "pigeons": true
  }
}
~~~

Počty ulic a živých entit v příkladu jsou orientační výchozí hodnoty pro větší mapu, nikoli finální výkonové limity. Musí být ověřeny v reálném běhu.

### 8.5 Konfigurační soubory

Cílové rozdělení:

| Soubor | Obsah | Stav |
|---|---|---|
| `config/world.json` | Rozměry města, seed a měřítko | Návrh |
| `config/districts.json` | Typy a rozložení čtvrtí | Návrh |
| `config/streets.json` | Uliční síť, šířky a povrchy | Návrh |
| `config/traffic.json` | Ambientní doprava a pravidla provozu | Návrh |
| `config/behavior.json` | Rutiny a chování NPC a zvířat | Návrh |
| `config/buildings.json` | Typy budov, půdorysy a fasády | Návrh |
| `config/vehicles.json` | Parametry ambientních a hráčských vozidel | Návrh |

Konfiguraci nerozděluj do mnoha souborů jen kvůli formě. Struktura má odpovídat skutečnému vlastnictví dat.

### 8.6 Deterministická generace

Generátor města má používat jeden globální seed a odvozené lokální seedy pro jednotlivé čtvrti, bloky a budovy.

Doporučený princip:

1. Vygenerovat topologii ulic.
2. Vytvořit bloky z uzavřených ploch uliční sítě.
3. Rozdělit bloky na parcely.
4. Vybrat typ funkce bloku a povolené typy budov.
5. Umístit budovy podle půdorysů, odstupů a napojení na ulici.
6. Doplnit parkování, chodníky, zeleň a veřejné vybavení.
7. Vytvořit pěší a automobilové trasy.
8. Vytvořit GPS a navigační data ze stejné definice světa.
9. Ověřit kolize, návaznost ulic a dosažitelnost vstupů.

Stejný seed a stejná verze schématu musí vytvořit stejná prostorová data. Změna algoritmu generace má mít vlastní verzi, aby bylo možné rozlišit změnu seedu od změny pravidel.

---

## 9. Rozšiřitelnost a roadmapa

### 9.1 Zásady rozšiřování

| Oblast | Rozšíření | Odpovědnost |
|---|---|---|
| Prostor | Graf ulic, uzly, hrany, bloky, parcely | Budoucí generátor města |
| Čtvrti | Obytná, centrum, veřejná vybavenost, průmysl, park | Konfigurace města |
| Budovy | Katalog typů, vstupy, interiéry, fasády | Prostorová data + scene |
| Doprava | Trasy, křižovatky, parkování a pravidla | `livingWorld.ts`, `vehicleSystem.ts` |
| Chování | Nové rutiny, reakce, profese | `livingWorld.ts` |
| Události | Typované systémové eventy | `eventBus.ts` a lokální systémy |
| Konfigurace | Validace, verze a migrace | Budoucí konfigurační vrstva |
| Prezentace | GPS, HUD, vizualizace stavu | `src/components`, `src/scene` |

### 9.2 Doporučená roadmapa

| Fáze | Obsah | Výstup |
|---|---|---|
| **F0 — Stabilizace základu** | Sjednotit prostorové konstanty, opravit duplicity a ověřit kolize i průchodnost. | Stabilní současná čtvrť |
| **F1 — Rozšíření mapy** | **Implementováno** — 216 × 168 m, prodloužené komunikace, 16 obousměrných lokálních tras a rozšířená GPS. | Město o 4× ploše |
| **F2 — Uliční graf** | **Částečně** — sdílený seznam 16 propojených tras a jejich křižovatek existuje; obecný graf uzlů a hran zatím ne. | Jednotná topologie |
| **F3 — Katalog budov a čtvrtí** | **Částečně** — 12 nových statických budov používá sedm typů; univerzální parcelace, více samostatných čtvrtí a interiéry chybí. | Rozmanitá zástavba |
| **F4 — Deterministický generátor** | Z konfigurace a seedu sestavit bloky, budovy a veřejný prostor. | Opakovatelná generace |
| **F5 — Rozšířená doprava** | Trasy přes křižovatky, zatáčení, parkování a koordinace účastníků. | Propojená doprava |
| **F6 — Rutiny a interakce** | Rozšířit plánování NPC a interakce s budovami napříč mapou. | Živější město |
| **F7 — Prostředí** | Denní cyklus, počasí, zvuková režie a sezónní změny. | Atmosféra města |
| **F8 — Herní systémy** | Ekonomika, inventář, příběh a questy. | Rozšířená hratelnost |
| **F9 — Multiplayer** | Síťová synchronizace až po stabilizaci autoritativního simulačního modelu. | Volitelný síťový režim |

Roadmapa je pořadí doporučených závislostí, nikoli závazek implementovat všechny fáze.

---

## 10. Akceptační kritéria dema

Stav kritérií popisuje aktuální základ, nikoli automaticky dokončenou cílovou vizi.

| ID | Kritérium | Aktuální stav |
|---|---|---|
| **K1** | Město má 4× plochu oproti původnímu základu při zachování měřítka. | **Implementováno** — mapa má 216 × 168 m oproti původním 108 × 84 m. |
| **K2** | Město obsahuje několik propojených čtvrtí. | **Částečně** — rozšířená oblast má smíšenou zástavbu, ale nemá ještě samostatný datový model šesti čtvrtí. |
| **K3** | Město používá více typů budov s odlišným půdorysem a funkcí. | **Částečně** — jsou přidány rodinné domy, škola, obchody, ordinace, administrativa, dílna a garáže; nové okrajové budovy nemají interiéry. |
| **K4** | Uliční síť obsahuje několik typů ulic a je propojená. | **Částečně** — hlavní komunikace a 16 obousměrných obytných tras jsou propojené; katalog dalších tříd ulic a obecný uzlový graf chybí. |
| **K5** | Budovy jsou orientované k přístupům a nepřekrývají se. | **Částečně** — vybrané budovy mají data, geometrii, vstupy a kolize; obecná parcelace není hotová. |
| **K6** | Silniční síť je průjezdná a sdílená s dopravou. | **Částečně** — hráčská jízda a vybrané ambientní trasy fungují; kompletní síťové zatáčení chybí. |
| **K7** | Vozidla se pohybují a reagují na překážky. | **Částečně** — hráčská vozidla mají jízdní model a kolize, ambientní doprava vlastní omezené reakce. |
| **K8** | NPC se pohybují po pěších trasách a reagují na okolí. | **Částečně** — rutiny, waypointy a reakce existují; nejde o obecný navigační systém. |
| **K9** | Hlavní parametry světa jsou řízeny konfigurací. | **Částečně** — data jsou převážně v TypeScript modulech, externí konfigurační vrstva chybí. |
| **K10** | Demo je hratelné a čitelné v izometrii i dalších pohledech. | **Implementováno** — herní režimy a kamery jsou součástí aplikace. |
| **K11** | Dokumentace odpovídá implementaci a rozlišuje hotové funkce od návrhu. | **Průběžně** — aktualizovat při každé změně veřejných dat a ovládání. |

### 10.1 Podmínky přijetí změny

Každá větší změna světa musí splnit:

- Neporuší existující souřadnicový systém X/Z ani měřítko scény.
- Nezavede rozdílnou polohu stejného objektu v renderování, kolizích a GPS.
- Má test pro novou logiku nebo alespoň aktualizovaný test existujícího chování.
- Zachová možnost spustit aplikaci v produkčním buildu na projektové base cestě.
- Aktualizuje dokumentaci, pokud mění veřejné chování, datový model nebo ovládání.
- Rozšíření hranic města zahrnuje skutečné objekty a propojení, nikoli pouze větší prázdný prostor.
- Každá nová čtvrť má přístup po silnici nebo pěší trase a je dosažitelná z existující části města.
- Každá nová budova má určený půdorys a kolizní stopu. U nových okrajových typů je interiér a přístupný vstup zatím mimo implementovaný rozsah.
- Každá obytná trasa je napojená na síť a používá společnou definici pro geometrii, dopravu a GPS. Rozlišení více kategorií ulic je další krok.

---

## 11. Přílohy

### 11.1 Mapování na soubory

| Sekce | Hlavní soubor |
|---|---|
| Prostor, ulice a překážky | `src/core/locomotion.ts` |
| Živý svět, NPC a ambientní vozidla | `src/core/livingWorld.ts` |
| Hráčem řízená vozidla | `src/core/vehicleSystem.ts` |
| Izometrická projekce a stavební grid | `src/core/isometricGrid.ts` |
| Pohyb a kolize | `src/core/physics.ts` |
| Aplikační události | `src/core/eventBus.ts` |
| Vykreslování scény | `src/scene/SandboxViewport.tsx` a `src/scene/*` |
| Herní GPS | `src/components/CityRadar.tsx` |
| Uživatelské ovládání | `docs/OVLADANI.md` |
| Měřítko a mapa čtvrti | `docs/MAPA-A-GPS.md` |
| Technická architektura | `docs/ARCHITEKTURA.md` |

### 11.2 Související dokumentace

- `docs/README.md` — přehled aplikace, režimů a lokálního vývoje.
- `docs/ARCHITEKTURA.md` — technické vrstvy, datové toky, vývoj a CI.
- `docs/MAPA-A-GPS.md` — měřítko světa, ulice, objekty a herní GPS.
- `docs/OVLADANI.md` — klávesnice, gamepad, dotyk a režimy kamery.
- `docs/ROADMAP-100-BODU.md` — širší seznam plánovaných úkolů.

### 11.3 Verze dokumentu

| Verze | Změna |
|---|---|
| **1.0** | Základní návrh herního světa a popis jeho systémů. |
| **1.1** | Rozšíření zadání na město se 4× plochou, katalogem budov, typy ulic a více čtvrtěmi. |

Při dalších verzích zachovávej stabilní význam základních datových pojmů. Pokud se změní implementace, uprav nejprve odpovídající core kontrakt, testy a následně tento dokument.

---

> **Shrnutí.** Cílový svět je čtyřnásobně rozsáhlejší město při zachování reálného měřítka objektů. Tvoří ho několik charakterově odlišných čtvrtí, katalog obytných, komerčních, veřejných a průmyslových budov a uliční síť s hlavními třídami, sběrnými, obytnými, servisními a pěšími komunikacemi. Prostorová data mají být sdílená mezi generátorem, vykreslením, kolizemi, dopravou, NPC a GPS. Dokument odděluje existující implementaci od cílového návrhu a stanovuje pořadí dalšího rozvoje.
