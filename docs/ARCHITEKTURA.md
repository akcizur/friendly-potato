# Architektura projektu a vývoj

## Technologie

| Vrstva | Použití |
| --- | --- |
| React 19 | Uživatelské rozhraní a stav aplikace. |
| TypeScript | Typované herní systémy, nastavení a datové struktury. |
| Vite 8 | Vývojový server a produkční bundling. |
| Three.js | 3D scéna, renderování, materiály, geometrie a GLB export. |
| Tailwind CSS 4 | Styly aplikačního rozhraní. |
| Bun | Instalace závislostí a spouštění skriptů. |
| TSX | Spouštění testů psaných v TypeScriptu. |
| JSZip | Sestavení Unity UPM ZIP archivu v prohlížeči. |

Konkrétní verze závislostí jsou definovány v **package.json** a přesný strom závislostí v **bun.lock**.

## Struktura zdrojových souborů

| Cesta | Odpovědnost |
| --- | --- |
| src/App.tsx | Kořen aplikace, přepínání režimů, koordinace panelů a uživatelského stavu. |
| src/components/ | Panely nastavení, Animator, katalog, scénář, export, inventář, HUD a vstupní rozhraní. |
| src/core/types.ts | Sdílené typy, výchozí konfigurace a datové kontrakty. |
| src/core/locomotion.ts | Stavový automat lokomoce, pohyb postavy, interakce a části herního prostředí. |
| src/core/physics.ts | Výpočty gravitace, tření, kolizí a impulsů. |
| src/core/inputSystem.ts | Normalizace gamepadového a dotykového vstupu, profily a deadzony. |
| src/core/keyBindings.ts | Výchozí a uživatelské mapování kláves a tlačítek gamepadu. |
| src/core/catalog.ts | Metadata animačních klipů a kontrolní seznam před vydáním. |
| src/core/inventory.ts | Předměty, vybavení, recepty, quick sloty a interakce s objekty. |
| src/core/vehicleSystem.ts | Parametry a runtime řízení vozidel, jízdní režimy a statistiky. |
| src/core/livingWorld.ts | NPC, zvířata, provoz a interakce živého světa. |
| src/core/elevatorSystem.ts | Logika výtahů a bytových podlaží. |
| src/core/isometricGrid.ts | Izometrická projekce, mřížka, stavební prvky a validace umístění. |
| src/core/storyTakes.ts | Datový model sekvencí a převod scénářů na časovou osu titulků. |
| src/core/persistence.ts | Verziované ukládání a načítání lokálních dat. |
| src/scene/ | Three.js scéna, rig, modely, materiály, světla, audio, post-processing a GLB export. |
| src/scene/sceneWarmup.ts | Asynchronní kompilace kamerových variant, textura warm-up a správa `THREE.LOD`. |
| src/dialogue/ | Tvorba a export titulků SRT a WebVTT. |
| public/ | Statické soubory kopírované Vite do produkčního výstupu. |

## Hranice systémů

### Rozhraní a stav aplikace

**src/App.tsx** vlastní stav režimu aplikace, otevřených panelů, uživatelských nastavení a dat inventáře. Komponenty v **src/components** dostávají stav a callbacky přes props. 3D runtime je soustředěn v **SandboxViewport**.

### Herní logika

Moduly v **src/core** obsahují výpočty a stavové struktury, které nejsou svázané s vykreslováním jednotlivých React panelů. Pohyb, fyzika, vstupy, inventář, vozidla, výtahy a živý svět mají oddělené moduly a vlastní testy tam, kde jsou uvedeny.

### Vykreslování

**src/scene/SandboxViewport.tsx** vytváří a aktualizuje Three.js scénu. Pomocné moduly v **src/scene** vytvářejí geometrii, rig, animované pózy, materiály, atmosféru, post-processing, audio a interaktivní prvky. Runtime vizualizace využívá herní stav z core modulů.

### Kamerový warm-up a LOD

Při startu se před odhalením scény připraví tři kamerové stavy: ortografický **ISO**, perspektivní **3RD** a perspektivní **1ST**. Režimy 3RD a 1ST sdílejí projekční kameru, ale warm-up ověří obě počáteční pozice pohledu. Modul `sceneWarmup.ts` používá `WebGLRenderer.compileAsync` (se synchronním fallbackem) a krátký render do malého off-screen targetu, který předem inicializuje GPU zdroje a textury. Při zrušení montáže React komponenty se warm-up bezpečně ukončí.

