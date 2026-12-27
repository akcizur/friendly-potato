# Movement Animset Clone — Unity Locomotion Studio

Procedurální 3D sandbox pro testování humanoidní lokomoce, animací, prostředí a vozidel. Součástí je náhled generovaného Unity UPM balíčku v čistém C#.

## Spuštění

Požadavky: Bun 1.4.3 a kompatibilní prohlížeč s WebGL2.

```bash
bun install --frozen-lockfile
bun run dev
```

## Kontrola a produkční build

```bash
bun run lint
bun run test
bun run build
bun run preview
```

GitHub Actions při každém pushi do `main` automaticky ověřuje zamčenou instalaci, TypeScript, core testy a produkční build.

## Kamery

Aplikace používá tři hlavní kamerové režimy:

| Režim | Použití |
| --- | --- |
| `ISO` | Přehled světa a stavba; ortografická kamera, zoom a čtyři směry po 90°. |
| `3RD` | Univerzální kamera za postavou nebo vozidlem; plynulé rozhlížení a zoom. |
| `1ST` | Pohled z očí postavy nebo kokpitu. |

`V` přepíná ISO → 3RD → 1ST. V ISO otáčí `Z` / `X`, v 3RD se rozhlíží myší nebo pravou páčkou gamepadu a vzdálenost upravuje kolečko. Při vstupu do interiéru se ISO automaticky přepne na 1ST a po odchodu se obnoví předchozí venkovní režim.

Starší uložené scénáře s režimy Orbit, Follow, Shoulder, Dolly nebo Free-Fly se při načtení převedou na univerzální 3RD. Záběry a časování scénáře zůstávají zachované.

## Tilt-shift / Miniatura

Post-processing využívá hloubkový buffer, který už vzniká pro SSAO. V ISO režimu vytváří horizontální ostrou rovinu a plynulé rozostření popředí i pozadí. Hloubkové vážení omezuje rozmazávání hran objektů; jemně zvýšený mikrokontrast a saturace doplňují realistický miniature look.

Efekt lze vypnout nebo upravit v `Nastavení → Světla a post-processing → Tilt-shift / Miniatura`. Ve 3RD, 1ST a režimu stavby je záměrně vypnutý, aby nerušil běžné hraní ani přesné umisťování objektů.

## Technologie

- React + TypeScript
- Vite
- Three.js / WebGL2
- Tailwind CSS
- Bun a TSX test runner
- JSZip pro export Unity balíčku

## Unity export

Panel Balíček generuje zdrojové soubory UPM balíčku, metadata a ukázkové C# skripty. Vygenerovaný balíček je nutné následně importovat a ověřit v cílové verzi Unity Editoru.