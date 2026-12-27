# Movement Animset Clone — Unity Locomotion Studio

Procedurální 3D sandbox pro humanoidní lokomoci, české sídliště, dobové automobily, situační NPC, prostředí a export Unity UPM balíčku.

## Spuštění na Windows

Požadavky: Bun 1.4.3 a prohlížeč s WebGL2.

```powershell
bun install --frozen-lockfile
bun run dev
```

Vývojový server používá `http://localhost:3000`. Pokud už stejný projekt na tomto portu běží, otevři existující adresu místo spouštění druhé instance. Teprve osiřelý proces ukonči podle PID, který vypíše Vite.

## Kontrola a produkční build

```powershell
bun run lint
bun run test
bun run build
bun run preview
```

GitHub Actions při každém pushi do `main` ověřuje zamčenou instalaci, TypeScript, testy jádra i scény a produkční build.

## Kamery

| Režim | Použití |
| --- | --- |
| `ISO` | Přehled světa a stavba; ortografická kamera, zoom a čtyři směry po 90°. |
| `3RD` | Univerzální kamera za postavou nebo autem; myší / pravou páčkou se rozhlíží, kolečkem zoomuje. |
| `1ST` | Pohled z očí postavy nebo kokpitu. |

`V` přepíná ISO → 3RD → 1ST. V ISO otáčí `Z` / `X`. Při vstupu do interiéru se ISO přepne na 1ST a po odchodu se obnoví venkovní režim. Staré filmové záběry s Orbit, Follow, Shoulder, Dolly nebo Free-Fly se převedou na 3RD.

## Miniature / tilt-shift post-processing

V ISO herním pohledu vytváří hloubkový tilt-shift ostrou horizontální rovinu a plynulé rozostření popředí i pozadí. Bere hloubku ze stávajícího SSAO bufferu, takže nepřidává další depth render. Síla efektu se nastavuje v `Nastavení → Světla a post-processing`.

## Živý svět a kolize

- NPC mají samostatné trasy, idle dýchání, mrkání, konverzaci, nakupování, čtení, kontrolu telefonu, prodej novin, zametání, kuřáckou pauzu, krmení holubů a pozdravy.
- Prodejce novin zůstává u stánku, drží bitmapové noviny a používá vlastní prodejní smyčku.
- NPC, psi, kočky a auta používají hmotnostní kolize. Davové oddělení běží v několika iteracích a znovu se stabilizuje po pohybu dopravy a zvířat.
- Statické překážky používají výškové kolizní testy a slučování dotýkajících se footprintů. Editor stavby kontroluje skutečný půdorys prvku a brání překrývání objektů.

## Dobová vozidla

- `Škoda 105 / 120`: zadní motorová rodina s kulatými světly a zadními chladicími žebry.
- `Škoda Favorit`: samostatná hatchback silueta, dveřní prolisy a zadní stěrač.
- `VB 120`: dobové žluto-modré značení a blikající modro-červený maják.
- `Tatra 815 S1`: vysoká kabina, 6×6 podvozek, rezervní kolo, sklopná korba, výztuhy a schůdky.

Modelové detaily jsou vizuální; fyzikální hitboxy zůstávají řízené samostatnými rozměry `VehicleSpec`.

## Bitmapové materiály

`src/scene/bitmapMaterials.ts` poskytuje palety `czechoslovak-80s`, `newspaper`, `vb-police`, `tatra-industrial`, `favorit-80s` a `crt-monitor`. Režim `pixel` používá nearest texel sampling a mipmapy; `smooth` používá lineární filtrování pro hladší povrchy. Palety jsou sdílené a typově kontrolované.

## Technologie

- React + TypeScript
- Vite
- Three.js / WebGL2
- Tailwind CSS
- Bun + TSX test runner
- JSZip pro export Unity balíčku