Vzdálená silueta města používá skutečné `THREE.LOD` úrovně: detailní paneláky a stromy při přiblížení a jednoduché proxy varianty ve vzdálenosti. LOD uzly se aktualizují podle právě aktivní kamery; vzdálené proxy nevrhají stíny. Prahové vzdálenosti jsou v jednotkách herní scény a lze je upravit v `townArchitecture.ts`.

### Exporty

- **src/scene/exportGlb.ts** převádí zadaný Three.js objekt na GLB pomocí GLTFExporter.
- **src/core/unityPackage.ts** generuje textové soubory Unity balíčku a následně je balí do ZIP pomocí JSZip.
- Tyto dva exportní řetězce mají odlišný účel a datový obsah.

## Persistenční vrstva

Vybraná nastavení a stavové objekty se ukládají do localStorage. Modul **src/core/persistence.ts** poskytuje obálku s verzí, časem aktualizace a možností migrace dat. Část starších nastavení používá vlastní klíče a vlastní načítací funkce; při změně datového schématu je proto nutné ověřit konkrétní úložiště a jeho migraci.

Ukládání v prohlížeči není serverová databáze. Nezajišťuje přihlášení, synchronizaci mezi zařízeními ani automatické zálohy.

## Vývojové příkazy

    bun install --frozen-lockfile
    bun run dev
    bun run lint
    bun run test
    bun run build
    bun run preview

| Příkaz | Co provádí |
| --- | --- |
| bun install --frozen-lockfile | Nainstaluje závislosti přes Bun podle lockfile. |
| bun run dev | Spustí Vite vývojový server na portu 3000. |
| bun run lint | Spustí TypeScript kompilátor v režimu noEmit. |
| bun run test | Spustí testy src/core/*.test.ts a src/scene/*.test.ts přes TSX. |
| bun run build | Vytvoří produkční sestavení Vite. |
| bun run preview | Spustí lokální náhled produkčního sestavení. |

## CI

Workflow **.github/workflows/ci.yml** se spouští při:
- pushi do větve main,
- pull requestu cíleném na main,
- ručním spuštění workflow_dispatch.

V jobu verify se používá ubuntu-latest a Bun 1.4.3. Následuje instalace zamčených závislostí, TypeScript kontrola, core testy a produkční build. Na produkčním preview následně běží Playwright 1.66.1 v Chromium: testuje nasazenou base cestu, vytvoření WebGL2 kontextu, navigaci do Nastavení, paletu příkazů, spuštění herního režimu, pauzu a pokračování, dokumentační stránku, její vyhledávání a mobilní horizontální overflow. Při chybě workflow ukládá screenshot a diagnostický JSON jako artefakt.

Po úspěšném jobu verify se při pushi do main spustí job deploy: znovu sestaví aplikaci, nahraje dist jako Pages artifact a publikuje jej pomocí GitHub Pages Actions. Pull requesty nasazení nespouštějí. Vite používá base cestu /friendly-potato/ odpovídající projektové URL.

## Zásady změn

1. Změny veřejných datových typů provádějte nejprve v odpovídajícím core modulu a poté aktualizujte místa, která typ používají.
2. Při změně kláves aktualizujte keyBindings, vstupní logiku, dotykové/gamepadové popisky, onboarding a dokumentaci.
3. Při změně katalogu synchronizujte metadata klipů, Animator, CatalogView a případný Unity blueprint.
4. Při změně Unity exportu aktualizujte generátor, testy, generované README i tuto dokumentaci.
5. Po změně spusťte lint, test a build. Pokud změna ovlivňuje runtime chování 3D scény, ověřte ji také přímo v podporovaném prohlížeči.

## Praktické limity

- Testy v core a scene pokrývají konkrétní jednotkové funkce, nikoli kompletní end-to-end ověření všech interakcí v prohlížeči.
- TypeScript kontrola sama o sobě neověří vizuální správnost renderování ani výkon na konkrétním GPU.
- Vite build nepotvrzuje kompatibilitu generovaného Unity balíčku s každou konfigurací Unity.
- Výkonnostní metriky a vizuální parametry se mohou lišit podle zařízení, ovladače GPU, rozlišení a prohlížeče.
