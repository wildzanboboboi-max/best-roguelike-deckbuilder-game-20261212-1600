// Saltbound Atlas — an original roguelike deckbuilder.
// You are the last cartographer of a drowned archipelago. Chart nine flooded
// waypoints, draft a deck from tide-magic and harpoon craft, and silence the
// Bellkeeper who rings the sea over every charted shore. Seeded runs, no
// network, no libraries: every name, sprite glyph and sound is made here.

const $app = document.getElementById('app');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
let seed = (parseInt(params.get('seed') || '0', 10) || ((Math.random() * 1e9) | 0)) >>> 0;
let rngState = seed || 1;
function rnd() { // mulberry32
  rngState = (rngState + 0x6D2B79F5) >>> 0;
  let t = rngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = arr => arr[Math.floor(rnd() * arr.length)];
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---------- audio (synthesised, mutable) ----------
let audioCtx = null, muted = false;
function tone(freq, dur = 0.14, type = 'sine', gain = 0.06, slide = 0) {
  if (muted) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type; o.frequency.value = freq;
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), audioCtx.currentTime + dur);
    g.gain.setValueAtTime(gain, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    o.connect(g).connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + dur);
  } catch (e) { /* audio is decoration */ }
}
const sfx = {
  card: () => tone(620, 0.1, 'triangle', 0.05, 240),
  hit: () => tone(190, 0.16, 'sawtooth', 0.05, -110),
  block: () => tone(340, 0.12, 'square', 0.035, -60),
  hurt: () => tone(140, 0.22, 'sawtooth', 0.06, -70),
  gold: () => { tone(880, 0.1, 'sine', 0.05); setTimeout(() => tone(1320, 0.14, 'sine', 0.05), 80); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.06), i * 130)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.06), i * 170)),
};

// ---------- cards ----------
let uid = 1;
const CARDS = {
  harpoon:   { name: 'Harpoon Cast', type: 'attack', cost: 1, art: '🪝', rar: 'starter', dmg: 6, up: { dmg: 9 }, text: c => `Deal ${c.dmg} damage.` },
  brace:     { name: 'Brace the Hull', type: 'skill', cost: 1, art: '🛡️', rar: 'starter', block: 5, up: { block: 8 }, text: c => `Gain ${c.block} Block.` },
  tidecut:   { name: 'Tidecut', type: 'attack', cost: 1, art: '🌊', rar: 'common', dmg: 4, hits: 2, up: { dmg: 6 }, text: c => `Deal ${c.dmg} damage twice.` },
  riptide:   { name: 'Riptide', type: 'attack', cost: 2, art: '🌀', rar: 'common', dmg: 13, up: { dmg: 18 }, text: c => `Deal ${c.dmg} damage.` },
  kelpwrap:  { name: 'Kelp Wrap', type: 'skill', cost: 1, art: '🌿', rar: 'common', block: 7, weak: 1, up: { block: 10, weak: 2 }, text: c => `Gain ${c.block} Block. Apply ${c.weak} Weak to ALL enemies.` },
  saltsting: { name: 'Salt Sting', type: 'attack', cost: 1, art: '🧂', rar: 'common', dmg: 5, poison: 3, up: { dmg: 7, poison: 5 }, text: c => `Deal ${c.dmg} damage. Apply ${c.poison} Brine.` },
  chart:     { name: 'Fresh Chart', type: 'skill', cost: 0, art: '🗺️', rar: 'common', draw: 2, exhaust: true, up: { draw: 3 }, text: c => `Draw ${c.draw} cards. Exhaust.` },
  lantern:   { name: 'Storm Lantern', type: 'skill', cost: 1, art: '🏮', rar: 'common', energy: 2, exhaust: true, up: { energy: 3 }, text: c => `Gain ${c.energy} Energy. Exhaust.` },
  anchor:    { name: 'Drop Anchor', type: 'skill', cost: 2, art: '⚓', rar: 'common', block: 14, up: { block: 20 }, text: c => `Gain ${c.block} Block.` },
  gaff:      { name: 'Gaff Hook', type: 'attack', cost: 1, art: '🎣', rar: 'common', dmg: 7, vuln: 1, up: { dmg: 10, vuln: 2 }, text: c => `Deal ${c.dmg} damage. Apply ${c.vuln} Exposed.` },
  undertow:  { name: 'Undertow', type: 'attack', cost: 2, art: '🦑', rar: 'uncommon', dmg: 8, all: true, up: { dmg: 12 }, text: c => `Deal ${c.dmg} damage to ALL enemies.` },
  squall:    { name: 'Squall Dance', type: 'attack', cost: 1, art: '💨', rar: 'uncommon', dmg: 3, hits: 3, up: { dmg: 4 }, text: c => `Deal ${c.dmg} damage 3 times.` },
  brinehex:  { name: 'Brine Hex', type: 'skill', cost: 1, art: '🧪', rar: 'uncommon', poison: 6, up: { poison: 9 }, text: c => `Apply ${c.poison} Brine.` },
  compass:   { name: 'True Compass', type: 'power', cost: 1, art: '🧭', rar: 'uncommon', strength: 2, up: { strength: 3 }, text: c => `Gain ${c.strength} Strength for this battle.` },
  reefwall:  { name: 'Reef Wall', type: 'skill', cost: 1, art: '🪸', rar: 'uncommon', block: 9, draw: 1, up: { block: 13 }, text: c => `Gain ${c.block} Block. Draw ${c.draw} card.` },
  secondwind:{ name: 'Second Wind', type: 'skill', cost: 1, art: '⛵', rar: 'uncommon', heal: 6, exhaust: true, up: { heal: 10 }, text: c => `Heal ${c.heal} HP. Exhaust.` },
  broadside: { name: 'Broadside', type: 'attack', cost: 3, art: '💣', rar: 'rare', dmg: 26, up: { dmg: 34 }, text: c => `Deal ${c.dmg} damage.` },
  maelstrom: { name: 'Maelstrom', type: 'attack', cost: 3, art: '🌪️', rar: 'rare', dmg: 16, all: true, weak: 2, up: { dmg: 22 }, text: c => `Deal ${c.dmg} damage and ${c.weak} Weak to ALL enemies.` },
  tidecaller:{ name: 'Tidecaller', type: 'power', cost: 2, art: '🔱', rar: 'rare', strength: 3, draw: 1, up: { strength: 4, draw: 2 }, text: c => `Gain ${c.strength} Strength. Draw ${c.draw}.` },
  glasswave: { name: 'Glass Wave', type: 'attack', cost: 0, art: '🫧', rar: 'uncommon', dmg: 4, draw: 1, up: { dmg: 7 }, text: c => `Deal ${c.dmg} damage. Draw ${c.draw} card.` },
  barnacle:  { name: 'Barnacle Skin', type: 'power', cost: 1, art: '🐚', rar: 'uncommon', plated: 3, up: { plated: 5 }, text: c => `Gain ${c.plated} Block at the start of each turn.` },
  netcast:   { name: 'Net Cast', type: 'skill', cost: 1, art: '🕸️', rar: 'common', weak: 2, vuln: 1, up: { weak: 3, vuln: 2 }, text: c => `Apply ${c.weak} Weak and ${c.vuln} Exposed to ALL enemies.` },
  keelhaul:  { name: 'Keelhaul', type: 'attack', cost: 2, art: '🚢', rar: 'uncommon', dmg: 11, block: 6, up: { dmg: 15, block: 9 }, text: c => `Deal ${c.dmg} damage. Gain ${c.block} Block.` },
  moonwake:  { name: 'Moonwake', type: 'skill', cost: 0, art: '🌙', rar: 'rare', energy: 1, draw: 2, exhaust: true, up: { draw: 3 }, text: c => `Gain ${c.energy} Energy. Draw ${c.draw} cards. Exhaust.` },
};
const POOL = Object.keys(CARDS).filter(k => CARDS[k].rar !== 'starter');
function makeCard(id, upgraded = false) {
  const base = CARDS[id];
  const c = { uid: uid++, id, ...base, upgraded };
  if (upgraded && base.up) Object.assign(c, base.up);
  if (upgraded) c.name = base.name + '+';
  return c;
}
const cardText = c => c.text(c);

