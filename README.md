# Blissverktyget (WinBliss²)

Blissverktyget är WinBliss² i webbläsaren: en editor för Blissymboler, en skrivyta
som gör text till bliss, bildspel, övningar och gravyrkort. Allt körs i webbläsaren
och kan installeras som app (PWA). Den fungerar också utan nät när den har öppnats
en gång.

© 2026 AnyCom AB · koden under CC BY 4.0 · Blissymbolics © C.K. Bliss 1949, 1965 ·
symbolerna © Blissymbolics Communication International (BCI), CC BY-SA 4.0 —
följer BCI:s auktoriserade ordförråd (BCI-AV). <https://www.blissymbolics.org>
Se [LICENSE](LICENSE) för vad som gäller för koden och för symbolerna.

## Mappar

```
winbliss-web-beta/
├─ workbench/               själva appen — allt här publiceras
│  ├─ start.html            startsidan (appen öppnar här)
│  ├─ index.html            Editera och Skriv (index.html?vy=skriv)
│  ├─ skriv.html            Skriv utan menyer, för MindExpress m.fl. (skickar vidare till index.html?skriv=1)
│  │                        Skriv öppnar också PDF:er från BlissOnline (Öppna…): texten läses ur bokstavsformerna
│  │                        (Arial; js/data/blissonline-glyfer.js, byggd med tools/blissonline-glyfer.js och
│  │                        tools/typsnitt-konturer.swift) — symbolerna väljer Skriv själv ur BCI-AV
│  ├─ bildspel.html         Bildspel — bild överst, blisstext under, PowerPoint-export (symboler på
│  │                        knapparna, dra in bilder, ångra)
│  ├─ bildspel-ny.html      skickar vidare till bildspel.html (gamla adressen för Nya bildspelet)
│  ├─ gissa.html            Hänga gubbe
│  ├─ memory.html           Memory — hitta paren: samma symbol, eller symbol och ord; 1–4 spelare
│  ├─ svara.html            Svara — quiz, enkäter, utvärderingar: stora svarsknappar (1 X 2,
│  │                        A B C D, 1–5, Ja/Nej, smileys, egna svar …) eller fritext per fråga, en frivillig kommentar till svaret, frågor,
│  │                        fritextsvar och kommentarer i Bliss,
│  │                        sammanställning, rättning mot facit (ett quiz) eller utan facit (en utvärdering).
│  │                        Ett formulär postas som GitHub-ärende (formuläret "Formulär till Svara", etiketten
│  │                        facitrad) — från Svara med Posta ett formulär till alla — och erbjuds med Börja /
│  │                        Avbryt; facit visas först när formuläret rättas. Var och ens fem senaste finns att
│  │                        välja på, och de som är märkta behåll; samma titel ersätter, äldre stängs och
│  │                        visas under Äldre formulär (.github/workflows/facitrad.yml). Svaren kan skickas till en adress som
│  │                        postats med formuläret och räknas ihop under Formulär och facit
│  ├─ installningar.html    Styrning och kortkommandon — gäller alla delar (js/shared/styrning.js)
│  ├─ former.html           Formfamiljer
│  ├─ gravyr.html           Gravyrkort för laser
│  ├─ manifest.webmanifest  appens namn, ikoner och genvägar
│  ├─ sw.js                 service worker: nätet först, cachen när nätet saknas
│  ├─ css/wb-base.css       gemensam palett (ljus/mörk) och ⌂ Start-länken
│  ├─ css/wb-fonts.css      typsnittet Atkinson Hyperlegible, från appen själv (inte Google Fonts)
│  ├─ fonts/                typsnittsfilerna (woff2) och deras licens (SIL OFL 1.1)
│  ├─ icons/                appikoner (gjorda med tools/make-icons.html)
│  └─ js/
│     ├─ engine/            ritmotorn, porterad från WinBliss (bliss-shapes, bliss-engine)
│     ├─ data/              BCI-AV: symbolerna (bliss-data) och översättningarna (glosses),
│     │                     och från Bliss-glosor: ordlistan för skrivreglerna (bliss-skriv-data),
│     │                     synonymer (bliss-synonymer) och härledda verb (bliss-harledda)
│     ├─ shared/            delas av alla delar: lang (språkval), wbs (.wbs-formatet),
│     │                     shortcuts ($-genvägar), pwa (installera appen),
│     │                     blisstext (text → bliss i Bildspel, Gravyrkort och Almanacka),
│     │                     sv-morph (svensk böjning: barnen → barn + plural),
│     │                     bliss-skriv (Bliss-glosors skrivregler), bliss-grammar
│     │                     (indikatorernas placering) och skriv-glosor (kopplar
│     │                     skrivreglerna till Skriv och blisstext)
│     └─ editor/            editorns kod (app, i18n)
├─ tests/run.js             tester för text → bliss (node tests/run.js) — publiceras inte
├─ tools/                   utvecklingsverktyg — publiceras inte
│  ├─ serve.ps1             lokal testserver (behöver varken Python eller Node)
│  ├─ check-pwa.ps1         testar appen online och utan nät i en dold Edge
│  ├─ pwa-check.html        sidan som check-pwa.ps1 öppnar
│  ├─ make-icons.html       ritar appikonerna med bliss-motorn
│  ├─ build-skriv.js        hämtar skrivreglerna, grammatikmotorn och synonymerna från Bliss-glosor
│  └─ build-artifact.ps1    bygger Bildspel som claude.ai-artefakt (till dist/)
└─ .github/workflows/pages.yml   publicerar workbench/ till GitHub Pages
```

