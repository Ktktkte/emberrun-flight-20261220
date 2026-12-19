// Sunset scenery renderer for Ember Run: a hand-rolled perspective projector
// paints sky, sun, clouds, glittering sea, islands, rings, storm cells and
// the home runway in painter's order, rolled with the aircraft's bank.
import { WORLD, seeded, islandHeightAt } from './world.js';

export function makeProjector(f, W, H) {
  const focal = H * 0.92;
  const horizonY = H * 0.47 + f.pitch * H * 0.62;
  const fx = Math.sin(f.heading), fz = Math.cos(f.heading);
  return {
    focal, horizonY,
    project(x, z, y = 0) {
      const dx = x - f.x, dz = z - f.z;
      const fwd = dx * fx + dz * fz;
      const right = dx * fz - dz * fx;
      const d = Math.max(fwd, 24);
      const scale = focal / d;
      return { x: W / 2 + right * scale, y: horizonY - (y - f.y) * scale,
               fwd, scale, dist: Math.hypot(dx, dz) };
    },
  };
}

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Fixed decorative clouds scattered over the course, lit pink from below.
const CLOUDS = (() => {
  const rnd = seeded(77); const list = [];
  for (let i = 0; i < 64; i++) {
    list.push({ x: -4600 + rnd() * 9200, z: rnd() * 11500,
                y: 780 + rnd() * 380, r: 190 + rnd() * 260, seed: i + 3 });
  }
  return list;
})();

export function drawWorld(ctx, f, W, H, t) {
  const cam = makeProjector(f, W, H);
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(-f.bank * 0.82);
  ctx.translate(-W / 2, -H / 2);
  const pad = Math.max(W, H) * 0.45;
  drawSky(ctx, f, cam, W, H, pad, t);
  drawSea(ctx, f, cam, W, H, pad, t);
  drawIslandsAndRunway(ctx, f, cam, t);
  drawClouds(ctx, f, cam);
  drawStorms(ctx, f, cam, t);
  drawStarsAndRings(ctx, f, cam, t);
  ctx.restore();
  return cam;
}

