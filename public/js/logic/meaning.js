// Wortbedeutungen aus dem deutschen Wiktionary (CC BY-SA). Parser ist rein und testbar,
// der Abruf passiert nur online im Browser.

const API = 'https://de.wiktionary.org/w/api.php';

/** Wikitext-Markup in lesbaren Text umwandeln. */
export function cleanWikitext(s) {
  return s
    .replace(/<ref[^>]*\/>/g, '')
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\{\{K\|([^}]*)\}\}/g, (_, a) => `(${a.split('|').filter((x) => !x.includes('=')).join(', ')})`)
    .replace(/\{\{(ugs|umgangssprachlich)\.?\}\}/g, '(umgangssprachlich)')
    .replace(/\{\{([^{}|]*)\|([^{}]*)\}\}/g, '')
    .replace(/\{\{([^{}|]*)\}\}/g, (_, a) => (a.length <= 12 ? `${a}` : ''))
    .replace(/\[\[[^\]|]*\|([^\]]*)\]\]/g, '$1')
    .replace(/\[\[([^\]]*)\]\]/g, '$1')
    .replace(/'{2,}/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:])/g, '$1')
    .trim();
}

/** Deutschen Abschnitt einer Wiktionary-Seite ausschneiden. */
function germanSection(wikitext) {
  const m = wikitext.match(/==[^=\n]*\{\{Sprache\|Deutsch\}\}[^=\n]*==([\s\S]*?)(?=\n==[^=]|$)/);
  return m ? m[1] : null;
}

/**
 * Wertet Wikitext aus.
 * @returns {{meanings: string[], baseForm: string|null}}
 */
export function parseWiktionary(wikitext) {
  const sec = germanSection(wikitext);
  if (!sec) return { meanings: [], baseForm: null };
  const meanings = [];
  const re = /\{\{Bedeutungen\}\}\n([\s\S]*?)(?=\n\{\{|\n==|$)/g;
  let m;
  while ((m = re.exec(sec))) {
    for (const line of m[1].split('\n')) {
      const lm = line.match(/^:\s*\[\d+[a-z]?\]\s*(.+)$/);
      if (!lm) continue;
      const text = cleanWikitext(lm[1]);
      if (text && !meanings.includes(text)) meanings.push(text);
    }
  }
  const base = sec.match(/\{\{Grundformverweis[^|}]*\|([^|}]+)/);
  return { meanings, baseForm: base ? base[1].trim() : null };
}

const cache = new Map();

async function fetchPages(titles) {
  const url = `${API}?action=query&prop=revisions&rvprop=content&rvslots=main&format=json&formatversion=2&origin=*&titles=${encodeURIComponent(titles.join('|'))}`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(String(r.status));
  const j = await r.json();
  return (j.query?.pages || []).filter((p) => !p.missing).map((p) => ({
    title: p.title,
    text: p.revisions?.[0]?.slots?.main?.content || '',
  }));
}

const cap = (w) => w[0].toUpperCase() + w.slice(1);

/**
 * Bedeutungen eines Worts nachschlagen (klein- und großgeschrieben, folgt Grundformverweisen).
 * @returns {Promise<{word, title, meanings: string[], via?: string}>}
 */
export async function lookupMeaning(word, depth = 0) {
  if (cache.has(word)) return cache.get(word);
  const pages = await fetchPages([word, cap(word)]);
  let best = { word, title: word, meanings: [] };
  let base = null;
  for (const p of pages) {
    const r = parseWiktionary(p.text);
    if (r.meanings.length && !best.meanings.length) best = { word, title: p.title, meanings: r.meanings };
    if (!base && r.baseForm) base = r.baseForm;
  }
  if (!best.meanings.length && base && depth < 1) {
    const b = await lookupMeaning(base.toLowerCase(), depth + 1);
    best = { ...b, word, via: base };
  }
  cache.set(word, best);
  return best;
}

export function wiktionaryUrl(title) {
  return `https://de.wiktionary.org/wiki/${encodeURIComponent(title)}`;
}