Sidorna ligger kvar direkt i `workbench/` så att gamla länkar och bokmärken
(till exempel `skriv.html?ordval=1&symbol=30` från MindExpress) fortsätter att fungera.

## Köra lokalt

```bash
powershell -ExecutionPolicy Bypass -File tools\serve.ps1
```

Öppna sedan <http://localhost:8765/start.html>. Appen och dess service worker
fungerar bara via `http://localhost` eller `https://`, inte genom att dubbelklicka
på filerna (`file://`). Sidorna i sig går att öppna så också, men då utan app och cache.

Testa appen online och utan nät (med servern igång):

```bash
powershell -ExecutionPolicy Bypass -File tools\check-pwa.ps1
```

## Tester

Tolkningen av text till bliss (svensk böjning, Skriv, Bildspel och Gravyrkort)
har tester med handskrivet facit. De kör sidornas riktiga skript och data och
behöver bara Node:

```bash
node tests/run.js
```

Kör dem efter ändringar i `js/shared/sv-morph.js`, `js/shared/blisstext.js`,
`js/shared/skriv-glosor.js` eller Skriv i `js/editor/app.js`. Bland testerna finns
Bliss-glosors 41 godkända meningar (`tests/fixtures/meningar.json`).

## Kontoret — en egen app utan Bliss

`workbench/kontoret/` är en fristående, lättläst app med fem delar: **Skriv**
(textredigerare med uppläsning, PDF och Word), **Bildspel**, **Almanacka**
(dagsvy med veckodagsfärger, veckovy, möteslänkar och kalenderfil), **Gravyr**
(gravyrkort för laser, SVG i millimeter) och **Kalkylator** (stora knappar,
historik, räknesätt som kan döljas, svaret läses upp). Den har inga Blissymboler, ordlistor
eller BCI-data, utan egna enkla bilder (CC BY 4.0). Den har uppläsning, läs vid
muspekare, och styrning med en eller två brytare eller med ögonen.

**Diktering** finns där man skriver: i Skriv (Alt+M), Bildspel, Gravyr och i
almanackans bokning. Den använder webbläsarens taligenkänning (Chrome, Edge,
Safari; inte Firefox) och behöver internet, eftersom webbläsaren skickar ljudet
till Google, Microsoft eller Apple. Säg ”punkt”, ”kommatecken”, ”frågetecken”,
”utropstecken”, ”kolon”, ”ny rad” eller ”nytt stycke” för tecken.

