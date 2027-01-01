# CPU vs CPU — V0.3.0-dev

The new `cpu.html` page is an isolated spectator mode. It uses the same unchanged `rules-engine.js` as guided mode; its save key is separate from guided and manual battles. Its offline cache includes the CPU page and policy. No external AI, libraries or paid APIs.

- Step one decision, Play/Pause, 1×/4×/20×, or batched fast-forward. Pause opens the battle log; refresh resumes paused.
- A seed (0–4294967295) reproduces the entire battle. A new seeded battle resets only CPU state. All decisions and actual dice results are retained in the CPU log.
- Both armies deploy and activate through the engine, alternating as required. The CPU prioritises clear attacks, useful charges, range/LOS, flanking opportunities (through expected opposed damage), and progress towards enemies. It may end an activation if no beneficial legal action exists. Policy choices are heuristic, not new rules.
- State transitions always use engine APIs: roll-off, choose zone, deploy, choose first, activate, enumerate legal actions, perform action, attack count, resolve and end. Dice are generated through a seedable local generator. No direct CPU edits to unit HP, position or AP.
- No difficulty levels or army builder yet. Player vs CPU now uses the same policy; see PLAYER-CPU-DEVELOPMENT.md. No claims of balance: heuristic policy and these two specific fixed lists may produce skewed outcomes. Stage 17 grid geometry remains provisional and must receive owner review before publishing.

## Validation

Run `node --test engine.test.cjs cpu.test.cjs` (16 tests, including 25 full seeded CPU games and deterministic resume); `python browser-test.py` with Playwright/Chromium tests guided and CPU modes at tablet landscape and phone portrait/landscape, including offline access and saved-state isolation. The non-deploying GitHub Actions test workflow runs only on the development branch.