// ---------- enemies ----------
const FOES = {
  crab:    { name: 'Ledger Crab', art: '🦀', hp: [24, 30], moves: [['atk', 6], ['atk', 8], ['block', 8]] },
  gull:    { name: 'Gale Gull', art: '🕊️', hp: [18, 24], moves: [['atk', 5], ['buff', 2], ['atk', 7]] },
  jelly:   { name: 'Debt Jelly', art: '🪼', hp: [26, 34], moves: [['hex', 2], ['atk', 7], ['atk', 9]] },
  eel:     { name: 'Copper Eel', art: '🐍', hp: [22, 28], moves: [['atk', 4, 2], ['atk', 9], ['block', 6]] },
  hermit:  { name: 'Hermit Auditor', art: '🐚', hp: [34, 42], moves: [['block', 12], ['atk', 11], ['buff', 2]] },
  shark:   { name: 'Reef Shark', art: '🦈', hp: [38, 46], moves: [['atk', 12], ['atk', 6, 2], ['atk', 14]] },
  kraken:  { name: 'Young Kraken', art: '🐙', hp: [52, 60], moves: [['atk', 13], ['hex', 3], ['atk', 8, 2], ['buff', 3]] },
  bell:    { name: 'The Bellkeeper', art: '🔔', hp: [118, 118], moves: [['atk', 14], ['hex', 3], ['atk', 9, 2], ['block', 16], ['buff', 3], ['atk', 20]] },
};
function makeFoe(id, scale = 0) {
  const b = FOES[id];
  const hp = ri(b.hp[0], b.hp[1]) + scale;
  return { id, name: b.name, art: b.art, hp, maxHp: hp, block: 0, weak: 0, vuln: 0, poison: 0, strength: 0, moveIdx: ri(0, b.moves.length - 1), moves: b.moves };
}
const RELICS = {
  brasskey: { name: 'Brass Key', art: '🗝️', text: '+8 Block on turn 1 of each battle.' },
  sextant:  { name: 'Sextant', art: '📐', text: 'Draw +1 card on turn 1 of each battle.' },
  rum:      { name: 'Captain\u2019s Rum', art: '🍶', text: 'Heal 4 HP after each battle.' },
  pearl:    { name: 'Black Pearl', art: '⚫', text: '+1 Strength in every battle.' },
  sail:     { name: 'Moon Sail', art: '🌕', text: '+1 Energy on turn 1 of each battle.' },
  purse:    { name: 'Tide Purse', art: '👛', text: 'Earn 40% more gold.' },
};

