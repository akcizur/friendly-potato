# Unity export a integrace

## Co export vytváří

Panel **Balíček** generuje ZIP archiv ve struktuře Unity Package Manageru (UPM). Název souboru je odvozen z názvu balíčku a verze. Obsah se znovu generuje podle aktuální konfigurace formuláře.

Export obsahuje zejména:

| Cesta v balíčku | Obsah |
| --- | --- |
| Runtime/Scripts/MovementController.cs | Základní pohybový komponent pro Animator a CharacterController. |
| Runtime/Scripts/GroundDetector.cs | Detekce země pomocí SphereCast a pomocné gizmo. |
| Runtime/Scripts/InteractionSystem.cs | Vyhledání a spuštění interakcí. |
| Runtime/Scripts/InteractableTrigger.cs | Komponenta interaktivního objektu s UnityEvent. |
| Runtime/Scripts/CameraFollow.cs | Základní kamera sledující cíl. |
| Runtime/Scripts/AnimationEventRelay.cs | Přenos značek z Animation Eventů do C# události. |
| Runtime/Scripts/CameraTransitionController.cs | Plynulý přechod kamery a rozhraní pro motion blur. |
| Runtime/Scripts/UrpMotionBlurAdapter.cs | Adaptér pro Motion Blur ve Universal Render Pipeline. |
| Editor/MovementControllerEditor.cs | Inspector nástroj pro kontrolu a doplnění komponent. |
| Editor/AnimationSetupWizard.cs | Hromadné nastavení importovaných modelů na Humanoid. |
| Runtime/Animator/HumanoidLocomotion.yaml | Textový návrh parametrů, stavů a blend tree Animatoru. |
| Tests/Editor/CameraTransitionTests.cs | Ukázkové EditMode testy přechodů kamery. |
| package.json | Manifest UPM s metadaty balíčku. |
| Documentation/README.md | Dokumentace vygenerovaného balíčku. |
| Samples~/DemoScene-README.txt | Textový seznam prvků, které má obsahovat vlastní demonstrační scéna. |

Přesný obsah se může měnit spolu se zdrojovým generátorem v **src/core/unityPackage.ts**.

## Co export neobsahuje

ZIP je výchozí integrační základ, nikoli hotový projekt připravený k okamžitému vložení do produkční hry.

**Neobsahuje:**
- hotový binární Animator Controller (.controller),
- animační FBX nebo jiná animační média,
- humanoidní model či Avatar asset,
- připravenou Unity scénu DemoScene.unity,
- kompletní herní svět nebo webovou 3D scénu,
- automatické propojení všech animačních klipů se stavy Animatoru.

Soubor HumanoidLocomotion.yaml je textový blueprint. Popisuje parametry a zamýšlené stavy, ale Unity jej samo nepovažuje za asset Animator Controlleru. Controller je nutné vytvořit v Unity Editoru nebo vlastním Editor skriptem a přiřadit odpovídající animační klipy.

Soubor Samples~/DemoScene-README.txt je pouze poznámka s požadovanými prvky scény. Samotná scéna se negeneruje.

## Konfigurace před exportem

V panelu Balíček nastavte:

- **Název balíčku** – identifikátor UPM, obvykle ve tvaru com.studio.nazev.
- **Autor** – jméno autora v manifestu.
- **Verze** – verze balíčku.
- **Unity verze** – volba 2021.3, 2022.3 nebo 6000.0.
- **Root Motion / In-Place** – zda v generovaném ovladači řídit horizontální posun přes Animator root motion, nebo přímo přes CharacterController.

Změny parametrů pohybu v Nastavení se promítají do vygenerovaných C# souborů. Před distribucí ZIP zkontrolujte názvy, verzi a cílovou Unity verzi.

## Doporučený postup integrace

1. Vygenerujte a rozbalte ZIP.
2. Vložte složku balíčku jako embedded package do složky Packages/ cílového Unity projektu, nebo balíček přidejte jako lokální UPM balíček podle zavedeného postupu v projektu.
3. Přidejte vlastní humanoidní model a animační soubory. Při importu modelu nastavte Rig na Humanoid a ověřte Avatar.
4. Vytvořte Animator Controller a přidejte parametry uvedené v HumanoidLocomotion.yaml. Přiřaďte skutečné klipy do odpovídajících stavů a blend tree.
5. Na objekt postavy přidejte Animator a CharacterController. Poté přidejte MovementController a potřebné podpůrné komponenty.
6. V Inspectoru ověřte GroundDetector, InteractionSystem a AnimationEventRelay. Nastavte masky země a interakčních objektů.
7. Kameru připojte ke CameraFollow a vyplňte referenci target.
8. Pro interaktivní objekty přidejte InteractableTrigger, nastavte popisek a UnityEvent.
9. Vytvořte vlastní testovací scénu s podlahou, schody, rampou, vyvýšenou plošinou a interaktivními objekty.
10. Ověřte pohyb v režimu Play, root motion i In-Place variantu, detekci země, interakce a přechody kamery.

