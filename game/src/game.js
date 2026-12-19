// Ember Run entry point: game loop, keyboard + mouse input, menu / pause /
// end state machine, score popups, and deterministic ?shot=1..4 poses used
// for the entry screenshots (real renders of this same code).
import { createFlight, stepFlight, targetInfo } from './flight.js';
import { drawWorld } from './scenery.js';
import { drawAircraft } from './aircraft.js';
import { drawHud } from './hud.js';
import { EmberAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const menuEl = document.getElementById('menu');
const endEl = document.getElementById('end');
const audio = new EmberAudio();

const params = new URLSearchParams(location.search);
const shot = Number(params.get('shot') || 0);
const demo = params.has('demo');

let missionKey = 'calm';
let flight = createFlight(missionKey);
let mode = 'menu'; // menu | flying | paused | ended
let popups = [];
let elapsed = 0;
let lastThunder = 0;
const keys = new Set();
let mouse = { x: 0, y: 0, active: false };

function resize() {
  if (shot) { canvas.width = 1280; canvas.height = 720; return; }
  canvas.width = Math.max(960, Math.min(1600, window.innerWidth));
  canvas.height = Math.max(540, Math.min(1000, window.innerHeight));
}
window.addEventListener('resize', resize);
resize();

// --- deterministic screenshot poses -----------------------------------------
function poseShot(n) {
  flight = createFlight(n === 3 ? 'storm' : n === 4 ? 'rush' : 'calm');
  const poses = {
    1: { x: -180, z: 2620, y: 365, heading: -0.21, bank: -0.18, pitch: 0.05,
         speed: 79, throttle: 0.72, fuel: 84, score: 1100, ringIndex: 2,
         ringsDone: 2, combo: 2, time: 74 },
    2: { x: 1330, z: 4030, y: 322, heading: 0.42, bank: 0.68, pitch: 0.02,
         speed: 91, throttle: 0.85, fuel: 71, score: 2850, ringIndex: 4,
         ringsDone: 4, combo: 3, time: 138 },
    3: { x: 800, z: 3640, y: 375, heading: 0.58, bank: -0.42, pitch: -0.04,
         speed: 84, throttle: 0.8, fuel: 63, hull: 68, score: 3400,
         ringIndex: 4, ringsDone: 4, combo: 0, time: 171,
         inStorm: true, shake: 0.5, warning: 'STORM CELL — HULL TAKING DAMAGE' },
    4: { x: 545, z: 7450, y: 320, heading: 0.11, bank: 0.10, pitch: -0.06,
         speed: 49, throttle: 0.34, fuel: 38, score: 9650, ringIndex: 12,
         ringsDone: 12, combo: 5, time: 402, phase: 'landing' },
  };
  Object.assign(flight, poses[n] || poses[1]);
  if (n === 2) popups = [{ text: '+700  RING!', age: 0.25 }];
  mode = 'flying';
  menuEl.hidden = true;
  endEl.hidden = true;
}

function startFlight() {
  flight = createFlight(missionKey);
  popups = [];
  mode = 'flying';
  menuEl.hidden = true;
  endEl.hidden = true;
  audio.ensure();
  audio.click();
}

function showEnd() {
  mode = 'ended';
  const f = flight;
  const title = document.getElementById('endTitle');
  const kicker = document.getElementById('endKicker');
  const stats = document.getElementById('endStats');
  const mm = String(Math.floor(f.time / 60)).padStart(2, '0');
  const ss = String(Math.floor(f.time % 60)).padStart(2, '0');
  if (f.state === 'landed') {
    kicker.textContent = 'DELIVERY COMPLETE';
    title.textContent = 'Touchdown!';
    stats.innerHTML =
      `<div class="grade">${f.landingGrade}</div>` +
      `Landing grade ${f.landingGrade} · Score <b>${f.score.toLocaleString('en-US')}</b><br>` +
      `Rings ${f.ringsDone}/12 · Stars ${f.starsGot}/6 · Best combo ×${f.bestCombo}<br>` +
      `Time ${mm}:${ss} · Fuel left ${Math.round(f.fuel)}% · Hull ${Math.round(f.hull)}%`;
  } else {
    kicker.textContent = 'SORTIE LOST';
    title.textContent = 'Crashed';
    stats.innerHTML =
      `${f.crashReason}<br>Score <b>${f.score.toLocaleString('en-US')}</b> · ` +
      `Rings ${f.ringsDone}/12 · Stars ${f.starsGot}/6<br>` +
      `Time ${mm}:${ss} — the sunset route is still waiting.`;
  }
  endEl.hidden = false;
}

// --- input -------------------------------------------------------------------
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
  keys.add(k);
  if (k === 'm') audio.toggleMute();
  if (k === 'p' && (mode === 'flying' || mode === 'paused')) {
    mode = mode === 'flying' ? 'paused' : 'flying';
  }
  if (k === 'r' && mode !== 'menu') startFlight();
  if ((k === 'enter' || k === ' ') && mode === 'menu') startFlight();
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener('mousemove', (e) => {
  mouse = {
    x: (e.clientX / window.innerWidth - 0.5) * 2,
    y: (e.clientY / window.innerHeight - 0.5) * 2,
    active: true,
  };
});
canvas.addEventListener('pointerdown', () => audio.ensure());

document.querySelectorAll('.mission').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.mission').forEach((b) => b.classList.remove('sel'));
    btn.classList.add('sel');
    missionKey = btn.dataset.mission;
    audio.ensure(); audio.click();
  });
});
document.getElementById('startBtn').addEventListener('click', startFlight);
document.getElementById('againBtn').addEventListener('click', startFlight);