// ---------- run state ----------
const S = {
  screen: 'title', hp: 72, maxHp: 72, gold: 99, deck: [], relics: [],
  map: [], row: -1, col: 1, battle: null, reward: null, shop: null,
  log: '', selected: null, overlay: null, kills: 0, floor: 0,
};
function newRun() {
  rngState = seed || 1; uid = 1;
  Object.assign(S, { screen: 'map', hp: 72, maxHp: 72, gold: 99, relics: [], row: -1, col: 1, battle: null, reward: null, kills: 0, floor: 0, selected: null, overlay: null });
  S.deck = [...Array(5)].map(() => makeCard('harpoon')).concat([...Array(4)].map(() => makeCard('brace')), [makeCard('tidecut'), makeCard('chart')]);
  // 9 rows x 3 cols; row 8 is the boss. Node kinds are seeded but shaped:
  // early rows gentle, a rest before the boss, one shop, one treasure.
  const kinds = [
    ['battle', 'battle', 'battle'],
    ['battle', 'event', 'battle'],
    ['battle', 'shop', 'battle'],
    ['elite', 'battle', 'treasure'],
    ['battle', 'rest', 'battle'],
    ['battle', 'elite', 'event'],
    ['shop', 'battle', 'battle'],
    ['rest', 'battle', 'rest'],
    ['boss', 'boss', 'boss'],
  ];
  S.map = kinds.map((row, r) => row.map((kind, c) => ({ kind, r, c, done: false })));
  S.log = 'The atlas is blank. Chart a course upward — every waypoint you clear inks one more shore back into the world.';
}
function hasRelic(id) { return S.relics.includes(id); }
function gainGold(n) { const g = Math.round(n * (hasRelic('purse') ? 1.4 : 1)); S.gold += g; return g; }

