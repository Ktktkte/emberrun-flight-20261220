// Lit instrument HUD for Ember Run: big speed / altitude / heading readouts,
// compass strip, score + rings + time, throttle / fuel / hull bars, target
// arrow with distance, minimap, warnings and floating score popups.
import { WORLD } from './world.js';
import { headingDegrees, targetInfo } from './flight.js';

const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';

function panel(ctx, x, y, w, h, r = 14) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = 'rgba(24,12,44,0.66)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,110,0.75)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function label(ctx, text, x, y, size = 14, colour = '#ffc46e', align = 'left') {
  ctx.font = `700 ${size}px ${FONT}`;
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

function bigNumber(ctx, text, x, y, size = 46, align = 'left') {
  ctx.font = `800 ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillText(text, x + 2, y + 3);
  ctx.fillStyle = '#fff7ea';
  ctx.fillText(text, x, y);
}

function bar(ctx, x, y, w, frac, colour, dangerAt = 0.22) {
  ctx.beginPath(); ctx.roundRect(x, y, w, 13, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fill();
  const fw = Math.max(0, Math.min(1, frac)) * w;
  if (fw > 2) {
    ctx.beginPath(); ctx.roundRect(x, y, fw, 13, 6);
    ctx.fillStyle = frac <= dangerAt ? '#ff5050' : colour; ctx.fill();
  }
}

export function drawHud(ctx, f, W, H, t, popups) {
  const kt = Math.round(f.speed * 1.94);
  const ft = Math.max(0, Math.round(f.y * 3.28));
  const hdg = Math.round(headingDegrees(f)) % 360;

  // --- top-left: speed -----------------------------------------------------
  panel(ctx, 18, 16, 196, 108);
  label(ctx, 'SPEED', 36, 44);
  bigNumber(ctx, String(kt), 34, 96, 52);
  label(ctx, 'kt', 150, 96, 20, '#ffd9ae');
  if (f.stall) label(ctx, 'STALL!', 36, 118, 16, '#ff6060');

  // --- top-right: altitude -------------------------------------------------
  panel(ctx, W - 214, 16, 196, 108);
  label(ctx, 'ALTITUDE', W - 196, 44);
  bigNumber(ctx, ft.toLocaleString('en-US'), W - 196, 96, 44);
  label(ctx, 'ft', W - 52, 96, 20, '#ffd9ae');

  // --- top-centre: compass strip + heading --------------------------------
  drawCompass(ctx, W, hdg);

  // --- left column: score / rings / time ----------------------------------
  panel(ctx, 18, 140, 196, 150);
  label(ctx, 'SCORE', 36, 168);
  bigNumber(ctx, f.score.toLocaleString('en-US'), 34, 208, 36);
  label(ctx, `RINGS  ${f.ringsDone} / ${WORLD.rings.length}`, 36, 238, 19, '#ffe3c2');
  // Ring pips.
  for (let i = 0; i < WORLD.rings.length; i++) {
    ctx.beginPath(); ctx.arc(42 + i * 14.5, 254, 5, 0, Math.PI * 2);
    ctx.fillStyle = i < f.ringsDone ? '#6effaa'
      : i === f.ringIndex ? '#ffc46e' : 'rgba(255,255,255,0.30)';
    ctx.fill();
  }
  const mm = String(Math.floor(f.time / 60)).padStart(2, '0');
  const ss = String(Math.floor(f.time % 60)).padStart(2, '0');
  label(ctx, `TIME  ${mm}:${ss}`, 36, 282, 17, '#ffd9ae');

  // --- right column: throttle / fuel / hull -------------------------------
  panel(ctx, W - 214, 140, 196, 150);
  label(ctx, 'THROTTLE', W - 196, 168);
  bar(ctx, W - 196, 176, 160, f.throttle, '#ffb347', -1);
  label(ctx, 'FUEL', W - 196, 216);
  bar(ctx, W - 196, 224, 160, f.fuel / 100, '#6effaa');
  label(ctx, 'HULL', W - 196, 256);
  bar(ctx, W - 196, 264 - 6, 160, f.hull / 100, '#7df0ff');

  drawTargetArrow(ctx, f, W, H, t);
  drawMinimap(ctx, f, W, H);
  drawObjective(ctx, f, W, H);
  drawControlsHint(ctx, W, H);
  drawPopups(ctx, popups, W, H);

  // --- warning banner ------------------------------------------------------
  if (f.warning && f.state === 'flying' && (t * 2) % 1 < 0.78) {
    const wdt = 560;
    ctx.beginPath(); ctx.roundRect(W / 2 - wdt / 2, 96, wdt, 42, 12);
    ctx.fillStyle = 'rgba(150,18,30,0.82)'; ctx.fill();
    ctx.strokeStyle = '#ffd76e'; ctx.lineWidth = 2; ctx.stroke();
    label(ctx, '⚠ ' + f.warning, W / 2, 124, 21, '#fff3c4', 'center');
  }
  // Damage / storm vignette.
  if (f.inStorm || f.shake > 0.25) {
    const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.34, W / 2, H / 2, H * 0.78);
    v.addColorStop(0, 'rgba(180,20,40,0)');
    v.addColorStop(1, `rgba(180,20,40,${0.30 + f.shake * 0.3})`);
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  }
}

function drawCompass(ctx, W, hdg) {
  const wdt = 430, x = W / 2 - wdt / 2, y = 16;
  panel(ctx, x, y, wdt, 66);
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 58, y + 6, wdt - 142, 54, 10); ctx.clip();
  for (let deg = Math.floor((hdg - 78) / 5) * 5; deg <= hdg + 78; deg += 5) {
    const d = deg - hdg;
    const norm = ((deg % 360) + 360) % 360;
    const px = W / 2 + d * 2.2;
    const major = norm % 45 === 0;
    ctx.strokeStyle = major ? '#ffc46e' : 'rgba(255,255,255,0.5)';
    ctx.lineWidth = major ? 2.5 : 1.4;
    ctx.beginPath(); ctx.moveTo(px, y + 44); ctx.lineTo(px, y + (major ? 30 : 37)); ctx.stroke();
    if (Math.abs(d) > 52) continue;
    if (major) label(ctx, names[norm], px, y + 26, 19, '#fff3c4', 'center');
    else if (norm % 30 === 0) label(ctx, String(norm / 10).padStart(2, '0'), px, y + 26, 12, '#ffd9ae', 'center');
  }
  ctx.restore();
  // Centre caret + numeric heading.
  ctx.fillStyle = '#ff6e4a';
  ctx.beginPath(); ctx.moveTo(W / 2 - 9, y + 52); ctx.lineTo(W / 2 + 9, y + 52);
  ctx.lineTo(W / 2, y + 64); ctx.closePath(); ctx.fill();
  bigNumber(ctx, `${String(hdg).padStart(3, '0')}°`, W / 2 + wdt / 2 - 14, y + 44, 30, 'right');
  label(ctx, 'HDG', x + 16, y + 44, 15, '#ffc46e');
}

function drawTargetArrow(ctx, f, W, H, t) {
  if (f.state !== 'flying') return;
  const target = targetInfo(f);
  const bearing = Math.atan2(target.x - f.x, target.z - f.z);
  let rel = bearing - f.heading;
  rel = Math.atan2(Math.sin(rel), Math.cos(rel));
  const dist = Math.round(Math.hypot(target.x - f.x, target.z - f.z));
  const cx = W / 2, cy = H * 0.30;
  // Arrow on a ring around the reticle, pointing toward the target bearing.
  const ax = cx + Math.sin(rel) * 118, ay = cy - Math.cos(rel) * 74;
  ctx.save();
  ctx.translate(ax, ay); ctx.rotate(rel);
  ctx.fillStyle = '#ffc46e';
  ctx.strokeStyle = 'rgba(70,20,40,0.7)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(13, 12); ctx.lineTo(0, 4);
  ctx.lineTo(-13, 12); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  // Centre reticle.
  ctx.strokeStyle = 'rgba(255,243,196,0.85)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(cx, cy, 17, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 30, cy); ctx.lineTo(cx - 20, cy);
  ctx.moveTo(cx + 20, cy); ctx.lineTo(cx + 30, cy);
  ctx.moveTo(cx, cy - 30); ctx.lineTo(cx, cy - 20);
  ctx.moveTo(cx, cy + 20); ctx.lineTo(cx, cy + 30);
  ctx.stroke();
  const pulse = 0.85 + 0.15 * Math.sin(t * 5);
  ctx.globalAlpha = pulse;
  label(ctx, `${target.label} · ${dist} m`, cx, cy + 52, 21, '#fff3c4', 'center');
  ctx.globalAlpha = 1;
}

function drawMinimap(ctx, f, W, H) {
  const size = 168, x = W - size - 18, y = H - size - 18;
  panel(ctx, x, y, size, size, 16);
  const mapX = (wx) => x + size / 2 + wx * 0.0175;
  const mapY = (wz) => y + size - 14 - wz * 0.0155;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 4, y + 4, size - 8, size - 8, 13); ctx.clip();
  ctx.fillStyle = 'rgba(38,52,110,0.85)';
  ctx.fillRect(x, y, size, size);
  for (const isl of WORLD.islands) {
    ctx.beginPath();
    ctx.arc(mapX(isl.x), mapY(isl.z), Math.max(3, isl.r * 0.016), 0, Math.PI * 2);
    ctx.fillStyle = '#3f9d5e'; ctx.fill();
    ctx.strokeStyle = '#e8b478'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  // Runway tick.
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(mapX(WORLD.runway.x), mapY(WORLD.runway.z - WORLD.runway.length / 2));
  ctx.lineTo(mapX(WORLD.runway.x), mapY(WORLD.runway.z + WORLD.runway.length / 2));
  ctx.stroke();
  // Storms as purple smudges.
  for (const s of WORLD.storms.slice(0, f.mission.stormCount)) {
    ctx.beginPath(); ctx.arc(mapX(s.x), mapY(s.z), s.r * 0.016, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(150,90,200,0.55)'; ctx.fill();
  }
  // Rings: passed green, target gold, upcoming pale.
  WORLD.rings.forEach((ring, i) => {
    ctx.beginPath(); ctx.arc(mapX(ring.x), mapY(ring.z), i === f.ringIndex ? 5 : 3.4, 0, Math.PI * 2);
    ctx.fillStyle = i < f.ringsDone ? '#6effaa' : i === f.ringIndex ? '#ffc46e' : 'rgba(255,255,255,0.75)';
    ctx.fill();
  });
  // Aircraft wedge.
  ctx.save();
  ctx.translate(mapX(f.x), mapY(f.z)); ctx.rotate(f.heading);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ff6e4a'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3);
  ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
  label(ctx, 'CHART', x + 12, y + 22, 13, '#ffc46e');
}

function drawObjective(ctx, f, W, H) {
  const text = f.phase === 'landing'
    ? 'ALL RINGS DONE — LAND ON HOMEFIELD RUNWAY'
    : `FLY THROUGH RING ${f.ringIndex + 1} OF ${WORLD.rings.length}` +
      (f.combo > 1 ? `   ·   COMBO ×${f.combo}` : '');
  ctx.font = `800 20px ${FONT}`;
  const wdt = ctx.measureText(text).width + 44;
  panel(ctx, W / 2 - wdt / 2, H - 56, wdt, 40, 20);
  label(ctx, text, W / 2, H - 29, 20, '#fff3c4', 'center');
}

function drawControlsHint(ctx, W, H) {
  panel(ctx, 18, H - 98, 330, 80);
  label(ctx, 'A/D bank · W/S pitch · mouse steers', 34, H - 68, 16, '#ffe3c2');
  label(ctx, 'Shift/Ctrl throttle · Space boost', 34, H - 46, 16, '#ffe3c2');
  label(ctx, 'P pause · R restart · M mute', 34, H - 24, 16, '#ffd9ae');
}

function drawPopups(ctx, popups, W, H) {
  for (const p of popups) {
    const age = p.age;
    ctx.globalAlpha = Math.max(0, 1 - age / 1.6);
    bigNumber(ctx, p.text, W / 2, H * 0.42 - age * 56, 40, 'center');
    ctx.globalAlpha = 1;
  }
}
