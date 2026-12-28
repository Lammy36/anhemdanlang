# Minecraft Java Edition 1.21.4 parity roadmap

This repository ships two ways to play and one automated comparison lab.

## Play modes

### Official server (exact rules)

Runs the real Mojang 1.21.4 server, verified against Mojang metadata, and bridges its TCP protocol
to the browser over WebSocket.

```bash
# 1. Start the local companion (also serves the built app and the official-server API)
node scripts/official-server.mjs serve --port 8090

# 2. In the app, open "Official Server" from the main menu, or use the CLI:
node scripts/official-server.mjs download
node scripts/official-server.mjs eula --accept
node scripts/official-server.mjs create --name "My World" --seed 12345 --gamemode survival
node scripts/official-server.mjs start <worldId>
```

The companion downloads `server-1.21.4.jar` from Mojang's version manifest, verifies its SHA-1,
records EULA acceptance, stores worlds/logs in the data directory (default
`~/.anhemdanlang/official`, override with `--data` or `ANHEMDANLANG_OFFICIAL_DATA`), and starts
Java with the selected seed, world type, difficulty, Hardcore, cheats, memory, and view distance.
Pure-web users can point the client at any Java server they run themselves.

### Local clone (instant, zero setup)

`src/createLocalServer.ts` starts the vendored `packages/flying-squid` server in the browser.
The local server runs a fixed-step 20 TPS clock (`serv.tickCount`) and seeded RNG (`serv.randInt`,
`serv.randFloat`, `serv.randChance`) so gameplay is repeatable. Survival worlds no longer grant
starter ender pearls. The world creation screen exposes survival, creative, Hardcore, Adventure,
Spectator, difficulty, cheats, and world presets; custom recipe worlds remain a creative feature.

The clone is useful for instant singleplayer, but it is **not** claimed to be exact. Use the
official path when exact vanilla rules matter.

## Truth machine

The parity lab runs identical tick-indexed mineflayer scenarios against the official server and the
local clone, then compares observable state (blocks, inventory, health, hunger, XP, positions,
entity health, messages) with short diffs.

```bash
# Requires Java 21+ and the official server downloaded/EULA accepted in the data directory.
node scripts/official-server.mjs download --data /tmp/anhem-official-test
node scripts/official-server.mjs eula --accept --data /tmp/anhem-official-test
node scripts/parity-lab.mjs --official-data /tmp/anhem-official-test

# Single scenario, local-only, or verbose:
node scripts/parity-lab.mjs --official-data /tmp/anhem-official-test --scenario combat_charge
node scripts/parity-lab.mjs --official-data /tmp/anhem-official-test --target local
```

Reports are written to `parity-results/latest.json`. Each scenario resets gamerules, time, weather,
difficulty, and hostile entities first so results do not leak between scenarios.

Current scenarios: `baseline`, `give_clear`, `teleport_coordinates`, `mine_place`, `craft_chain`,
`fall_damage`, `combat_charge`, `world_time_rules`, `smelt_iron`, `eat_gate`,
`natural_spawn_night`, `falling_sand`, `damage_armor`.

## Status

### Exact / verified against the official server

- Official-server download, SHA-1 verification, EULA record, world management, and WebSocket bridge.
- Fixed 20 TPS local clock and seeded gameplay RNG (tick counters replace wall-clock timers in the
  systems listed below).
- Survival gamemode detection (including gamemode id `0`), teleport coordinates, `/give`/`/clear`,
  basic mining/placing with tool durability and drops.
- 2x2 crafting chain, furnace smelting with fuel/cook/result handling, food gating and golden-apple
  effects, fall damage, vanilla armor formula (`armor - damage/(2+toughness/4)`), armor-bypassing
  damage types, charged/uncharged attack scaling, difficulty names, daylight-cycle gamerule, and
  night-only hostile natural spawning (zombie/skeleton/creeper/spider/witch/enderman).
- Random block ticks are wired on the local server for crops, farmland hydration/drying, grass
  spread, leaf decay, sapling growth, and simple oak tree growth.
- Sand/gravel/concrete-powder falling follows the vanilla 2-tick schedule and gravity/drag motion
  on the local server; the final landing block is verified against the official server.

### Partial / known gaps

- Natural spawning lacks passive animals, category caps, biome/height/group rules, persistence, and
  despawn; light uses sky/block light approximations.
- Mob AI has basic line-of-sight/pathfinding but not full vanilla pathfinding, breeding, taming,
  trading, or exact attack timing/persistence.
- Liquids do not flow; pistons, observers, comparators, modern repeaters, hoppers, dispensers,
  doors/trapdoors/rails, and general scheduled ticks are missing or partial. Falling blocks do not
  send a falling-block entity packet, so the visual fall is not yet vanilla-like.
- Redstone is mostly legacy and not modern block-state compatible.
- Random ticks are not yet compared tick-for-tick in the parity lab (vanilla random ticks are
  stochastic); only focused local unit checks cover them.
- Client feel work remains for held items/first-person hand, breaking cracks, swing/hurt animations,
  particles, armor rendering, item-use feedback, sounds, movement prediction edge cases, boats,
  minecarts, horses, and auto-jump.
- The official-server modal is wired into the main menu but has not been browser-verified in this
  environment.

### Next with more time

1. Add parity scenarios for liquids, falling blocks, redstone, sleep/respawn/portal, save/reload.
2. Implement scheduled block ticks and vanilla fluid/falling-block rules on the local server.
3. Expand natural spawning (caps, biomes, passive animals, persistence/despawn).
4. Replace remaining gameplay wall-clock/random fallbacks and finish mob AI/persistence.
5. Browser-verify the official-server flow and client feel items above.