// ---------- battle ----------
function startBattle(kind) {
  const row = S.row;
  let foes;
  if (kind === 'boss') foes = [makeFoe('bell')];
  else if (kind === 'elite') foes = [makeFoe(pick(['kraken', 'hermit']), row * 2)];
  else {
    const pool = row < 2 ? ['crab', 'gull', 'jelly'] : row < 5 ? ['crab', 'jelly', 'eel', 'hermit'] : ['eel', 'hermit', 'shark', 'jelly'];
    foes = rnd() < 0.45 ? [makeFoe(pick(pool), row), makeFoe(pick(pool), row)] : [makeFoe(pick(pool), row * 2)];
  }
  S.battle = {
    kind, foes, draw: shuffle(S.deck.map(c => ({ ...c }))), hand: [], discard: [], exhaust: [],
    energy: 3, maxEnergy: 3, block: 0, strength: hasRelic('pearl') ? 1 : 0, plated: 0, turn: 0,
  };
  S.screen = 'battle'; S.selected = null;
  startTurn(true);
  S.log = kind === 'boss'
    ? 'The Bellkeeper tolls once. <b>Every intent is telegraphed</b> — block the slam, race the buffs, end the ringing.'
    : `Waypoints inked: ${S.floor}. Read the intent above each foe, then spend your 3 Energy well.`;
}
function drawCards(n) {
  const b = S.battle;
  for (let i = 0; i < n; i++) {
    if (!b.draw.length) { if (!b.discard.length) break; b.draw = shuffle(b.discard); b.discard = []; }
    if (b.hand.length < 10) b.hand.push(b.draw.pop());
  }
}
function startTurn(first = false) {
  const b = S.battle;
  b.turn++; b.block = first && hasRelic('brasskey') ? 8 : 0;
  if (b.plated) b.block += b.plated;
  b.energy = b.maxEnergy + (first && hasRelic('sail') ? 1 : 0);
  drawCards(5 + (first && hasRelic('sextant') ? 1 : 0));
  b.foes.forEach(f => { f.block = 0; });
}
function foeIntent(f) {
  const m = f.moves[f.moveIdx % f.moves.length];
  if (m[0] === 'atk') { const per = Math.max(0, Math.floor((m[1] + f.strength) * (f.weak ? 0.75 : 1))); return { kind: 'atk', label: `⚔ ${per}${m[2] ? '×' + m[2] : ''}`, cls: '' }; }
  if (m[0] === 'block') return { kind: 'block', label: `🛡 ${m[1]}`, cls: 'block' };
  if (m[0] === 'buff') return { kind: 'buff', label: `↑ +${m[1]} Strength`, cls: 'buff' };
  return { kind: 'hex', label: `? Hex ${m[1]}`, cls: 'buff' };
}
function damageFoe(f, raw) {
  let dmg = raw + S.battle.strength;
  if (f.vuln) dmg = Math.floor(dmg * 1.5);
  const blocked = Math.min(f.block, dmg); f.block -= blocked; dmg -= blocked;
  f.hp -= dmg; return dmg;
}
function needsTarget(c) { return c.type === 'attack' && !c.all || (c.poison && !c.all && c.type === 'skill') || (c.weak && !c.all && !c.block && c.type === 'skill' && c.id === 'brinehex'); }
function playCard(uidCard, targetIdx = null) {
  const b = S.battle;
  const i = b.hand.findIndex(c => c.uid === uidCard);
  if (i < 0) return;
  const c = b.hand[i];
  if (c.cost > b.energy) { S.log = 'Not enough Energy for that card.'; render(); return; }
  const alive = b.foes.map((f, j) => [f, j]).filter(([f]) => f.hp > 0);
  if (needsTarget(c) && alive.length > 1 && targetIdx === null) {
    S.selected = S.selected === uidCard ? null : uidCard;
    S.log = `Choose a target for <b>${c.name}</b> — click a foe.`;
    render(); return;
  }
  b.energy -= c.cost;
  b.hand.splice(i, 1);
  (c.exhaust ? b.exhaust : c.type === 'power' ? b.exhaust : b.discard).push(c);
  S.selected = null;
  const targets = c.all || (c.weak && c.block) || c.id === 'netcast' ? alive.map(([f]) => f)
    : [b.foes[targetIdx !== null ? targetIdx : alive[0][1]]];
  const notes = [];
  if (c.dmg) for (const f of targets) { let total = 0; for (let h = 0; h < (c.hits || 1); h++) total += damageFoe(f, c.dmg); notes.push(`${total} damage to ${f.name}`); }
  if (c.poison) for (const f of targets) { f.poison += c.poison; notes.push(`${c.poison} Brine on ${f.name}`); }
  if (c.weak) for (const f of targets) f.weak += c.weak;
  if (c.vuln) for (const f of targets) f.vuln += c.vuln;
  if (c.block) { b.block += c.block; notes.push(`+${c.block} Block`); }
  if (c.strength) { b.strength += c.strength; notes.push(`+${c.strength} Strength`); }
  if (c.plated) { b.plated += c.plated; notes.push(`Plated ${c.plated}`); }
  if (c.energy) b.energy += c.energy;
  if (c.heal) { S.hp = Math.min(S.maxHp, S.hp + c.heal); notes.push(`healed ${c.heal}`); }
  if (c.draw) drawCards(c.draw);
  sfx[c.dmg ? 'hit' : c.block ? 'block' : 'card']();
  S.log = `<b>${c.name}</b>${notes.length ? ' — ' + notes.join(', ') + '.' : '.'}`;
  if (b.foes.every(f => f.hp <= 0)) return winBattle();
  render();
}
function endTurn() {
  const b = S.battle;
  b.discard.push(...b.hand); b.hand = [];
  const notes = [];
  for (const f of b.foes) {
    if (f.hp <= 0) continue;
    if (f.poison) { f.hp -= f.poison; notes.push(`Brine eats ${f.name} for ${f.poison}`); f.poison = Math.max(0, f.poison - 1); if (f.hp <= 0) continue; }
    const m = f.moves[f.moveIdx % f.moves.length]; f.moveIdx++;
    if (m[0] === 'atk') {
      let total = 0;
      for (let h = 0; h < (m[2] || 1); h++) {
        let dmg = Math.max(0, Math.floor((m[1] + f.strength) * (f.weak ? 0.75 : 1)));
        const blocked = Math.min(b.block, dmg); b.block -= blocked; dmg -= blocked;
        S.hp -= dmg; total += dmg;
      }
      notes.push(`${f.name} hits you for ${total}`);
      if (total) sfx.hurt();
    } else if (m[0] === 'block') { f.block += m[1]; notes.push(`${f.name} gains ${m[1]} Block`); }
    else if (m[0] === 'buff') { f.strength += m[1]; notes.push(`${f.name} grows stronger (+${m[1]})`); }
    else { // hex: shuffle a soggy curse into your draw pile and sting
      b.draw.splice(ri(0, b.draw.length), 0, { uid: uid++, id: 'soggy', name: 'Soggy Page', type: 'skill', cost: 1, art: '📄', rar: 'curse', text: () => 'Unplayable. The ink runs.' });
      notes.push(`${f.name} hexes a Soggy Page into your deck`);
    }
    if (f.weak) f.weak--; if (f.vuln) f.vuln--;
  }
  if (S.hp <= 0) { S.hp = 0; S.screen = 'lost'; sfx.lose(); render(); return; }
  if (b.foes.every(f => f.hp <= 0)) return winBattle();
  startTurn();
  S.log = notes.join('. ') + `. <b>Turn ${b.turn}</b> — fresh hand, ${b.energy} Energy.`;
  render();
}
function winBattle() {
  const b = S.battle;
  S.kills += b.foes.length;
  if (hasRelic('rum')) S.hp = Math.min(S.maxHp, S.hp + 4);
  if (b.kind === 'boss') { S.screen = 'won'; sfx.win(); render(); return; }
  const gold = gainGold(b.kind === 'elite' ? ri(38, 55) : ri(14, 26));
  const offers = shuffle([...POOL]).slice(0, 3).map(id => makeCard(id));
  let relic = null;
  if (b.kind === 'elite') {
    const unowned = Object.keys(RELICS).filter(r => !hasRelic(r));
    if (unowned.length) { relic = pick(unowned); S.relics.push(relic); }
  }
  S.reward = { gold, offers, relic, kind: b.kind };
  S.screen = 'reward'; sfx.gold(); render();
}
function draftReward(i) {
  if (i !== null) S.deck.push(S.reward.offers[i]);
  S.reward = null; S.screen = 'map';
  S.log = i === null ? 'You skip the draft — a lean deck is a fast deck.' : 'Card inked into the atlas. Choose the next waypoint.';
  render();
}

