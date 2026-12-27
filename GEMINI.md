# BlueClint - Projektstatus & Specifikation

Detta dokument sammanfattar struktur, spelmekanik och planerade förbättringar för **BlueClint** (v0.1 Alpha) — ett 2D HTML5 Canvas-spel i Skaraborgs-midsommartema.

## Övergripande Mål & Spelflöde
1. **Intro:** Star Wars-inspirerad rullande introtext (*Episod I: Jakten på Blåklinten*), kan hoppas över med `Mellanslag`/`Enter`/`Esc`.
2. **Scen 1 (`KORSNING`):** En blå bil tvärnitar i korsningen. Spelaren kliver ur, korsar landsvägen bland trafik (bilar, karavaner, sportbilar, packmoppar) och tar sig till ängen — och tillbaka med plockade blåklintar.
3. **Scen 2 (`ANG`):** Plocka **4/4 blåklint** på ängen för att låsa upp utgången, samtidigt som bonden patrullerar och skjuter hagel. Ta skydd bakom höbalar, trästaket och vägskylt. Vid färre än 3 liv kan en **Guldblomma (+1 liv)** dyka upp nära bonden.
4. **Midsommarstången:** Leverera blåklintarna till gräsplätten i korsningen. Stången växer varje vända i 5 steg (**4** huvudstång, **8** tvärslå, **12** vänster ring, **16** höger ring och klar vid **20** blåklintar med band & flagga) medan svårighetsgraden ökar.
5. **Slutskärm:** Visar tid, vändor, kvarvarande liv och betyg (1–3 stjärnor) vid vinst, eller Game Over vid 0 liv / påkörning.

## Styrning
- **Dator:** `WASD` eller piltangenter för rörelse, `E` eller `Mellanslag` (eller klick på blomma) för att plocka.
- **Mobil / Surfplatta:** Virtuell styrspak + Plocka-knapp aktiveras automatiskt vid första beröringen (inkl. iOS/Android-ljudupplåsning vid start).
- **HUD:** Avskalad toppmeny med endast liv (`❤️`), midsommarstång (`🌿 0/20`), blåklint i famnen (`🌸 0/4`), starta om (`🔄`), ljud på/av (`🔊`) och helskärm.

## Filstruktur
- **`index.html`**: Layout, HUD, startskärm, intro-crawl, vinst/gameover-modal och mobila pekkontroller.
- **`css/style.css`**: Styling, animationer (inkl. intro-crawl) och responsiva mobillägen.
- **`js/game.js`** (~7 340 rader): Hela spelmotorn i ren JavaScript (UTF-8).
- **`/images`**: Bakgrundskartor (`2426 × 1760 px`), spritesheets för kvinna & bonde samt förgrundsobjekt (höbalar, staket, vägskylt) för 2.5D Y-sortering.
- **`/audio`**: 11 MP3-ljudeffekter (trafik, packmoppe, biltuta, broms, krasch, fågelsång, skott, arg bonde, stegljud i gräs & på asfalt).

## Kodkarta i `js/game.js`
- **`SoundManager`** (~rad 6): Ljudpooler, mobil-priming, sömlöst stegljud efter underlag, fågelsång och Web Audio-gräsras.
- **`SplinePath`** (~rad 796): Catmull-Rom-kurvor för mjuka körvägar.
- **`drawCar25D` / `drawPackmoppe25D`** (~rad 903 / ~rad 1640): 2.5D-rendering av fordon, tutvågor och sladdspår.
- **`RedCar` / `TrafficCar` / `BlueCar`** (~rad 1398 / ~rad 1928 / ~rad 3746): Trafik, karavaner, sportbilar, packmoppar och den blå bilen.
- **`Camera`** (~rad 1519): Zoom och mjuk kameraföljning.
- **`WomanCharacter`** (~rad 2115): Spelarens rörelse, kollisioner, blomplockning, liv och kraschfysik.
- **`FarmerCharacter`** (~rad 3274): Bondens AI, hagelskott och svårighetsökning per steg.
- **`BlueClintGame`** (~rad 4098): Huvudklass med `init()`, `loadBackground()`, `setupEventListeners()`, `setupTouchControls()`, `update()`, `render()`, Y-sortering, kollisioner och scenbyten.

## Framtida städning & förbättringar (efter Alpha)
### 1. Filer & laddningstid
- Ta bort 2 oanvända bildfiler (~1,65 MB): `images/Kvinna_blaclint .jpg` och `images/blåklints_bonde_brun_skjorta.jpg`.
- Komprimera tunga bilder för snabbare mobilladdning (`Kvinna_blaklint_transparent.png` 4,75 MB, `BakMap_Korsning.jpg` 3,27 MB, `blåklints_bonde_transparent.png` 1,79 MB).
- Byt namn på `images/blåklints_bonde_transparent.png` till ASCII utan `å` (`blaklints_bonde_transparent.png`) och uppdatera sökvägen i `loadBackground()`.
- Lägg till `.gitignore` (loggar, OS-skräpfiler m.m.).

### 2. Buggfixar & polering i `js/game.js`
- **Debug-waypoints:** Koppla `this.waypoints.push(...)` i `handleCanvasClick()` till ett utvecklarläge (t.ex. när `showGrid` eller `showPath` är på) så vanliga spelklick inte ritar debug-punkter.
- **Spårade timers vid omstart:** Spara och rensa `setTimeout`-ID:n (Game Over-modal, vinst-modal, scenbyte till Ängen) i `restartFullGame()`.
- **FPS-oberoende partiklar:** Gör partikelkrympning (`p.radius *= 0.98`) och konfettispawn (`Math.random() < 0.25`) beroende av `deltaTime` (samma beteende på 60 Hz och 144 Hz).
- **Felhantering vid bildladdning:** Visa tydligt felmeddelande och omstartsknapp i `loading-overlay` om `loadBackground()` misslyckas.
- **Ta bort död kod:** `renderMeadowOverlays(ctx)` anropas inte längre (ersatt av Y-sorteringen i `render()`).

### 3. Prestanda & vidareutveckling
- Ta bort de två sista `ctx.shadowBlur`-anropen i `renderPoleBuildZone()` och `renderGoalZone()` för jämnare FPS på mobil.
- Spara bästa tid och bästa stjärnbetyg i `localStorage`.
- Dela upp `js/game.js` i mindre moduler (t.ex. `sound.js`, `vehicles.js`, `characters.js`, `game.js`).
