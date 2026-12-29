# Movement Animset Clone · Unity Locomotion Studio

Interaktivní 3D sandbox a pracovní prostředí pro humanoidní lokomoci, animace, interakce a stylizované české sídliště. Projekt kombinuje Three.js runtime scénu, nástroje pro náhled animací, izometrický režim stavby, živý svět s NPC a vozidly a generátor Unity UPM starter balíčku.

> **Rozsah projektu:** Webová aplikace a exportovaný Unity balíček jsou dvě odlišné věci. Unity ZIP poskytuje C# základ, Editor nástroje, UPM manifest a YAML návrh Animatoru. Neobsahuje hotový Animator Controller, animační soubory ani připravenou DemoScene.unity. Před použitím v Unity je nutné doplnit assety a dokončit integraci.

## Dokumentace

| Dokument | Obsah |
| --- | --- |
| [Webová dokumentace](https://akcizur.github.io/friendly-potato/docs/) | Uživatelský a technický přehled přímo ve webové podobě. |
| [Kompletní přehled](./docs/README.md) | Funkce aplikace, spuštění, exporty, ukládání a rozsah projektu. |
| [Ovládání](./docs/OVLADANI.md) | Klávesnice, gamepad, dotykové ovládání, kamery a režimy. |
| [Unity export](./docs/UNITY-EXPORT.md) | Obsah balíčku, integrační postup, závislosti a známá omezení. |
| [Android APK](./docs/ANDROID-APK.md) | Sestavení a instalace samostatné Android aplikace. |
| [Architektura a vývoj](./docs/ARCHITEKTURA.md) | Struktura zdrojových souborů, vývojové příkazy a CI. |

## Funkční oblasti

- **Herní režim:** humanoidní lokomoce, skok, podřep, interakce, souboj, budovy a živé prostředí.
- **Kamery:** ISO, třetí osoba (3RD) a první osoba (1ST), včetně přechodů a nastavení projekce.
- **Živý svět:** NPC se situačními aktivitami, psi, kočky, holubi, doprava a výtahy.
- **Vozidla:** Škoda 105 L, Škoda Favorit 136 L, Škoda 120 L ve služebním provedení VB a Tatra 815 S1.
- **Režim stavby:** izometrická mřížka, montážní bloky, dopravní pásy a stožáry.
- **Animator:** směrový 2D Blend Tree, stavy, časová osa, onion-skin a míchání klipů.
- **Katalog animací:** 30 základních klipů ve čtyřech kategoriích, vyhledávání, úpravy, duplikace a export.
- **Scénáře:** sekvence klipů, kamer, prostředí a titulků; export SRT a WebVTT.
- **Exporty:** GLB humanoidní hierarchie a samostatný ZIP balíček pro Unity.

## Požadavky

- Bun **1.4.3** pro vývoj a testování.
- Moderní prohlížeč s podporou **WebGL 2**.
- Dostupná hardwarová akcelerace WebGL.

## Spuštění na Windows / lokálně

V kořeni repozitáře spusťte:

    bun install --frozen-lockfile
    bun run dev

Vite standardně spustí vývojový server na adrese **http://localhost:3000**. Server naslouchá také na síťových rozhraních díky parametru --host 0.0.0.0.

Pokud port 3000 již používá běžící instance projektu, otevřete její existující adresu místo spouštění druhého serveru.

## Kontrola a produkční build

    bun run lint
    bun run test
    bun run build
    bun run preview

| Příkaz | Účel |
| --- | --- |
| lint | TypeScript kontrola pomocí tsc --noEmit. |
| test | Testy v src/core a src/scene spuštěné přes TSX. |
| build | Produkční sestavení Vite do adresáře dist. |
| preview | Lokální náhled produkčního sestavení. |

GitHub Actions workflow v **.github/workflows/ci.yml** spouští na push do main, pull requestu do main a ručně instalaci zamčených závislostí, TypeScript kontrolu, core testy, produkční build a Playwright Chromium smoke test nad produkčním náhledem. Browser test ověřuje načtení WebGL2 scény, hlavní nástroje, paletu příkazů, start hry, pauzu, dokumentaci, mobilní layout a same-origin požadavky. Po úspěšném ověření následuje deployment job, který publikuje dist na GitHub Pages. Produkční Vite base je nastaven na **/friendly-potato/**.

## Výchozí ovládání

| Akce | Klávesa |
| --- | --- |
| Pohyb | W / A / S / D nebo směrové šipky |
| Sprint | Levý Shift |
| Skok | Space |
| Podřep | G |
| Interakce | E |
| Útok / kryt | F / Q |
| Kamera | V |
| Otočení ISO | Z / X |
| Reset kamery | Home |
| Pauza / ztlumení zvuku | P / M |
| Paleta příkazů | Ctrl + K |

Mapování lze změnit v dialogu přemapování ovládání. Dotykové tlačítko podřepu je označeno C; generovaný Unity C# skript také používá C. Jde o rozdílné mapování od výchozí desktopové klávesy G.

## Kamery

| Režim | Použití |
| --- | --- |
| ISO | Izometrický přehled, ortografická projekce, zoom, posun a čtyři směry po 90°. |
| 3RD | Kamera třetí osoby za postavou nebo vozidlem. Myší lze měnit směr pohledu a kolečkem zoomovat. |
| 1ST | Pohled z první osoby, používaný také v interiérech a kokpitu. |

Klávesa V přepíná ISO → 3RD → 1ST. V režimu ISO otáčí Z / X. Při vstupu do interiéru se kamera může přepnout do 1ST a po odchodu obnovit venkovní režim.

## Živý svět a kolize

NPC používají trasy a situační aktivity, například rozhovory, nakupování, čtení, kontrolu telefonu, prodej novin, zametání a krmení holubů. Ve světě se pohybují také psi, kočky, holubi a vozidla. Pohybové a kolizní systémy jsou účelově implementované pro tuto demonstrační scénu; nejedná se o univerzální fyzikální engine.

## Vozidla

V aplikaci jsou modelové řady Škoda 105 L, Škoda Favorit 136 L, Škoda 120 L ve služebním provedení VB a Tatra 815 S1. Jízdní systém obsahuje režim městské jízdy, závodu a driftu. Parametry v kódu jsou herní hodnoty simulace, nikoli ověřené technické specifikace skutečných vozidel. Vizuální geometrie a fyzikální rozměry jsou oddělené.

## Bitmapové materiály

Modul **src/scene/bitmapMaterials.ts** definuje palety czechoslovak-80s, newspaper, vb-police, tatra-industrial, favorit-80s a crt-monitor. Režim pixel používá nearest texel sampling a mipmapy; režim smooth lineární filtrování.

## Ukládání dat

Vybraná nastavení a uživatelská data jsou ukládána do localStorage aktuálního prohlížeče. Nejde o cloudovou synchronizaci ani automatický přenos mezi zařízeními. Smazání dat webu může lokálně uložené hodnoty odstranit.

## Technologie

- React 19 + TypeScript
- Vite 8
- Three.js / WebGL 2
- Tailwind CSS 4
- Bun 1.4.3 + TSX test runner
- JSZip pro generování Unity ZIP archivu

## Poznámka k publikaci dokumentace

Webová stránka dokumentace je připravena v **public/docs/index.html** a Vite ji kopíruje do produkčního adresáře dist/docs. Workflow **.github/workflows/ci.yml** po úspěšném ověření buildu publikuje dist na GitHub Pages. Dostupnost nasazení závisí také na nastavení repozitáře Settings → Pages → Build and deployment → GitHub Actions.