// ---------- map / rooms ----------
const NODE_ICON = { battle: '⚔️', elite: '👑', rest: '🔥', shop: '🪙', treasure: '🧰', event: '❓', boss: '🔔' };
function enterNode(r, c) {
  const node = S.map[r][c];
  node.done = true; S.row = r; S.col = c; S.floor = r + 1;
  if (node.kind === 'battle' || node.kind === 'elite' || node.kind === 'boss') return startBattle(node.kind), render();
  if (node.kind === 'treasure') {
    const unowned = Object.keys(RELICS).filter(x => !hasRelic(x));
    const relic = unowned.length ? pick(unowned) : null;
    if (relic) S.relics.push(relic);
    const gold = gainGold(ri(30, 50));
    S.reward = { gold, offers: shuffle([...POOL]).slice(0, 3).map(id => makeCard(id)), relic, kind: 'treasure' };
    S.screen = 'reward'; sfx.gold(); return render();
  }
  if (node.kind === 'shop') {
    S.shop = {
      cards: shuffle([...POOL]).slice(0, 3).map(id => ({ card: makeCard(id), price: CARDS[id].rar === 'rare' ? 150 : CARDS[id].rar === 'uncommon' ? 90 : 55, sold: false })),
      relic: (() => { const u = Object.keys(RELICS).filter(x => !hasRelic(x)); return u.length ? { id: pick(u), price: 160, sold: false } : null; })(),
      removePrice: 75, removed: false,
    };
    S.screen = 'shop'; return render();
  }
  S.screen = node.kind; // rest | event
  render();
}
function backToMap(msg) { S.screen = 'map'; if (msg) S.log = msg; render(); }

