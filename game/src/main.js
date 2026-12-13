// Emberline Tactics — UI controller: input, turn flow, panels, staged shots.
import { CLASSES, MAPS, COLS, ROWS } from './data.js';
import {
  newBattle, activeUnit, moveTiles, canAttack, previewAttack, resolveAttack,
  useAbility, moveUnit, endTurn, aiTakeTurn, unitAt, terrainAt, effectiveRange,
  manhattan, enemyIntent,
} from './engine.js';
import { drawBoard } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const $ = (id) => document.getElementById(id);

let mapIndex = 0;
let state = newBattle(0, seed);
let cursor = null;
let hover = null;
let abilityArmed = false;
let busy = false; // enemy turn / animation running
let undoPos = null;
const floaters = [];
const animPos = new Map();

function rangeTilesFor(unit) {
  const out = [];
  const r = effectiveRange(state, unit);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
    if (d >= 1 && d <= r) out.push(x + ',' + y);
  }
  return out;
}

function currentOverlays() {
  const u = activeUnit(state);
  if (!u || state.over || u.side !== 'player' || busy) return {};
  return {
    moveTiles: u.moved || u.acted ? null : moveTiles(state, u),
    rangeTiles: u.acted ? null : rangeTilesFor(u),
  };
}

function banner(text, ms = 1100) {
  const b = $('banner');
  b.textContent = text;
  b.style.opacity = 1;
  setTimeout(() => { b.style.opacity = 0; }, ms);
}

function addFloater(x, y, text, color) {
  floaters.push({ x, y, text, color, age: 0, born: performance.now() });
}

function renderPanels() {
  const u = activeUnit(state);
  $('objective').textContent =
    ` Map ${mapIndex + 1}/3 · ${state.map.title} — ${state.map.objective}`;
  $('roundBadge').textContent = `Round ${state.round}`;

  // turn order strip
  const strip = $('turnOrder');
  strip.innerHTML = '<span class="lbl">TURN ORDER ▸</span>';
  state.order.forEach((unit, i) => {
    const c = CLASSES[unit.cls];
    const chip = document.createElement('span');
    chip.className = 'chip ' + unit.side +
      (!unit.alive ? ' dead' : i === state.turnIdx ? ' now' : i < state.turnIdx ? ' done' : '');
    chip.innerHTML = `<span class="dot" style="background:${c.color}">${c.icon}</span>` +
      `${unit.name} ${unit.hp}HP`;
    strip.appendChild(chip);
  });

  // unit card: hovered unit wins, else the active one
  const focus = (hover && unitAt(state, hover.x, hover.y)) || u;
  if (focus) {
    const c = CLASSES[focus.cls];
    const t = terrainAt(state, focus.x, focus.y);
    const intent = focus.side === 'enemy' ? enemyIntent(state, focus) : null;
    $('unitCard').innerHTML =
      `<h2>${c.icon} ${focus.name} the ${c.name} ${focus.side === 'player' ? '' : ''}` +
      `${u && focus.id === u.id ? ' — YOUR TURN' : ''}</h2>` +
      `<div class="stats">
         <span class="stat"> HP <b>${focus.hp}/${focus.maxHp}</b>${focus.shield ? ` ${focus.shield}` : ''}</span>
         <span class="stat"> Move <b>${c.move}</b></span>
         <span class="stat"> Range <b>${effectiveRange(state, focus)}</b></span>
         <span class="stat"> Damage <b>${c.dmg}</b></span>
         <span class="stat">Hit <b>${c.hit}%</b></span>
       </div>` +
      `<div>Standing on <b>${t.name}</b> — ${t.blurb}</div>` +
      (focus.marked ? '<div style="color:#b8860b;font-weight:800">MARKED: takes +4 damage</div>' : '') +
      (intent ? `<div style="color:#a11;font-weight:800"> Intent: will hunt ${intent.name} the ${CLASSES[intent.cls].name}</div>` : '') +
      (c.abilityName !== '—' ? `<div> <b>${c.abilityName}</b> — ${c.abilityBlurb}</div>` : '');
  }

  // attack preview when hovering an enemy the active unit can strike
  const prev = $('previewCard');
  const target = hover && unitAt(state, hover.x, hover.y);
  if (u && u.side === 'player' && !u.acted && target && canAttack(state, u, target)) {
    const p = previewAttack(state, u, target);
    prev.style.display = '';
    prev.innerHTML =
      `<h2> Attack preview</h2>
       <div class="big">${u.name} → ${target.name}: ${p.dmg} damage · ${p.hit}% hit</div>
       <div class="hitbar"><i style="width:${p.hit}%"></i></div>
       <div>${target.name} has ${target.hp} HP${target.shield ? ` + ${target.shield} shield` : ''}` +
      `${p.kills ? ' — <b style="color:#c0392b">this strike KILLS </b>' : ` → left at ${Math.max(0, target.hp + target.shield - p.dmg)} HP`}</div>` +
      (p.reasons.length ? `<div class="reason">${p.reasons.join(' · ')}</div>` : '<div class="reason">Clear shot, no modifiers.</div>') +
      `<div class="reason">Miss chance ${100 - p.hit}%${p.cover ? ` — mostly the forest cover` : ''}. Click to strike.</div>`;
  } else if (abilityArmed && u) {
    const c = CLASSES[u.cls];
    prev.style.display = '';
    prev.innerHTML = `<h2> ${c.abilityName}</h2><div>${c.abilityBlurb}</div>
      <div class="reason">Click a highlighted target tile. Esc cancels.</div>`;
  } else {
    prev.style.display = 'none';
  }

  const ab = $('abilityBtn');
  if (u && u.side === 'player' && CLASSES[u.cls].ability) {
    ab.textContent = ` ${CLASSES[u.cls].abilityName} [A]`;
    ab.disabled = u.acted || busy;
    ab.className = abilityArmed ? 'armed' : 'primary';
  } else {
    ab.textContent = ' Ability';
    ab.disabled = true;
    ab.className = 'primary';
  }
  $('waitBtn').disabled = busy || !u || u.side !== 'player' || !!state.over;
  $('undoBtn').disabled = busy || !undoPos;
  $('log').innerHTML = state.log.slice(-7).reverse().map((l) => `<div>${l}</div>`).join('');
}