function drawSky(ctx, f, cam, W, H, pad, t) {
  const hy = cam.horizonY;
  const sky = ctx.createLinearGradient(0, hy - H * 0.85, 0, hy + 4);
  sky.addColorStop(0, '#241047'); sky.addColorStop(0.34, '#5b1e63');
  sky.addColorStop(0.58, '#b83a6b'); sky.addColorStop(0.8, '#f2703f');
  sky.addColorStop(1, '#ffc46e');
  ctx.fillStyle = sky;
  ctx.fillRect(-pad, -pad, W + pad * 2, hy + pad + 4);

  // Early stars up high, drifting with heading parallax.
  const rnd = seeded(9);
  ctx.fillStyle = 'rgba(255,240,210,0.85)';
  for (let i = 0; i < 130; i++) {
    const sx = ((rnd() * 1.6 - f.heading * 0.14) % 1.6 + 1.6) % 1.6;
    const sy = rnd() * 0.34;
    const tw = 0.5 + 0.5 * Math.sin(t * 2 + i * 1.7);
    ctx.globalAlpha = 0.25 + 0.65 * tw * (1 - sy * 2.2);
    ctx.fillRect(-pad + sx * (W + pad * 2) * 0.72, sy * H - 30, 2.2, 2.2);
  }
  ctx.globalAlpha = 1;

  // The sun: fixed bearing to the north-west, huge and low.
  const rel = wrapAngle(-0.62 - f.heading);
  const sunX = W / 2 + Math.tan(rel) * cam.focal;
  const sunY = hy - H * 0.10 + f.pitch * H * 0.62;
  if (Math.abs(rel) < 1.25 && sunX > -110 && sunX < W + 110) {
    const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, H * 0.62);
    glow.addColorStop(0, 'rgba(255,214,130,0.95)');
    glow.addColorStop(0.25, 'rgba(255,150,70,0.55)');
    glow.addColorStop(1, 'rgba(255,110,80,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - H * 0.65, sunY - H * 0.65, H * 1.3, H * 1.3);
    const disc = ctx.createLinearGradient(0, sunY - 86, 0, sunY + 86);
    disc.addColorStop(0, '#fff3c4'); disc.addColorStop(0.55, '#ffb347');
    disc.addColorStop(1, '#ff6e4a');
    ctx.fillStyle = disc;
    ctx.beginPath(); ctx.arc(sunX, sunY, 84, 0, Math.PI * 2); ctx.fill();
    // Thin cloud bands slicing the disc, classic sunset poster style.
    ctx.save();
    ctx.beginPath(); ctx.arc(sunX, sunY, 84, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = 'rgba(91,30,99,0.55)';
    for (const [dy, hgt] of [[26, 7], [48, 10], [72, 13]]) {
      ctx.fillRect(sunX - 92, sunY + dy, 184, hgt);
    }
    ctx.restore();
  }
  f._sunScreenX = sunX;
}

function drawSea(ctx, f, cam, W, H, pad, t) {
  const hy = cam.horizonY;
  const sea = ctx.createLinearGradient(0, hy, 0, H + pad);
  sea.addColorStop(0, '#e8845a'); sea.addColorStop(0.12, '#9c4a72');
  sea.addColorStop(0.4, '#3d3a78'); sea.addColorStop(1, '#191c4a');
  ctx.fillStyle = sea;
  ctx.fillRect(-pad, hy, W + pad * 2, H - hy + pad);

  // Projected wave grid: lines of constant z and x around the aircraft.
  ctx.lineWidth = 1.4;
  const step = 420;
  const x0 = Math.floor((f.x - 5200) / step) * step;
  const z0 = Math.floor((f.z - 600) / step) * step;
  for (let i = 0; i < 26; i++) {
    const z = z0 + i * step;
    const a = cam.project(f.x - 5200, z), b = cam.project(f.x + 5200, z);
    if (a.fwd < 60) continue;
    ctx.strokeStyle = `rgba(255,190,140,${Math.max(0, 0.30 - i * 0.012)})`;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  for (let i = 0; i < 25; i++) {
    const x = x0 + i * step;
    const a = cam.project(x, f.z + 240), b = cam.project(x, f.z + 9800);
    ctx.strokeStyle = 'rgba(150,170,255,0.13)';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }

  // Sun glitter path: shimmering dashes under the sun's screen position.
  const sunX = f._sunScreenX ?? W / 2;
  const rnd = seeded(31);
  for (let i = 0; i < 240; i++) {
    const v = rnd();
    const y = hy + 6 + v * v * (H - hy);
    const spread = 26 + v * 330;
    const x = sunX + (rnd() - 0.5) * 2 * spread;
    const wdt = 4 + v * 26 * (0.6 + 0.4 * Math.sin(t * 3 + i));
    ctx.fillStyle = `rgba(255,${185 + Math.floor(rnd() * 50)},110,${0.10 + v * 0.38})`;
    ctx.fillRect(x - wdt / 2, y, wdt, 2 + v * 3);
  }
}

function islandPolygon(ctx, cam, isl, radiusScale, y) {
  ctx.beginPath();
  for (let i = 0; i <= 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    const wobble = 1 + 0.13 * Math.sin(a * 3 + isl.x * 0.01) + 0.07 * Math.sin(a * 5 + isl.z * 0.01);
    const p = cam.project(isl.x + Math.cos(a) * isl.r * radiusScale * wobble,
                          isl.z + Math.sin(a) * isl.r * radiusScale * wobble, y);
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
}

function drawIslandsAndRunway(ctx, f, cam, t) {
  const sorted = [...WORLD.islands]
    .map((isl) => ({ isl, d: Math.hypot(isl.x - f.x, isl.z - f.z) }))
    .sort((a, b) => b.d - a.d);
  for (const { isl, d } of sorted) {
    if (d > 11500) continue;
    const centre = cam.project(isl.x, isl.z, 0);
    if (centre.fwd < -isl.r * 0.7) continue;
    // Foam ring, sand, then two green terraces up to the peak.
    islandPolygon(ctx, cam, isl, 1.10, 0);
    ctx.fillStyle = 'rgba(255,230,200,0.55)'; ctx.fill();
    islandPolygon(ctx, cam, isl, 1.0, 0);
    ctx.fillStyle = '#e8b478'; ctx.fill();
    islandPolygon(ctx, cam, isl, 0.84, isl.h * 0.34);
    ctx.fillStyle = '#3f7d4e'; ctx.fill();
    islandPolygon(ctx, cam, isl, 0.58, isl.h * 0.66);
    ctx.fillStyle = '#2e6640'; ctx.fill();
    const peak = cam.project(isl.x, isl.z, isl.h);
    const baseL = cam.project(isl.x - isl.r * 0.42, isl.z, isl.h * 0.5);
    const baseR = cam.project(isl.x + isl.r * 0.42, isl.z, isl.h * 0.5);
    ctx.fillStyle = '#26543a';
    ctx.beginPath(); ctx.moveTo(baseL.x, baseL.y); ctx.lineTo(peak.x, peak.y);
    ctx.lineTo(baseR.x, baseR.y); ctx.closePath(); ctx.fill();
    // Sunset rim light on the peak's west face.
    ctx.fillStyle = 'rgba(255,170,90,0.35)';
    ctx.beginPath(); ctx.moveTo(baseL.x, baseL.y); ctx.lineTo(peak.x, peak.y);
    ctx.lineTo((peak.x + baseR.x) / 2, (peak.y + baseR.y) / 2); ctx.closePath(); ctx.fill();

    // Palm / pine silhouettes.
    const rnd = seeded(Math.abs(isl.x) + Math.abs(isl.z));
    for (let i = 0; i < isl.trees; i++) {
      const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * isl.r * 0.72;
      const tx = isl.x + Math.cos(a) * rr, tz = isl.z + Math.sin(a) * rr;
      const p = cam.project(tx, tz, islandHeightAt(tx, tz));
      if (p.fwd < 80) continue;
      const s = Math.max(2, Math.min(19, 30 * p.scale));
      ctx.strokeStyle = '#173d28'; ctx.lineWidth = Math.max(1, s * 0.14);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - s); ctx.stroke();
      ctx.fillStyle = '#1e5c38';
      ctx.beginPath(); ctx.arc(p.x, p.y - s * 1.15, s * 0.55, 0, Math.PI * 2); ctx.fill();
    }
    if (isl.lighthouse) drawLighthouse(ctx, cam, isl, t);
    if (isl.name === 'Homefield') drawRunway(ctx, f, cam, t);
  }
}

function drawLighthouse(ctx, cam, isl, t) {
  const bx = isl.x + isl.r * 0.45, bz = isl.z + isl.r * 0.3;
  const base = cam.project(bx, bz, islandHeightAt(bx, bz));
  const top = cam.project(bx, bz, islandHeightAt(bx, bz) + 120);
  if (base.fwd < 60) return;
  const w = Math.max(3, 17 * base.scale);
  for (let i = 0; i < 5; i++) {
    const y0 = base.y + (top.y - base.y) * (i / 5);
    const y1 = base.y + (top.y - base.y) * ((i + 1) / 5);
    ctx.fillStyle = i % 2 ? '#f4ead8' : '#d64550';
    ctx.fillRect(base.x - w / 2, y1, w, y0 - y1 + 1);
  }
  const lamp = ctx.createRadialGradient(top.x, top.y - 4, 1, top.x, top.y - 4, w * 4.5);
  lamp.addColorStop(0, 'rgba(255,240,180,0.95)'); lamp.addColorStop(1, 'rgba(255,240,180,0)');
  ctx.fillStyle = lamp;
  ctx.beginPath(); ctx.arc(top.x, top.y - 4, w * 4.5, 0, Math.PI * 2); ctx.fill();
  // Rotating beam.
  const beamA = t * 0.7 + isl.x;
  ctx.fillStyle = 'rgba(255,240,180,0.16)';
  ctx.beginPath(); ctx.moveTo(top.x, top.y - 4);
  ctx.lineTo(top.x + Math.cos(beamA) * w * 26, top.y - 4 + Math.sin(beamA) * w * 6 - w * 3);
  ctx.lineTo(top.x + Math.cos(beamA) * w * 26, top.y - 4 + Math.sin(beamA) * w * 6 + w * 3);
  ctx.closePath(); ctx.fill();
}

function drawRunway(ctx, f, cam, t) {
  const rw = WORLD.runway;
  const corners = [
    [rw.x - rw.width / 2, rw.z - rw.length / 2], [rw.x + rw.width / 2, rw.z - rw.length / 2],
    [rw.x + rw.width / 2, rw.z + rw.length / 2], [rw.x - rw.width / 2, rw.z + rw.length / 2],
  ].map(([x, z]) => cam.project(x, z, 6));
  if (corners[0].fwd < 40 && corners[2].fwd < 40) return;
  ctx.beginPath();
  corners.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.closePath();
  ctx.fillStyle = '#3a3f4a'; ctx.fill();
  ctx.strokeStyle = '#f4ead8'; ctx.lineWidth = 2.5; ctx.stroke();
  // Threshold piano keys + centreline dashes.
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 6; i++) {
    const x = rw.x - rw.width / 2 + 10 + i * (rw.width - 20) / 5;
    const a = cam.project(x, rw.z - rw.length / 2 + 12, 7);
    const b = cam.project(x, rw.z - rw.length / 2 + 95, 7);
    ctx.lineWidth = Math.max(1.5, 7 * a.scale); ctx.strokeStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  for (let z = rw.z - rw.length / 2 + 170; z < rw.z + rw.length / 2 - 60; z += 130) {
    const a = cam.project(rw.x, z, 7), b = cam.project(rw.x, z + 65, 7);
    ctx.lineWidth = Math.max(1.5, 6 * a.scale);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  // Edge + approach lights, blinking in sequence toward the threshold.
  for (let i = 0; i <= 10; i++) {
    const z = rw.z - rw.length / 2 + i * rw.length / 10;
    for (const side of [-1, 1]) {
      const p = cam.project(rw.x + side * (rw.width / 2 + 7), z, 9);
      if (p.fwd < 40) continue;
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.6, 5 * p.scale), 0, Math.PI * 2); ctx.fill();
    }
  }
  for (let i = 1; i <= 6; i++) {
    const p = cam.project(rw.x, rw.z - rw.length / 2 - i * 95, 8);
    if (p.fwd < 40) continue;
    const on = Math.floor(t * 2.4 - i) % 6 === 0;
    ctx.fillStyle = on ? '#ffffff' : 'rgba(255,220,150,0.65)';
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2, 7 * p.scale), 0, Math.PI * 2); ctx.fill();
  }
}