// ---------- rendering ----------
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
function topbar() {
  return `<div class="topbar"><div class="brand">🧭 SALTBOUND ATLAS<small>seed ${seed} · waypoint ${Math.max(0, S.floor)}/9</small></div>
  <div class="stat">❤️ <b>${S.hp}/${S.maxHp}</b></div><div class="stat">🪙 <b>${S.gold}</b> gold</div>
  <div class="stat">🃏 <b>${S.deck.length}</b> cards</div>
  <div class="relics">${S.relics.map(r => `<span class="relic" title="${esc(RELICS[r].text)}">${RELICS[r].art} ${esc(RELICS[r].name)}</span>`).join('') || '<span class="relic">no relics yet</span>'}</div>
  <button class="choice" style="padding:6px 14px" data-act="deck">View deck</button>
  <button class="choice" style="padding:6px 14px" data-act="mute">${muted ? '🔇' : '🔊'}</button></div>`;
}
function cardHtml(c, opts = {}) {
  const dis = opts.disabled ? 'disabled' : '';
  const sel = S.selected === c.uid ? ' sel' : '';
  return `<button class="card ${c.type}${sel}" ${dis} data-act="${opts.act || 'play'}" data-uid="${c.uid}" ${opts.idx !== undefined ? `data-idx="${opts.idx}"` : ''}>
    <span class="cost">${c.cost}</span><span class="cname">${esc(c.name)}</span>
    <span class="ctype">${c.type}${c.exhaust ? ' · exhaust' : ''}</span>
    <span class="art">${c.art}</span><span class="text">${esc(cardText(c))}</span>
    <span class="rar">${c.rar}</span></button>`;
}
function hpBar(hp, max) {
  const pct = Math.max(0, Math.round(100 * hp / max));
  return `<div class="hpbar"><div class="hpfill${pct < 32 ? ' low' : ''}" style="width:${pct}%"></div></div><div class="hptext">${Math.max(0, hp)} / ${max} HP</div>`;
}
function statusLine(f) {
  const bits = [];
  if (f.block) bits.push(`🛡 ${f.block}`);
  if (f.strength) bits.push(`↑ Str ${f.strength}`);
  if (f.weak) bits.push(`Weak ${f.weak}`);
  if (f.vuln) bits.push(`Exposed ${f.vuln}`);
  if (f.poison) bits.push(`🧪 Brine ${f.poison}`);
  return bits.join(' · ');
}
function renderBattle() {
  const b = S.battle;
  const foes = b.foes.map((f, i) => {
    if (f.hp <= 0) return `<div class="foe" style="opacity:.25"><div class="sprite">💀</div><div class="name">${esc(f.name)}</div><div class="hptext">silenced</div></div>`;
    const intent = foeIntent(f);
    return `<div class="foe${S.selected ? ' targetable' : ''}" data-act="target" data-idx="${i}">
      <div class="intent ${intent.cls}" title="This foe's next move">${intent.label}</div>
      <div class="sprite">${f.art}</div><div class="name">${esc(f.name)}</div>
      ${hpBar(f.hp, f.maxHp)}<div class="statuses">${statusLine(f)}</div></div>`;
  }).join('');
  return `${topbar()}
  <div class="arena">
    <div class="hero"><div class="intent block">Turn ${b.turn}</div><div class="sprite">🧭</div>
      <div class="name">The Cartographer</div>${hpBar(S.hp, S.maxHp)}
      <div class="statuses">${b.block ? `🛡 Block ${b.block} · ` : ''}${b.strength ? `↑ Str ${b.strength} · ` : ''}${b.plated ? `🐚 Plated ${b.plated}` : ''}</div></div>
    <div class="foes">${foes}</div>
  </div>
  <div class="hand">${b.hand.map(c => cardHtml(c, { disabled: c.cost > b.energy || c.id === 'soggy' })).join('') || '<p class="sub">Hand empty — end the turn.</p>'}</div>
  <div class="battlebar">
    <div class="energy">⚡ Energy <b>${b.energy}</b>/${b.maxEnergy}</div>
    <div class="piles">Draw pile ${b.draw.length} · Discard ${b.discard.length} · Exhaust ${b.exhaust.length}</div>
    <button class="endbtn" data-act="end">End Turn ⏭</button>
  </div>
  <div class="log">${S.log}</div>
  <p class="hint">Click a card to play it (attacks ask for a target when several foes stand) · keys 1–9 play · E ends turn · M mutes · R restarts</p>`;
}
function renderMap() {
  const rows = [...S.map].reverse().map(row => `<div class="maprow">${row.map(n => {
    const avail = n.r === S.row + 1 && Math.abs(n.c - S.col) <= 1 && !n.done;
    return `<button class="node ${n.kind === 'boss' ? 'boss' : ''} ${avail ? 'avail' : ''} ${n.done ? 'done' : ''}" ${avail ? `data-act="node" data-r="${n.r}" data-c="${n.c}"` : 'disabled'} title="${n.kind}">${NODE_ICON[n.kind]}<small>${n.done ? 'inked' : n.kind}</small></button>`;
  }).join('')}</div>`).join('');
  return `${topbar()}<div class="panel" style="max-width:860px"><h2>🗺️ Chart the next waypoint</h2>
  <p>Nine flooded waypoints to the Bellkeeper. Gold-ringed nodes are reachable — ⚔️ battle · 👑 elite (relic) · 🔥 rest · 🪙 shop · 🧰 treasure · ❓ event.</p>
  <div class="mapwrap">${rows}</div><div class="log">${S.log}</div></div>`;
}
function renderReward() {
  const r = S.reward;
  return `${topbar()}<div class="panel"><h2>${r.kind === 'treasure' ? '🧰 Sunken cache!' : r.kind === 'elite' ? '👑 Elite silenced!' : '⚔️ Waypoint inked!'}</h2>
  <p>+${r.gold} gold${r.relic ? ` · Relic: <b>${RELICS[r.relic].art} ${esc(RELICS[r.relic].name)}</b> — ${esc(RELICS[r.relic].text)}` : ''}. Draft 1 card into your deck, or skip to stay lean.</p>
  <div class="choices">${r.offers.map((c, i) => `<div>${cardHtml(c, { act: 'draft', idx: i })}</div>`).join('')}</div>
  <p style="margin-top:18px"><button class="choice" data-act="skip">Skip draft →</button></p></div>`;
}
function renderShop() {
  const s = S.shop;
  return `${topbar()}<div class="panel"><h2>🪙 The Tide Market</h2><p>“Charts, charms, and forgetting — all fairly priced.” You carry ${S.gold} gold.</p>
  <div class="shopgrid">${s.cards.map((it, i) => `<div>${cardHtml(it.card, { act: 'buy', idx: i, disabled: it.sold || S.gold < it.price })}<div class="price">${it.sold ? 'SOLD' : '🪙 ' + it.price}</div></div>`).join('')}
  ${s.relic ? `<div><button class="choice" data-act="buyrelic" ${s.relic.sold || S.gold < s.relic.price ? 'disabled' : ''} style="height:208px;width:158px">${RELICS[s.relic.id].art}<br><b>${esc(RELICS[s.relic.id].name)}</b><small>${esc(RELICS[s.relic.id].text)}</small></button><div class="price">${s.relic.sold ? 'SOLD' : '🪙 ' + s.relic.price}</div></div>` : ''}
  </div>
  <p style="margin-top:18px"><button class="choice" data-act="remove" ${s.removed || S.gold < s.removePrice ? 'disabled' : ''}>✂️ Remove a card from your deck — 🪙 ${s.removePrice}</button>
  <button class="choice" data-act="leave">Leave →</button></p><div class="log">${S.log || ''}</div></div>`;
}
function renderRest() {
  const upgradable = S.deck.filter(c => !c.upgraded);
  return `${topbar()}<div class="panel"><h2>🔥 Lighthouse rest</h2>
  <p>The keeper's kettle is on. Rest to heal ${Math.round(S.maxHp * 0.3)} HP, or spend the calm upgrading one card forever.</p>
  <div class="choices"><button class="choice" data-act="heal">😴 Rest<small>Heal to ${Math.min(S.maxHp, S.hp + Math.round(S.maxHp * 0.3))} HP</small></button></div>
  <p style="margin-top:16px">…or upgrade:</p>
  <div class="decklist">${upgradable.map(c => `<button class="chip" data-act="upgrade" data-uid="${c.uid}">${c.art} ${esc(c.name)} → +</button>`).join('') || 'Every card is already upgraded.'}</div></div>`;
}
function renderEvent() {
  return `${topbar()}<div class="panel"><h2>❓ A bottle on the tide</h2>
  <p>Inside: a chart of a shore that never was, drawn in your own hand. The ink is still wet.</p>
  <div class="choices">
    <button class="choice" data-act="ev-gold">🪙 Sell the impossible chart<small>Gain 60 gold, lose 6 HP to the argument</small></button>
    <button class="choice" data-act="ev-card">🃏 Memorise it<small>Add a random rare card to your deck</small></button>
    <button class="choice" data-act="ev-heal">🌊 Throw it back<small>Heal 10 HP. Some shores stay uncharted.</small></button>
  </div></div>`;
}
function renderTitle() {
  return `<h1 class="title">🧭 Saltbound Atlas</h1>
  <p class="sub">A roguelike deckbuilder. You are the last cartographer of a drowned archipelago — chart nine flooded waypoints, draft tide-magic and harpoon craft, and silence the Bellkeeper who rings the sea over every shore.</p>
  <p class="center"><button class="bigbtn" data-act="start">⛵ Begin the run</button></p>
  <div class="rules"><b>How to play:</b> each turn you draw 5 cards and gain 3 Energy. The badge above every foe is its <b>intent</b> — ⚔ damage, 🛡 block, ↑ strength, ? hex — so block the telegraphed slam or race the buff. Win battles to draft 1 of 3 cards, rest to heal or upgrade, spend gold in the Tide Market, claim relics from elites and caches, and build a deck that survives the Bellkeeper's 20-damage toll. <b>Weak</b> foes hit 25% softer, <b>Exposed</b> foes take 50% more, <b>Brine</b> eats HP every turn. Keys 1–9 play cards, E ends the turn. Seed ${seed} — same seed, same sea.</div>`;
}
function renderEnd(won) {
  return `${topbar()}<div class="panel"><h2>${won ? '🔔 The bell is silent. The shores return.' : '🌊 The atlas sinks, ink and all.'}</h2>
  <p>${won ? `You charted all nine waypoints and silenced the Bellkeeper with ${S.hp} HP to spare. Deck of ${S.deck.length} cards, ${S.relics.length} relics, ${S.kills} foes silenced.` : `You reached waypoint ${Math.max(1, S.floor)} of 9 and silenced ${S.kills} foes. The tide keeps your charts — draft leaner, block the big intents, and sail again.`}</p>
  <p class="center"><button class="bigbtn" data-act="restart">↻ New run (new seed)</button></p></div>`;
}
function render() {
  let html = '';
  if (S.screen === 'title') html = renderTitle();
  else if (S.screen === 'map') html = renderMap();
  else if (S.screen === 'battle') html = renderBattle();
  else if (S.screen === 'reward') html = renderReward();
  else if (S.screen === 'shop') html = renderShop();
  else if (S.screen === 'rest') html = renderRest();
  else if (S.screen === 'event') html = renderEvent();
  else if (S.screen === 'won') html = renderEnd(true);
  else if (S.screen === 'lost') html = renderEnd(false);
  if (S.overlay === 'deck') {
    html += `<div class="overlay"><div class="panel"><h2>🃏 Your deck (${S.deck.length})</h2>
    <div class="decklist">${[...S.deck].sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name)).map(c => `<span class="chip" title="${esc(cardText(c))}">${c.art} ${esc(c.name)} · ${c.cost}⚡</span>`).join('')}</div>
    <p style="margin-top:16px"><button class="choice" data-act="closedeck">Close</button></p></div></div>`;
  }
  $app.innerHTML = html;
}

