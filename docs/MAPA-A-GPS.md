# Mapa sídliště a herní GPS

## Měřítko herního světa

Mapa se generuje ze sdílených parametrů v `src/core/locomotion.ts`. Jedna herní jednotka odpovídá jednomu metru. Hratelná oblast sahá od X = −54 m do X = +54 m a od Z = −42 m do Z = +42 m, tedy přibližně 108 × 84 m. Po stejné geometrii se řídí renderování, pohyb, kolize a místní doprava.

Hlavní komunikace leží mezi Z = 1,6 m a Z = 7,2 m a má šířku 5,6 m. Obytné silnice mají šířku 4,2 m a osy na Z = −29,5; −19; 21 a 29 m, respektive X = −34; −26; 26 a 34 m. Chodníky mají šířku 1,8 m. Deset dalších panelových domů používá půdorysy, výšky a umístění uložené v parametrech čtvrti.

Rozměry jsou metrické parametry herní scény. Mapa nepoužívá živou GPS zařízení ani geodata reálné adresy; její souřadnice X/Z jsou lokální souřadnice hry.

## Kruhová GPS v gameplayi

Komponenta `src/components/CityRadar.tsx` vykresluje severem nahoru orientovanou kruhovou mapu o poloměru 40 m. Hráč je vždy uprostřed a šipka ukazuje jeho natočení. Mapa přebírá ulice, budovy, dveře, garáže, stromy a sběrná místa ze stejných dat jako zbytek scény. Průběžně doplňuje polohy NPC a aut. V rozšířeném jižním bloku má obyvatelka s kočárkem trasu od vchodu k recyklaci po chodníku a zpět.

Kliknutí do kruhu nastaví bod zájmu a ukáže přímou vzdálenost. GPS hráče nevede automaticky a nemění režim kamery. Souřadnice X/Z jsou zobrazené v metrech. Na úzkých displejích se mapa drží vpravo pod ovládáním kamery a stavový HUD vlevo začíná pod ovládáním, aby se prvky nepřekrývaly.

## Rozšíření mapy

Při rozšiřování čtvrti přidávej geometrii do parametrů v `locomotion.ts` a z nich odvozuj vykreslení, kolize, dopravu i GPS. Díky tomu značky na mapě odpovídají průchozím a pojízdným místům ve scéně. Nové vrstvy lze doplnit například o názvy ulic, orientační body nebo navigační trasu; současný bod zájmu slouží jen jako cíl bez autopilota.

## Stav demo základu

- Čtyři obytné komunikace v každém směru navazují na sebe v pravidelné síti; obytné ulice mají chodníky, obrubníky, přechody, lampy a recyklační místa.
- Deset procedurálních paneláků má čtyři nebo pět viditelných podlaží, sdílené kolize a funkční vstupní dveře. Další interiérová patra a výtahy pro tyto nové domy jsou rozšiřovací práce; výtahy jsou hotové v původních Panelácích A a B.
- Tři původní obchody zůstávají průchozí a obsluhované. Čtyři garáže mají model i kolizní stopu.
- Živý svět obsahuje 15 NPC, 8 jedoucích aut, 2 psy, 3 kočky a 12 holubů. Obyvatelé nakupují, venčí psy, roznášejí poštu, uklízejí a chodí ke kontejnerům; jedna obyvatelka s kočárkem používá bezbariérový chodník.
- Auta jezdí pravou stranou po hlavní komunikaci a všech čtyřech obytných vodorovných trasách, brzdí před chodci a drží svůj jízdní pruh. Svislé ulice zatím slouží jako křižovatky a pěší komunikace; provoz zatím nezatáčí mezi osami.

Samostatné budovy nemocnice, policie a hasičů ani obslužné svozové vozidlo zatím nejsou součástí tohoto základu. Parametry čtvrti, vchody, GPS, doprava a denní trasy tvoří připravenou kostru pro jejich doplnění bez přepisování základního pohybu a kolizí.
