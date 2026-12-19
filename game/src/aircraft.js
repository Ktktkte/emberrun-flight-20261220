// The Ember Run courier plane, drawn large in chase view: tapered fuselage,
// sunset-lit wings with blinking tip lights, glass canopy over a lit
// instrument coaming, blurred prop disc and boost exhaust flames.

export function drawAircraft(ctx, f, W, H, t) {
  const s = H / 720;
  const cx = W / 2;
  const cy = H * 0.70 - f.pitch * H * 0.10 + Math.sin(t * 2.1) * 3 * s;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(f.bank * 0.92);
  ctx.scale(s, s);

  // Soft shadow blob is skipped (high altitude); instead a warm rim glow.
  const glow = ctx.createRadialGradient(0, 0, 30, 0, 0, 300);
  glow.addColorStop(0, 'rgba(255,170,90,0.20)');
  glow.addColorStop(1, 'rgba(255,170,90,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, 300, 0, Math.PI * 2); ctx.fill();

  drawWing(ctx, -1, t);
  drawWing(ctx, 1, t);
  drawTail(ctx);
  drawFuselage(ctx, f, t);
  drawCanopyAndPanel(ctx, f, t);
  drawProp(ctx, f, t);
  if (f.boost) drawBoostFlames(ctx, t);
  ctx.restore();
}

function wingPath(ctx, side) {
  ctx.beginPath();
  ctx.moveTo(side * 34, -16);          // root leading edge
  ctx.lineTo(side * 238, 26);          // tip leading edge (swept back)
  ctx.quadraticCurveTo(side * 252, 38, side * 240, 52);
  ctx.lineTo(side * 40, 58);           // root trailing edge
  ctx.closePath();
}

function drawWing(ctx, side, t) {
  wingPath(ctx, side);
  const g = ctx.createLinearGradient(side * 30, -20, side * 250, 60);
  g.addColorStop(0, '#f6e7d8'); g.addColorStop(0.45, '#e86a4e');
  g.addColorStop(1, '#b83a4e');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(70,20,40,0.55)'; ctx.lineWidth = 2.5; ctx.stroke();
  // Sunset stripe + aileron hinge line + roundel.
  ctx.save(); wingPath(ctx, side); ctx.clip();
  ctx.fillStyle = 'rgba(255,214,110,0.85)';
  ctx.fillRect(side > 0 ? 150 : -196, -10, 46, 90);
  ctx.strokeStyle = 'rgba(70,20,40,0.4)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(side * 60, 46); ctx.lineTo(side * 232, 44); ctx.stroke();
  ctx.beginPath(); ctx.arc(side * 105, 16, 21, 0, Math.PI * 2);
  ctx.fillStyle = '#fff3c4'; ctx.fill();
  ctx.beginPath(); ctx.arc(side * 105, 16, 13, 0, Math.PI * 2);
  ctx.fillStyle = '#f2703f'; ctx.fill();
  ctx.beginPath(); ctx.arc(side * 105, 16, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#5b1e63'; ctx.fill();
  ctx.restore();
  // Wingtip navigation light: red left, green right, strobing.
  const blink = (t * 1.4) % 1 < 0.12 ? 1 : 0.35;
  const col = side < 0 ? '255,70,70' : '80,255,150';
  const lg = ctx.createRadialGradient(side * 244, 40, 1, side * 244, 40, 30);
  lg.addColorStop(0, `rgba(${col},${blink})`);
  lg.addColorStop(1, `rgba(${col},0)`);
  ctx.fillStyle = lg;
  ctx.beginPath(); ctx.arc(side * 244, 40, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = `rgb(${col})`;
  ctx.beginPath(); ctx.arc(side * 244, 40, 4.5, 0, Math.PI * 2); ctx.fill();
}

function drawTail(ctx) {
  // Horizontal stabiliser, close to camera at the bottom of the frame.
  ctx.beginPath();
  ctx.moveTo(-118, 128); ctx.lineTo(-16, 104); ctx.lineTo(16, 104);
  ctx.lineTo(118, 128); ctx.lineTo(104, 146); ctx.lineTo(-104, 146);
  ctx.closePath();
  const g = ctx.createLinearGradient(-118, 100, 118, 150);
  g.addColorStop(0, '#b83a4e'); g.addColorStop(0.5, '#f6e7d8'); g.addColorStop(1, '#b83a4e');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(70,20,40,0.55)'; ctx.lineWidth = 2.5; ctx.stroke();
  // Vertical fin with the ember sun emblem.
  ctx.beginPath();
  ctx.moveTo(-7, 132); ctx.quadraticCurveTo(-4, 62, 4, 44);
  ctx.quadraticCurveTo(14, 62, 10, 132); ctx.closePath();
  ctx.fillStyle = '#8e2a4e'; ctx.fill();
  ctx.strokeStyle = 'rgba(70,20,40,0.6)'; ctx.stroke();
  ctx.fillStyle = '#ffd76e';
  ctx.beginPath(); ctx.arc(2, 92, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff6e4a';
  ctx.beginPath(); ctx.arc(2, 92, 5, 0, Math.PI * 2); ctx.fill();
}

function drawFuselage(ctx, f, t) {
  ctx.beginPath();
  ctx.moveTo(0, -148);                                   // nose
  ctx.bezierCurveTo(30, -138, 44, -84, 46, -20);
  ctx.bezierCurveTo(47, 44, 34, 108, 15, 140);
  ctx.lineTo(-15, 140);
  ctx.bezierCurveTo(-34, 108, -47, 44, -46, -20);
  ctx.bezierCurveTo(-44, -84, -30, -138, 0, -148);
  ctx.closePath();
  const g = ctx.createLinearGradient(-48, 0, 48, 0);
  g.addColorStop(0, '#c94f43'); g.addColorStop(0.32, '#f6e7d8');
  g.addColorStop(0.55, '#fff7ea'); g.addColorStop(0.8, '#e8a37c');
  g.addColorStop(1, '#a83a4e');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(70,20,40,0.6)'; ctx.lineWidth = 2.5; ctx.stroke();
  // Courier cheatline down the spine.
  ctx.strokeStyle = 'rgba(242,112,63,0.9)'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(0, -140); ctx.quadraticCurveTo(3, -20, 0, 128); ctx.stroke();
  // Exhaust stubs with heat shimmer puffs scaled by throttle.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#4a3348';
    ctx.beginPath(); ctx.ellipse(side * 40, -72, 7, 13, side * 0.4, 0, Math.PI * 2); ctx.fill();
    if (f.throttle > 0.25) {
      ctx.fillStyle = `rgba(255,220,190,${0.10 + f.throttle * 0.12})`;
      const puffR = 10 + f.throttle * 16 + Math.sin(t * 17 + side) * 3;
      ctx.beginPath(); ctx.arc(side * 52, -48, puffR, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawCanopyAndPanel(ctx, f, t) {
  // Instrument coaming visible through the glass: lit dials, amber + cyan.
  ctx.beginPath();
  ctx.moveTo(-30, -34);
  ctx.bezierCurveTo(-32, -86, -16, -112, 0, -114);
  ctx.bezierCurveTo(16, -112, 32, -86, 30, -34);
  ctx.bezierCurveTo(16, -20, -16, -20, -30, -34);
  ctx.closePath();
  const glass = ctx.createLinearGradient(-30, -114, 30, -20);
  glass.addColorStop(0, 'rgba(150,220,255,0.92)');
  glass.addColorStop(0.45, 'rgba(70,120,190,0.88)');
  glass.addColorStop(1, 'rgba(30,40,90,0.94)');
  ctx.fillStyle = glass; ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,210,0.8)'; ctx.lineWidth = 2.5; ctx.stroke();
  // Dials.
  const dials = [[-17, -52], [0, -58], [17, -52], [-9, -36], [9, -36]];
  dials.forEach(([dx, dy], i) => {
    ctx.beginPath(); ctx.arc(dx, dy, 7.5, 0, Math.PI * 2);
    ctx.fillStyle = '#14102e'; ctx.fill();
    ctx.strokeStyle = i % 2 ? '#7df0ff' : '#ffc46e'; ctx.lineWidth = 1.8; ctx.stroke();
    const a = -2.2 + ((f.speed / 175) * 4.4 + i * 0.7) % 4.4;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(dx, dy);
    ctx.lineTo(dx + Math.cos(a) * 5.5, dy + Math.sin(a) * 5.5); ctx.stroke();
  });
  // Pilot helmet silhouette + sunset reflection streak.
  ctx.fillStyle = 'rgba(20,14,40,0.85)';
  ctx.beginPath(); ctx.arc(0, -84, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f6e7d8';
  ctx.beginPath(); ctx.arc(0, -88, 13, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,150,0.75)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-20, -104); ctx.quadraticCurveTo(-6, -66, -14, -34); ctx.stroke();
  // Warning lamp when the sortie is in trouble.
  if (f.warning || f.inStorm) {
    const on = (t * 3) % 1 < 0.55;
    ctx.fillStyle = on ? '#ff4040' : '#7a1620';
    ctx.beginPath(); ctx.arc(0, -126, 5, 0, Math.PI * 2); ctx.fill();
  }
}

function drawProp(ctx, f, t) {
  // Blurred prop disc at the nose, faster + more transparent with throttle.
  const spin = 0.25 + f.throttle * 0.75;
  ctx.save();
  ctx.translate(0, -150);
  ctx.beginPath(); ctx.ellipse(0, 0, 96, 21, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(30,22,44,${0.16 + spin * 0.13})`; ctx.fill();
  ctx.strokeStyle = `rgba(255,230,200,${0.25 + spin * 0.3})`; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(0, 0, 96, 21, 0, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const a = t * (14 + spin * 30) + i * Math.PI * 2 / 3;
    ctx.strokeStyle = `rgba(40,28,52,${0.35 + spin * 0.3})`;
    ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 92, Math.sin(a) * 19); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,214,110,0.9)'; ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 80, Math.sin(a) * 16.5);
    ctx.lineTo(Math.cos(a) * 92, Math.sin(a) * 19); ctx.stroke();
  }
  ctx.fillStyle = '#ffd76e';
  ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8e2a4e'; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
}

function drawBoostFlames(ctx, t) {
  for (const side of [-1, 1]) {
    const len = 70 + Math.sin(t * 31 + side * 2) * 22;
    const g = ctx.createLinearGradient(side * 40, -40, side * 46, -40 + len);
    g.addColorStop(0, 'rgba(160,240,255,0.95)');
    g.addColorStop(0.4, 'rgba(255,180,80,0.9)');
    g.addColorStop(1, 'rgba(255,90,60,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(side * 32, -44); ctx.lineTo(side * 50, -44);
    ctx.lineTo(side * 42, -44 + len); ctx.closePath(); ctx.fill();
  }
}
