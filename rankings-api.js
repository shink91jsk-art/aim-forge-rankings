// Talks to the rankings database (Supabase REST, or the local mock server). Used by the game and the website.
const clean = (u) => String(u || '').trim().replace(/\/+$/, '');

function headers(key, json = false) {
  const h = { apikey: key };
  if (/^eyJ/.test(key)) h.Authorization = `Bearer ${key}`; // legacy anon JWT keys; new publishable keys go in apikey only
  if (json) h['Content-Type'] = 'application/json';
  return h;
}

async function call(url, opts) {
  const res = await fetch(url, opts);
  const text = await res.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  if (!res.ok) throw new Error((body && body.message) || `Server answered ${res.status}`);
  return body;
}

export function configured(cfg) { return /^https?:\/\//.test(clean(cfg?.url)) && !!String(cfg?.key || '').trim(); }

export function submitScores(cfg, { id, secret, name, bests, rp, tier }) {
  return call(`${clean(cfg.url)}/rest/v1/rpc/submit_scores`, {
    method: 'POST',
    headers: headers(cfg.key.trim(), true),
    body: JSON.stringify({ p_id: id, p_secret: secret, p_name: name, p_bests: bests, p_rp: rp, p_tier: tier }),
  });
}

export function fetchPlayers(cfg, limit = 1000) {
  const q = `select=id,name,bests,rp,tier,updated_at&order=rp.desc&limit=${limit}`;
  return call(`${clean(cfg.url)}/rest/v1/players?${q}`, { headers: headers(cfg.key.trim()) });
}
