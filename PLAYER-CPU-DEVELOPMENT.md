# Player vs CPU — V0.3.0-dev

Open `versus.html` from the guided game to play against the CPU. Choose Blue (A, mixed) or Red (B, monsters + light infantry) before the first deployment roll. The fixed two 48-strength armies and all C5 engine rules remain unchanged.

- Player handles one D6 for deployment/initiative; CPU rolls its own. Whoever wins chooses placement zone or activation order. CPU deploys and activates automatically, including extra activations.
- Legal movement, charge, shooting and fight highlights use the same guided map. Player controls only their army. CPU turn pauses automatically whenever the player must roll defence.
- Attack generation is rolled by the attacker. CPU automatically rolls its own opposed dice once and the results are saved before the player's roll; the player can roll digitally or enter physical dice. Invalid entries and reloads cannot reroll CPU dice.
- CPU can be paused for inspection, resumed, or viewed in the battle log. On reload it resumes only on a CPU turn and if not paused.
- Separate local save from manual, guided and CPU spectator modes; no external services or AI dependencies. The CPU uses the initial heuristic policy, not a stronger/adaptive difficulty setting.

The pure `versus-controller.js` authorises each side's decisions, coordinates the seedable RNG and delegates all state transitions to the existing C5 rules engine. It does not alter movement or combat rules. The unresolved C5 grid geometry in C5-DEVELOPMENT.md remains provisional and requires owner approval before publication. The current CPU policy is not a balance guarantee; initial CPU smoke sample strongly favoured Red, so both armies are selectable for playtesting.

Run `node --test engine.test.cjs cpu.test.cjs versus.test.cjs` (22 tests including 25 full CPU games and 12 complete mixed-control games). Browser tests cover three tablet/phone viewports, including offline PvC, alternating deployment, automatic CPU actions, physical attack and defence rolls, invalid roll rejection, and save isolation. Development-only; no publish workflow.
