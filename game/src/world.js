// The Ember Run archipelago: islands, the 12-ring courier route, storm cells,
// collectible ember stars and the home runway. Pure data + tiny helpers, so
// the flight model, renderer and minimap all read the same world.

export const WORLD = {
  // x = east, z = north, y = altitude, all in metres-ish game units.
  islands: [
    { x: 0,     z: 900,   r: 520, h: 90,  name: 'Ember Cay',   trees: 26 },
    { x: -1500, z: 2100,  r: 640, h: 150, name: 'Gullspire',   trees: 34, lighthouse: true },
    { x: 1400,  z: 2600,  r: 560, h: 120, name: 'Palmrest',    trees: 30 },
    { x: -600,  z: 3900,  r: 720, h: 190, name: 'Cinder Peak', trees: 38 },
    { x: 1900,  z: 4600,  r: 600, h: 130, name: 'Tidepool',    trees: 28 },
    { x: -2100, z: 5400,  r: 680, h: 170, name: 'Widow Rock',  trees: 30 },
    { x: 500,   z: 6200,  r: 780, h: 210, name: 'Saffron Isle', trees: 44 },
    { x: 2400,  z: 7000,  r: 520, h: 110, name: 'Lastlight',   trees: 24, lighthouse: true },
    { x: -1300, z: 7600,  r: 620, h: 160, name: 'Driftwood',   trees: 32 },
    { x: 900,   z: 8800,  r: 900, h: 150, name: 'Homefield',   trees: 40 },
  ],
  // Sequential courier rings: fly through the glowing one, the next lights up.
  rings: [
    { x: 0,     z: 1500, y: 260 }, { x: -900,  z: 2350, y: 330 },
    { x: -300,  z: 3200, y: 430 }, { x: 900,   z: 3550, y: 360 },
    { x: 1500,  z: 4400, y: 300 }, { x: 500,   z: 5200, y: 460 },
    { x: -1100, z: 5750, y: 380 }, { x: -1600, z: 6650, y: 300 },
    { x: -500,  z: 7200, y: 440 }, { x: 800,   z: 7450, y: 350 },
    { x: 1700,  z: 8000, y: 300 }, { x: 1100,  z: 8600, y: 240 },
  ],
  ringRadius: 95,
  stars: [
    { x: -450, z: 1950, y: 300 }, { x: 350, z: 3450, y: 400 },
    { x: 1000, z: 4850, y: 380 }, { x: -1350, z: 6200, y: 340 },
    { x: 150, z: 7350, y: 400 }, { x: 1400, z: 8300, y: 270 },
  ],
  storms: [
    { x: -1350, z: 3450, y: 380, r: 420 }, { x: 1100, z: 4100, y: 350, r: 460 },
    { x: -800, z: 5000, y: 420, r: 440 }, { x: 300, z: 6700, y: 400, r: 500 },
    { x: -1100, z: 8100, y: 340, r: 430 }, { x: 2100, z: 5900, y: 380, r: 480 },
  ],
  // Home runway on Homefield, heading north (approach from the south).
  runway: { x: 900, z: 9200, length: 1300, width: 125, heading: 0 },
  start: { x: 0, z: 0, y: 300, heading: 0 },
};

export const MISSIONS = {
  calm:  { label: 'Calm Courier', fuel: 100, stormCount: 3, ringPoints: 500,
           wind: 0.25, bonus: 0 },
  rush:  { label: 'Sunset Rush',  fuel: 68,  stormCount: 4, ringPoints: 1000,
           wind: 0.5,  bonus: 1500 },
  storm: { label: 'Storm Post',   fuel: 90,  stormCount: 6, ringPoints: 750,
           wind: 1.0,  bonus: 3000 },
};

// Deterministic pseudo-random from a seed, so scenery is identical every run
// (screenshots and replays match) without storing big tables.
export function seeded(seed) {
  let s = (seed * 2654435761) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function islandHeightAt(x, z) {
  // The Homefield runway corridor is graded flat, approach included.
  const rw = WORLD.runway;
  if (Math.abs(x - rw.x) < 270 && z > rw.z - rw.length / 2 - 650 &&
      z < rw.z + rw.length / 2 + 250) return 6;
  let best = 0;
  for (const isl of WORLD.islands) {
    const d = Math.hypot(x - isl.x, z - isl.z);
    if (d < isl.r) {
      const t = 1 - d / isl.r;
      best = Math.max(best, isl.h * t * t * (3 - 2 * t));
    }
  }
  return best;
}

export function onRunway(x, z) {
  const rw = WORLD.runway;
  return Math.abs(x - rw.x) < rw.width / 2 + 14 &&
         Math.abs(z - rw.z) < rw.length / 2;
}

export function distanceToRunwayThreshold(x, z) {
  const rw = WORLD.runway;
  return Math.hypot(x - rw.x, z - (rw.z - rw.length / 2));
}
