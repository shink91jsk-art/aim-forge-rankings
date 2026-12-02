import { SERVER } from './config.js';
import { configured, fetchPlayers } from './rankings-api.js';
import { rankPlayers, leaderboardHTML, filterOptions, summary, DRILL_NAMES } from './leaderboard.js';
import { RANKS, DIFFS, rankAt, badgeSVG, logoSVG, radarSVG } from './ranks.js';

const $ = (s) => document.querySelector(s);
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Local testing only: on localhost, ?server=http://localhost:54321 points the page at the test server.
let cfg = SERVER;
if (['localhost', '127.0.0.1'].includes(location.hostname)) {
  const q = new URLSearchParams(location.search);
  if (q.get('server')) cfg = { url: q.get('server'), key: 'local-test' };
}

$('#logo').innerHTML = logoSVG(36);
const sel = $('#filter');
for (const [v, label] of filterOptions()) { const o = document.createElement('option'); o.value = v; o.textContent = label; sel.append(o); }

let rows = [], list = [];

function drawStats() {
  const s = summary(rankPlayers(rows, 'overall'));
  const forged = s.counts.slice(9).reduce((a, b) => a + b, 0);
  const top = rankPlayers(rows, 'overall')[0];
  $('#stats').innerHTML = [
    ['Players ranked', s.players.toLocaleString()],
    ['Top player', top ? esc(top.name) : '–'],
    ['Highest RP', s.topRP.toLocaleString()],
    ['Forged players', forged.toLocaleString()],
  ].map(([k, v]) => `<div class="stat"><span>${k}</span><b>${v}</b></div>`).join('');
  const total = s.counts.reduce((a, b) => a + b, 0) || 1;
  $('#dist').innerHTML = `<h2>Rank distribution</h2><div class="dist-bar">${s.counts.map((n, i) => n ? `<i style="flex:${n};background:${RANKS[i].color}" title="${RANKS[i].name}: ${n}"></i>` : '').join('') || '<i style="flex:1;background:#2a2e42"></i>'}</div>
    <div class="dist-legend">${RANKS.map((r, i) => `<span>${badgeSVG(i, 22)}${r.name}<b>${Math.round((s.counts[i] / total) * 100)}%</b></span>`).join('')}</div>`;
}

function drawBoard() {
  const filter = sel.value;
  list = rankPlayers(rows, filter);
  $('#board').innerHTML = leaderboardHTML(list, { filter, query: $('#search').value });
  $('#count').textContent = `${list.length.toLocaleString()} players`;
  $('#board').querySelectorAll('tbody tr').forEach((tr, i) => {
    const shown = list.filter((p) => !$('#search').value.trim() || p.name.toLowerCase().includes($('#search').value.trim().toLowerCase()));
    tr.tabIndex = 0;
    tr.onclick = tr.onkeydown = (e) => { if (e.type === 'click' || e.key === 'Enter') openPlayer(shown[i]); };
  });
}

function openPlayer(p) {
  if (!p) return;
  const row = rows.find((r) => r.id === p.id);
  const ov = rankPlayers([row], 'overall')[0];
  const r = rankAt(ov?.overallTier ?? -1);
  const drills = Object.entries(row.bests || {}).filter(([k]) => DRILL_NAMES[k.split('|')[0]])
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `<li><span>${DRILL_NAMES[k.split('|')[0]]} <small class="muted">${DIFFS[k.split('|')[1]]?.label ?? ''}</small></span><b>${Number(v).toLocaleString()}</b></li>`).join('');
  $('#playerBody').innerHTML = `<div class="p-head">${badgeSVG(ov?.overallTier ?? -1, 72)}<div><h2 id="pName">${esc(p.name)}</h2>
    <span style="color:${r.color};font-weight:700">${r.name}</span> <span class="muted">· ${ov?.rp ?? 0} RP</span></div></div>
    <div class="p-grid"><div class="radar">${radarSVG(ov?.skills ?? [], 260)}</div><ul class="p-drills">${drills || '<li class="muted">No ranked runs</li>'}</ul></div>`;
  $('#player').hidden = false;
  $('#close').focus();
}
$('#close').onclick = () => { $('#player').hidden = true; };
$('#player').onclick = (e) => { if (e.target.id === 'player') $('#player').hidden = true; };
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('#player').hidden = true; });
sel.onchange = drawBoard;
$('#search').oninput = drawBoard;

async function refresh() {
  if (!configured(cfg)) {
    $('#board').innerHTML = '<div class="lb-empty">The rankings server isn\'t connected yet. The site owner needs to fill in config.js.</div>';
    return;
  }
  try {
    rows = await fetchPlayers(cfg);
    $('#updated').textContent = `Updated ${new Date().toLocaleTimeString()}`;
    drawStats();
    drawBoard();
  } catch (e) {
    $('#updated').textContent = `Couldn't refresh: ${e.message}`;
    if (!rows.length) $('#board').innerHTML = `<div class="lb-empty">Couldn't load rankings: ${esc(e.message)}</div>`;
  }
}
refresh();
setInterval(refresh, 60000);