function frame(t) {
  for (const f of floaters) f.age = t - f.born;
  while (floaters.length && floaters[0].age > 1400) floaters.shift();
  const ov = currentOverlays();
  drawBoard(ctx, state, { ...ov, cursor: cursor || hover, floaters, animPos }, t);
  requestAnimationFrame(frame);
}

function checkEnd() {
  if (!state.over) return false;
  const ov = $('overlay');
  ov.style.display = 'grid';
  if (state.over === 'win') {
    sfx.win();
    const last = mapIndex >= MAPS.length - 1;
    $('ovTitle').textContent = last ? ' The ford is free!' : ` Map ${mapIndex + 1} cleared!`;
    $('ovText').textContent = last
      ? `Captain Varg's guard is broken in ${state.round} rounds. Emberline Tactics complete — all 3 maps won.`
      : `${state.map.objective} — done in ${state.round} rounds. The Ashen Guard falls back…`;
    $('ovBtn').textContent = last ? 'Play again from Map 1' : `Next map: ${MAPS[mapIndex + 1].title}`;
    $('ovBtn').onclick = () => startMap(last ? 0 : mapIndex + 1);
  } else {
    sfx.lose();
    $('ovTitle').textContent = ' The line breaks…';
    $('ovText').textContent = 'Your squad has fallen. Use forest cover, mark targets before striking, and shove brutes into the embers.';
    $('ovBtn').textContent = 'Retry this map';
    $('ovBtn').onclick = () => startMap(mapIndex);
  }
  renderPanels();
  return true;
}

async function animateMove(unit, fromX, fromY) {
  const steps = 14;
  for (let i = 1; i <= steps; i++) {
    animPos.set(unit.id, {
      x: fromX + ((unit.x - fromX) * i) / steps,
      y: fromY + ((unit.y - fromY) * i) / steps,
    });
    await new Promise((r) => setTimeout(r, 16));
  }
  animPos.delete(unit.id);
}

async function runEnemyTurns() {
  busy = true;
  renderPanels();
  while (!state.over) {
    const u = activeUnit(state);
    if (!u || u.side === 'player') break;
    banner(` ${u.name} the ${CLASSES[u.cls].name}`, 650);
    const fx = u.x, fy = u.y;
    const hpBefore = new Map(state.units.map((x) => [x.id, x.hp]));
    aiTakeTurn(state, u);
    if (u.x !== fx || u.y !== fy) await animateMove(u, fx, fy);
    for (const x of state.units) {
      const lost = (hpBefore.get(x.id) ?? x.hp) - x.hp;
      if (lost > 0) { addFloater(x.x, x.y, `−${lost}`, '#ff5544'); sfx.hurt(); }
    }
    renderPanels();
    await new Promise((r) => setTimeout(r, 420));
  }
  busy = false;
  abilityArmed = false;
  undoPos = null;
  if (!checkEnd()) {
    const u = activeUnit(state);
    if (u) banner(` ${u.name} the ${CLASSES[u.cls].name} — your move`, 800);
  }
  renderPanels();
}

