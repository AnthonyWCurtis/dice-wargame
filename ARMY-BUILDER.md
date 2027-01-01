# V0.4.0 — Army builder development preview

New Battle in guided, CPU spectator and Player vs CPU opens a shared army selection screen. Choose custom full-strength dice units, random legal compositions, or original 48-strength presets. Save/load named rosters locally; lists are device-specific and available offline. CPU spectator defaults to rerolling both compositions on New Battle; Player vs CPU defaults to generating a new legal opposing army at the player's actual strength. Replay these armies in CPU spectator keeps the current composition and selected seed.

C5 composition limits count units, not strength: Mainstay D4/D6 at least 50%, Vanguard D8/D10 at most 50%, Apex D12/D20 at most 25%, and no more than one D20. Both armies must be legal and within the selected strength cap. Random armies fill their budget exactly. The 4–96 even-strength cap is an experimental UI limit, not a new C5 rule. Custom armies may be unequal; existing percentage-of-starting-strength victory calculation remains unchanged. War machines (D%) and starting below maximum are not exposed in this milestone; the former still requires a C5 melee rule decision and the latter is deferred. Manual battlefield mode is unchanged.

No combat, movement, AP, initiative or victory changes. Existing saved games continue to load; all rules-driven screens use their actual roster and starting strength. Existing geometry remains provisional. No paid APIs or external AI dependencies.

Test: `node --test engine.test.cjs cpu.test.cjs versus.test.cjs army.test.cjs`. Browser smoke: `python browser-test.py` (Playwright Chromium).
