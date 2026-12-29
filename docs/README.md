# Movement Animset Clone
## Uživatelská a technická dokumentace

Movement Animset Clone je interaktivní 3D sandbox a pracovní prostředí pro demonstraci humanoidní lokomoce, animací, interakcí a pohybu ve stylizovaném českém sídlišti. Aplikace spojuje runtime 3D scénu, nástroje pro náhled a úpravu animací, izometrický režim stavby, živý svět s NPC a vozidly a generátor samostatného Unity UPM balíčku.

Tato dokumentace popisuje stav implementace ve výchozí větvi **main**. Rozlišuje funkce běžící přímo v prohlížeči od souborů, které generuje Unity export. Pojmy jako fyzika, simulace nebo realistické vozidlo označují chování této demonstrační aplikace, nikoli fyzikální validaci skutečných strojů.

## Rychlá orientace

| Oblast | Co obsahuje |
| --- | --- |
| Herní režim | Pohyb postavy, tři režimy kamery, interakce, souboje a prostředí sídliště. |
| Režim stavby | Izometrická mřížka a umisťování montážních bloků, dopravních pásů a stožárů. |
| Animator | 2D blend tree, stavy, přehrávání, časová osa, onion-skin a míchání klipů. |
| Katalog animací | Knihovna 30 základních klipů ve čtyřech kategoriích a vlastní úpravy. |
| Scénář / Takes | Sestavení sekvence klipů, kamery, prostředí a titulků; export SRT a WebVTT. |
| Unity balíček | Generování C# zdrojů, manifestu UPM a podpůrné dokumentace do ZIP archivu. |
| GLB | Export hierarchie humanoidní postavy z aktuální 3D scény. |

## Dokumentace podle tématu

- [Ovládání a používání aplikace](./OVLADANI.md) – výchozí klávesy, gamepad, dotykové ovládání, kamery, herní a stavební režim.
- [Mapa sídliště a herní GPS](./MAPA-A-GPS.md) – měřítko herní mapy, parametry ulic a kruhová GPS.
- [Návrh herního světa](./DESIGN.md) – cílová podoba města, 4× větší plocha, typy čtvrtí, budov a ulic.
- [Unity export a integrace](./UNITY-EXPORT.md) – obsah ZIP, instalace, potřebné ruční kroky a známá omezení.
- [Architektura projektu a vývoj](./ARCHITEKTURA.md) – moduly, datové toky, vývojové příkazy a automatické kontroly.

## Spuštění aplikace

### Použití webové verze

Otevřete nasazenou webovou aplikaci v moderním prohlížeči s podporou **WebGL 2**. Pro plnohodnotné ovládání je doporučen desktopový prohlížeč s klávesnicí a myší. Aplikace obsahuje také gamepadové a dotykové ovládání.

### Lokální vývoj

Požadavky:
- Bun **1.4.3** (stejnou verzi používá CI).
- Moderní prohlížeč s podporou WebGL 2.
- Grafické prostředí s dostupnou hardwarovou akcelerací WebGL.

V kořeni repozitáře spusťte:

    bun install --frozen-lockfile
    bun run dev

Vite vypíše lokální adresu, standardně **http://localhost:3000**. Vývojový server je nakonfigurován také pro přístup přes síť pomocí parametru --host 0.0.0.0.

Pokud port 3000 již používá běžící instance stejného projektu, otevřete její existující adresu. Nespouštějte druhý vývojový server bez ověření, který proces port obsadil.

## Hlavní režimy

### Herní režim

Ovládáte humanoidní postavu v demonstračním prostředí. Scéna obsahuje budovy, komunikace, interaktivní místa, obyvatele, zvířata a dopravu. Pohyb a kolize řeší vlastní logika projektu.

### Režim stavby

Režim stavby používá izometrickou projekci a mřížku pro umisťování tří typů prvků: montážního bloku, dopravního pásu a stožáru. Výchozí krok mřížky je 1 metr. Kontrola obsazenosti a půdorysu omezuje překrývání prvků.

