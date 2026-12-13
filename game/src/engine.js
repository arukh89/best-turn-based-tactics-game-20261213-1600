// Emberline Tactics — pure battle engine (no DOM).
// The browser UI and the headless probe both drive this same code, so a
// preview number shown to the player is the number the resolution uses.

import { COLS, ROWS, TERRAIN, CLASSES, MAPS, NAMES } from './data.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const key = (x, y) => x + ',' + y;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

let nextId = 1;
function makeUnit(cls, side, x, y) {
  const c = CLASSES[cls];
  return {
    id: nextId++, cls, side, x, y,
    name: NAMES[cls], hp: c.hp, maxHp: c.hp, shield: 0, marked: false,
    moved: false, acted: false, alive: true,
  };
}

export function newBattle(mapIndex, seed) {
  const map = MAPS[mapIndex];
  const units = [
    ...map.players.map(([cls, x, y]) => makeUnit(cls, 'player', x, y)),
    ...map.enemies.map(([cls, x, y]) => makeUnit(cls, 'enemy', x, y)),
  ];
  const state = {
    mapIndex, map, units, rng: mulberry32(seed ?? 7),
    round: 1, order: [], turnIdx: 0, log: [], over: null, // 'win' | 'lose'
  };
  startRound(state);
  return state;
}

export function terrainAt(state, x, y) {
  return TERRAIN[state.map.rows[y][x]];
}
export function unitAt(state, x, y) {
  return state.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}
export function activeUnit(state) {
  return state.order[state.turnIdx] || null;
}

function startRound(state) {
  state.order = state.units
    .filter((u) => u.alive)
    .sort((a, b) => CLASSES[b.cls].speed - CLASSES[a.cls].speed || a.id - b.id);
  state.turnIdx = 0;
  for (const u of state.units) { u.moved = false; u.acted = false; }
}

