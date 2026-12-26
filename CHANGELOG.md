# Changelog

Le modifiche rilevanti del progetto, dalla più recente. Le versioni seguono il [versionamento semantico](https://semver.org/lang/it/).

## [1.3.0] - 2026-12-26

### Aggiunto

- Aspetto Marmo: via lattea, migliaia di stelle, stelle a croce luminosa e stelle cadenti, riflesse anche nel pavimento.
- Titolo nell'animazione del profilo.

### Modificato

- Animazione del profilo: un'unica ripresa continua, dall'albero di fronte al riflesso visto dall'alto, poi lo smeraldo e le foglie, e di nuovo all'inizio.
- Formato AVIF a 30 fotogrammi al secondo, con il WebP come riserva.

## [1.2.0] - 2026-12-26

### Aggiunto

- Aspetto Marmo: radici d'oro lunghe e separate che si intrecciano nel tronco e diventano rami, chioma a cupola di foglie di marmo bianco, progetti di smeraldo appesi alla fine dei rami, sfondo nero con pavimento riflettente.

### Modificato

- Marmo è l'aspetto predefinito. Neon e Oro si scelgono da Impostazioni.
- Animazione del profilo in WebP: dall'albero intero allo smeraldo, poi le foglie da vicino e il riflesso visto dall'alto.

## [1.1.0] - 2026-12-26

### Modificato

- Nuovo aspetto: albero bionico al neon in uno spazio 3D animato, con interfaccia scura.
- I progetti sono cubi olografici verde lime, visibili anche dietro le foglie.
- Il pannello dei progetti si apre da Impostazioni, sempre e solo in locale.

### Aggiunto

- Pulsante Impostazioni per scegliere tra aspetto Neon e Oro.
- `npm run anteprima`: genera l'animazione per il profilo GitHub.
- `npm run salva`: controlla, fa commit e push in un solo passaggio.
- Guida ad aggiornamenti, animazione e dominio nel README.

## [1.0.0] - 2026-12-26

### Aggiunto

- Albero dei progetti in 3D con Three.js: ogni gemma è un progetto.
- Schede dei progetti con link diretto e mini demo.
- Pannello di configurazione, disponibile solo in locale.
- Versione SVG per i browser senza WebGL.