function finishPlayerTurn() {
  abilityArmed = false;
  undoPos = null;
  endTurn(state);
  renderPanels();
  if (!checkEnd()) runEnemyTurns();
}

function tryTile(x, y) {
  if (busy || state.over) return;
  const u = activeUnit(state);
  if (!u || u.side !== 'player') return;
  const target = unitAt(state, x, y);

  if (abilityArmed) {
    const hpBefore = new Map(state.units.map((z) => [z.id, z.hp]));
    const r = useAbility(state, u, x, y);
    if (!r.ok) { banner(r.message, 900); return; }
    if (CLASSES[u.cls].ability === 'nova') sfx.nova(); else sfx.ability();
    for (const z of state.units) {
      const lost = (hpBefore.get(z.id) ?? z.hp) - z.hp;
      if (lost > 0) addFloater(z.x, z.y, `−${lost}`, '#ffb02e');
    }
    abilityArmed = false;
    renderPanels();
    if (!checkEnd()) setTimeout(finishPlayerTurn, 350);
    return;
  }

  if (target && target.side === 'enemy' && !u.acted && canAttack(state, u, target)) {
    const r = resolveAttack(state, u, target);
    if (r.hit) { addFloater(target.x, target.y, `−${r.dealt}`, '#ff5544'); sfx.hit(); }
    else { addFloater(target.x, target.y, 'MISS', '#ffffff'); sfx.miss(); }
    renderPanels();
    if (!checkEnd()) setTimeout(finishPlayerTurn, 450);
    return;
  }

  if (!u.moved && !u.acted && moveTiles(state, u).has(x + ',' + y) && !(x === u.x && y === u.y)) {
    undoPos = { x: u.x, y: u.y };
    const fx = u.x, fy = u.y;
    moveUnit(state, u, x, y);
    sfx.move();
    animateMove(u, fx, fy).then(renderPanels);
    renderPanels();
    return;
  }
  if (target) { hover = { x, y }; sfx.select(); renderPanels(); }
}

function tileFromEvent(e) {
  const r = canvas.getBoundingClientRect();
  const x = Math.floor(((e.clientX - r.left) / r.width) * COLS);
  const y = Math.floor(((e.clientY - r.top) / r.height) * ROWS);
  return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
}

canvas.addEventListener('mousemove', (e) => { hover = tileFromEvent(e); cursor = hover; renderPanels(); });
canvas.addEventListener('click', (e) => { const t = tileFromEvent(e); if (t) tryTile(t.x, t.y); });

$('abilityBtn').onclick = () => { abilityArmed = !abilityArmed; sfx.select(); renderPanels(); };
$('waitBtn').onclick = () => { if (!busy) finishPlayerTurn(); };
$('undoBtn').onclick = () => {
  const u = activeUnit(state);
  if (u && undoPos && !u.acted) { u.x = undoPos.x; u.y = undoPos.y; u.moved = false; undoPos = null; renderPanels(); }
};
$('restartBtn').onclick = () => startMap(mapIndex);
$('soundBtn').onclick = () => {
  setMuted(!isMuted());
  $('soundBtn').textContent = isMuted() ? ' Muted' : ' Sound';
};

document.addEventListener('keydown', (e) => {
  const u = activeUnit(state);
  if (!cursor && u) cursor = { x: u.x, y: u.y };
  const k = e.key;
  if (k.startsWith('Arrow')) {
    e.preventDefault();
    cursor = {
      x: Math.max(0, Math.min(COLS - 1, cursor.x + (k === 'ArrowRight' ? 1 : k === 'ArrowLeft' ? -1 : 0))),
      y: Math.max(0, Math.min(ROWS - 1, cursor.y + (k === 'ArrowDown' ? 1 : k === 'ArrowUp' ? -1 : 0))),
    };
    hover = cursor; renderPanels();
  } else if (k === 'Enter' && cursor) {
    tryTile(cursor.x, cursor.y);
  } else if (k === ' ' && !busy && u && u.side === 'player') {
    e.preventDefault(); finishPlayerTurn();
  } else if (k === 'Escape') {
    abilityArmed = false; renderPanels();
  } else if (k.toLowerCase() === 'a') {
    $('abilityBtn').click();
  } else if (k === 'Tab') {
    e.preventDefault();
    if (!u) return;
    const foes = state.units.filter((z) => z.alive && z.side === 'enemy');
    const idx = foes.findIndex((z) => cursor && z.x === cursor.x && z.y === cursor.y);
    const next = foes[(idx + 1) % foes.length];
    if (next) { cursor = { x: next.x, y: next.y }; hover = cursor; renderPanels(); }
  } else if (k.toLowerCase() === 'h') {
    banner('Blue = move · Red = range · Mark → Nova → Shove!', 1600);
  } else if (k.toLowerCase() === 'm') {
    $('soundBtn').click();
  }
});

