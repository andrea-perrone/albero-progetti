// Rigenera index.html da js/shell.js conservando i progetti pubblicati.
import { readFile, writeFile } from 'node:fs/promises';
import { shell, readProjects } from './js/shell.js';
const old = await readFile('index.html', 'utf8').catch(() => '');
await writeFile('index.html', shell(readProjects(old)));
console.log('index.html rigenerato');
