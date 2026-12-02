// Aim Forge rank ladder, badges, benchmarks and the RP (rank point) system.

export const RANKS = [
  { name: 'Spark', color: '#a8806f', dark: '#5a3f35' },
  { name: 'Iron', color: '#a7afb9', dark: '#4f565f' },
  { name: 'Bronze', color: '#e3a35c', dark: '#7a4c1f' },
  { name: 'Cobalt', color: '#45c3d6', dark: '#145a66' },
  { name: 'Jade', color: '#37d3a6', dark: '#0f5f49' },
  { name: 'Emerald', color: '#8ddc4f', dark: '#3a6a16' },
  { name: 'Sapphire', color: '#4a8dff', dark: '#173e8a' },
  { name: 'Amethyst', color: '#ae73ff', dark: '#4b2492' },
  { name: 'Gold', color: '#f5bf4f', dark: '#86580f' },
  { name: 'Forged I', color: '#ff5a5f', dark: '#7d1420' },
  { name: 'Forged II', color: '#ff4a6e', dark: '#701030' },
  { name: 'Forged III', color: '#ff3d7f', dark: '#5f0a3a' },
];
export const UNRANKED = { name: 'Unranked', color: '#5c6474', dark: '#2a2f3a' };
export const rankAt = (i) => (i < 0 ? UNRANKED : RANKS[Math.min(i, RANKS.length - 1)]);

// Difficulty changes target size, speed and timing. thr scales the score thresholds; cap is the highest tier that difficulty can reach.
export const DIFFS = {
  easy: { key: 'easy', label: 'Easy', size: 1.35, speed: 0.7, time: 1.35, thr: 1.3, cap: 5 },
  normal: { key: 'normal', label: 'Normal', size: 1, speed: 1, time: 1, thr: 1, cap: 8 },
  hard: { key: 'hard', label: 'Hard', size: 0.8, speed: 1.25, time: 0.8, thr: 0.82, cap: 11 },
  insane: { key: 'insane', label: 'Insane', size: 0.62, speed: 1.55, time: 0.65, thr: 0.66, cap: 11 },
};
export const DIFF_KEYS = Object.keys(DIFFS);

// Ranked runs use a fixed weapon and 60 s. top = score for Forged III; other tiers are fractions of it.
const STEPS = [0.18, 0.25, 0.32, 0.4, 0.48, 0.56, 0.64, 0.72, 0.8, 0.87, 0.94, 1.0];
export const BENCH = {
  grid: { weapon: 'pistol', top: 15000, skill: 'Speed' },
  reflex: { weapon: 'pistol', top: 8000, skill: 'Speed' },
  flick: { weapon: 'pistol', top: 8500, skill: 'Flicking' },
  longshot: { weapon: 'sniper', top: 6500, skill: 'Flicking' },
  micro: { weapon: 'pistol', top: 9000, skill: 'Precision' },
  headline: { weapon: 'pistol', top: 10000, skill: 'Precision' },
  strafe: { weapon: 'rifle', top: 8300, skill: 'Tracking' },
  jump: { weapon: 'rifle', top: 7900, skill: 'Tracking' },
  switch: { weapon: 'rifle', top: 9400, skill: 'Switching' },
  duel: { weapon: 'sword', top: 15000, skill: 'Melee' },
  rush: { weapon: 'sword', top: 6000, skill: 'Melee' },
};
export const SKILLS = ['Speed', 'Flicking', 'Precision', 'Tracking', 'Switching', 'Melee'];
export const thresholds = (id, d = 'normal') => STEPS.map((f) => Math.round((BENCH[id].top * f * DIFFS[d].thr) / 50) * 50);

// RP per drill: 100 per tier reached plus progress toward the next one (0 to 1300), capped by difficulty.
export function drillRP(id, score, d = 'normal') {
  if (!score || !BENCH[id]) return { rp: 0, tier: -1, frac: 0 };
  const t = thresholds(id, d), cap = DIFFS[d].cap;
  if (score < t[0]) return { rp: Math.round((score / t[0]) * 100), tier: -1, frac: score / t[0] };
  let i = 0;
  while (i < t.length - 1 && score >= t[i + 1]) i++;
  const next = i < t.length - 1 ? t[i + 1] : t[i] * 1.1;
  let frac = Math.min(1, (score - t[i]) / (next - t[i]));
  if (i > cap) { i = cap; frac = 1; }
  return { rp: Math.round(100 * (i + 1) + frac * 100), tier: i, frac, capped: i === cap && cap < RANKS.length - 1 };
}

// bests: { 'drillId|difficulty': score }. Each drill counts its best difficulty.
export function bestPerDrill(bests) {
  return Object.keys(BENCH).map((id) => {
    let best = { id, rp: 0, tier: -1, frac: 0, diff: 'normal', score: 0 };
    for (const d of DIFF_KEYS) {
      const sc = bests[`${id}|${d}`];
      const r = drillRP(id, sc, d);
      if (r.rp > best.rp) best = { id, ...r, diff: d, score: sc };
    }
    return best;
  });
}

// Overall rank: the highest tier that at least REQUIRED benchmarks have reached.
export const REQUIRED = 6;
export function overall(bests) {
  const per = bestPerDrill(bests);
  const rp = Math.round(per.reduce((s, d) => s + d.rp, 0) / per.length);
  let tier = -1;
  for (let k = 0; k < RANKS.length; k++) if (per.filter((d) => d.tier >= k).length >= REQUIRED) tier = k;
  const nextTier = Math.min(tier + 1, RANKS.length - 1);
  const atNext = per.filter((d) => d.tier >= nextTier).length;
  const skills = SKILLS.map((sk) => {
    const ds = per.filter((d) => BENCH[d.id].skill === sk);
    return { skill: sk, value: Math.round(ds.reduce((s, d) => s + Math.min(1200, d.rp), 0) / ds.length / 12) };
  });
  return { rp, tier, nextTier, atNext, per, skills, maxed: tier === RANKS.length - 1 };
}

