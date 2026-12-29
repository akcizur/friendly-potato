# Mapa sídliště a herní GPS

## Měřítko a společný zdroj dat

Mapa se generuje ze sdílených parametrů v `src/core/locomotion.ts`. Jedna herní jednotka odpovídá jednomu metru. Hratelná oblast sahá od X = −108 m do X = +108 m a od Z = −84 m do Z = +84 m, tedy 216 × 168 m. Oproti předchozí mapě 108 × 84 m jde o čtyřnásobnou plochu při zachování měřítka 1 jednotka = 1 metr.

Z těchto dat se odvozují vykreslení, kolize hráče a NPC, povrchy, statické překážky, rozmístění zaparkovaných vozidel i kruhová GPS. Souřadnice X/Z jsou lokální souřadnice hry, nikoli živá GPS zařízení nebo geodata skutečné adresy.

## Dopravní síť

Hlavní komunikace leží mezi Z = 1,6 m a Z = 7,2 m a má šířku 5,6 m. Hlavní přechody jsou na osách X = −94, −74, −34, −26, −6, 6, 26, 34, 74 a 94 m.

Obytná síť má osm vodorovných ulic na Z = −72; −54; −29,5; −19; 21; 29; 54 a 72 m a osm svislých spojovacích ulic na X = −94; −74; −34; −26; 26; 34; 74 a 94 m. Všechny mají šířku 4,2 m, chodníky 1,8 m, obrubníky a přechody na křižovatkách. Svislé ulice jsou propojené také s hlavní komunikací.

Doprava používá pravostranný provoz. Na každé ze 16 obytných ulic je jedno vozidlo v každém směru; čtyři dobová vozidla navíc obsluhují hlavní komunikaci. Celkem je v simulaci 36 jedoucích aut. Vozidla drží jízdní pruh, brzdí před hráčem, chodci, psy a kočkami a dávají přednost na přechodech.

Na 72 napojeních obytných ulic a hlavní komunikace funguje synchronizovaný 28sekundový cyklus: východozápadní směr má zelenou, žlutou a ochrannou červenou fázi, poté dostávají zelenou severojižní spojky. Auta zastavují na červenou a na žlutou podle bezpečné brzdné vzdálenosti. Přibližně čtvrtina průjezdů zvolí deterministicky levou nebo pravou odbočku; vůz projede plynulou Bézierovou křivkou do napojené silnice, převezme její jízdní pruh i směr a pokračuje v dopravním proudu. Kolize a rychlost při zatáčení používají průběžnou orientaci vozu.

## Budovy, parkování a uliční vybavení

Deset procedurálních panelových domů má čtyři až pět podlaží, širší půdorys, rytmus oken na obou hlavních fasádách, balkony, vstupní portály, střechy a funkční automatické dveře. Poloha vstupní fasády se odvozuje od nejbližší obytné ulice. Dále je doplněno 12 kolizně aktivních budov: rodinné domy, škola, obchody, ordinace, administrativní budovy, dílna a garážový blok. Nové okrajové budovy mají odlišnou geometrii a fasádní prvky, ale zatím nemají přístupné interiéry.

Dvě parkovací kapsy mimo vozovky obsahují čtyři zaparkovaná auta. Parkovací plochy jsou zakreslené v GPS a mají odpovídající výšku povrchu i fyzické kolize vozidel. Čtyři původní garáže, šest recyklačních stanovišť, stromy, lavičky, koše, pouliční lampy a autobusová zastávka zůstávají součástí společného městského prostředí. Stromy a kontejnery mají samostatnou kontrolu odstupu od všech půdorysů budov a vstupních ploch; krajní jižní kontejnery jsou odsazené od základových přesahů paneláků.

## Živý svět a každodenní chování

Živý svět obsahuje 15 NPC, 2 psy, 3 kočky, 12 holubů a 36 jedoucích aut. Obyvatelé nakupují, venčí psy, roznášejí poštu, uklízejí, používají recyklaci a vracejí se do domů. Maminka s kočárkem používá širší kolizní obálku a bezbariérovou trasu. Zvířata reagují na hráče i pohyb dopravy; vozidla mají hmotnost, brzdění, odpružení a kolize.

## Kruhová GPS

Komponenta `src/components/CityRadar.tsx` vykresluje severem nahoru orientovanou kruhovou mapu o poloměru 40 m. Hráč je vždy uprostřed, šipka ukazuje jeho natočení. GPS přebírá ulice, přechody a všech 29 definic budov, včetně nových typů zástavby, dále dveře, garáže, parkovací kapsy, zaparkovaná auta, stromy a recyklační místa ze stejných dat jako 3D scéna. Průběžně doplňuje polohy NPC a jedoucích vozidel.

Kliknutí do kruhu nastaví bod zájmu a ukáže přímou vzdálenost; nejde o automatickou navigaci ani autopilota. Souřadnice X/Z jsou zobrazené v metrech.

## Seed světa a CRT nabídka

Hlavní menu používá rozhraní CRT-09 s volbami Start World, Load Seed, Traffic, Living NPC, Options a Exit. Seed se ukládá v prohlížeči a znovu inicializuje deterministickou ambientní populaci holubů a počáteční čas simulace. Seed zatím nemění pevnou geometrii ulic ani polohy budov; rozšíření na procedurální generování celé čtvrti je samostatná další vrstva.

## Rozšiřování herního světa

Novou čtvrť přidávej nejprve do dat v `locomotion.ts` a následně z těchto dat odvozuj geometrii, kolize, dopravu a GPS. Tím se zabrání rozdílům mezi tím, co hráč vidí, kam může dojít a kde se skutečně pohybují auta.

Připravené další vrstvy: MHD linky a zastávky, další interiéry a výtahy, svoz odpadu, služby (policie, hasiči, nemocnice), další bloky paneláků, názvy ulic, orientační body, navigační trasy a rozšířený denní rozvrh obyvatel.
