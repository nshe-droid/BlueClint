# BlueClint - Projektstatus & Specifikation

Detta dokument sammanfattar struktur, spelmekanik och planerade förbättringar för **BlueClint** (v0.1 Alpha) — ett 2D HTML5 Canvas-spel i Skaraborgs-midsommartema.

## Övergripande Mål & Spelflöde
1. **Intro:** Star Wars-inspirerad rullande introtext (*Episod I: Jakten på Blåklinten*), kan hoppas över med `Mellanslag`/`Enter`/`Esc`.
2. **Scen 1 (`KORSNING`):** En blå bil tvärnitar i korsningen. Spelaren kliver ur, korsar landsvägen bland trafik (bilar, karavaner, sportbilar, packmoppar) och tar sig till ängen — och tillbaka med plockade blåklintar.
3. **Scen 2 (`ANG`):** Plocka **4/4 blåklint** på ängen för att låsa upp utgången, samtidigt som bonden patrullerar och skjuter hagel. Ta skydd bakom höbalar, trästaket och vägskylt. Vid färre än 3 liv kan en **Guldblomma (+1 liv)** dyka upp nära bonden.
4. **Midsommarstången:** Leverera blåklintarna till gräsplätten i korsningen. Stången växer varje vända i 5 steg (**4** huvudstång, **8** tvärslå, **12** vänster ring, **16** höger ring och klar vid **20** blåklintar med band & flagga) medan svårighetsgraden ökar.
5. **Slutskärm:** Visar tid, vändor, kvarvarande liv och betyg (1–3 stjärnor) vid vinst, eller Game Over vid 0 liv / påkörning.

## Styrning
- **Dator:** `WASD` eller piltangenter för rörelse, `E` eller `Mellanslag` (eller klick på blomma) för att plocka, `F` för helskärm.
- **Mobil / Surfplatta:** Virtuell styrspak + Plocka-knapp aktiveras automatiskt vid första beröringen (inkl. iOS/Android-ljudupplåsning och automatisk helskärm vid start). Fri rotation mellan stående och liggande läge.
- **HUD:** Svävande, halvgenomskinlig toppmeny med endast liv (`❤️`), midsommarstång (`🌿 0/20`), blåklint i famnen (`🌸 0/4`), starta om (`🔄`), ljud på/av (`🔊`) och helskärm.

## Filstruktur
- **`index.html`**: Layout, svävande HUD, startskärm, intro-crawl, vinst/gameover-modal och mobila pekkontroller.
- **`manifest.json`**: PWA-manifest (`display: fullscreen`, `orientation: any`) för helskärm på mobil.
- **`css/style.css`**: Styling, helskärmslayout, animationer (inkl. intro-crawl) och responsiva mobillägen (inkl. safe-area i liggande läge).
- **`js/game.js`** (~7 335 rader): Hela spelmotorn i ren JavaScript (UTF-8).
- **`/images`**: Bakgrundskartor (`2426 × 1760 px`), spritesheets för kvinna & bonde samt förgrundsobjekt (höbalar, staket, vägskylt) för 2.5D Y-sortering.
- **`/audio`**: 11 MP3-ljudeffekter (trafik, packmoppe, biltuta, broms, krasch, fågelsång, skott, arg bonde, stegljud i gräs & på asfalt).

## Kodkarta i `js/game.js`
- **`SoundManager`** (~rad 6): Ljudpooler, mobil-priming, sömlöst stegljud efter underlag, fågelsång och Web Audio-gräsras.
- **`SplinePath`** (~rad 796): Catmull-Rom-kurvor för mjuka körvägar.
- **`drawCar25D` / `drawPackmoppe25D`** (~rad 903 / ~rad 1640): 2.5D-rendering av fordon, tutvågor och sladdspår.
- **`RedCar` / `TrafficCar` / `BlueCar`** (~rad 1398 / ~rad 1928 / ~rad 3746): Trafik, karavaner, sportbilar, packmoppar och den blå bilen.
- **`Camera`** (~rad 1519): Helskärmsskalning (1:1 proportionerlig i båda scenerna upp till 16:9, automatisk anpassning på bredare mobilskärmar) och kameraskakning vid krasch.
- **`WomanCharacter`** (~rad 2115): Spelarens rörelse, kollisioner, blomplockning, liv och kraschfysik.
- **`FarmerCharacter`** (~rad 3274): Bondens AI, delstegade hagelskott, dubbelskott från 8+ blommor och svårighetsökning per steg.
- **`BlueClintGame`** (~rad 4098): Huvudklass med `init()`, `resizeCanvas()`, `loadBackground()`, `setupEventListeners()`, `setupTouchControls()`, `update()`, `render()`, Y-sortering, kollisioner och scenbyten.

