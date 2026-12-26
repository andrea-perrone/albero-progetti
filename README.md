# Albero dei progetti

Portfolio in 3D: un albero d'oro con foglie di marmo bianco che cresce nel vuoto. Ogni smeraldo appeso ai rami è un progetto.

Dal pulsante **Impostazioni**, in alto a destra, si sceglie l'aspetto. La scelta resta memorizzata nel browser.

- **Marmo** (predefinito): corde d'oro intrecciate, foglie di marmo bianco e progetti di smeraldo, in uno spazio nero con via lattea e stelle cadenti.
- **Neon**: albero bionico nello spazio, con i progetti in cubi luminosi.
- **Oro**: albero dorato nel quarzo bianco.

## Avvio in locale

Serve Node 18 o superiore. Non ci sono pacchetti da installare.

    npm run dev

Apri http://localhost:5173. In locale, da **Impostazioni > Gestisci i progetti**, si apre il pannello di configurazione.

- Le bozze finiscono in `bozze.json`, escluso da git.
- **Pubblica** scrive i progetti scelti dentro `index.html`: poi esegui `npm run salva`.

## File

| File | Contenuto |
| --- | --- |
| `js/shape.js` | Forma dell'albero Neon e Oro: filamenti, rami, foglie, posizioni delle gemme |
| `js/scene-oro.js` | Scena del tema Oro, indipendente da quella Neon |
| `js/scene-marmo.js` | Scena del tema Marmo: oro, marmo, smeraldi, pavimento riflettente, via lattea, stelle cadenti |
| `js/forma-marmo.js` | Forma dell'albero Marmo: radici separate che salgono e diventano rami |
| `js/scene.js` | Tema Neon: albero, materiali, luci, bagliore, camera, animazioni |
| `js/spazio.js` | Nebulosa, stelle, pianeta, buco nero, comete, orbite, piattaforma |
| `js/demos.js` | Le otto mini demo |
| `js/config.js` | Pannello di configurazione e import |
| `js/store.js` | Salvataggio: locale o sola lettura |
| `js/shell.js` | Modello di `index.html` |
| `css/style.css` | Stile |
| `scripts/anteprima.mjs` | Genera l'animazione `anteprima/albero.avif` e la riserva `.webp` |
| `scripts/salva.mjs` | Controlla, fa commit e push |

`index.html` è generato. Per cambiarne la struttura modifica `js/shell.js`, poi esegui `npm run build`: i progetti pubblicati restano.

## Ritocchi frequenti

- Colori dell'interfaccia: variabili in cima a `css/style.css`, una serie per tema
- Segnaposto dei progetti: `LIME` e `setProjects` in `js/scene.js`
- Colori al neon: `TINTE`, `CIANO` e `MAGENTA` in `js/spazio.js`, `neon` in `js/scene.js`
- Intensità del bagliore: `UnrealBloomPass` in `js/scene.js`
- Posizione di pianeta e buco nero: `pianeta` e `buco` in `js/spazio.js`
- Forma e densità della chioma: `RAGGIO`, `ORLO`, `PIEGA` e `alto` in `js/forma-marmo.js` per Marmo, `buildShape` in `js/shape.js` per Neon e Oro
- Durata dell'intro: funzione `frame` nella scena del tema
- Tema Oro: materiale `bark` e funzione `quartz` in `js/scene-oro.js`
- Spazio del tema Marmo: `cielo` (via lattea), `stelle`, `croci` e `cadono` (stelle cadenti) in `js/scene-marmo.js`
- Tema Marmo: `bark`, `marmo`, `tMarmo` e `pavimento` in `js/scene-marmo.js`; treccia e radici in `js/forma-marmo.js`

## Dominio proprio

È un sito statico: bastano `index.html`, `thumb.png`, `css/` e `js/`. Funziona su GitHub Pages, Netlify, Cloudflare Pages o un server qualsiasi. Fuori da localhost il pannello non compare: si modifica in locale, si pubblica e si fa push.

Per collegare un dominio a GitHub Pages:

1. Dal tuo provider DNS crea un record `CNAME` da `www` a `andrea-perrone.github.io`. Per il dominio senza `www` servono i record `A` indicati nella [guida di GitHub](https://docs.github.com/pages/configuring-a-custom-domain-for-your-github-pages-site).
2. Nel repository apri **Settings > Pages**, scrivi il dominio in **Custom domain** e salva. GitHub aggiunge un file `CNAME`: scaricalo con `git pull`.
3. Quando il controllo DNS è riuscito, attiva **Enforce HTTPS**.

## Come lavorare

- **Branch**: `main` è la versione online. Per ogni modifica crea un branch, per esempio `git switch -c feat/nuova-demo`, e uniscilo quando funziona.
- **Commit**: brevi, in italiano e su una cosa sola, con un prefisso: `feat:` novità, `fix:` correzioni, `docs:` documentazione, `chore:` manutenzione.
- **Versioni**: aggiorna `CHANGELOG.md` e `version` in `package.json`, poi crea il tag con `git tag -a v1.1.0 -m "Versione 1.1.0"` e invialo con `git push origin v1.1.0`.

## Aggiornare il sito

1. Avvia `npm run dev` e modifica i progetti dal pannello.
2. Premi **Pubblica**.
3. Esegui `npm run salva`: controlla che `bozze.json` sia escluso, mostra le modifiche, chiede il messaggio, poi fa commit e push. Il sito si aggiorna in un minuto o due.

`bozze.json` esiste solo sul computer in cui lavori: fanne una copia altrove.

## Animazione per il profilo

Rigenerala quando aggiungi o togli progetti, o quando cambia l'aspetto dell'albero:

    npm install
    npx playwright install chromium
    npm run anteprima

Le prime due righe servono solo la prima volta, insieme a [ffmpeg](https://ffmpeg.org/). Il risultato sono due file, da copiare anche nel repository del profilo:

- `anteprima/albero.avif`: un video AV1 dentro un'immagine, a 30 fotogrammi al secondo. GitHub non mostra i tag `<video>` nei README, ma questo parte da solo e in ciclo.
- `anteprima/albero.webp`: la riserva per i browser che non leggono AVIF.

In cima a `scripts/anteprima.mjs` si cambiano il percorso della camera (`RIPRESA`), la scritta (`TITOLO`) e il suo carattere (`CARATTERE`). Playwright e ffmpeg non sono usati dal sito.