// Tiles a unit can move to this turn (Dijkstra over terrain cost).
export function moveTiles(state, unit) {
  const budget = CLASSES[unit.cls].move;
  const dist = new Map([[key(unit.x, unit.y), 0]]);
  const queue = [[unit.x, unit.y, 0]];
  while (queue.length) {
    queue.sort((a, b) => a[2] - b[2]);
    const [x, y, d] = queue.shift();
    if (d > dist.get(key(x, y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inBounds(nx, ny)) continue;
      const t = terrainAt(state, nx, ny);
      if (t.blocks) continue;
      const occ = unitAt(state, nx, ny);
      if (occ && occ.side !== unit.side) continue; // cannot pass enemies
      const nd = d + t.cost;
      if (nd > budget) continue;
      if (nd < (dist.get(key(nx, ny)) ?? Infinity)) {
        dist.set(key(nx, ny), nd);
        queue.push([nx, ny, nd]);
      }
    }
  }
  const out = new Map();
  for (const [k, d] of dist) {
    const [x, y] = k.split(',').map(Number);
    if (unitAt(state, x, y) && !(x === unit.x && y === unit.y)) continue;
    out.set(k, d);
  }
  return out;
}

// Straight-line shot blocked by a wall between attacker and target.
export function lineBlocked(state, a, b) {
  const steps = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
  for (let i = 1; i < steps; i++) {
    const x = Math.round(a.x + ((b.x - a.x) * i) / steps);
    const y = Math.round(a.y + ((b.y - a.y) * i) / steps);
    if (terrainAt(state, x, y).blocks) return true;
  }
  return false;
}

export function effectiveRange(state, unit) {
  return CLASSES[unit.cls].range + terrainAt(state, unit.x, unit.y).rangeBonus;
}

export function canAttack(state, attacker, target) {
  if (!target.alive || attacker.side === target.side) return false;
  const d = manhattan(attacker, target);
  if (d < 1 || d > effectiveRange(state, attacker)) return false;
  if (d > 1 && lineBlocked(state, attacker, target)) return false;
  return true;
}

// The one source of truth for combat numbers: preview AND resolution.
export function previewAttack(state, attacker, target) {
  const c = CLASSES[attacker.cls];
  const cover = terrainAt(state, target.x, target.y).cover;
  const hill = terrainAt(state, attacker.x, attacker.y).hitBonus;
  const hit = Math.max(5, Math.min(100, c.hit - cover + hill));
  const dmg = c.dmg + (target.marked ? 4 : 0);
  const reasons = [];
  if (cover) reasons.push(`Forest cover −${cover}% hit`);
  if (hill) reasons.push(`High hill +${hill}% hit`);
  if (target.marked) reasons.push('Marked prey +4 damage');
  return { dmg, hit, cover, hill, reasons, kills: dmg >= target.hp + target.shield };
}

function applyDamage(state, target, amount, source) {
  const absorbed = Math.min(target.shield, amount);
  target.shield -= absorbed;
  target.hp -= amount - absorbed;
  if (target.hp <= 0) {
    target.hp = 0; target.alive = false;
    state.log.push(`${target.name} falls!`);
  }
  return { absorbed, dealt: amount - absorbed, source };
}

export function resolveAttack(state, attacker, target) {
  const p = previewAttack(state, attacker, target);
  const roll = Math.floor(state.rng() * 100);
  const hit = roll < p.hit;
  let result = { hit, roll, preview: p, dealt: 0, absorbed: 0 };
  if (hit) {
    const r = applyDamage(state, target, p.dmg, attacker);
    result = { ...result, ...r };
    state.log.push(`${attacker.name} hits ${target.name} for ${r.dealt}${r.absorbed ? ` (${r.absorbed} shielded)` : ''}.`);
  } else {
    const why = p.cover ? `forest cover (−${p.cover}% hit)` : 'the shot goes wide';
    state.log.push(`${attacker.name} misses ${target.name} — ${why}.`);
    result.missReason = why;
  }
  attacker.acted = true;
  checkOver(state);
  return result;
}

// Class abilities. Returns {ok, message, hits:[unitIds]}.
export function useAbility(state, unit, tx, ty) {
  const c = CLASSES[unit.cls];
  const target = unitAt(state, tx, ty);
  if (c.ability === 'shield') {
    if (!target || target.side !== unit.side || manhattan(unit, target) > 1)
      return { ok: false, message: 'Shield needs an adjacent ally.' };
    target.shield += 8;
    state.log.push(`${unit.name} shields ${target.name} (+8).`);
  } else if (c.ability === 'mark') {
    if (!target || target.side === unit.side || manhattan(unit, target) > effectiveRange(state, unit) + 1)
      return { ok: false, message: 'Mark needs an enemy in range.' };
    target.marked = true;
    state.log.push(`${unit.name} marks ${target.name} (+4 damage taken).`);
  } else if (c.ability === 'push') {
    if (!target || target.side === unit.side || manhattan(unit, target) > 2)
      return { ok: false, message: 'Shove needs an enemy within 2 tiles.' };
    const dx = Math.sign(target.x - unit.x), dy = Math.sign(target.y - unit.y);
    const nx = target.x + dx, ny = target.y + dy;
    if (inBounds(nx, ny) && !terrainAt(state, nx, ny).blocks && !unitAt(state, nx, ny)) {
      target.x = nx; target.y = ny;
      const hz = terrainAt(state, nx, ny).hazard;
      state.log.push(`${unit.name} shoves ${target.name}${hz ? ' into the embers!' : ' back.'}`);
      if (hz) applyDamage(state, target, hz, unit);
    } else {
      applyDamage(state, target, 3, unit);
      state.log.push(`${unit.name} slams ${target.name} into the wall (3).`);
    }
  } else if (c.ability === 'nova') {
    if (manhattan(unit, { x: tx, y: ty }) > effectiveRange(state, unit))
      return { ok: false, message: 'Nova target out of range.' };
    let hitCount = 0;
    for (const u of state.units) {
      if (u.alive && u.side !== unit.side && Math.abs(u.x - tx) <= 1 && Math.abs(u.y - ty) <= 1) {
        applyDamage(state, u, 6, unit); hitCount++;
      }
    }
    state.log.push(`${unit.name}'s Ember Nova blasts ${hitCount} ${hitCount === 1 ? 'enemy' : 'enemies'} (6 each).`);
    if (!hitCount) return { ok: false, message: 'Nova would hit no enemy.' };
  } else {
    return { ok: false, message: 'No ability.' };
  }
  unit.acted = true;
  checkOver(state);
  return { ok: true };
}

export function moveUnit(state, unit, x, y) {
  unit.x = x; unit.y = y; unit.moved = true;
}

function checkOver(state) {
  if (state.over) return;
  if (!state.units.some((u) => u.alive && u.side === 'enemy')) state.over = 'win';
  else if (!state.units.some((u) => u.alive && u.side === 'player')) state.over = 'lose';
}

// End the active unit's turn: hazard burn, then advance the order.
export function endTurn(state) {
  const unit = activeUnit(state);
  if (unit && unit.alive) {
    const hz = terrainAt(state, unit.x, unit.y).hazard;
    if (hz) {
      applyDamage(state, unit, hz, null);
      state.log.push(`${unit.name} burns on the embers (−${hz} HP).`);
    }
  }
  checkOver(state);
  if (state.over) return;
  do {
    state.turnIdx++;
    if (state.turnIdx >= state.order.length) {
      state.round++;
      startRound(state);
      state.log.push(`— Round ${state.round} —`);
      break;
    }
  } while (!state.order[state.turnIdx].alive);
}

// Enemy intent: who this enemy will go for on its turn (shown to player).
export function enemyIntent(state, enemy) {
  const foes = state.units.filter((u) => u.alive && u.side === 'player');
  if (!foes.length) return null;
  return foes.sort((a, b) =>
    (manhattan(enemy, a) + a.hp / 20) - (manhattan(enemy, b) + b.hp / 20))[0];
}

// One full AI turn for the active enemy (also used for player-side bots).
export function aiTakeTurn(state, unit) {
  const events = [];
  const foes = () => state.units.filter((u) => u.alive && u.side !== unit.side);
  let target = enemyIntentFor(state, unit);
  if (!target) { endTurn(state); return events; }

  // Ability first when it clearly pays.
  const c = CLASSES[unit.cls];
  if (c.ability === 'mark' && !target.marked && manhattan(unit, target) <= effectiveRange(state, unit) + 1) {
    useAbility(state, unit, target.x, target.y); events.push('mark');
    endTurn(state); return events;
  }
  if (c.ability === 'nova') {
    const cluster = foes().filter((f) => foes().filter((g) => Math.abs(g.x - f.x) <= 1 && Math.abs(g.y - f.y) <= 1).length >= 2);
    if (cluster.length && manhattan(unit, cluster[0]) <= effectiveRange(state, unit)) {
      useAbility(state, unit, cluster[0].x, cluster[0].y); events.push('nova');
      endTurn(state); return events;
    }
  }
  if (c.ability === 'shield') {
    const hurt = state.units.filter((u) => u.alive && u.side === unit.side && u.id !== unit.id && manhattan(unit, u) <= 1)
      .sort((a, b) => a.hp - b.hp)[0];
    if (hurt && hurt.hp <= hurt.maxHp / 2) {
      useAbility(state, unit, hurt.x, hurt.y); events.push('shield');
      endTurn(state); return events;
    }
  }

  // Move: best tile = can attack weakest foe, else closest, prefer cover/hill,
  // never end on embers when an equally good safe tile exists.
  const tiles = moveTiles(state, unit);
  let best = null, bestScore = -Infinity;
  for (const k of tiles.keys()) {
    const [x, y] = k.split(',').map(Number);
    const ghost = { ...unit, x, y };
    const t = terrainAt(state, x, y);
    let score = -Math.min(...foes().map((f) => manhattan(ghost, f))) * 4;
    score += t.cover * 0.15 + t.hitBonus * 0.2 + t.rangeBonus * 3 - t.hazard * 6;
    for (const f of foes()) {
      if (canAttack(state, ghost, f)) {
        const p = previewAttack(state, ghost, f);
        score += 40 + (p.dmg * p.hit) / 10 + (p.kills ? 60 : 0) - f.hp * 0.3;
      }
    }
    if (score > bestScore) { bestScore = score; best = { x, y }; }
  }
  if (best && (best.x !== unit.x || best.y !== unit.y)) {
    moveUnit(state, unit, best.x, best.y); events.push('move');
  }

  // Attack the best target now in range.
  target = foes().filter((f) => canAttack(state, unit, f))
    .sort((a, b) => {
      const pa = previewAttack(state, unit, a), pb = previewAttack(state, unit, b);
      return (pb.dmg * pb.hit + (pb.kills ? 900 : 0)) - (pa.dmg * pa.hit + (pa.kills ? 900 : 0));
    })[0];
  if (target) {
    if (c.ability === 'push') {
      const dx = Math.sign(target.x - unit.x), dy = Math.sign(target.y - unit.y);
      const nx = target.x + dx, ny = target.y + dy;
      if (inBounds(nx, ny) && terrainAt(state, nx, ny).hazard > 0 && !unitAt(state, nx, ny)) {
        useAbility(state, unit, target.x, target.y); events.push('push');
        endTurn(state); return events;
      }
    }
    const r = resolveAttack(state, unit, target);
    events.push(r.hit ? 'hit' : 'miss');
  }
  endTurn(state);
  return events;
}

function enemyIntentFor(state, unit) {
  const foes = state.units.filter((u) => u.alive && u.side !== unit.side);
  if (!foes.length) return null;
  return foes.sort((a, b) =>
    (manhattan(unit, a) + a.hp / 20) - (manhattan(unit, b) + b.hp / 20))[0];
}
