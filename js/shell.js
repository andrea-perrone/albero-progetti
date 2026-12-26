// Sorgente unica di index.html. I progetti pubblicati vivono qui dentro, come dati JSON.
// Se cambi questo file, rigenera la pagina con: npm run build
export const THREE_VERSION = '0.170.0';
export const readProjects = html => { const m = html.match(/<script type="application\/json" id="progetti">([\s\S]*?)<\/script>/); try { return m ? JSON.parse(m[1]) : []; } catch { return []; } };
export const shell = projects => `<!DOCTYPE html>
<html lang="it" data-tema="marmo">
<head>
<meta charset="utf-8">
<title>Albero dei progetti</title>
<meta name="description" content="Portfolio interattivo in 3D: un albero d'oro con foglie di marmo bianco cresce nel vuoto e ogni smeraldo sui rami è un progetto. Si ruota trascinando, ci si avvicina scorrendo, e ogni gemma apre una scheda con mini demo e link. Anche: dashboard progetti, showcase, tree of life.">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@500;600&family=Marcellus&family=Hanken+Grotesk:wght@400;500;600&display=swap">
<script>try{const t=localStorage.getItem('tema');if(t==='neon'||t==='oro')document.documentElement.dataset.tema=t}catch{}</script>
<link rel="stylesheet" href="css/style.css">
<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@${THREE_VERSION}/build/three.module.min.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@${THREE_VERSION}/examples/jsm/"}}</script>
</head>
<body>
<h1 class="sr">Albero dei progetti</h1>
<canvas id="scena" aria-hidden="true"></canvas>
<div id="piano" hidden></div>
<nav class="sr-focus" id="elenco" aria-label="Progetti"></nav>
<div id="nome" aria-hidden="true"></div>
<p id="guida">Trascina per ruotare, scorri per avvicinarti</p>
<button id="primo" hidden>Aggiungi il primo progetto</button>
<div id="barra"><button id="apri-impostazioni" aria-label="Impostazioni" aria-expanded="false" aria-controls="impostazioni"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.500"/><circle cx="8" cy="17" r="2.500"/></svg></button></div>
<div id="impostazioni" role="group" aria-label="Impostazioni" hidden><p id="et-tema">Aspetto</p><div class="temi" role="group" aria-labelledby="et-tema"><button data-tema="marmo"><i></i>Marmo</button><button data-tema="neon"><i></i>Neon</button><button data-tema="oro"><i></i>Oro</button></div><button id="apri-config" hidden>Gestisci i progetti</button></div>
<aside id="pannello" role="dialog" aria-modal="false" aria-labelledby="titolo-pannello" hidden></aside>
<noscript>Questa pagina ha bisogno di JavaScript per mostrare l'albero.</noscript>
<script type="application/json" id="progetti">${JSON.stringify(projects).replace(/</g, '\\u003c')}</script>
<script type="module" src="js/main.js"></script>
</body>
</html>
`;
