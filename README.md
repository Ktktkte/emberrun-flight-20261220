# Ember Run — Sunset Ring Courier

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/Ktktkte/emberrun-flight-20261220/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/Ktktkte/emberrun-flight-20261220/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

Bounty: https://make.fun/bounty/best-flight-game-20261219-1200

A chase-view sunset flight game over an island archipelago. Thread 12 golden
courier rings in order, dodge storm cells, watch fuel and hull, then line up
on the island runway and land for a grade. Static files, no network, no
external assets — every sound is synthesized with WebAudio.

## Controls

- Mouse steer, or A/D / Left/Right: bank and turn
- W/S or Up/Down: pitch (climb / descend)
- Shift / Ctrl or + / -: throttle up / down
- Space: boost (burns extra fuel)
- P: pause · R: restart · M: mute

## Features

- Pseudo-3D projected ocean, islands, lighthouse, runway and ring course
- Lit HUD: speed (kt), altitude (ft), heading + compass strip, score,
  rings, time, throttle, fuel, hull and a live minimap
- Three missions: Calm Courier, Sunset Rush, Storm Post
- Storm turbulence and hull damage, island and water crashes with feedback
- Landing phase with alignment guidance and S/A/B/C landing grade
- Deterministic screenshot poses: `game/index.html?shot=1` … `?shot=4`

## How to run

Serve `game/` with any static server and open `index.html`, or just open the
file in desktop Chrome. To hand in the entry: `MAKEFUN_OUTPUT_DIR=out node main.ts`
copies `game/` and `screenshots/` to the output and writes `dossier.json`.