// ---------- input ----------
$app.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const act = el.dataset.act;
  if (act === 'start') { newRun(); render(); }
  else if (act === 'restart') { seed = (Math.random() * 1e9) | 0; newRun(); render(); }
  else if (act === 'mute') { muted = !muted; render(); }
  else if (act === 'deck') { S.overlay = 'deck'; render(); }
  else if (act === 'closedeck') { S.overlay = null; render(); }
  else if (act === 'node') enterNode(+el.dataset.r, +el.dataset.c);
  else if (act === 'play') playCard(+el.dataset.uid);
  else if (act === 'target' && S.selected) playCard(S.selected, +el.dataset.idx);
  else if (act === 'end') endTurn();
  else if (act === 'draft') draftReward(+el.dataset.idx);
  else if (act === 'skip') draftReward(null);
  else if (act === 'buy') {
    const it = S.shop.cards[+el.dataset.idx];
    if (!it.sold && S.gold >= it.price) { S.gold -= it.price; it.sold = true; S.deck.push(it.card); sfx.gold(); S.log = `<b>${esc(it.card.name)}</b> inked into the atlas.`; }
    render();
  }
  else if (act === 'buyrelic') {
    const r = S.shop.relic;
    if (r && !r.sold && S.gold >= r.price) { S.gold -= r.price; r.sold = true; S.relics.push(r.id); sfx.gold(); S.log = `Relic claimed: <b>${esc(RELICS[r.id].name)}</b>.`; }
    render();
  }
  else if (act === 'remove') {
    if (!S.shop.removed && S.gold >= S.shop.removePrice && S.deck.length > 5) {
      S.gold -= S.shop.removePrice; S.shop.removed = true;
      const i = S.deck.findIndex(c => c.id === 'brace');
      const gone = S.deck.splice(i >= 0 ? i : 0, 1)[0];
      S.log = `<b>${esc(gone.name)}</b> torn from the atlas. The deck breathes easier.`;
    }
    render();
  }
  else if (act === 'leave') backToMap('The market fades astern. Chart onward.');
  else if (act === 'heal') { S.hp = Math.min(S.maxHp, S.hp + Math.round(S.maxHp * 0.3)); backToMap('Rested and re-inked. The next waypoint glows gold.'); }
  else if (act === 'upgrade') {
    const c = S.deck.find(x => x.uid === +el.dataset.uid);
    if (c) { const up = makeCard(c.id, true); up.uid = c.uid; S.deck[S.deck.indexOf(c)] = up; backToMap(`<b>${esc(up.name)}</b> — upgraded forever. Chart onward.`); }
  }
  else if (act === 'ev-gold') { const g = gainGold(60); S.hp = Math.max(1, S.hp - 6); sfx.gold(); backToMap(`Sold for ${g} gold. The argument cost 6 HP and one friendship.`); }
  else if (act === 'ev-card') { const rare = pick(POOL.filter(id => CARDS[id].rar === 'rare')); S.deck.push(makeCard(rare)); backToMap(`Memorised: <b>${esc(CARDS[rare].name)}</b> joins your deck.`); }
  else if (act === 'ev-heal') { S.hp = Math.min(S.maxHp, S.hp + 10); backToMap('The bottle drifts away. You feel 10 HP lighter of heart.'); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'm' || e.key === 'M') { muted = !muted; render(); return; }
  if (e.key === 'r' || e.key === 'R') { seed = (Math.random() * 1e9) | 0; newRun(); render(); return; }
  if (S.screen !== 'battle') return;
  if (e.key === 'e' || e.key === 'E' || e.key === 'Enter') endTurn();
  const n = parseInt(e.key, 10);
  if (n >= 1 && n <= 9 && S.battle.hand[n - 1]) playCard(S.battle.hand[n - 1].uid);
});

