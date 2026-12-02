// Global leaderboard table, shared by the game's Rankings tab and the website.
import { BENCH, DIFFS, DIFF_KEYS, RANKS, rankAt, drillRP, overall, badgeSVG, SKILLS } from './ranks.js';

export const DRILL_NAMES = {
  grid: 'Grid Burst', reflex: 'Reflex Pop', flick: 'Wide Flick', longshot: 'Long Shot', micro: 'Micro Dots',
  headline: 'Headshot Line', strafe: 'Strafe Track', jump: 'Jump Strafe', switch: 'Target Switch', duel: 'Close Duel', rush: 'Melee Rush',
};

const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Scores outside what the thresholds allow are ignored, so a corrupted row can't top the board.
function sanitize(bests) {
  const out = {};
  for (const [k, v] of Object.entries(bests || {})) {
    const [id, d] = k.split('|');
    if (!BENCH[id] || !DIFFS[d] || typeof v !== 'number' || !(v >= 0)) continue;
    if (v > BENCH[id].top * DIFFS[d].thr * 1.6) continue;
    out[k] = Math.round(v);
  }
  return out;
}

// filter: 'overall' or 'drillId|difficulty'
export function rankPlayers(rows, filter = 'overall') {
  const list = rows.map((r) => {
    const bests = sanitize(r.bests);
    const o = overall(bests);
    let value, tier, sub;
    if (filter === 'overall') {
      value = o.rp; tier = o.tier;
      const top = [...o.skills].sort((a, b) => b.value - a.value)[0];
      sub = top && top.value > 0 ? `Best skill: ${top.skill}` : 'No ranked runs yet';
    } else {
      const [id, d] = filter.split('|');
      const score = bests[filter] ?? 0;
      const r2 = drillRP(id, score, d);
      value = score; tier = r2.tier; sub = `${r2.rp} RP`;
    }
    return { id: r.id, name: r.name, value, tier, sub, rp: o.rp, overallTier: o.tier, skills: o.skills, updated: r.updated_at };
  }).filter((p) => p.value > 0);
  list.sort((a, b) => b.value - a.value || b.rp - a.rp);
  return list;
}

export function filterOptions() {
  const opts = [['overall', 'Overall (RP)']];
  for (const id of Object.keys(BENCH)) for (const d of DIFF_KEYS) opts.push([`${id}|${d}`, `${DRILL_NAMES[id]} · ${DIFFS[d].label}`]);
  return opts;
}

export function leaderboardHTML(list, { me = null, filter = 'overall', query = '' } = {}) {
  const q = query.trim().toLowerCase();
  const shown = list.map((p, i) => ({ ...p, place: i + 1 })).filter((p) => !q || p.name.toLowerCase().includes(q));
  if (!list.length) return '<div class="lb-empty">No ranked scores yet. Play a benchmark in Aim Forge and your score uploads here automatically.</div>';
  if (!shown.length) return `<div class="lb-empty">No player matches “${esc(query)}”.</div>`;
  const col = filter === 'overall' ? 'RP' : 'Score';
  let html = `<table class="lb"><thead><tr><th class="num">#</th><th>Player</th><th>Rank</th><th class="num">${col}</th></tr></thead><tbody>`;
  for (const p of shown.slice(0, 500)) {
    const r = rankAt(p.tier);
    const medal = p.place <= 3 ? ` medal m${p.place}` : '';
    html += `<tr class="${p.id === me ? 'me' : ''}"><td class="num place${medal}">${p.place}</td>
      <td><div class="lb-name"><b>${esc(p.name)}</b>${p.id === me ? '<span class="you">You</span>' : ''}<small>${esc(p.sub)}</small></div></td>
      <td><div class="lb-rank">${badgeSVG(p.tier, 28)}<span style="color:${r.color}">${r.name}</span></div></td>
      <td class="num val">${p.value.toLocaleString()}</td></tr>`;
  }
  return html + '</tbody></table>';
}

export function summary(list) {
  const counts = RANKS.map(() => 0);
  for (const p of list) if (p.overallTier >= 0) counts[p.overallTier]++;
  return { players: list.length, topRP: list[0]?.rp ?? 0, counts, skills: SKILLS };
}
