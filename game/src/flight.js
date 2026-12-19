// Flight model and sortie rules for Ember Run: throttle/speed/stall physics,
// banked turns, ring + star scoring, storm damage, fuel, crashes and the
// landing grade. Rendering and input live elsewhere; step() returns events
// ('ring', 'star', 'crash', 'landed', ...) for sound and feedback.
import { WORLD, MISSIONS, islandHeightAt, onRunway } from './world.js';

export function createFlight(missionKey = 'calm') {
  const mission = MISSIONS[missionKey] || MISSIONS.calm;
  return {
    missionKey, mission,
    x: WORLD.start.x, z: WORLD.start.z, y: WORLD.start.y,
    heading: WORLD.start.heading, // radians, 0 = north, clockwise
    bank: 0, pitch: 0,            // radians, visual + turn/climb drivers
    speed: 62,                    // knots-ish display units == m/s scale
    throttle: 0.62,
    fuel: mission.fuel, hull: 100,
    score: 0, combo: 0, bestCombo: 0,
    ringIndex: 0, ringsDone: 0, starsGot: 0,
    starsTaken: WORLD.stars.map(() => false),
    time: 0, phase: 'rings',      // rings -> landing -> done
    state: 'flying',              // flying | crashed | landed
    crashReason: '', landingGrade: '', shake: 0, warning: '',
    inStorm: false, stall: false, boost: false,
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// input: {bank:-1..1, pitch:-1..1, throttleDelta, boost}
export function stepFlight(f, input, dt) {
  const events = [];
  if (f.state !== 'flying') return events;
  f.time += dt;

  // --- controls answer at every speed, but sluggishly when slow -----------
  const authority = clamp(f.speed / 70, 0.35, 1.15);
  const targetBank = input.bank * 1.05;
  f.bank += (targetBank - f.bank) * Math.min(1, dt * 3.2);
  const targetPitch = input.pitch * 0.42;
  f.pitch += (targetPitch - f.pitch) * Math.min(1, dt * 2.6);
  f.heading += Math.sin(f.bank) * 0.62 * authority * dt;
  f.throttle = clamp(f.throttle + input.throttleDelta * dt, 0, 1);
  f.boost = !!input.boost && f.fuel > 0;

  // --- energy: throttle pushes, climbing bleeds, diving gains ------------
  const thrust = f.fuel > 0 ? f.throttle * 118 + (f.boost ? 38 : 0) : 0;
  const dragSpeed = thrust - Math.sin(f.pitch) * 55;
  f.speed += (dragSpeed - f.speed) * Math.min(1, dt * 0.55);
  f.speed = clamp(f.speed, 0, 175);
  f.stall = f.speed < 34 && f.y > 12;
  if (f.stall) f.pitch -= dt * 0.5; // nose drops until speed returns

  const climb = Math.sin(f.pitch) * f.speed * 0.82 - (f.stall ? 16 : 0);
  f.y += climb * dt;
  const groundSpeed = f.speed * Math.cos(f.pitch);
  f.x += Math.sin(f.heading) * groundSpeed * dt;
  f.z += Math.cos(f.heading) * groundSpeed * dt;
  f.y = Math.min(f.y, 1100);

  // --- fuel: cruise sip, boost gulp ---------------------------------------
  f.fuel = Math.max(0, f.fuel - dt * (0.20 + f.throttle * 0.36 + (f.boost ? 1.5 : 0)));
  f.warning = f.fuel <= 0 ? 'OUT OF FUEL — GLIDE HOME'
    : f.fuel < 15 ? 'LOW FUEL' : f.stall ? 'STALL — NOSE DOWN, ADD POWER' : '';

  // --- storm cells: turbulence, hull damage, score risk -------------------
  f.inStorm = false;
  const storms = WORLD.storms.slice(0, f.mission.stormCount);
  for (const s of storms) {
    const d = Math.hypot(f.x - s.x, f.z - s.z, (f.y - s.y) * 1.4);
    if (d < s.r) {
      f.inStorm = true;
      f.bank += Math.sin(f.time * 7.3) * dt * 1.5 * f.mission.wind;
      f.y += Math.sin(f.time * 5.1 + 2) * dt * 26 * f.mission.wind;
      f.hull -= dt * 4.5;
      f.shake = Math.max(f.shake, 0.55);
      f.warning = 'STORM CELL — HULL TAKING DAMAGE';
      if (f.hull <= 0) return crash(f, events, 'The storm tore the airframe apart.');
    }
  }
  f.shake = Math.max(0, f.shake - dt * 1.6);

  // --- rings, in order, with combo for clean quick flying -----------------
  if (f.phase === 'rings' && f.ringIndex < WORLD.rings.length) {
    const ring = WORLD.rings[f.ringIndex];
    const d = Math.hypot(f.x - ring.x, f.z - ring.z, f.y - ring.y);
    if (d < WORLD.ringRadius) {
      f.ringsDone++; f.ringIndex++; f.combo++;
      f.bestCombo = Math.max(f.bestCombo, f.combo);
      const gained = f.mission.ringPoints + (f.combo - 1) * 100;
      f.score += gained;
      events.push({ type: 'ring', gained, combo: f.combo });
      if (f.ringIndex >= WORLD.rings.length) {
        f.phase = 'landing';
        f.score += f.mission.bonus;
        events.push({ type: 'landing-phase' });
      }
    } else if (d > 2600 && f.combo > 0) {
      f.combo = 0; // wandered far off route: combo cools
    }
  }

  // --- ember stars: optional pickups off the racing line ------------------
  WORLD.stars.forEach((star, i) => {
    if (!f.starsTaken[i] &&
        Math.hypot(f.x - star.x, f.z - star.z, f.y - star.y) < 80) {
      f.starsTaken[i] = true; f.starsGot++;
      f.score += 300; f.fuel = Math.min(100, f.fuel + 6);
      events.push({ type: 'star', gained: 300 });
    }
  });

  // --- ground contact: runway landing, island crash, water ditching ------
  const terrain = islandHeightAt(f.x, f.z);
  const runwayHere = onRunway(f.x, f.z);
  const floorY = runwayHere ? 6 : terrain;
  if (f.y <= floorY + 9) {
    const sink = -climb;
    const headingErr = Math.abs(((f.heading * 180 / Math.PI) % 360 + 360) % 360);
    const aligned = headingErr < 22 || headingErr > 338;
    if (runwayHere && aligned && f.speed < 96 && sink < 26) {
      return land(f, events, sink);
    }
    if (runwayHere && !aligned) return crash(f, events, 'Touched down across the runway and cartwheeled.');
    if (runwayHere) return crash(f, events, f.speed >= 96
      ? 'Too fast — ran out of runway into the palms.'
      : 'Slammed onto the runway. Flare earlier, sink slower.');
    if (terrain > 8) return crash(f, events, 'Flew into the island hillside.');
    return crash(f, events, 'Ditched in the sunset sea.');
  }
  return events;
}

function crash(f, events, reason) {
  f.state = 'crashed'; f.crashReason = reason; f.shake = 1;
  events.push({ type: 'crash', reason });
  return events;
}

function land(f, events, sink) {
  f.state = 'landed'; f.phase = 'done'; f.y = 8;
  // Grade rewards a slow, gentle, centred arrival with rings complete.
  const centre = Math.abs(f.x - WORLD.runway.x);
  let points = 2000 - sink * 45 - Math.max(0, f.speed - 52) * 22 - centre * 9;
  if (f.phase === 'done' && f.ringsDone === WORLD.rings.length) points += 1000;
  points = Math.max(250, Math.round(points));
  f.landingGrade = points >= 2400 ? 'S' : points >= 1800 ? 'A'
    : points >= 1200 ? 'B' : 'C';
  f.score += points;
  events.push({ type: 'landed', grade: f.landingGrade, gained: points });
  return events;
}

export function headingDegrees(f) {
  return ((f.heading * 180 / Math.PI) % 360 + 360) % 360;
}

export function targetInfo(f) {
  // What the HUD arrow points at: next ring, else the runway threshold.
  if (f.phase === 'rings' && f.ringIndex < WORLD.rings.length) {
    const r = WORLD.rings[f.ringIndex];
    return { x: r.x, z: r.z, y: r.y, label: `RING ${f.ringIndex + 1}` };
  }
  return { x: WORLD.runway.x, z: WORLD.runway.z - WORLD.runway.length / 2,
           y: 40, label: 'RUNWAY' };
}