// ---------- deterministic screenshot scenes (real engine states) ----------
if (SHOT) {
  seed = parseInt(params.get('seed') || '7', 10) >>> 0;
  newRun();
  if (SHOT === 'map') {
    S.row = 6; S.col = 1; S.floor = 7; S.gold = 142; S.hp = 58;
    for (let r = 0; r <= 6; r++) S.map[r][1].done = true;
    S.map[0].forEach(n => n.done = true);
    S.relics = ['brasskey', 'sextant'];
    S.deck.push(makeCard('tidecut'), makeCard('riptide'), makeCard('kelpwrap', true));
    S.log = 'Seven waypoints inked. Rest 🔥 before the Bellkeeper, or gamble one more battle for gold. Choose.';
    S.screen = 'map';
  } else if (SHOT === 'reward') {
    S.row = 3; S.col = 0; S.floor = 4; S.gold = 187; S.hp = 51; S.relics = ['brasskey', 'pearl'];
    S.deck.push(makeCard('saltsting'), makeCard('anchor'));
    S.reward = { gold: 46, relic: 'sail', kind: 'elite', offers: [makeCard('broadside'), makeCard('maelstrom'), makeCard('moonwake')] };
    S.screen = 'reward';
  } else { // battle | boss
    S.row = SHOT === 'boss' ? 8 : 4; S.col = 1; S.floor = SHOT === 'boss' ? 9 : 5;
    S.hp = SHOT === 'boss' ? 47 : 59; S.gold = SHOT === 'boss' ? 63 : 118;
    S.relics = SHOT === 'boss' ? ['brasskey', 'pearl', 'sail'] : ['brasskey', 'sextant'];
    S.deck.push(makeCard('tidecut'), makeCard('riptide'), makeCard('saltsting'), makeCard('kelpwrap'), makeCard('compass'), makeCard('undertow'));
    startBattle(SHOT === 'boss' ? 'boss' : 'battle');
    if (SHOT === 'battle') { S.battle.foes[0].poison = 4; S.battle.foes[0].vuln = 1; }
    else { S.battle.foes[0].hp = 84; S.battle.foes[0].strength = 3; S.battle.block = 8; }
    S.log = SHOT === 'boss'
      ? 'The Bellkeeper winds up a <b>20-damage toll</b>. Block it, or end the ringing first.'
      : 'Brine is eating the foe, Exposed makes every hit land half again as hard. <b>Read the intents, spend the Energy.</b>';
  }
}
render();