## Animator parametry

Blueprint uvádí tyto parametry:

| Parametr | Typ | Účel |
| --- | --- | --- |
| Speed | Float | Normalizovaná rychlost pohybu v rozsahu 0 až 1. |
| Direction | Float | Směrová osa pro boční pohyb v rozsahu -1 až 1. |
| IsGrounded | Bool | Informace o kontaktu se zemí. |
| IsCrouching | Bool | Stav podřepu. |
| Jump | Trigger | Spuštění skokové sekvence. |
| Interact | Trigger | Spuštění interakční sekvence. |
| Attack | Trigger | Spuštění útoku. |

Konkrétní klipy, podmínky, exit time a blend tree je nutné nakonfigurovat v Unity podle dodaného blueprintu a vlastního animačního datasetu. Blueprint není automaticky vytvořený a ověřený Animator Controller.

## Požadavky a známá integrační omezení

### Universal Render Pipeline

Soubor **UrpMotionBlurAdapter.cs** používá jmenné prostory z Universal Render Pipeline. Manifest generovaného balíčku aktuálně deklaruje prázdné pole dependencies. Pokud cílový projekt URP nepoužívá, tento adaptér před kompilací odeberte nebo projekt doplňte o odpovídající balíček URP. Samotný CameraTransitionController používá rozhraní IMotionBlur a není nutné adaptér nasazovat, pokud motion blur nepotřebujete.

### Vstupní systém Unity

Generovaný MovementController používá klasické Unity API Input.GetAxisRaw a Input.GetKeyDown. V projektu, který používá výhradně nový Input System, je třeba nastavit kompatibilní Active Input Handling nebo ovladač upravit na nový systém vstupu.

### Výchozí klávesy

C# skript používá pro podřep KeyCode.C, skok Space, útok F, interakci E a sprint Left Shift. Toto mapování se liší od webové aplikace, kde je výchozí desktopová klávesa podřepu G. Po integraci sjednoťte ovládání podle potřeb cílové hry.

### Animator Controller

Inspector nástroj se pokouší načíst controller s názvem HumanoidLocomotion z Resources. Generátor však vytváří YAML blueprint, nikoli asset HumanoidLocomotion.controller. Vytvořený controller proto ručně přiřaďte do Animator komponenty a ověřte, že jeho parametry odpovídají skriptům.

### Testy

Přiložené CameraTransitionTests.cs jsou ukázkové EditMode testy pro chování přechodů. Neprokazují kompatibilitu celého balíčku se všemi podporovanými verzemi Unity ani správnost vašeho Animator Controlleru a animačních assetů.

## Rozdíl mezi GLB a Unity ZIP

Export **GLB** v katalogu animací serializuje humanoidní hierarchii objektu z runtime scény pomocí Three.js GLTFExporter. Není to export celého prostředí a nelze z něj automaticky odvozovat úplnou sadu zdrojových animačních FBX souborů.

Export **Unity ZIP** je samostatný zdrojový UPM balíček s C# skripty, manifestem, Editor nástroji a blueprintem Animatoru. Pro skutečné použití vyžaduje ruční integraci modelu, Avataru, animací a Controlleru.

## Doporučené ověření před vydáním

- [ ] ZIP lze rozbalit a obsahuje očekávaný manifest.
- [ ] Název balíčku a verze odpovídají cílovému vydání.
- [ ] C# skripty se v konkrétním Unity projektu zkompilují.
- [ ] URP adaptér je použit pouze v projektu s odpovídající URP závislostí.
- [ ] Animator Controller obsahuje všechny požadované parametry.
- [ ] Humanoid Avatar a animační klipy jsou přiřazeny a otestovány.
- [ ] Ověřeny jsou Root Motion i In-Place režim.
- [ ] Ověřeny jsou skok, pád, detekce země a interakce.
- [ ] Kamera má přiřazený cíl a přechody fungují.
- [ ] Testovací scéna neobsahuje chybějící reference ani chyby v Console.
