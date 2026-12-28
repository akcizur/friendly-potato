# Ovládání a používání aplikace

Tato stránka popisuje výchozí mapování ovládání ve webové aplikaci. Klávesy lze přemapovat v dialogu **Přemapování ovládání**. Pokud jste mapování změnili, mají uložené hodnoty přednost před výchozí tabulkou.

## Klávesnice

### Pohyb a akce

| Akce | Výchozí klávesa | Poznámka |
| --- | --- | --- |
| Pohyb vpřed | W | Šipka nahoru funguje také. |
| Pohyb vzad | S | Šipka dolů funguje také. |
| Pohyb vlevo | A | Šipka vlevo funguje také. |
| Pohyb vpravo | D | Šipka vpravo funguje také. |
| Sprint | Levý Shift | Při řízení vozidla slouží také jako boost. |
| Skok | Space | Při řízení vozidla je Space ruční brzda. |
| Podřep | G | Výchozí desktopová klávesa podle keyBindings.ts. |
| Interakce | E | Použití blízkého objektu nebo nastoupení/vystoupení z vozidla. |
| Útok | F | Úder v herním režimu. |
| Kryt | Q | Podržení krytu. |

### Kamera a systém

| Akce | Klávesa | Kontext |
| --- | --- | --- |
| Přepnout kameru | V | Cyklus ISO → 3RD → 1ST v herním režimu. |
| Otočit izometrickou kameru | Z / X | Kroky po 90° v režimu ISO. |
| Reset / zaměření kamery | Home | Vrátí pohled na výchozí zaměření. |
| Pauza / menu | P | Přepíná mezi hraním a pauzou. |
| Zpět / zavřít panel | Esc | Zavře otevřený herní panel; podle aktuálního stavu přechází zpět. |
| Ztlumit / zapnout zvuk | M | Přepíná hlavní ztlumení. |
| Paleta příkazů | Ctrl + K | Rychlé vyhledání příkazů a panelů. |
| Zpět | Ctrl + Z | Vrací poslední podporovanou změnu ve studiových nástrojích. |
| Znovu | Ctrl + Y nebo Ctrl + Shift + Z | Obnoví vrácenou změnu ve studiových nástrojích. |

Šipky jsou alternativou pro směrový pohyb. Některé příkazy se aktivují pouze v herním režimu a při zavřených překryvných panelech.

## Vozidla

Vozidlo lze najít v prostředí a použít interakci **E** pro nastoupení nebo vystoupení. Při řízení se směrové klávesy používají pro plyn, brzdu a zatáčení; **Space** funguje jako ruční brzda a **Shift** jako boost.

| Klávesa | Funkce |
| --- | --- |
| U | Přepnutí dálkového ovládání vozidla. |
| L | Přepnutí úrovně světlometů. |
| H | Výstražná světla. |
| K | Klakson. |
| R | Reset vozidla na silnici, pokud hráč právě řídí. |
| Esc | Zavření otevřeného dálkového ovládání. |

## Režim stavby

V režimu stavby se směrové klávesy / analogová páčka používají k posunu pohledu. Klávesa **R** otočí vybraný prvek o 90°. Umisťování pracuje s izometrickou mřížkou; výchozí krok je 1 metr.

Dostupné prvky:
- **Montážní blok** – samostatný blok na mřížce.
- **Dopravní pás** – lineární cesta z navazujících buněk.
- **Stožár** – prvek s dosahem pro okolní zařízení.

Kontrola obsazenosti a půdorysu brání neplatnému překrytí prvků. Nejde o plnohodnotný CAD editor ani obecný editor městské úrovně.

## Gamepad

Aplikace rozpoznává běžné profily ovladačů Xbox, PlayStation, Nintendo a obecný gamepad. Popisky tlačítek se přizpůsobují rozpoznanému profilu. Mapování lze změnit v dialogu **Přemapování ovládání**.

Výchozí indexy tlačítek podle standardního rozhraní Gamepad API:

| Akce | Index tlačítka |
| --- | ---: |
| Skok | 0 |
| Útok | 1 |
| Interakce | 2 |
| Podřep | 3 |
| Otočení kamery vlevo / vpravo | 4 / 5 |
| Sprint | 6 |
| Kryt | 7 |
| Pauza | 9 |
| Reset kamery | 11 |

Tlačítka 4 a 5 (LB/RB, L1/R1 nebo L/R) otáčejí kameru po 90°. Tlačítko 9 (Menu, Options nebo +) slouží k pauze, nikoli k přepínání kamery. Tlačítko 8 slouží ke ztlumení zvuku. Analogové osy slouží pro směrový vstup, rozhlížení nebo práci s kamerou podle aktivního režimu. Konkrétní popisky se mohou lišit podle výrobce a profilu ovladače. Pokud hra zobrazí jiný profil, ověřte mapování v nastavení.

## Dotykové ovládání

Dotykové rozhraní zobrazuje virtuální joystick vlevo a akční tlačítka vpravo.

- Levý joystick ovládá směr pohybu. Vychýlení přibližně na 84 % rozsahu aktivuje sprint.
- Pravá skupina tlačítek obsahuje podřep, kryt, interakci, útok a skok.
- Stav krytu se aktivuje po dobu stisku tlačítka.
- V režimu stavby se akční skupina skryje a joystick slouží pro posun pohledu.

Tlačítko podřepu v dotykovém rozhraní je vizuálně označeno **C**. To není výchozí desktopová klávesa: desktopové mapování používá **G**. Unity C# skript generovaný exportem má samostatné výchozí mapování na **C**.

## Režimy kamery

| Režim | Popis |
| --- | --- |
| ISO | Izometrický přehled scény. Umožňuje přibližování, posun a otočení po 90°. |
| 3RD | Pohled třetí osoby za postavou nebo vozidlem. Myší lze měnit směr pohledu, kolečkem vzdálenost. |
| 1ST | Pohled z první osoby; používá se také pro interiéry a kokpit. |

Při přechodu do interiéru se kamera může přepnout do režimu 1ST a po odchodu obnovit předchozí venkovní režim. Dostupná projekce izometrické kamery se nastavuje v Nastavení: pravá izometrie 35,264° nebo stylizovaná projekce 30°.

## Studio a hlavní nabídka

Hlavní nabídka obsahuje následující panely:

| Zkratka v menu | Panel | Účel |
| --- | --- | --- |
| 1 | Nastavení | Pohybové parametry, kamera, prostředí, post-processing, titulky, zvuk a přístupnost. |
| 2 | Animator | Blend tree, stavy, přehrávání, časová osa a míchání klipů. |
| 3 | Animace | Katalog klipů, filtrování, úpravy, duplikace a export. |
| 4 | Scénář | Sestavení a přehrávání sekvencí „Take“ a export titulků. |
| 5 | Balíček | Konfigurace a generování Unity UPM ZIP. |
| 6 | Checklist | Kontrolní seznam před vydáním. |

V herním režimu jsou dostupné také inventář, výbava a výroba. Paleta příkazů umožňuje vyhledat a otevřít dostupné nástroje.

## Přemapování

Otevřete dialog **Přemapování ovládání**, vyberte kartu klávesnice nebo gamepadu a aktivujte požadovanou akci. Poté stiskněte novou klávesu nebo tlačítko. Rozhraní upozorňuje na konflikty, kdy je stejný vstup přiřazen více akcím.

Mapování se ukládá lokálně v prohlížeči. Pokud je aplikace spuštěna v jiném prohlížeči nebo na jiném zařízení, nastavení se automaticky nepřenese.
