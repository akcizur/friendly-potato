# Android APK

Projekt lze sestavit jako samostatnou instalovatelnou Android aplikaci. Nativní obal používá Capacitor 9; samotné UI, Three.js scéna a logika zůstávají sdílené s webovou verzí.

## Identita aplikace

- Název: **Movement Animset**
- Android application ID: `com.akcizur.movementanimset`
- Minimální Android: **Android 8.0 (API 26)** podle podpory Capacitor 9.
- Výstup: debug APK podepsané automatickým debug klíčem Android Gradle Pluginu.
- Obsah webové aplikace se balí lokálně do APK; aplikace nepotřebuje pro otevření hlavního rozhraní GitHub Pages.

## Stažení hotového APK

1. Otevři repozitář na GitHubu a přejdi do **Actions → Android APK**.
2. Otevři poslední úspěšný běh workflow.
3. V sekci **Artifacts** stáhni `Movement-Animset-Android-APK`.
4. Rozbal ZIP a nainstaluj `Movement-Animset-debug.apk` v Androidu. Systém může požadovat povolení instalace z daného zdroje.

Artifact je uchováván 30 dní. Každý push do `main` vytvoří nový build; build lze spustit také ručně přes **Run workflow**.

## Lokální sestavení

Vyžaduje Node.js 24, Bun 1.4.3, JDK 21 a Android SDK s Android API 37.

```bash
bun install --frozen-lockfile
bun run lint
bun run test
CAPACITOR_BUILD=true bun run build
npm install --no-save --no-package-lock @capacitor/core@9.2.1 @capacitor/cli@9.2.1 @capacitor/android@9.2.1
npx cap add android
npx cap sync android
cd android
./gradlew assembleDebug
```

Výsledný soubor:

```
android/app/build/outputs/apk/debug/app-debug.apk
```

## Web a Android build

Vite používá dvě základní cesty k assetům:
- GitHub Pages: `/friendly-potato/`
- Capacitor / Android: relativní `./`, aby WebView našel všechny soubory v lokálním balíčku.

APK je debug build pro přímé testování a instalaci. Pro veřejné vydání přes Google Play je potřeba připravit a bezpečně uložit vlastní upload/release keystore a sestavit podepsaný release AAB/APK.
