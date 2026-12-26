// Salva online le modifiche: npm run salva
import { spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('..', import.meta.url));
const git = (...a) => { const r = spawnSync('git', a, { cwd, encoding: 'utf8' }); if (r.error) throw new Error('Git non trovato'); return { ok: r.status === 0, out: r.stdout.trimEnd(), err: r.stderr.trim() }; };
const mostra = (...a) => { const r = spawnSync('git', a, { cwd, stdio: 'inherit' }); if (r.status !== 0) throw new Error(`git ${a[0]} non riuscito: leggi il messaggio qui sopra`); };
const privati = l => l.split('\n').filter(f => /(^|\/)bozze\.json$/i.test(f));

try {
  if (!git('check-ignore', '-q', 'bozze.json').ok) throw new Error('bozze.json non è escluso: rimettilo in .gitignore prima di salvare');
  if (privati(git('ls-files').out).length) throw new Error('bozze.json è tracciato da Git: non salvo nulla');
  const ramo = git('branch', '--show-current').out; if (!ramo) throw new Error('Non sei su un branch');
  if (git('status', '--porcelain').out) {
    console.log(`Branch: ${ramo}\nbozze.json è escluso.\n\nModifiche:`); mostra('status', '--short'); mostra('--no-pager', 'diff', 'HEAD', '--stat');
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const testo = (await Promise.race([rl.question('\nMessaggio del commit (vuoto per annullare): '), new Promise(r => rl.once('close', () => r('')))])).trim(); rl.close();
    if (!testo) { console.log('Annullato: nessun commit.'); process.exit(0); }
    mostra('add', '-A');
    if (privati(git('diff', '--cached', '--name-only').out).length) throw new Error('bozze.json è tra i file da salvare: mi fermo');
    mostra('commit', '-m', testo);
  } else console.log('Nessuna modifica da salvare: controllo solo se ci sono commit da inviare.');
  mostra('push', '-u', 'origin', ramo);
  console.log(ramo === 'main' ? '\nFatto. Il sito si aggiorna in un minuto o due.' : `\nFatto. Il branch ${ramo} è su GitHub: il sito cambia quando lo unisci a main.`);
} catch (e) { console.error('\nErrore: ' + e.message); process.exit(1); }
