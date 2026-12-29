# Mapa sídliště a herní GPS

## Měřítko a společný zdroj dat

Mapa se generuje ze sdílených parametrů v `src/core/locomotion.ts`. Jedna herní jednotka odpovídá jednomu metru. Hratelná oblast sahá od X = −54 m do X = +54 m a od Z = −42 m do Z = +42 m, tedy přibližně 108 × 84 m.

Z těchto dat se odvozují vykreslení, kolize hráče a NPC, povrchy, statické překážky, rozmístění zaparkovaných vozidel i kruhová GPS. Souřadnice X/Z jsou lokální souřadnice hry, nikoli živá GPS zařízení nebo geodata skutečné adresy.

## Dopravní síť

Hlavní komunikace leží mezi Z = 1,6 m a Z = 7,2 m a má šířku 5,6 m. Hlavní přechody jsou na osách X = −34, −26, −6, 6, 26 a 34 m.

Obytná síť má čtyři vodorovné ulice na Z = −29,5; −19; 21 a 29 m a čtyři svislé spojovací ulice na X = −34; −26; 26 a 34 m. Všechny obytné ulice mají šířku 4,2 m, chodníky 1,8 m, obrubníky a přechody na křižovatkách. Svislé ulice mají přechody i přes hlavní komunikaci.

Doprava používá pravostranný provoz. Na každé z osmi obytných ulic je jedno vozidlo v každém směru; čtyři dobová vozidla navíc obsluhují hlavní komunikaci. Celkem je v simulaci 20 jedoucích aut. Vozidla sledují osu trasy, drží jízdní pruh, brzdí před hráčem, chodci, psy a kočkami, dávají přednost na přechodech a svislé spojky ustupují vozidlům na hlavní východozápadní komunikaci.

Auta zatím na křižovatkách neodbočují a síť nepoužívá semaforový cyklus. Každá silnice má ale vlastní data osy, pruhů, rozsahu a přechodů, takže lze později doplnit křižovatkové řízení a linkové trasy bez přepisu základního pohybu.

## Budovy, parkování a uliční vybavení

Deset procedurálních panelových domů má čtyři až pět podlaží, širší půdorys, rytmus oken na obou hlavních fasádách, balkony, vstupní portály, střechy a funkční automatické dveře. Poloha vstupní fasády se odvozuje od nejbližší obytné ulice. Dva domy, které původně zasahovaly do hlavní komunikace, byly přesunuty do volného bloku.

Dvě parkovací kapsy mimo vozovky obsahují čtyři zaparkovaná auta. Parkovací plochy jsou zakreslené v GPS a mají odpovídající výšku povrchu i fyzické kolize vozidel. Čtyři původní garáže, šest recyklačních stanovišť, stromy, lavičky, koše, pouliční lampy a autobusová zastávka zůstávají součástí společného městského prostředí. Stromy a kontejnery mají samostatnou kontrolu odstupu od všech půdorysů budov a vstupních ploch; krajní jižní kontejnery jsou odsazené od základových přesahů paneláků.

## Živý svět a každodenní chování

Živý svět obsahuje 15 NPC, 2 psy, 3 kočky, 12 holubů a 20 jedoucích aut. Obyvatelé nakupují, venčí psy, roznášejí poštu, uklízejí, používají recyklaci a vracejí se do domů. Maminka s kočárkem používá širší kolizní obálku a bezbariérovou trasu. Zvířata reagují na hráče i pohyb dopravy; vozidla mají hmotnost, brzdění, odpružení a kolize.

## Kruhová GPS

Komponenta `src/components/CityRadar.tsx` vykresluje severem nahoru orientovanou kruhovou mapu o poloměru 40 m. Hráč je vždy uprostřed, šipka ukazuje jeho natočení. GPS přebírá ulice, přechody, budovy, dveře, garáže, parkovací kapsy, zaparkovaná auta, stromy a recyklační místa ze stejných dat jako 3D scéna. Průběžně doplňuje polohy NPC a jedoucích vozidel.

Kliknutí do kruhu nastaví bod zájmu a ukáže přímou vzdálenost; nejde o automatickou navigaci ani autopilota. Souřadnice X/Z jsou zobrazené v metrech.

## Seed světa a CRT nabídka

Hlavní menu používá rozhraní CRT-09 s volbami Start World, Load Seed, Traffic, Living NPC, Options a Exit. Seed se ukládá v prohlížeči a znovu inicializuje deterministickou ambientní populaci holubů a počáteční čas simulace. Seed zatím nemění pevnou geometrii ulic ani polohy budov; rozšíření na procedurální generování celé čtvrti je samostatná další vrstva.

## Rozšiřování herního světa

Novou čtvrť přidávej nejprve do dat v `locomotion.ts` a následně z těchto dat odvozuj geometrii, kolize, dopravu a GPS. Tím se zabrání rozdílům mezi tím, co hráč vidí, kam může dojít a kde se skutečně pohybují auta.

Připravené další vrstvy: odbočování a semafory, MHD linky a zastávky, další interiéry a výtahy, svoz odpadu, služby (policie, hasiči, nemocnice), další bloky paneláků, názvy ulic, orientační body, navigační trasy a rozšířený denní rozvrh obyvatel.