## Genomförda förbättringar
- **Avskalad meny & renare skärm:** Bottenmenyn med utvecklarknappar, koordinater, FPS-räknare och extra status-badges togs bort. Toppmenyn gjordes om till en svävande HUD med bara liv, stång, blommor, starta om, ljud och helskärm. Slutmodalen (Game Over / Vinst) har nu även en `Avsluta spelet`-knapp som stänger helskärm, stoppar ljud och återvänder till startskärmen.
- **Helskärm & mobilrotation:** Heltäckande canvas med `resizeCanvas()`, stöd för helskärm (`F`-tangent + helskärmsknapp + automatisk helskärm vid mobilstart), fri rotation på mobil och nytt `manifest.json`.
- **Kamera utan zoom & utan utdragning:** Borttagen inzoomning i Scen 1 (`KORSNING`), 1:1 proportionerlig helskärm i både Scen 1 och Scen 2 (`ANG`) så skyltarna (Töreboda/Skövde), bilar och hus inte dras ut samtidigt som både kvinnan vid skylten och bonden på kullen syns samtidigt.
- **Borttagna störande texter:** Borttagna fordonsvarningar (`BIL NÄRMAR SIG` / `PACKMOPPE` / `SPORTBIL`), borttagna zon-etiketter i Korsningen (`STÅNG` / `TILL ÄNGEN`), samt borttagna långa toast-texter i både Scen 1 och Scen 2, plockbubbla, blomnamn och utgångstext i Scen 2 (ersatt med `🔒`/`⬅️`).
- **Midsommarstång & balans:** Stången växer nu varje vända i 5 steg (**4** huvudstång, **8** tvärslå + dubbelskott, **12** vänster ring, **16** höger ring + sportbilar, **20** band & flagga). Bondens framförhållning togs bort och sikttiden ökades (`min 0,85 s`) för roligare fintning.
- **Skydd bakom alla höbalar:** Lade till saknade övre vänstra & övre högra höbalarna i `isCoverObstacle()`, `isObstacle()` och 2.5D Y-sortering, höjde skyddsboxarna i brösthöjd på samtliga höbalar och lade till delstegskollision (var `12 px`) på hagelkornen.
- **Teknisk städning:** Kopplade debug-waypoints i `handleCanvasClick()` till `showGrid || showPath` och tog bort de sista `ctx.shadowBlur`-anropen.

## Framtida städning & förbättringar (kvar)
### 1. Filer & laddningstid
- Ta bort 2 oanvända bildfiler (~1,65 MB): `images/Kvinna_blaclint .jpg` och `images/blåklints_bonde_brun_skjorta.jpg`.
- Komprimera tunga bilder för snabbare mobilladdning (`Kvinna_blaklint_transparent.png` 4,75 MB, `BakMap_Korsning.jpg` 3,27 MB, `blåklints_bonde_transparent.png` 1,79 MB).
- Byt namn på `images/blåklints_bonde_transparent.png` till ASCII utan `å` (`blaklints_bonde_transparent.png`) och uppdatera sökvägen i `loadBackground()`.
- Lägg till `.gitignore` (loggar, OS-skräpfiler m.m.).

### 2. Buggfixar & polering i `js/game.js`
- **Spårade timers vid omstart:** Spara och rensa `setTimeout`-ID:n (Game Over-modal, vinst-modal, scenbyte till Ängen) i `restartFullGame()`.
- **FPS-oberoende partiklar:** Gör partikelkrympning (`p.radius *= 0.98`) och konfettispawn (`Math.random() < 0.25`) beroende av `deltaTime` (samma beteende på 60 Hz och 144 Hz).
- **Felhantering vid bildladdning:** Visa tydligt felmeddelande och omstartsknapp i `loading-overlay` om `loadBackground()` misslyckas.
- **Ta bort död kod:** `renderMeadowOverlays(ctx)` anropas inte längre (ersatt av Y-sorteringen i `render()`).

### 3. Vidareutveckling
- Spara bästa tid och bästa stjärnbetyg i `localStorage`.
- Dela upp `js/game.js` i mindre moduler (t.ex. `sound.js`, `vehicles.js`, `characters.js`, `game.js`).