function drawStarsAndRings(ctx, f, cam, t) {
  // Ember stars first (small), then rings far-to-near.
  WORLD.stars.forEach((star, i) => {
    if (f.starsTaken[i]) return;
    const p = cam.project(star.x, star.z, star.y);
    if (p.fwd < 60 || p.fwd > 6500) return;
    const r = Math.max(4, 34 * p.scale) * (1 + 0.15 * Math.sin(t * 4 + i));
    ctx.fillStyle = '#ffd76e';
    ctx.strokeStyle = '#ff9a3d'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + k * Math.PI / 5;
      const rr = k % 2 ? r * 0.45 : r;
      const px = p.x + Math.cos(a) * rr, py = p.y + Math.sin(a) * rr;
      k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
  });

  const rings = WORLD.rings
    .map((ring, i) => ({ ring, i, d: Math.hypot(ring.x - f.x, ring.z - f.z) }))
    .sort((a, b) => b.d - a.d);
  for (const { ring, i } of rings) {
    const p = cam.project(ring.x, ring.z, ring.y);
    if (p.fwd < 45 || p.fwd > 9000) continue;
    if (i < f.ringIndex && (p.fwd < 750 || f.phase === 'landing')) continue;
    const r = Math.max(5, WORLD.ringRadius * p.scale);
    const isTarget = i === f.ringIndex && f.phase === 'rings';
    const passed = i < f.ringIndex;
    if (isTarget) {
      const pulse = 1 + 0.06 * Math.sin(t * 5);
      const glow = ctx.createRadialGradient(p.x, p.y, r * 0.6, p.x, p.y, r * 1.7);
      glow.addColorStop(0, 'rgba(255,190,80,0)');
      glow.addColorStop(0.75, 'rgba(255,190,80,0.35)');
      glow.addColorStop(1, 'rgba(255,190,80,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.7 * pulse, 0, Math.PI * 2); ctx.fill();
      // Light pillars so the target reads from any angle.
      ctx.fillStyle = 'rgba(255,210,120,0.11)';
      ctx.fillRect(p.x - r * 0.025, p.y - r * 2.6, r * 0.05, r * 5.2);
    }
    ctx.lineWidth = Math.max(2.5, r * (isTarget ? 0.16 : 0.10));
    ctx.strokeStyle = passed ? 'rgba(110,255,170,0.75)'
      : isTarget ? '#ffc46e' : 'rgba(255,220,170,0.42)';
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = Math.max(1.2, r * 0.045);
    ctx.strokeStyle = passed ? 'rgba(220,255,235,0.8)'
      : isTarget ? '#fff3c4' : 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.93, 0, Math.PI * 2); ctx.stroke();
    if (r > 26) {
      ctx.fillStyle = isTarget ? '#fff3c4' : 'rgba(255,255,255,0.75)';
      ctx.font = `800 ${Math.min(34, r * 0.42)}px "Segoe UI", Arial, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), p.x, p.y - r - Math.min(20, r * 0.3));
    }
  }
}

function puff(ctx, x, y, r, top, bottom) {
  const rnd = seeded(Math.floor(x + y));
  for (let i = 0; i < 11; i++) {
    const px = x + (rnd() - 0.5) * r * 2.3;
    const py = y + (rnd() - 0.5) * r * 0.30;
    const pr = r * (0.20 + rnd() * 0.26);
    const g = ctx.createRadialGradient(px, py - pr * 0.3, pr * 0.1, px, py, pr);
    g.addColorStop(0, top); g.addColorStop(1, bottom);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
  }
}

function drawClouds(ctx, f, cam) {
  const list = CLOUDS
    .map((c) => ({ c, p: cam.project(c.x, c.z, c.y) }))
    .filter(({ p }) => p.fwd > 1100 && p.fwd < 11000)
    .sort((a, b) => b.p.fwd - a.p.fwd);
  for (const { c, p } of list) {
    const r = Math.min(132, c.r * p.scale);
    if (r < 7) continue;
    puff(ctx, p.x, p.y, r, 'rgba(255,205,190,0.27)', 'rgba(150,80,140,0.08)');
  }
}

function drawStorms(ctx, f, cam, t) {
  const storms = WORLD.storms.slice(0, f.mission.stormCount);
  const list = storms
    .map((s) => ({ s, p: cam.project(s.x, s.z, s.y + 190) }))
    .filter(({ p }) => p.fwd > 420 && p.fwd < 9500)
    .sort((a, b) => b.p.fwd - a.p.fwd);
  for (const { s, p } of list) {
    const r = Math.min(168, s.r * p.scale * 1.15);
    if (r < 10) continue;
    puff(ctx, p.x, p.y, r, 'rgba(88,78,120,0.44)', 'rgba(38,32,66,0.31)');
    // Rain shaft under the cell.
    ctx.fillStyle = 'rgba(120,140,200,0.10)';
    ctx.beginPath();
    ctx.moveTo(p.x - r * 0.7, p.y + r * 0.25);
    ctx.lineTo(p.x + r * 0.7, p.y + r * 0.25);
    ctx.lineTo(p.x + r * 0.85, p.y + r * 1.55);
    ctx.lineTo(p.x - r * 0.5, p.y + r * 1.55);
    ctx.closePath(); ctx.fill();
    // Occasional lightning fork, deterministic per cell + time slice.
    const slice = Math.floor(t * 2.2 + s.x);
    if (seeded(slice)() > 0.72) {
      ctx.strokeStyle = 'rgba(255,250,200,0.95)'; ctx.lineWidth = Math.max(1.6, r * 0.02);
      ctx.beginPath();
      let lx = p.x + (seeded(slice + 5)() - 0.5) * r;
      let ly = p.y + r * 0.3;
      ctx.moveTo(lx, ly);
      for (let k = 0; k < 5; k++) {
        lx += (seeded(slice + k * 3)() - 0.5) * r * 0.35;
        ly += r * 0.34;
        ctx.lineTo(lx, ly);
      }
      ctx.stroke();
    }
  }
}
