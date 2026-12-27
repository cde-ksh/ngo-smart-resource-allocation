function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const prev = new Array(n + 1);
  const curr = new Array(n + 1);
  for (let j = 0; j <= n; j += 1) prev[j] = j;

  for (let i = 1; i <= m; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j += 1) prev[j] = curr[j];
  }
  return prev[n];
}

/**
 * Returns a match score (lower is better), or null if not a match.
 * 0 = exact substring match
 * 1+ = fuzzy typo match against any word (or full string)
 */
export function fuzzyScore(text, query) {
  const t = String(text || "").toLowerCase().trim();
  const q = String(query || "").toLowerCase().trim();
  if (!t || !q) return null;

  if (t.includes(q)) return t.startsWith(q) ? 0 : 0.5;

  const maxDist = q.length <= 2 ? 0 : q.length <= 5 ? 1 : 2;
  if (maxDist === 0) return null;

  let best = null;
  const fullDist = levenshtein(t, q);
  if (fullDist <= maxDist) best = fullDist;

  const words = t.split(/[\s,./-]+/).filter(Boolean);
  for (const word of words) {
    const dist = levenshtein(word, q);
    if (dist <= maxDist && (best === null || dist < best)) {
      best = dist;
    }
  }

  return best;
}

export function fuzzyIncludes(text, query) {
  return fuzzyScore(text, query) !== null;
}