function startMap(i) {
  mapIndex = i;
  state = newBattle(i, seed + i * 101);
  $('overlay').style.display = 'none';
  abilityArmed = false; busy = false; undoPos = null;
  const u = activeUnit(state);
  cursor = u ? { x: u.x, y: u.y } : null;
  hover = cursor;
  state.log.push(`Map ${i + 1}: ${state.map.objective}.`);
  banner(` Map ${i + 1}: ${state.map.title}`, 1200);
  renderPanels();
  if (u && u.side === 'enemy') runEnemyTurns();
}

// ---- staged screenshots: real renders of real states (?shot=…) ----
function stageShot(name) {
  if (name === 'cover') {
    // Mid-battle: archer active, marked brute, move+range overlays, intent shown.
    startMap(0);
    const archer = state.units.find((u) => u.cls === 'archer');
    const brute = state.units.find((u) => u.cls === 'brute');
    const lancer = state.units.find((u) => u.cls === 'lancer');
    const spear = state.units.find((u) => u.cls === 'spear');
    archer.x = 5; archer.y = 4; lancer.x = 6; lancer.y = 5;
    brute.x = 8; brute.y = 4; brute.marked = true; brute.hp = 21;
    spear.hp = 13;
    state.order = [...state.units].filter((u) => u.alive)
      .sort((a, b) => CLASSES[b.cls].speed - CLASSES[a.cls].speed || a.id - b.id);
    state.turnIdx = state.order.indexOf(archer);
    state.round = 2;
    state.log = ['Wren marks Brute (+4 damage taken).', 'Sera shoves Spear toward the embers.', '— Round 2 —'];
    hover = { x: brute.x, y: brute.y }; cursor = hover;
  } else if (name === 'preview') {
    startMap(0);
    const mage = state.units.find((u) => u.cls === 'mage');
    const hexer = state.units.find((u) => u.cls === 'hexer');
    const archer = state.units.find((u) => u.cls === 'archer');
    mage.x = 8; mage.y = 2; hexer.x = 10; hexer.y = 2; archer.x = 5; archer.y = 2;
    state.order = [...state.units].filter((u) => u.alive)
      .sort((a, b) => CLASSES[b.cls].speed - CLASSES[a.cls].speed || a.id - b.id);
    state.turnIdx = state.order.indexOf(mage);
    hover = { x: hexer.x, y: hexer.y }; cursor = hover;
    state.log = ['Hexer hides in the pines — cover cuts your hit chance.', 'Ilya readies Ember Nova.'];
  } else if (name === 'terrain') {
    startMap(1);
    const lancer = state.units.find((u) => u.cls === 'lancer');
    const raider = state.units.find((u) => u.side === 'enemy' && u.cls === 'raider');
    lancer.x = 5; lancer.y = 4; raider.x = 6; raider.y = 4; raider.hp = 12;
    const mage = state.units.find((u) => u.cls === 'mage');
    mage.x = 4; mage.y = 5;
    state.order = [...state.units].filter((u) => u.alive)
      .sort((a, b) => CLASSES[b.cls].speed - CLASSES[a.cls].speed || a.id - b.id);
    state.turnIdx = state.order.indexOf(lancer);
    abilityArmed = true;
    hover = { x: raider.x, y: raider.y }; cursor = hover;
    state.log = ['Sera can Shove Raider east — straight onto the ember bed (−3 HP).', 'Emberwood ambush, round 1.'];
  } else if (name === 'victory') {
    startMap(2);
    for (const u of state.units) if (u.side === 'enemy') { u.alive = false; u.hp = 0; }
    const blade = state.units.find((u) => u.cls === 'blade');
    blade.x = 6; blade.y = 4;
    state.round = 6;
    state.over = 'win';
    state.log = ['Brute falls!', 'The Cinder Keep is ours.'];
    checkEnd();
  }
  renderPanels();
}

if (shot) stageShot(shot);
else startMap(0);
renderPanels();
requestAnimationFrame(frame);

// debug handle for playtest probes
window.__emberline = { get state() { return state; }, tryTile, startMap, manhattan };
