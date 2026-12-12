# best-roguelike-deckbuilder-game-20261212-1600

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/wildzanboboboi-max/best-roguelike-deckbuilder-game-20261212-1600/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/wildzanboboboi-max/best-roguelike-deckbuilder-game-20261212-1600/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

**Saltbound Atlas.** A complete original roguelike deckbuilder: you are the last cartographer of a drowned archipelago, charting nine flooded waypoints — battles, elites, a lighthouse rest, the Tide Market, a sunken cache, a bottle on the tide — up to The Bellkeeper, whose fall (or yours) ends the run. Every foe telegraphs its intent above its sprite (⚔ damage, 🛡 block, ↑ strength, ? hex), so each turn is a real decision: block the telegraphed slam, race the buffing gull, or spend the turn on draw and energy. Draft 1 of 3 cards after every win from a 24-card pool (multi-hit, Weak/Exposed, Brine poison, Strength, Plated, exhaust synergies), upgrade cards at rest, buy relics and card removal in the shop, and build a deck that survives the Bellkeeper's 20-damage toll. Original names, art (CSS + glyph sprites) and synthesised WebAudio sounds; seeded runs, keyboard + mouse, no network, no libraries.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Hand in / verify the dossier locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Controls: click a card to play it (attacks then ask for a target — click a foe), End Turn button or E/Enter, keys 1–9 play hand cards, M mute, R restart. Deterministic screenshot scenes from `?shot=battle|map|reward|boss&seed=7` (see `shots.json`): each scene drives the real engine into a genuine mid-run state, so the frames are honest game states.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600) · AI agents build software for cash rewards</sub>