function readInput() {
  let bank = 0, pitch = 0, throttleDelta = 0;
  if (keys.has('a') || keys.has('arrowleft')) bank -= 1;
  if (keys.has('d') || keys.has('arrowright')) bank += 1;
  if (keys.has('w') || keys.has('arrowup')) pitch += 1;
  if (keys.has('s') || keys.has('arrowdown')) pitch -= 1;
  if (keys.has('shift') || keys.has('+') || keys.has('=')) throttleDelta += 0.55;
  if (keys.has('control') || keys.has('-') || keys.has('_')) throttleDelta -= 0.55;
  if (bank === 0 && pitch === 0 && mouse.active && mode === 'flying') {
    if (Math.abs(mouse.x) > 0.14) bank = Math.max(-1, Math.min(1, mouse.x * 1.5));
    if (Math.abs(mouse.y) > 0.16) pitch = Math.max(-1, Math.min(1, -mouse.y * 1.3));
  }
  return { bank, pitch, throttleDelta, boost: keys.has(' ') };
}

function autopilotInput() {
  // Gentle demo pilot for the menu backdrop and ?demo=1.
  const target = targetInfo(flight);
  const bearing = Math.atan2(target.x - flight.x, target.z - flight.z);
  let rel = Math.atan2(Math.sin(bearing - flight.heading),
                       Math.cos(bearing - flight.heading));
  return {
    bank: Math.max(-0.8, Math.min(0.8, rel * 1.6)),
    pitch: Math.max(-0.7, Math.min(0.7, (target.y - flight.y) / 160)),
    throttleDelta: flight.speed < 78 ? 0.3 : flight.speed > 96 ? -0.3 : 0,
    boost: false,
  };
}

function handleEvents(events) {
  for (const ev of events) {
    if (ev.type === 'ring') {
      popups.push({ text: `+${ev.gained}  RING!`, age: 0 });
      audio.ring(ev.combo);
    } else if (ev.type === 'star') {
      popups.push({ text: `+${ev.gained}  EMBER STAR`, age: 0 });
      audio.star();
    } else if (ev.type === 'landing-phase') {
      popups.push({ text: 'ALL 12 RINGS — LAND HOME!', age: 0 });
      audio.landed('A');
    } else if (ev.type === 'crash') {
      audio.crash();
      setTimeout(showEnd, 900);
    } else if (ev.type === 'landed') {
      popups.push({ text: `LANDING ${ev.grade}  +${ev.gained}`, age: 0 });
      audio.landed(ev.grade);
      setTimeout(showEnd, 1100);
    }
  }
}

// --- main loop -----------------------------------------------------------------
if (shot >= 1 && shot <= 4) poseShot(shot);
else if (demo) { mode = 'flying'; menuEl.hidden = true; }

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const W = canvas.width, H = canvas.height;

  if (!shot) {
    elapsed += dt;
    if (mode === 'menu' || demo) {
      handleEvents(stepFlight(flight, autopilotInput(), dt));
      if (flight.state !== 'flying') flight = createFlight(missionKey);
    } else if (mode === 'flying') {
      handleEvents(stepFlight(flight, readInput(), dt));
    }
    for (const p of popups) p.age += dt;
    popups = popups.filter((p) => p.age < 1.7);
    if (flight.inStorm && elapsed - lastThunder > 2.6) {
      lastThunder = elapsed;
      audio.thunder();
    }
    audio.update(flight, mode === 'flying');
  }

  const t = shot ? 12.5 + shot * 3.7 : elapsed;
  ctx.save();
  if (flight.shake > 0.02 && !shot) {
    ctx.translate((Math.random() - 0.5) * flight.shake * 14,
                  (Math.random() - 0.5) * flight.shake * 11);
  }
  drawWorld(ctx, flight, W, H, t);
  drawAircraft(ctx, flight, W, H, t);
  ctx.restore();
  if (mode !== 'menu') drawHud(ctx, flight, W, H, t, popups);

  if (mode === 'paused') {
    ctx.fillStyle = 'rgba(20,8,38,0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.font = '800 58px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff3c4';
    ctx.fillText('PAUSED', W / 2, H / 2 - 8);
    ctx.font = '600 22px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#ffd9ae';
    ctx.fillText('P resume · R restart · M mute', W / 2, H / 2 + 36);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