// Scores file shared with the rankings site. The checksum catches hand edits; it is not tamper-proof.
export function signScores(bests) {
  const body = JSON.stringify(bests);
  let h = 2166136261;
  for (const c of 'aimforge-scores-v1|' + body) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16);
}

/* ---------- SVG art ---------- */
const hex = (cx, cy, r, rot = -90) => Array.from({ length: 6 }, (_, k) => {
  const a = ((rot + k * 60) * Math.PI) / 180;
  return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
}).join(' ');

// Badges grow more ornate with tier: chevrons, then an outer ring, then flame points for Forged.
export function badgeSVG(i, size = 48) {
  const r = rankAt(i), id = `b${i + 1}${Math.random().toString(36).slice(2, 7)}`;
  const tierInRow = i < 0 ? 0 : i % 3;
  const chevrons = i < 0 ? 0 : Math.min(3, tierInRow + 1);
  let extra = '';
  if (i >= 6) extra += `<polygon points="${hex(50, 50, 47)}" fill="none" stroke="${r.color}" stroke-opacity=".55" stroke-width="3"/>`;
  if (i >= 9) {
    for (let k = 0; k < 6; k++) {
      const a = ((-90 + k * 60) * Math.PI) / 180;
      const x = 50 + 49 * Math.cos(a), y = 50 + 49 * Math.sin(a);
      extra += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="${r.color}"/>`;
    }
  }
  let marks = '';
  for (let k = 0; k < chevrons; k++) {
    const y = 60 - k * 11 + (chevrons - 1) * 5.5;
    marks += `<path d="M34 ${y} L50 ${y - 10} L66 ${y}" fill="none" stroke="#fff" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  if (i < 0) marks = `<text x="50" y="58" text-anchor="middle" font-size="22" font-weight="800" fill="#fff" fill-opacity=".6" font-family="-apple-system,sans-serif">?</text>`;
  return `<svg class="badge" width="${size}" height="${size}" viewBox="0 0 100 100" aria-label="${r.name} rank badge" role="img">
  <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${r.color}"/><stop offset="1" stop-color="${r.dark}"/></linearGradient></defs>
  ${extra}
  <polygon points="${hex(50, 50, 40)}" fill="url(#${id})" stroke="rgba(255,255,255,.35)" stroke-width="2"/>
  <polygon points="${hex(50, 50, 31)}" fill="rgba(0,0,0,.18)"/>
  ${marks}
</svg>`;
}

// App logo: a hexagonal forge mark with a reticle cut through it.
export function logoSVG(size = 40) {
  return `<svg class="logo" width="${size}" height="${size}" viewBox="0 0 100 100" aria-label="Aim Forge" role="img">
  <defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb347"/><stop offset=".55" stop-color="#ff5a3d"/><stop offset="1" stop-color="#d62a5a"/></linearGradient></defs>
  <polygon points="${hex(50, 50, 46)}" fill="url(#lg)"/>
  <polygon points="${hex(50, 50, 36)}" fill="#141822"/>
  <circle cx="50" cy="50" r="17" fill="none" stroke="#fff" stroke-width="5"/>
  <path d="M50 22 V36 M50 64 V78 M22 50 H36 M64 50 H78" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
  <path d="M50 44 L56 50 L50 56 L44 50 Z" fill="#ff7a3d"/>
</svg>`;
}

// Radar chart for the six skills (values 0-100).
export function radarSVG(skills, size = 260) {
  const c = 130, R = 92, n = skills.length;
  const pt = (k, v) => { const a = -Math.PI / 2 + (k * 2 * Math.PI) / n; return [c + R * v * Math.cos(a), c + R * v * Math.sin(a)]; };
  let grid = '';
  for (const f of [0.25, 0.5, 0.75, 1]) grid += `<polygon points="${skills.map((_, k) => pt(k, f).join(',')).join(' ')}" fill="none" stroke="rgba(255,255,255,.08)"/>`;
  const axes = skills.map((_, k) => `<line x1="${c}" y1="${c}" x2="${pt(k, 1)[0]}" y2="${pt(k, 1)[1]}" stroke="rgba(255,255,255,.06)"/>`).join('');
  const vals = skills.map((s, k) => pt(k, Math.max(0.04, s.value / 100)));
  const shape = `<polygon points="${vals.map((p) => p.join(',')).join(' ')}" fill="rgba(74,141,255,.22)" stroke="#4a8dff" stroke-width="3" stroke-linejoin="round"/>`;
  const dots = vals.map((p, k) => `<circle cx="${p[0]}" cy="${p[1]}" r="12" fill="#2f6fe0" stroke="#4a8dff" stroke-width="2"/><text x="${p[0]}" y="${p[1] + 4}" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">${skills[k].value}</text>`).join('');
  const labels = skills.map((s, k) => {
    const [x, y] = pt(k, 1.26);
    return `<text x="${x}" y="${y + 4}" text-anchor="middle" font-size="12" fill="#c4c9d4">${s.skill}</text>`;
  }).join('');
  return `<svg viewBox="0 0 260 260" width="${size}" height="${size}" role="img" aria-label="Skill breakdown">${grid}${axes}${shape}${dots}${labels}</svg>`;
}