Kontoret har en egen service worker (bara mappen `kontoret/`), egna
webbläsarnycklar (`kt-…`) och kan installeras som en egen app. Den publiceras på
`…/Blissverktyg/kontoret/`. Testerna kör med Node:

```bash
node tests/kontoret.js
```

Höj `VERSION` i `workbench/kontoret/sw.js` vid varje ändring och lägg nya filer i
`CORE` där. Testerna kontrollerar att alla filer finns med.

## Skrivreglerna kommer från Bliss-glosor

Skriv, Bildspel, Gravyrkort och Almanacka skriver svensk och engelsk text med
samma regler som Bliss-glosors "Skriv en egen mening": fraser som är en symbol
(*tycker om*), *ska* + verb (utelämna *ska* så får verbet framtidsform), artiklar
som kan utelämnas, BCI:s egennamn bara med stor bokstav, synonymer (Swesaurus) och
härledda verb (SUC 3.0). Skriver man ett plustecken mellan två ord (*fisk+pinne*,
*dum+skalle*) blir de ett sammansatt blissord, ritat som BCI:s egna: tecknen en kvarts
ruta isär, utan delarnas indikatorer. Indikatorerna placeras av samma grammatikmotor, så formerna
ritas exakt som där. Filerna ska inte ändras för hand — hämta en ny version med

```bash
node tools/build-skriv.js <sökväg till en klon av johbom/blissmaiker>
```

Skriptet kontrollerar först att ritmotorn och symboldatan är samma original som
Bliss-glosor låser, och sist att båda apparna skriver samma meningar likadant.

## Ritmotorn är låst

Ritmotorn (`workbench/js/engine/bliss-shapes.js`, `bliss-engine.js`) och blissymbolerna
(`workbench/js/data/bliss-data.js`) ska vara de godkända originalen, byte för byte, och får
inte ändras eller förvanskas:

- `workbench/js/engine/bliss-motor.lock.json` håller deras kontrollsummor, samma som Bliss-glosors lås.
- Varje sida laddar dem med `integrity="sha384-…"`. Webbläsaren kör inte en fil som har
  ändrats på vägen eller i en cache, och `js/shared/motorvakt.js` säger då till.
- `motorvakt.js` låser motorn medan appen körs, och sparar det motorn ritat så att samma
  symbol bara ritas en gång. Bilden är motorns egen.
- Sajten publiceras inte, och en PR blir röd, om låset inte håller:
  `node tools/motorlas.js --check` körs i `.github/workflows/`.
- `.github/CODEOWNERS`: ändringar av motorn, låset och kontrollerna kräver en kodägares godkännande.

Ny sida som ritar Bliss: lägg in skripten utan `integrity` och kör `node tools/motorlas.js`.

## Lägga till en ny del

1. Lägg sidan direkt i `workbench/`, till exempel `workbench/ny-del.html`.
2. Kopiera huvudet från en befintlig del, till exempel `bildspel.html`: manifest-
   och ikonlänkarna, `css/wb-base.css` och skripten i samma ordning
   (`js/shared/lang.js`, `js/shared/pwa.js`, sedan motorn och datan).
3. Använd `wbLang()` för språket och `parseWbsText`/`decodeWbsBuffer` för egna
   ordlistor — skriv inte egna kopior.
4. Lägg till ett kort på `start.html`.
5. Lägg till sidan i `CORE` i `workbench/sw.js` och **höj `VERSION`**.

## Publicera en ny version

Varje gång du ändrar något i `workbench/`: höj `VERSION` i `workbench/sw.js`
(till exempel `2026-11-02.1`). Gör en commit och pusha till `main`. GitHub bygger
och publicerar då automatiskt, och de som har appen installerad får den nya
versionen nästa gång de öppnar den med nät.

Första gången, på GitHub: **Settings → Pages → Build and deployment → Source:
GitHub Actions**.
