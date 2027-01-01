# V0.3.0-dev — C5 guided grid preview

**Not approved for release.** The existing manual board remains usable with its own unchanged local save key. Guided mode has a separate local state, an explicit grid-preview acknowledgement and no connection to the production battle. No runtime dependencies or paid APIs.

## Rule provenance

Recovered from the user's Stage 17 simulation archive: RULEBOOK.md, BALANCE.md, SIMULATION.md, battlefield_v3.py, variant_c3_battle.py, c4_large.py and c5_test.py. C5 is experimental, applied only to the guided playtest.

- Battlefield 30 × 20 BL, four-row zones; two 48-strength playtest armies A1–A7 and B1–B8.
- Deployment roll-off, reroll ties; winner chooses side, opponent places first; alternate placements in opposing zones.
- Each round roll D6, reroll ties, winner chooses first or second; alternating two-AP activations, remaining units finish if the other army runs out.
- Move, pivot, charge, disengage, fight, shoot each cost one AP; no normal movement, pivot or shooting while engaged. No free retaliation.
- C5 melee generation **and resolution** D4→D20, D6→D12, D8→D10, D10→D8, D12→D8, D20→D8. Native defence; damage on strictly higher attack, ties defend, cap attack count by remaining strength. Fight immediately after charge shifts resolution one die step up; flank/rear defence one/two down, min D4. Shooting native D4; one shooting action per activation; targets in front 90° arc, clear centre line, edge-to-edge range 9; neither participant engaged.
- Atomic combat results, no armour saves. Six rounds, immediate annihilation, percentage of starting strength, equal draws; concession.
- War machine profile intentionally omitted from automated mode: absent from fixed armies, original rulebook records melee generation unresolved. D20 profile present in engine but not selectable in these rosters.

## Owner decisions required before official rules or release

The following are provisional grid choices made visible in guided mode; they are NOT changes to agreed tabletop rules:
1. Integer centres, axis-aligned one-BL squares, orthogonal contact only (no diagonal contact), cardinal facings. Original board retains 15° turns; decide whether guided should support arbitrary-angle pivot and rotated footprint.
2. Forward arc includes 45° boundaries; Euclidean displacement; sideways/backwards half allowance, rounded implicitly by integer centres. Swept square collision (0.999 clearance), exact edge-touch allowed. LOS touching an intervening base counts blocked (closed-square approximation).
3. Charge up to move allowance, in front arc, ends immediately in front-facing orthogonal contact, no automatic free pivot. Multiple contacts possible. Confirm whether exact/fixed charge distance, alignment and target-specific bonus are desired.
4. Disengage up to half allowance; must move farther from every current contact, end clear of all enemy contacts; no retreat through bases. Confirm fractional/continuous movement and exact rule for moving away.
5. C5 simulator resolves one attack batch then applies damage capped to defender's remaining strength; confirm damage timing. Charge bonus follows the next fight action even if multiple contacts.
6. War machine melee quantity/resolution and exact army-building points/strength budgets remain unresolved. No custom army builder in this milestone.

## Run locally

Run `python -m http.server 8000` and open `http://localhost:8000/guided.html`. The manual board is `index.html`; links allow switching. The offline cache is installed after first online visit. No service worker on file://.

`node --test engine.test.cjs` for rules tests. `python browser-test.py` for local Chromium smoke tests (Python Playwright and Chromium required).

The shared rules API is pure state transitions, with legal action enumeration, explicit combat roll inputs and injectable dice RNG; CPU strategy can later use the same engine. CPU vs CPU now uses this shared engine; see CPU-DEVELOPMENT.md.