## Práce s animacemi

Základní katalog obsahuje 30 klipů rozdělených do čtyř kategorií: **Lokomoce**, **Terén**, **Interakce** a **Souboj**. Katalog dovoluje klipy vyhledávat, přejmenovávat jejich české označení, duplikovat a upravovat vybrané vlastnosti, například smyčku, rychlostní násobitel a zrcadlení.

Panel Animator nabízí směrové míchání pohybu, přehled stavů, časovou osu a nástroje pro náhled. Volby přehrávání zahrnují rychlost, smyčku, onion-skin a zapnutí root motion. Dva klipy lze míchat v režimu crossfade, additive nebo override.

## Scénáře a titulky

Scénář je posloupnost kroků. Každý krok může určit animační klip, režim kamery, prostředí, mluvčího, text titulku a délku. Sekvenci lze přehrát a zastavit. Titulky se exportují do formátu SRT nebo WebVTT.

## Exporty nejsou zaměnitelné

**GLB** je export 3D objektu humanoidní postavy z aktuální scény. Nejde o export celého sídliště ani Unity projektu.

**Unity ZIP** je generovaný UPM starter balíček obsahující zdrojové C# skripty, manifest, YAML návrh parametrů a stavů Animatoru, Editor nástroje a dokumentaci. Neobsahuje hotový Unity Animator Controller, animační FBX soubory ani připravenou demonstrační scénu. Před nasazením do hry je nutné doplnit vlastní animační assety a dokončit konfiguraci Unity projektu. Podrobnosti jsou v [průvodci Unity exportem](./UNITY-EXPORT.md).

## Ukládání dat

Vybraná nastavení, přemapování ovládání, inventář, statistiky a další uživatelská data se ukládají do úložiště **localStorage** aktuálního prohlížeče. Nejde o cloudovou synchronizaci. Data se automaticky nepřenášejí mezi prohlížeči nebo zařízeními. Režim soukromého prohlížení, smazání dat webu nebo omezení úložiště může uložené hodnoty odstranit či znepřístupnit.

## Vývoj a kontrola

    bun run lint
    bun run test
    bun run build
    bun run preview

- **lint** spouští TypeScript kontrolu bez generování výstupních souborů.
- **test** spouští testy v adresářích src/core a src/scene pomocí TSX test runneru.
- **build** vytváří produkční sestavení Vite v adresáři dist.
- **preview** lokálně servíruje vytvořený produkční build.

GitHub Actions workflow v **.github/workflows/ci.yml** spouští při pushi do main, při pull requestu do main a ručně tyto kroky: instalaci zamčených závislostí, TypeScript kontrolu, testy a produkční build. Po úspěšném ověření push změny do main navazuje deployment job, který publikuje dist na GitHub Pages. Pull requesty pouze ověřují sestavení a nenasazují.

## Přesnost a rozsah tvrzení

- Hodnoty vozidel a postavy jsou parametry demonstrační simulace. Nejde o homologační ani měřená technická data skutečných vozidel.
- Kolizní a pohybové systémy jsou účelově implementované pro tuto scénu. Projekt netvrdí, že jde o univerzální fyzikální engine.
- Vizuální modely vozidel a jejich kolizní rozměry jsou oddělené; detail modelu proto automaticky neurčuje fyzikální geometrii.
- Funkce webové aplikace a obsah generovaného Unity balíčku se liší. Vždy ověřte konkrétní požadavky cílového Unity projektu.

## Udržování dokumentace

Při změně výchozích kláves, katalogu klipů, nastavení, datových struktur nebo obsahu exportovaného ZIPu aktualizujte odpovídající stránku dokumentace. Výchozí hodnoty a názvy ověřujte proti zdrojovým souborům v **src/core** a **src/components**, nikoli pouze podle textu v rozhraní.
