// h('div.classe', {attributi}, ...figli): crea elementi. Il testo resta sempre testo, mai HTML.
export const h = (tag, a, ...kids) => {
  if (a == null || typeof a !== 'object' || a.nodeType || Array.isArray(a)) { kids.unshift(a); a = {}; }
  const [t, ...c] = tag.split('.'), e = document.createElement(t || 'div'); if (c.length) e.className = c.join(' ');
  for (const [k, v] of Object.entries(a)) { if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className += ' ' + v; else if (k === 'value') e.value = v; else if (k === 'checked') e.checked = v; else e.setAttribute(k, v === true ? '' : v); }
  e.append(...kids.flat(9).filter(k => k != null && k !== false).map(k => k.nodeType ? k : String(k)));
  if ('value' in a && t === 'select') e.value = a.value;
  return e;
};
export const safeUrl = u => { try { const x = new URL(String(u).trim()); return x.protocol === 'https:' ? x.href : ''; } catch { return ''; } };
export const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
