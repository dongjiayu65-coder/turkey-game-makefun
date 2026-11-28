// Render module: every pixel of the yard, drawn with canvas paths only —
// no images, no fonts, no assets. Layer order follows the design's
// readability rules: scenery, then the night dimmer over the scenery only,
// then hazard telegraphs (above ground clutter, below the actors), then
// the actors, then particles. Tom is always the most saturated thing on
// screen and wears a thin white halo so he can be found at a glance.

import { CFG, PALETTE, SKY_KEYS } from './config.js';
import { STR } from './strings.js';
import { clamp, lerp, mixHex, mulberry32, dist } from './utils.js';

// Stable decoration, generated once from a fixed seed: sparse dirt spots and
// grass tufts clustered at the edges, so most of the yard stays quiet.
const decorRng = mulberry32(20261128);
const DIRT_SPOTS = [];
for (let i = 0; i < 42; i++) {
  DIRT_SPOTS.push({
    x: 60 + decorRng() * 1160, y: 170 + decorRng() * 580,
    r: 12 + decorRng() * 30, a: 0.05 + decorRng() * 0.08,
  });
}
const GRASS_TUFTS = [];
for (let i = 0; i < 46; i++) {
  const edge = decorRng();
  let x; let y;
  if (edge < 0.3) { x = 30 + decorRng() * 1220; y = 128 + decorRng() * 26; }
  else if (edge < 0.6) { x = 30 + decorRng() * 1220; y = 742 + decorRng() * 26; }
  else if (edge < 0.8) { x = 26 + decorRng() * 22; y = 160 + decorRng() * 560; }
  else { x = 1232 + decorRng() * 22; y = 160 + decorRng() * 560; }
  GRASS_TUFTS.push({ x, y, s: 0.7 + decorRng() * 0.7, ph: decorRng() * 6 });
}
const STARS = [];
for (let i = 0; i < 70; i++) {
  STARS.push({ x: decorRng() * 1280, y: decorRng() * 110, r: 0.8 + decorRng() * 1.4, ph: decorRng() * 6 });
}

export function rr(ctx, x, y, w, h, r) {
  const q = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + q, y);
  ctx.lineTo(x + w - q, y);
  ctx.arcTo(x + w, y, x + w, y + q, q);
  ctx.lineTo(x + w, y + h - q);
  ctx.arcTo(x + w, y + h, x + w - q, y + h, q);
  ctx.lineTo(x + q, y + h);
  ctx.arcTo(x, y + h, x, y + h - q, q);
  ctx.lineTo(x, y + q);
  ctx.arcTo(x, y, x + q, y, q);
  ctx.closePath();
}

function outline(ctx, color = PALETTE.outline, w = CFG.OUTLINE_W) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
}

function shadow(ctx, x, y, rx, ry) {
  ctx.fillStyle = 'rgba(58,42,26,0.25)';
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function skyColorAt(time) {
  for (let i = 0; i < SKY_KEYS.length - 1; i++) {
    const [t0, c0] = SKY_KEYS[i];
    const [t1, c1] = SKY_KEYS[i + 1];
    if (time <= t1) return mixHex(c0, c1, clamp((time - t0) / (t1 - t0), 0, 1));
  }
  return SKY_KEYS[SKY_KEYS.length - 1][1];
}

// --- scenery ---------------------------------------------------------------------

function drawSky(ctx, world) {
  const sky = skyColorAt(world.time);
  const grad = ctx.createLinearGradient(0, 0, 0, 190);
  grad.addColorStop(0, sky);
  grad.addColorStop(1, mixHex(sky, '#FFF3D6', 0.35));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CFG.CANVAS_W, 200);
  // Stars fade in with the night.
  if (world.nightF > 0.05) {
    ctx.fillStyle = '#FFFFFF';
    for (const s of STARS) {
      ctx.globalAlpha = world.nightF * (0.4 + 0.3 * Math.sin(world.realTime * 2 + s.ph));
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // Sun sinks and the moon takes over.
  const sunA = 1 - world.nightF;
  if (sunA > 0.02) {
    ctx.globalAlpha = sunA;
    ctx.fillStyle = '#FFE9A8';
    ctx.beginPath();
    ctx.arc(1130, 66 + world.nightF * 30, 30, 0, Math.PI * 2);
    ctx.fill();
    outline(ctx, 'rgba(58,42,26,0.35)', 2);
    ctx.globalAlpha = 1;
  }
  if (world.nightF > 0.05) {
    ctx.globalAlpha = world.nightF;
    ctx.fillStyle = '#F4F1DE';
    ctx.beginPath();
    ctx.arc(180, 58, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(180,180,160,0.5)';
    ctx.beginPath();
    ctx.arc(172, 50, 5, 0, Math.PI * 2);
    ctx.arc(190, 66, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // Distant foliage line.
  ctx.fillStyle = PALETTE.foliage;
  for (let x = -20; x < 1300; x += 64) {
    const h = 34 + 14 * Math.sin(x * 0.11);
    ctx.beginPath();
    ctx.arc(x, 128 - h + 22, 30, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBarn(ctx, world) {
  const x = 36; const y = 96; const w = 252; const h = 168;
  ctx.fillStyle = PALETTE.barnRed;
  rr(ctx, x, y + 30, w, h - 30, 4);
  ctx.fill(); outline(ctx);
  // Roof.
  ctx.fillStyle = '#7A3B2E';
  ctx.beginPath();
  ctx.moveTo(x - 12, y + 36);
  ctx.lineTo(x + w / 2, y - 26);
  ctx.lineTo(x + w + 12, y + 36);
  ctx.closePath();
  ctx.fill(); outline(ctx);
  // Door with X brace.
  ctx.fillStyle = '#8A4436';
  rr(ctx, x + 88, y + 84, 76, 80, 3);
  ctx.fill(); outline(ctx);
  ctx.strokeStyle = PALETTE.outline;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + 90, y + 86); ctx.lineTo(x + 162, y + 162);
  ctx.moveTo(x + 162, y + 86); ctx.lineTo(x + 90, y + 162);
  ctx.stroke();
  // The sign.
  ctx.fillStyle = '#F7E8C9';
  rr(ctx, x + 40, y + 44, 172, 26, 5);
  ctx.fill(); outline(ctx, PALETTE.outline, 2);
  ctx.fillStyle = '#8A2F23';
  ctx.font = '900 12.5px "Trebuchet MS", "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(STR.BARN_SIGN, x + 126, y + 58);
  void world;
}

function drawOven(ctx, world) {
  const cx = 640; const top = 44;
  ctx.fillStyle = '#4A4A55';
  rr(ctx, cx - 74, top + 26, 148, 108, 10);
  ctx.fill(); outline(ctx);
  ctx.fillStyle = '#5D5D6B';
  rr(ctx, cx - 22, top - 16, 44, 46, 6);
  ctx.fill(); outline(ctx);
  // Door window: glows as the finale heats up.
  const glow = world.finale ? world.ovenGlow : 0.12;
  ctx.fillStyle = mixHex('#2B2B33', '#FF7A29', glow);
  rr(ctx, cx - 52, top + 52, 104, 58, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.outline;
  ctx.lineWidth = 3;
  ctx.stroke();
  if (world.finale) {
    ctx.fillStyle = `rgba(255,150,50,${0.25 + 0.2 * Math.sin(world.realTime * 9)})`;
    rr(ctx, cx - 52, top + 52, 104, 58, 8);
    ctx.fill();
  }
  // Temperature needle housing.
  ctx.fillStyle = PALETTE.ivory;
  ctx.beginPath();
  ctx.arc(cx, top + 40, 13, 0, Math.PI * 2);
  ctx.fill(); outline(ctx, PALETTE.outline, 2);
  const tempFrac = world.finale ? clamp((world.time - CFG.T_FINALE) / (CFG.MATCH_DURATION - CFG.T_FINALE), 0, 1) : 0;
  const na = Math.PI * 0.75 + tempFrac * Math.PI * 1.5;
  ctx.strokeStyle = '#D8423A';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, top + 40);
  ctx.lineTo(cx + Math.cos(na) * 10, top + 40 + Math.sin(na) * 10);
  ctx.stroke();
}

function drawWindmill(ctx, world) {
  const cx = 1176; const base = 210;
  ctx.strokeStyle = '#8A7A63';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(cx - 16, base); ctx.lineTo(cx, 108);
  ctx.moveTo(cx + 16, base); ctx.lineTo(cx, 108);
  ctx.stroke();
  const rot = world.realTime * 0.7;
  ctx.strokeStyle = '#D9CDB3';
  ctx.lineWidth = 5;
  for (let i = 0; i < 4; i++) {
    const a = rot + (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(cx, 108);
    ctx.lineTo(cx + Math.cos(a) * 34, 108 + Math.sin(a) * 34);
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.barnRed;
  ctx.beginPath();
  ctx.arc(cx, 108, 7, 0, Math.PI * 2);
  ctx.fill();
}

function drawFence(ctx, world) {
  ctx.fillStyle = PALETTE.fence;
  ctx.strokeStyle = PALETTE.outline;
  ctx.lineWidth = 2;
  const picket = (x, y, vertical) => {
    ctx.beginPath();
    if (vertical) ctx.rect(x - 5, y - 16, 10, 32);
    else ctx.rect(x - 16, y - 5, 32, 10);
    ctx.fill(); ctx.stroke();
  };
  // Top and bottom runs.
  for (let x = 24; x <= 1256; x += 34) {
    picket(x, 122, true);
    picket(x, 778, true);
  }
  // Sides (the right side has the gate gap).
  for (let y = 150; y <= 756; y += 34) {
    picket(18, y, false);
    if (y < world.gateY0 - 16 || y > world.gateY1 + 16) picket(1262, y, false);
  }
  ctx.fillStyle = PALETTE.fence;
  ctx.fillRect(6, 114, 1268, 6);
  ctx.fillRect(6, 780, 1268, 6);
  // The gate: a door panel that rises as gateOpen goes 0 -> 1.
  const lift = world.gateOpen * 168;
  ctx.save();
  ctx.translate(0, -lift);
  ctx.fillStyle = '#C9B892';
  rr(ctx, 1238, world.gateY0 - 8, 40, world.gateY1 - world.gateY0 + 16, 4);
  ctx.fill(); outline(ctx);
  ctx.strokeStyle = PALETTE.outline;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(1242, world.gateY0);
  ctx.lineTo(1274, world.gateY1);
  ctx.moveTo(1274, world.gateY0);
  ctx.lineTo(1242, world.gateY1);
  ctx.stroke();
  ctx.restore();
  // Gate posts stay put.
  ctx.fillStyle = '#A98F5F';
  rr(ctx, 1232, world.gateY0 - 20, 12, 22, 3); ctx.fill(); outline(ctx, PALETTE.outline, 2);
  rr(ctx, 1232, world.gateY1 - 2, 12, 22, 3); ctx.fill(); outline(ctx, PALETTE.outline, 2);
}

function drawGround(ctx, world) {
  ctx.fillStyle = PALETTE.dirt;
  ctx.fillRect(0, 118, CFG.CANVAS_W, CFG.CANVAS_H - 118);
  // A worn path from the barn toward the gate.
  ctx.fillStyle = 'rgba(255,240,200,0.20)';
  ctx.beginPath();
  ctx.ellipse(660, 470, 560, 66, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.dirtSpot;
  for (const s of DIRT_SPOTS) {
    ctx.globalAlpha = s.a;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, s.r, s.r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Grass fringe just inside the fences.
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, 118, CFG.CANVAS_W, 10);
  ctx.fillRect(0, 772, CFG.CANVAS_W, 12);
  ctx.fillRect(0, 118, 10, 682);
  ctx.fillRect(1270, 118, 10, 682);
  ctx.strokeStyle = 'rgba(58,90,30,0.55)';
  ctx.lineWidth = 2;
  for (const g of GRASS_TUFTS) {
    const sway = Math.sin(world.realTime * 1.6 + g.ph) * 2;
    ctx.beginPath();
    ctx.moveTo(g.x, g.y);
    ctx.lineTo(g.x + sway, g.y - 9 * g.s);
    ctx.moveTo(g.x + 4, g.y);
    ctx.lineTo(g.x + 4 + sway * 1.4, g.y - 7 * g.s);
    ctx.stroke();
  }
}

function drawTable(ctx, world) {
  if (!world.finale) return;
  const slide = world.tableSlide; // 0..1
  const x = lerp(-360, 14, slide);
  const y = 306;
  const w = 336; const h = 190;
  shadow(ctx, x + w / 2, y + h + 12, w / 2, 14);
  // Seated family silhouettes behind the table, forks bobbing.
  for (let i = 0; i < 3; i++) {
    const fx0 = x + 62 + i * 106;
    const bob = Math.sin(world.realTime * 7 + i * 2.1) * 4;
    ctx.fillStyle = i === 1 ? '#5B7C99' : '#7A5B99';
    ctx.beginPath();
    ctx.arc(fx0, y - 26 + bob * 0.3, 21, 0, Math.PI * 2);
    ctx.fill(); outline(ctx, PALETTE.outline, 2);
    rr(ctx, fx0 - 26, y - 8 + bob * 0.3, 52, 34, 10);
    ctx.fill(); outline(ctx, PALETTE.outline, 2);
    // Fork arm.
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(fx0 + 22, y + 6);
    ctx.lineTo(fx0 + 34, y - 14 + bob);
    ctx.stroke();
    ctx.strokeStyle = '#C0C6CC';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(fx0 + 34, y - 14 + bob);
    ctx.lineTo(fx0 + 34, y - 24 + bob);
    ctx.moveTo(fx0 + 31, y - 20 + bob); ctx.lineTo(fx0 + 37, y - 20 + bob);
    ctx.stroke();
  }
  // Table + cloth.
  ctx.fillStyle = '#8A6B42';
  rr(ctx, x + 10, y + h - 26, w - 20, 26, 4);
  ctx.fill(); outline(ctx, PALETTE.outline, 2);
  ctx.fillStyle = '#FFF8E7';
  rr(ctx, x, y, w, h - 18, 8);
  ctx.fill(); outline(ctx);
  // The big empty roasting pan, waiting.
  ctx.fillStyle = '#9AA3AB';
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + 84, 74, 30, 0, 0, Math.PI * 2);
  ctx.fill(); outline(ctx);
  ctx.fillStyle = '#B9C1C9';
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + 80, 62, 23, 0, 0, Math.PI * 2);
  ctx.fill();
  // Plates, cutlery, candles.
  ctx.fillStyle = '#FFFFFF';
  for (const px of [x + 52, x + w - 52]) {
    ctx.beginPath();
    ctx.ellipse(px, y + 128, 26, 12, 0, 0, Math.PI * 2);
    ctx.fill(); outline(ctx, PALETTE.outline, 2);
  }
  for (const cx0 of [x + 88, x + w - 88]) {
    ctx.fillStyle = '#D8423A';
    rr(ctx, cx0 - 5, y + 26, 10, 30, 3);
    ctx.fill(); outline(ctx, PALETTE.outline, 2);
    const fl = Math.sin(world.realTime * 11 + cx0) * 1.6;
    ctx.fillStyle = '#FFB03A';
    ctx.beginPath();
    ctx.ellipse(cx0 + fl, y + 18, 4.5, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawScarecrow(ctx, world) {
  const sc = world.props.scarecrow;
  shadow(ctx, sc.x, sc.y + 30, 26, 7);
  ctx.strokeStyle = '#7A5A34';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(sc.x, sc.y + 30); ctx.lineTo(sc.x, sc.y - 34);
  ctx.moveTo(sc.x - 30, sc.y - 12); ctx.lineTo(sc.x + 30, sc.y - 18);
  ctx.stroke();
  ctx.fillStyle = '#4E6E9E';
  rr(ctx, sc.x - 15, sc.y - 14, 30, 32, 5);
  ctx.fill(); outline(ctx, PALETTE.outline, 2);
  // The head turns to watch the turkey. He is rooting for him.
  const a = Math.atan2(world.turkey.y - (sc.y - 44), world.turkey.x - sc.x);
  ctx.save();
  ctx.translate(sc.x, sc.y - 44);
  ctx.rotate(clamp(a + Math.PI / 2, -0.7, 0.7) * 0.4);
  ctx.fillStyle = '#E9C46A';
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill(); outline(ctx, PALETTE.outline, 2);
  ctx.fillStyle = '#C9A227';
  ctx.beginPath();
  ctx.ellipse(0, -10, 20, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.outline;
  ctx.beginPath();
  ctx.arc(-5, -1, 1.8, 0, Math.PI * 2);
  ctx.arc(5, -1, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// --- props & pickups -----------------------------------------------------------------

function drawPropItem(ctx, world, item) {
  if (!item.alive) return;
  const { x, y } = item;
  const bob = Math.sin(item.wobble * 2) * 1.2;
  if (item.type === 'hay') {
    shadow(ctx, x, y + 26, 44, 10);
    ctx.fillStyle = PALETTE.straw;
    rr(ctx, x - 42, y - 24 + bob, 84, 48, 16);
    ctx.fill(); outline(ctx);
    ctx.strokeStyle = 'rgba(122,90,40,0.6)';
    ctx.lineWidth = 3;
    for (const off of [-12, 2, 16]) {
      ctx.beginPath();
      ctx.moveTo(x - 38, y + off + bob);
      ctx.lineTo(x + 38, y + off - 3 + bob);
      ctx.stroke();
    }
    ctx.fillStyle = '#8A6B42';
    ctx.fillRect(x - 4, y - 24 + bob, 8, 48);
  } else if (item.type === 'pumpkin') {
    shadow(ctx, x, y + 24, 42, 9);
    const spots = [[-20, 6, 21], [14, 10, 24], [0, -12, 19]];
    for (const [ox, oy, r] of spots) {
      ctx.fillStyle = PALETTE.pumpkin;
      ctx.beginPath();
      ctx.ellipse(x + ox, y + oy + bob, r, r * 0.82, 0, 0, Math.PI * 2);
      ctx.fill(); outline(ctx, PALETTE.outline, 2);
      ctx.strokeStyle = 'rgba(90,50,20,0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x + ox, y + oy + bob, r * 0.55, r * 0.8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#5F7A3A';
      ctx.fillRect(x + ox - 2.5, y + oy - r * 0.82 - 5 + bob, 5, 7);
    }
  } else if (item.type === 'bucket') {
    shadow(ctx, x, y + 16, 24, 6);
    ctx.fillStyle = '#9AA3AB';
    ctx.beginPath();
    ctx.moveTo(x - 18, y - 12 + bob);
    ctx.lineTo(x + 18, y - 12 + bob);
    ctx.lineTo(x + 13, y + 16 + bob);
    ctx.lineTo(x - 13, y + 16 + bob);
    ctx.closePath();
    ctx.fill(); outline(ctx, PALETTE.outline, 2);
    ctx.fillStyle = '#7FB3D9';
    ctx.beginPath();
    ctx.ellipse(x, y - 12 + bob, 17, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (item.type === 'coop') {
    shadow(ctx, x, y + 30, 48, 10);
    ctx.fillStyle = '#A9743F';
    rr(ctx, x - 46, y - 30 + bob, 92, 58, 6);
    ctx.fill(); outline(ctx);
    ctx.strokeStyle = 'rgba(70,45,20,0.65)';
    ctx.lineWidth = 2.5;
    for (let gx = -30; gx <= 30; gx += 15) {
      ctx.beginPath();
      ctx.moveTo(x + gx, y - 26 + bob);
      ctx.lineTo(x + gx, y + 24 + bob);
      ctx.stroke();
    }
    // A hen silhouette inside, judging everyone.
    ctx.fillStyle = '#FFF6EA';
    ctx.beginPath();
    ctx.ellipse(x + 8, y + 8 + bob, 13, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + 19, y - 1 + bob, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.wattle;
    ctx.beginPath();
    ctx.arc(x + 19, y - 8 + bob, 3.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (item.type === 'tractorProp') {
    drawTractorBody(ctx, x, y, 1, false, world.realTime);
  }
}

function drawTractorBody(ctx, x, y, dirSign, hasDriver, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dirSign, 1);
  shadow(ctx, 0, 34, 58, 10);
  // Wheels.
  ctx.fillStyle = '#2E2A26';
  ctx.beginPath(); ctx.arc(-26, 22, 21, 0, Math.PI * 2); ctx.fill(); outline(ctx, PALETTE.outline, 2);
  ctx.beginPath(); ctx.arc(34, 28, 13, 0, Math.PI * 2); ctx.fill(); outline(ctx, PALETTE.outline, 2);
  ctx.fillStyle = '#C9B892';
  ctx.beginPath(); ctx.arc(-26, 22, 9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(34, 28, 5.5, 0, Math.PI * 2); ctx.fill();
  // Body + hood + stack.
  ctx.fillStyle = PALETTE.tractorRed;
  rr(ctx, -34, -16, 76, 30, 7);
  ctx.fill(); outline(ctx);
  rr(ctx, 16, -34, 34, 22, 5);
  ctx.fill(); outline(ctx);
  ctx.fillStyle = '#5D5D6B';
  ctx.fillRect(-24, -40, 8, 26);
  outline(ctx, PALETTE.outline, 2);
  if (hasDriver) {
    ctx.fillStyle = PALETTE.skin;
    ctx.beginPath(); ctx.arc(-8, -34, 11, 0, Math.PI * 2); ctx.fill(); outline(ctx, PALETTE.outline, 2);
    ctx.fillStyle = '#263238';
    rr(ctx, -17, -38, 18, 6, 3); ctx.fill(); // sunglasses
    ctx.fillStyle = '#3E6FB0';
    rr(ctx, -20, -24, 24, 14, 4); ctx.fill(); outline(ctx, PALETTE.outline, 2);
    void time;
  }
  ctx.restore();
}

function drawCorn(ctx, world, c) {
  const bob = Math.sin(world.realTime * 3 + c.x) * 2;
  ctx.save();
  ctx.translate(c.x, c.y + bob);
  if (c.gold) {
    ctx.fillStyle = `rgba(255,197,49,${0.35 + 0.15 * Math.sin(world.realTime * 6)})`;
    ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.fill();
  }
  ctx.rotate(0.6);
  ctx.fillStyle = c.gold ? '#FFD23F' : '#F2C230';
  ctx.beginPath();
  ctx.ellipse(0, 0, 9, 17, 0, 0, Math.PI * 2);
  ctx.fill(); outline(ctx, PALETTE.outline, 2);
  ctx.fillStyle = 'rgba(160,110,20,0.6)';
  for (const [ox, oy] of [[-4, -8], [3, -3], [-3, 3], [4, 8], [0, -12]]) {
    ctx.beginPath(); ctx.arc(ox, oy, 1.7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#5F8F3E';
  ctx.beginPath();
  ctx.ellipse(-8, 12, 5, 10, 0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPowerup(ctx, world, p) {
  const bob = Math.sin(world.realTime * 4) * 3;
  const blink = p.t < 2.5 ? (Math.sin(world.realTime * 14) > 0 ? 1 : 0.25) : 1;
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  ctx.globalAlpha = blink;
  ctx.fillStyle = 'rgba(255,248,231,0.92)';
  ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 3.5;
  ctx.stroke();
  if (p.type === 'gravy') {
    ctx.fillStyle = '#8A5A2B';
    ctx.beginPath();
    ctx.ellipse(0, 4, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill(); outline(ctx, PALETTE.outline, 2);
    ctx.fillRect(-2, -10, 12, 5);
  } else if (p.type === 'decoy') {
    ctx.fillStyle = '#C9A86A';
    rr(ctx, -9, -14, 18, 22, 3); ctx.fill(); outline(ctx, PALETTE.outline, 2);
    ctx.fillStyle = PALETTE.featherA;
    ctx.beginPath(); ctx.arc(0, -10, 5, 0, Math.PI * 2); ctx.fill();
  } else if (p.type === 'cranberry') {
    ctx.fillStyle = '#C22F3D';
    rr(ctx, -9, -13, 18, 26, 4); ctx.fill(); outline(ctx, PALETTE.outline, 2);
    ctx.fillStyle = '#E8E0D0';
    ctx.fillRect(-9, -6, 18, 6);
  } else if (p.type === 'tofu') {
    ctx.fillStyle = '#69A84F';
    ctx.beginPath();
    ctx.arc(0, -2, 12, Math.PI, Math.PI * 2);
    ctx.fill(); outline(ctx, PALETTE.outline, 2);
    ctx.fillStyle = '#4C7A38';
    ctx.fillRect(-12, -3, 24, 5);
  }
  ctx.restore();
}

// --- hazards ---------------------------------------------------------------------------

function drawHazard(ctx, world, h) {
  const progress = clamp(h.t / h.telegraph, 0, 1);
  const lastBit = h.timeLeft() <= 0.15 && !h.resolved;
  const flashWhite = lastBit && Math.sin(world.realTime * 40) > 0;
  const alpha = world.nightF > 0.3 ? CFG.WARN_ALPHA_NIGHT : CFG.WARN_ALPHA;
  const edge = flashWhite ? '#FFFFFF' : (h.kind === 'circle' && h.tag === 'net' ? CFG.WARN_YELLOW : CFG.WARN_RED);
  ctx.save();
  if (h.kind === 'sector') {
    const a0 = h.dir - h.halfAngle;
    const a1 = h.dir + h.halfAngle;
    ctx.fillStyle = CFG.WARN_RED;
    ctx.globalAlpha = h.resolved ? 0.55 : alpha;
    ctx.beginPath();
    ctx.moveTo(h.x, h.y);
    ctx.arc(h.x, h.y, h.radius, a0, a1);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = edge;
    ctx.lineWidth = 3;
    ctx.stroke();
    if (!h.resolved) {
      // Shrinking inner sector shows the time left.
      ctx.fillStyle = 'rgba(255,255,255,0.30)';
      ctx.beginPath();
      ctx.moveTo(h.x, h.y);
      ctx.arc(h.x, h.y, h.radius * (1 - progress), a0, a1);
      ctx.closePath();
      ctx.fill();
    }
  } else if (h.kind === 'circle') {
    const isNet = h.tag === 'net';
    ctx.fillStyle = isNet ? CFG.WARN_YELLOW : CFG.WARN_RED;
    ctx.globalAlpha = h.resolved ? 0.5 : alpha;
    ctx.beginPath();
    ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = edge;
    ctx.lineWidth = 3;
    if (isNet) ctx.setLineDash([9, 7]);
    ctx.stroke();
    ctx.setLineDash([]);
    if (h.tag === 'pan') {
      // The pan's shadow grows as it falls.
      ctx.fillStyle = 'rgba(40,26,16,0.45)';
      ctx.beginPath();
      ctx.ellipse(h.x, h.y, h.radius * (0.3 + 0.7 * progress), h.radius * 0.5 * (0.3 + 0.7 * progress), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (!h.resolved) {
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.radius * (1 - progress), 0, Math.PI * 2);
      ctx.stroke();
    }
    if (h.resolved && h.tag === 'net') {
      // The net itself, dropped.
      ctx.strokeStyle = '#E8E0D0';
      ctx.lineWidth = 2;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(h.x - h.radius, h.y + i * 13);
        ctx.lineTo(h.x + h.radius, h.y + i * 13);
        ctx.moveTo(h.x + i * 13, h.y - h.radius);
        ctx.lineTo(h.x + i * 13, h.y + h.radius);
        ctx.stroke();
      }
    }
  } else if (h.kind === 'lane') {
    const blink = 0.5 + 0.5 * Math.sin(world.realTime * 10);
    ctx.fillStyle = CFG.WARN_RED;
    ctx.globalAlpha = h.phase === 'active' ? 0.10 : 0.22 + 0.18 * blink;
    if (h.horizontal) ctx.fillRect(0, h.center - h.width / 2, CFG.CANVAS_W, h.width);
    else ctx.fillRect(h.center - h.width / 2, 110, h.width, CFG.CANVAS_H - 110);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = CFG.WARN_RED;
    ctx.lineWidth = 3;
    ctx.beginPath();
    if (h.horizontal) {
      ctx.moveTo(0, h.center - h.width / 2); ctx.lineTo(CFG.CANVAS_W, h.center - h.width / 2);
      ctx.moveTo(0, h.center + h.width / 2); ctx.lineTo(CFG.CANVAS_W, h.center + h.width / 2);
    } else {
      ctx.moveTo(h.center - h.width / 2, 110); ctx.lineTo(h.center - h.width / 2, CFG.CANVAS_H);
      ctx.moveTo(h.center + h.width / 2, 110); ctx.lineTo(h.center + h.width / 2, CFG.CANVAS_H);
    }
    ctx.stroke();
    // Direction chevrons.
    ctx.fillStyle = CFG.WARN_RED;
    const dirSign = h.fromLeft ? 1 : -1;
    for (let i = 0; i < 5; i++) {
      const along = 140 + i * 250 - (world.realTime * 160 % 250);
      const cxp = h.horizontal ? along : h.center;
      const cyp = h.horizontal ? h.center : along;
      ctx.beginPath();
      if (h.horizontal) {
        ctx.moveTo(cxp - 12 * dirSign, cyp - 16);
        ctx.lineTo(cxp + 14 * dirSign, cyp);
        ctx.lineTo(cxp - 12 * dirSign, cyp + 16);
      } else {
        ctx.moveTo(cxp - 16, cyp - 12 * dirSign);
        ctx.lineTo(cxp, cyp + 14 * dirSign);
        ctx.lineTo(cxp + 16, cyp - 12 * dirSign);
      }
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

// --- actors -------------------------------------------------------------------------------

function drawChicken(ctx, world, c) {
  shadow(ctx, c.x, c.y + 8, 10, 3.5);
  ctx.fillStyle = '#FFF6EA';
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, 11, 8.5, 0, 0, Math.PI * 2);
  ctx.fill(); outline(ctx, PALETTE.outline, 1.8);
  const dirS = c.vx >= 0 ? 1 : -1;
  ctx.beginPath();
  ctx.arc(c.x + 9 * dirS, c.y - 6, 5.5, 0, Math.PI * 2);
  ctx.fill(); outline(ctx, PALETTE.outline, 1.8);
  ctx.fillStyle = PALETTE.wattle;
  ctx.beginPath();
  ctx.arc(c.x + 9 * dirS, c.y - 12, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.beak;
  ctx.beginPath();
  ctx.moveTo(c.x + 13 * dirS, c.y - 6);
  ctx.lineTo(c.x + 18 * dirS, c.y - 4);
  ctx.lineTo(c.x + 13 * dirS, c.y - 2);
  ctx.closePath();
  ctx.fill();
}

function drawDecoy(ctx, world, d) {
  const wob = Math.sin(world.realTime * 5) * 0.06;
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.rotate(wob);
  shadow(ctx, 0, 16, 20, 5);
  ctx.strokeStyle = '#7A5A34';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(0, 16); ctx.lineTo(0, -2); ctx.stroke();
  ctx.fillStyle = '#C9A86A';
  rr(ctx, -17, -30, 34, 32, 4);
  ctx.fill(); outline(ctx, PALETTE.outline, 2);
  // A child's drawing of a turkey, in crayon colours.
  ctx.fillStyle = PALETTE.featherA;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.ellipse(i * 6, -26, 4.5, 10, i * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#6B3E26';
  ctx.beginPath(); ctx.arc(0, -14, 9, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawFred(ctx, world, e, junior) {
  const s = junior ? 0.86 : 1;
  ctx.save();
  ctx.translate(e.x, e.y);
  if (e.state === 'flying') ctx.rotate(e.rot);
  const slip = e.slipT > 0 ? Math.sin(world.realTime * 18) * 0.22 : 0;
  ctx.rotate(slip);
  ctx.scale(s * (e.face > Math.PI / 2 || e.face < -Math.PI / 2 ? -1 : 1), s);
  shadow(ctx, 0, 30, 26, 7);
  // Legs + overalls.
  ctx.fillStyle = PALETTE.overalls;
  rr(ctx, -15, 2, 30, 28, 5);
  ctx.fill(); outline(ctx, PALETTE.outline, 2.5);
  // Plaid shirt.
  ctx.fillStyle = PALETTE.shirtRed;
  rr(ctx, -17, -22, 34, 27, 6);
  ctx.fill(); outline(ctx, PALETTE.outline, 2.5);
  ctx.strokeStyle = 'rgba(255,248,231,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-17, -13); ctx.lineTo(17, -13);
  ctx.moveTo(-6, -22); ctx.lineTo(-6, 5);
  ctx.moveTo(7, -22); ctx.lineTo(7, 5);
  ctx.stroke();
  // Beard + head.
  ctx.fillStyle = PALETTE.beard;
  ctx.beginPath();
  ctx.ellipse(2, -26, 15, 13, 0, 0, Math.PI * 2);
  ctx.fill(); outline(ctx, PALETTE.outline, 2);
  ctx.fillStyle = PALETTE.skin;
  ctx.beginPath();
  ctx.arc(2, -36, 12.5, 0, Math.PI * 2);
  ctx.fill(); outline(ctx, PALETTE.outline, 2);
  ctx.fillStyle = '#D84A3A';
  ctx.beginPath(); ctx.arc(6, -34, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.outline;
  ctx.beginPath(); ctx.arc(-2, -38, 1.8, 0, Math.PI * 2); ctx.fill();
  // Straw hat, tilted. When flying, the hat flies first.
  const hatOff = e.state === 'flying' ? -16 : 0;
  ctx.save();
  ctx.translate(hatOff * 0.6, -48 + hatOff);
  ctx.rotate(-0.16 + hatOff * 0.02);
  ctx.fillStyle = junior ? '#69A84F' : PALETTE.hat;
  ctx.beginPath(); ctx.ellipse(0, 0, 19, 6, 0, 0, Math.PI * 2); ctx.fill(); outline(ctx, PALETTE.outline, 2);
  ctx.beginPath(); ctx.ellipse(0, -4, 10, 6, 0, Math.PI, Math.PI * 2); ctx.fill(); outline(ctx, PALETTE.outline, 2);
  ctx.restore();
  // Arm + weapon.
  const tele = e.state === 'telegraph';
  ctx.strokeStyle = PALETTE.skin;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(14, -14);
  ctx.lineTo(tele ? 30 : 24, tele ? -26 : -4);
  ctx.stroke();
  if (world.time >= CFG.T_NET_UNLOCK && e.netCdT > CFG.NET_COOLDOWN - 0.4) {
    // Net hoop in hand right after a dive.
    ctx.strokeStyle = '#8A6B42';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(30, -8, 13, 0, Math.PI * 2); ctx.stroke();
  } else {
    // The fork. It flashes while the poke is telegraphed.
    const flash = tele && Math.sin(world.realTime * 30) > 0;
    ctx.strokeStyle = flash ? '#FFFFFF' : '#C0C6CC';
    ctx.lineWidth = 3;
    const fx0 = tele ? 32 : 26;
    const fy0 = tele ? -28 : -6;
    ctx.beginPath();
    ctx.moveTo(fx0 - 6, fy0 + 8);
    ctx.lineTo(fx0 + 4, fy0 - 4);
    ctx.moveTo(fx0 + 4, fy0 - 4); ctx.lineTo(fx0 + 10, fy0 - 10);
    ctx.moveTo(fx0 + 4, fy0 - 4); ctx.lineTo(fx0 + 12, fy0 - 4);
    ctx.moveTo(fx0 + 4, fy0 - 4); ctx.lineTo(fx0 + 8, fy0 + 2);
    ctx.stroke();
  }
  ctx.restore();
  drawStatusMarks(ctx, world, e);
}

function drawGertie(ctx, world, e) {
  ctx.save();
  ctx.translate(e.x, e.y);
  if (e.state === 'flying') ctx.rotate(e.rot);
  const shake = e.state === 'charge' ? Math.sin(world.realTime * 46) * 2 : 0;
  ctx.translate(shake, 0);
  ctx.scale(e.face > Math.PI / 2 || e.face < -Math.PI / 2 ? -1 : 1, 1);
  shadow(ctx, 0, 26, 25, 7);
  // Floral dress: a big round skirt.
  ctx.fillStyle = PALETTE.dress;
  ctx.beginPath();
  ctx.ellipse(0, 8, 26, 22, 0, 0, Math.PI * 2);
  ctx.fill(); outline(ctx, PALETTE.outline, 2.5);
  ctx.fillStyle = 'rgba(255,248,231,0.8)';
  for (const [ox, oy] of [[-12, 2], [6, 12], [13, -2], [-4, 16]]) {
    ctx.beginPath(); ctx.arc(ox, oy, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  // Head, bun, and the famous glasses glare (no eyes, only menace).
  ctx.fillStyle = PALETTE.skin;
  ctx.beginPath(); ctx.arc(0, -22, 13, 0, Math.PI * 2); ctx.fill(); outline(ctx, PALETTE.outline, 2);
  ctx.fillStyle = '#D8D3C8';
  ctx.beginPath(); ctx.arc(0, -36, 7, 0, Math.PI * 2); ctx.fill(); outline(ctx, PALETTE.outline, 2);
  ctx.fillStyle = '#FFFFFF';
  rr(ctx, -11, -27, 9, 7, 2); ctx.fill(); outline(ctx, PALETTE.outline, 1.6);
  rr(ctx, 2, -27, 9, 7, 2); ctx.fill(); outline(ctx, PALETTE.outline, 1.6);
  // Rolling pin: raised on the charge, orbiting on the spin.
  if (e.state === 'spin') {
    const a = e.rot;
    const px = Math.cos(a) * 34;
    const py = Math.sin(a) * 20 - 8;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(a);
    drawRollingPin(ctx);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,248,231,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, -4, 40, 0, Math.PI * 2); ctx.stroke();
  } else {
    ctx.save();
    ctx.translate(20, e.state === 'charge' ? -34 : -14);
    ctx.rotate(e.state === 'charge' ? -0.7 : 0.4);
    drawRollingPin(ctx);
    ctx.restore();
  }
  ctx.restore();
  drawStatusMarks(ctx, world, e);
}

function drawRollingPin(ctx) {
  ctx.fillStyle = '#D9A05F';
  rr(ctx, -16, -6, 32, 12, 6);
  ctx.fill(); outline(ctx, PALETTE.outline, 2);
  ctx.fillStyle = '#A9743F';
  ctx.fillRect(-21, -2.5, 6, 5);
  ctx.fillRect(15, -2.5, 6, 5);
}

function drawBiscuit(ctx, world, e) {
  ctx.save();
  ctx.translate(e.x, e.y - e.jumpH);
  if (e.state === 'flying') ctx.rotate(e.rot);
  const dirS = e.face > Math.PI / 2 || e.face < -Math.PI / 2 ? -1 : 1;
  ctx.scale(dirS, 1);
  shadow(ctx, 0, 14 + e.jumpH, 20, 5);
  const crouch = e.state === 'crouch' ? 5 : 0;
  // Corgi body: long, low, orange over white.
  ctx.fillStyle = PALETTE.dogOrange;
  ctx.beginPath();
  ctx.ellipse(0, 0 + crouch * 0.4, 21, 12, 0, 0, Math.PI * 2);
  ctx.fill(); outline(ctx, PALETTE.outline, 2.2);
  ctx.fillStyle = PALETTE.dogWhite;
  ctx.beginPath();
  ctx.ellipse(6, 5 + crouch * 0.4, 13, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // Stub legs.
  ctx.fillStyle = PALETTE.dogOrange;
  const lp = Math.sin(world.realTime * 16) * (e.state === 'chase' ? 3 : 0);
  ctx.fillRect(-14, 8 + crouch * 0.3, 6, 8);
  ctx.fillRect(8, 8 + crouch * 0.3 + lp * 0.3, 6, 8);
  // Head with big ears and a tongue that has never known fear.
  ctx.beginPath();
  ctx.arc(19, -7 + crouch * 0.4, 11, 0, Math.PI * 2);
  ctx.fill(); outline(ctx, PALETTE.outline, 2.2);
  ctx.beginPath();
  ctx.moveTo(12, -15 + crouch * 0.4); ctx.lineTo(15, -25 + crouch * 0.4); ctx.lineTo(20, -15 + crouch * 0.4);
  ctx.closePath(); ctx.fill(); outline(ctx, PALETTE.outline, 2);
  ctx.beginPath();
  ctx.moveTo(21, -16 + crouch * 0.4); ctx.lineTo(26, -24 + crouch * 0.4); ctx.lineTo(28, -13 + crouch * 0.4);
  ctx.closePath(); ctx.fill(); outline(ctx, PALETTE.outline, 2);
  ctx.fillStyle = '#F28CA8';
  ctx.beginPath();
  ctx.ellipse(26, 0 + crouch * 0.4, 3.4, 5.5, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.outline;
  ctx.beginPath(); ctx.arc(22, -9 + crouch * 0.4, 1.9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(29, -6 + crouch * 0.4, 2.4, 0, Math.PI * 2); ctx.fill();
  // The heart-shaped butt, wagging hard before a pounce.
  const wag = e.state === 'crouch' ? Math.sin(world.realTime * 30) * 0.35 : Math.sin(world.realTime * 6) * 0.12;
  ctx.save();
  ctx.translate(-20, -6 + crouch * 0.4);
  ctx.rotate(wag);
  ctx.fillStyle = '#F28CA8';
  ctx.beginPath();
  ctx.moveTo(0, 4);
  ctx.bezierCurveTo(-7, -3, -3, -9, 0, -4);
  ctx.bezierCurveTo(3, -9, 7, -3, 0, 4);
  ctx.fill();
  ctx.restore();
  ctx.restore();
  drawStatusMarks(ctx, world, e);
}

function drawChef(ctx, world, e) {
  ctx.save();
  ctx.translate(e.x, e.y);
  if (e.state === 'flying') ctx.rotate(e.rot);
  ctx.scale(e.face > Math.PI / 2 || e.face < -Math.PI / 2 ? -1 : 1, 1);
  shadow(ctx, 0, 30, 25, 7);
  ctx.fillStyle = PALETTE.chefWhite;
  rr(ctx, -16, -14, 32, 42, 8);
  ctx.fill(); outline(ctx, PALETTE.outline, 2.5);
  ctx.fillStyle = '#D8423A';
  ctx.beginPath();
  ctx.moveTo(-8, -14); ctx.lineTo(8, -14); ctx.lineTo(0, -4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.skin;
  ctx.beginPath(); ctx.arc(0, -26, 12.5, 0, Math.PI * 2); ctx.fill(); outline(ctx, PALETTE.outline, 2);
  // Moustache: two proud curls.
  ctx.strokeStyle = '#3A2A1A';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.arc(-6, -19, 4.6, Math.PI * 0.15, Math.PI * 1.25);
  ctx.arc(6, -19, 4.6, Math.PI * 0.85, Math.PI * 1.95);
  ctx.stroke();
  // The toque: half his height, all of his pride.
  ctx.fillStyle = PALETTE.chefWhite;
  rr(ctx, -8, -52, 16, 18, 4);
  ctx.fill(); outline(ctx, PALETTE.outline, 2);
  ctx.beginPath();
  ctx.ellipse(0, -54, 15, 9, 0, 0, Math.PI * 2);
  ctx.fill(); outline(ctx, PALETTE.outline, 2);
  // A pan, held high and ready.
  ctx.fillStyle = '#3C4148';
  ctx.beginPath(); ctx.arc(24, -30, 10, 0, Math.PI * 2); ctx.fill(); outline(ctx, PALETTE.outline, 2);
  ctx.fillRect(12, -32, 8, 4);
  ctx.restore();
  drawStatusMarks(ctx, world, e);
}

// Stars / spirals / hay for status states, drawn unrotated above the actor.
function drawStatusMarks(ctx, world, e) {
  if (e.state === 'stunned') {
    ctx.fillStyle = PALETTE.gold;
    for (let i = 0; i < 3; i++) {
      const a = world.realTime * 4 + (i * Math.PI * 2) / 3;
      const sx = e.x + Math.cos(a) * 18;
      const sy = e.y - e.radius - 12 + Math.sin(a) * 4;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(a);
      ctx.beginPath();
      for (let k = 0; k < 5; k++) {
        const ang = (k * Math.PI * 2) / 5 - Math.PI / 2;
        const px = Math.cos(ang) * 5.4;
        const py = Math.sin(ang) * 5.4;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        const ang2 = ang + Math.PI / 5;
        ctx.lineTo(Math.cos(ang2) * 2.4, Math.sin(ang2) * 2.4);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
  if (e.blindT > 0) {
    ctx.strokeStyle = PALETTE.straw;
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 4; i++) {
      const ox = (i - 1.5) * 7;
      ctx.beginPath();
      ctx.moveTo(e.x + ox, e.y - e.radius - 8);
      ctx.lineTo(e.x + ox + 3, e.y - e.radius + 3);
      ctx.stroke();
    }
  }
  if (e.slipT > 0) {
    ctx.fillStyle = '#7FB3D9';
    ctx.font = '900 15px "Trebuchet MS", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('~ ~ ~', e.x, e.y - e.radius - 12);
  }
}

export function drawEnemy(ctx, world, e) {
  if (e.kind === 'fred') drawFred(ctx, world, e, false);
  else if (e.kind === 'fredjr') drawFred(ctx, world, e, true);
  else if (e.kind === 'gertie') drawGertie(ctx, world, e);
  else if (e.kind === 'biscuit') drawBiscuit(ctx, world, e);
  else if (e.kind === 'chef') drawChef(ctx, world, e);
  else if (e.kind === 'tractor' || e.kind === 'runaway') {
    const dirS = (e.lane ? (e.lane.horizontal ? (e.lane.fromLeft ? 1 : -1) : 1) : e.dirSign || 1);
    if (e.lane && !e.lane.horizontal) {
      // Vertical tractor: draw it nose-down/up with a simple rotation.
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.lane.fromLeft ? Math.PI / 2 : -Math.PI / 2);
      ctx.translate(-e.x, -e.y);
      drawTractorBody(ctx, e.x, e.y, 1, true, world.realTime);
      ctx.restore();
    } else {
      drawTractorBody(ctx, e.x, e.y, dirS, e.kind === 'tractor', world.realTime);
    }
  }
}

// --- the turkey ---------------------------------------------------------------------------

export function drawTurkey(ctx, world, t) {
  const moving = t.speedNow > 14;
  const dashing = t.isDashing();
  const turbo = t.turboT > 0;
  const rt = world.realTime;
  ctx.save();
  ctx.translate(t.x, t.y);

  // Ground shadow + dash cooldown ring (unrotated, under everything).
  shadow(ctx, 0, 20, 24, 7);
  ctx.strokeStyle = 'rgba(58,42,26,0.35)';
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.arc(0, 4, 17, 0, Math.PI * 2); ctx.stroke();
  const cdFrac = t.dashCdT > 0 ? 1 - t.dashCdT / CFG.DASH_COOLDOWN : 1;
  ctx.strokeStyle = cdFrac >= 1 ? PALETTE.gold : 'rgba(255,197,49,0.75)';
  ctx.beginPath();
  ctx.arc(0, 4, 17, -Math.PI / 2, -Math.PI / 2 + cdFrac * Math.PI * 2);
  ctx.stroke();

  // Idle bob / running bounce (world-vertical, so before the facing turn).
  const bob = moving ? Math.sin(t.legPhase * 2) * 0.9 : Math.sin(rt * 2.4) * 1.3;
  ctx.translate(0, bob);

  const face = t.face;
  ctx.rotate(face + Math.PI / 2); // draw Tom facing "up", rotate to facing

  const blink = t.iframeT > 0 && !dashing && Math.sin(rt * 26) > 0;
  if (blink) ctx.globalAlpha = 0.35;

  const bodyCol = turbo ? '#F5A623' : PALETTE.turkeyBody;
  const hiCol = turbo ? '#FFD23F' : PALETTE.turkeyHi;
  const darkCol = turbo ? '#D9830D' : PALETTE.turkeyBodyDark;
  const headCol = turbo ? '#FFC531' : '#8A5632';
  const fanCols = turbo
    ? ['#FFC531', '#FFDE6E', '#FFF0B3']
    : [PALETTE.featherA, PALETTE.featherB, PALETTE.featherC];
  const fanBands = turbo
    ? ['#FF8A3A', '#FFB03A', '#FFC531']
    : ['#A63A1C', '#C77F22', '#D9B84A'];

  // How freaked Tom is right now: a full meter, a live dash and turbo all
  // flare the fan wider; the title / end hero poses get a proud spread too.
  const heroPose = world.state !== 'playing';
  const flare = clamp(
    (t.freak / CFG.FREAK_MAX) * 0.45 + (dashing ? 0.55 : 0) +
    (turbo ? 0.35 : 0) + (heroPose ? 0.3 : 0), 0, 1);

  // ---- the tail fan: the hero feature ------------------------------------
  // Seven outlined teardrop feathers fanned ~150 degrees behind the body,
  // total width about 1.7x the body. The middle three are the life
  // feathers; losing one leaves a visible stub. The fan sways against the
  // motion, wiggles on its own every few seconds, and flares when freaked.
  const wiggleBurst = Math.pow(Math.max(0, Math.sin(rt * 0.45)), 6) * Math.sin(rt * 11) * 0.07;
  const fanSway = Math.sin(rt * (moving ? 7 : 2.1)) * (moving ? 0.03 : 0.045) + wiggleBurst;
  const spread = 2.62 * (1 + 0.17 * flare); // radians across the fan
  const featherOrder = [0, 6, 1, 5, 2, 4, 3]; // centre feather last, on top
  for (const i of featherOrder) {
    const frac = i / 6 - 0.5;
    const a = frac * spread + fanSway + Math.sin(rt * 3 + i * 1.7) * 0.012;
    const isLife = i >= 2 && i <= 4;
    const lost = isLife && (i - 2) >= t.feathers;
    const len = lost ? 15 : 48 - Math.abs(frac) * 13;
    const wid = lost ? 9 : 16.5 - Math.abs(frac) * 3;
    const dx = Math.sin(a); const dy = Math.cos(a);   // feather direction
    const px = dy; const py = -dx;                    // perpendicular
    const bx = dx * 5; const by = 12 + dy * 2;        // base, tucked at the rump
    const txp = bx + dx * len; const typ = by + dy * len; // tip
    ctx.fillStyle = lost ? '#8A7360' : fanCols[i % 3];
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.bezierCurveTo(
      bx + dx * len * 0.22 + px * wid * 0.60, by + dy * len * 0.22 + py * wid * 0.60,
      bx + dx * len * 0.74 + px * wid * 0.50, by + dy * len * 0.74 + py * wid * 0.50,
      txp, typ);
    ctx.bezierCurveTo(
      bx + dx * len * 0.74 - px * wid * 0.50, by + dy * len * 0.74 - py * wid * 0.50,
      bx + dx * len * 0.22 - px * wid * 0.60, by + dy * len * 0.22 - py * wid * 0.60,
      bx, by);
    ctx.closePath();
    ctx.fill();
    outline(ctx, PALETTE.outline, 3);
    if (!lost) {
      // Darker band across the tip third of the feather.
      const b0x = bx + dx * len * 0.64; const b0y = by + dy * len * 0.64;
      ctx.fillStyle = fanBands[i % 3];
      ctx.beginPath();
      ctx.moveTo(b0x, b0y);
      ctx.bezierCurveTo(
        b0x + dx * len * 0.10 + px * wid * 0.46, b0y + dy * len * 0.10 + py * wid * 0.46,
        bx + dx * len * 0.86 + px * wid * 0.30, by + dy * len * 0.86 + py * wid * 0.30,
        txp, typ);
      ctx.bezierCurveTo(
        bx + dx * len * 0.86 - px * wid * 0.30, by + dy * len * 0.86 - py * wid * 0.30,
        b0x + dx * len * 0.10 - px * wid * 0.46, b0y + dy * len * 0.10 - py * wid * 0.46,
        b0x, b0y);
      ctx.closePath();
      ctx.fill();
      if (turbo) {
        // White-hot tip on every golden feather.
        ctx.fillStyle = 'rgba(255,248,231,0.85)';
        ctx.beginPath();
        ctx.ellipse(bx + dx * len * 0.90, by + dy * len * 0.90,
          wid * 0.16, len * 0.07, Math.atan2(dy, dx), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // ---- legs and feet -------------------------------------------------------
  // Two orange feet scissoring as he runs; tucked up under the body on a dash.
  const legSwing = moving ? Math.sin(t.legPhase) * 5 : 0;
  for (const side of [-1, 1]) {
    const fx = side * 10;
    const fy = dashing ? 23 : 31 + legSwing * side;
    ctx.strokeStyle = PALETTE.beak;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(side * 8, 16);
    ctx.lineTo(fx, fy - 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.beak;
    ctx.beginPath();
    ctx.ellipse(fx, fy, 6.4, 4.2, 0, 0, Math.PI * 2);
    ctx.fill(); outline(ctx, PALETTE.outline, 1.6);
    ctx.strokeStyle = '#C96A1B';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(fx - 3.4, fy - 2.4); ctx.lineTo(fx - 4.6, fy - 6.4);
    ctx.moveTo(fx, fy - 3.4); ctx.lineTo(fx, fy - 7.6);
    ctx.moveTo(fx + 3.4, fy - 2.4); ctx.lineTo(fx + 4.6, fy - 6.4);
    ctx.stroke();
  }

  // ---- body ------------------------------------------------------------------
  // Plump round body with a lighter chest. The dash stretch applies to the
  // body only — fan and head are drawn unscaled, so Tom never turns into a
  // horizontal potato.
  ctx.save();
  if (t.squash > 0) {
    const s = t.squash;
    ctx.scale(1 - 0.10 * s, 1 + 0.13 * s);
  }
  ctx.fillStyle = bodyCol;
  ctx.beginPath();
  ctx.ellipse(0, 0, 25, 27, 0, 0, Math.PI * 2);
  ctx.fill(); outline(ctx, PALETTE.outline, 3);
  // Chest / belly highlight.
  ctx.fillStyle = hiCol;
  ctx.beginPath();
  ctx.ellipse(0, 9, 14.5, 15.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Side wing, a shade darker than the body; flaps hard while dashing.
  const flap = dashing ? Math.sin(rt * 34) * 0.38
    : moving ? Math.sin(t.legPhase) * 0.22
    : Math.sin(rt * 2.4) * 0.05;
  ctx.save();
  ctx.translate(-20, 1);
  ctx.rotate(-0.45 + flap);
  ctx.fillStyle = darkCol;
  ctx.beginPath();
  ctx.ellipse(0, 0, 8.5, 15.5, 0, 0, Math.PI * 2);
  ctx.fill(); outline(ctx, PALETTE.outline, 2.2);
  ctx.fillStyle = hiCol;
  ctx.beginPath();
  ctx.ellipse(1.5, 1, 4.2, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();

  // ---- neck and head -----------------------------------------------------------
  // A short neck lifts the round head clear of the body so the silhouette
  // never merges: big asymmetric eyes, an orange beak, red snood and wattle.
  ctx.fillStyle = darkCol;
  ctx.beginPath();
  ctx.ellipse(0, -24, 8, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = headCol;
  ctx.beginPath();
  ctx.arc(0, -35, 13, 0, Math.PI * 2);
  ctx.fill(); outline(ctx, PALETTE.outline, 3);
  // Wattle: the red dangle at the front of the neck, beside the beak.
  ctx.fillStyle = PALETTE.wattle;
  ctx.beginPath();
  ctx.ellipse(5, -25, 4.6, 7.2, 0.25, 0, Math.PI * 2);
  ctx.fill(); outline(ctx, PALETTE.outline, 1.6);
  // Beak.
  ctx.fillStyle = PALETTE.beak;
  ctx.beginPath();
  ctx.moveTo(-5.5, -39);
  ctx.lineTo(5.5, -39);
  ctx.lineTo(0, -52);
  ctx.closePath();
  ctx.fill(); outline(ctx, PALETTE.outline, 2);
  // Snood: the red noodle draped over the base of the beak.
  ctx.fillStyle = PALETTE.wattle;
  ctx.beginPath();
  ctx.ellipse(3.2, -44, 3.4, 7, 0.35, 0, Math.PI * 2);
  ctx.fill(); outline(ctx, PALETTE.outline, 1.6);
  // Eyes: asymmetric on purpose — the big one is 1.4x the small one, and
  // both pupils track the cursor (in the head's rotated local frame).
  const worldLook = Math.atan2(world.input.y - t.y, world.input.x - t.x);
  const localLook = worldLook - face;
  const lookX = clamp(Math.sin(localLook) * 2.4, -2.6, 2.6);
  const lookY = clamp(-Math.cos(localLook) * 2.4, -2.6, 2.6);
  const eyeScale = 1 + 0.13 * flare;
  ctx.fillStyle = PALETTE.ivory;
  ctx.beginPath(); ctx.arc(-6, -38, 6.2 * eyeScale, 0, Math.PI * 2); ctx.fill(); outline(ctx, PALETTE.outline, 1.3);
  ctx.beginPath(); ctx.arc(6.4, -37, 4.5 * eyeScale, 0, Math.PI * 2); ctx.fill(); outline(ctx, PALETTE.outline, 1.3);
  ctx.fillStyle = PALETTE.outline;
  ctx.beginPath(); ctx.arc(-6 + lookX, -38 + lookY, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(6.4 + lookX, -37 + lookY, 2.1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.ivory;
  ctx.beginPath(); ctx.arc(-7 + lookX, -39 + lookY, 1.1, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(5.6 + lookX, -38 + lookY, 0.8, 0, Math.PI * 2); ctx.fill();
  if (turbo) {
    // Fire in the eyes, literally.
    ctx.fillStyle = '#FF5A1F';
    for (const ex of [-6, 6.4]) {
      ctx.beginPath();
      ctx.moveTo(ex - 3.4, -45);
      ctx.lineTo(ex, -54 - Math.sin(rt * 17 + ex) * 2);
      ctx.lineTo(ex + 3.4, -45);
      ctx.closePath();
      ctx.fill();
    }
  }
  if (t.tofuT > 0) {
    // The dreaded tofurkey hood.
    ctx.fillStyle = '#69A84F';
    ctx.beginPath();
    ctx.arc(0, -36, 15.5, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fill(); outline(ctx, PALETTE.outline, 2.2);
  }
  if (t.hurtT > 0) {
    ctx.fillStyle = `rgba(230,51,42,${0.4 * (t.hurtT / 0.35)})`;
    ctx.beginPath();
    ctx.ellipse(0, -6, 27, 40, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Sparkles when the meter is full and GOBBLE is ready.
  if (t.freak >= CFG.FREAK_MAX && t.turboT <= 0 && !t.dead) {
    ctx.fillStyle = PALETTE.gold;
    for (let i = 0; i < 2; i++) {
      const a = rt * 3.4 + i * Math.PI;
      const sx = t.x + Math.cos(a) * 36;
      const sy = t.y - 18 + Math.sin(a) * 12;
      ctx.beginPath();
      ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// --- particles ------------------------------------------------------------------------------

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    const k = clamp(p.t / p.life, 0, 1);
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.kind === 'feather') {
      ctx.rotate(p.rot);
      ctx.globalAlpha = Math.min(1, k * 1.6);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size * 0.42, p.size, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(58,42,26,0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, -p.size); ctx.lineTo(0, p.size); ctx.stroke();
    } else if (p.kind === 'flame') {
      ctx.globalAlpha = k * 0.85;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(0, 0, p.size * k + 1, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'snow') {
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(0, 0, p.size, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'leaf') {
      ctx.rotate(p.rot);
      ctx.globalAlpha = Math.min(1, k * 1.4);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'bit') {
      ctx.rotate(p.rot);
      ctx.globalAlpha = Math.min(1, k * 1.8);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.8);
    } else if (p.kind === 'puff') {
      ctx.globalAlpha = k * 0.4;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(0, 0, p.size * (1.6 - k * 0.6), 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'spark') {
      ctx.globalAlpha = k;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(0, 0, p.size * k, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// --- the frame ---------------------------------------------------------------------------------

export function drawWorld(ctx, world) {
  drawSky(ctx, world);
  drawGround(ctx, world);
  drawBarn(ctx, world);
  drawOven(ctx, world);
  drawWindmill(ctx, world);
  drawTable(ctx, world);
  drawFence(ctx, world);
  drawScarecrow(ctx, world);

  // Puddles and gravy trails sit on the dirt.
  for (const p of world.props.puddles) {
    ctx.fillStyle = p.kind === 'gravy' ? 'rgba(138,90,43,0.75)' : 'rgba(127,179,217,0.55)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.r, p.r * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.30)';
    ctx.beginPath();
    ctx.ellipse(p.x - p.r * 0.3, p.y - p.r * 0.2, p.r * 0.34, p.r * 0.16, -0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Fallen pans from the finale.
  for (const d of world.panDecals) {
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.rot);
    ctx.fillStyle = '#3C4148';
    ctx.beginPath(); ctx.ellipse(0, 0, 20, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#565D66';
    ctx.beginPath(); ctx.ellipse(0, -2, 15, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // Feathers Tom has lost along the way stay on the ground: his highlight reel.
  for (const f of world.groundFeathers) {
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.rot);
    ctx.globalAlpha = f.alpha;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, 4.4, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  for (const c of world.props.corns) drawCorn(ctx, world, c);
  if (world.props.powerup) drawPowerup(ctx, world, world.props.powerup);
  for (const item of world.props.items) drawPropItem(ctx, world, item);
  if (world.props.decoy) drawDecoy(ctx, world, world.props.decoy);

  // Night dims the scenery — never the actors, the warnings or the HUD.
  if (world.nightF > 0.02) {
    ctx.fillStyle = `rgba(22,20,58,${0.30 * world.nightF})`;
    ctx.fillRect(0, 0, CFG.CANVAS_W, CFG.CANVAS_H);
  }

  for (const h of world.hazards) drawHazard(ctx, world, h);

  for (const c of world.props.chickens) drawChicken(ctx, world, c);
  for (const p of world.props.pumpkins) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate((p.x + p.y) * 0.02);
    shadow(ctx, 0, 12, 16, 5);
    ctx.fillStyle = PALETTE.pumpkin;
    ctx.beginPath(); ctx.arc(0, 0, 15.5, 0, Math.PI * 2); ctx.fill(); outline(ctx, PALETTE.outline, 2);
    ctx.fillStyle = '#5F7A3A';
    ctx.fillRect(-2.5, -19, 5, 6);
    ctx.restore();
  }
  // Actors sorted by y so lower things overlap higher things.
  const actors = world.enemies.slice().sort((a, b) => a.y - b.y);
  let turkeyDrawn = false;
  for (const e of actors) {
    if (!turkeyDrawn && world.turkey.y < e.y) {
      drawTurkey(ctx, world, world.turkey);
      turkeyDrawn = true;
    }
    drawEnemy(ctx, world, e);
  }
  if (!turkeyDrawn) drawTurkey(ctx, world, world.turkey);
  // Caught: the net comes down over Tom for the slow-motion capture beat.
  if (world.turkey.dead && world.state === 'playing') {
    const t = world.turkey;
    ctx.strokeStyle = 'rgba(232,224,208,0.9)';
    ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(t.x - 46, t.y + i * 15);
      ctx.lineTo(t.x + 46, t.y + i * 15);
      ctx.moveTo(t.x + i * 15, t.y - 46);
      ctx.lineTo(t.x + i * 15, t.y + 46);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(t.x, t.y, 48, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawParticles(ctx, world);

  // Slow-motion vignette and the close-call white flash.
  if (world.slowmoT > 0) {
    const grad = ctx.createRadialGradient(640, 400, 320, 640, 400, 760);
    grad.addColorStop(0, 'rgba(20,10,40,0)');
    grad.addColorStop(1, 'rgba(20,10,40,0.32)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CFG.CANVAS_W, CFG.CANVAS_H);
  }
  if (world.flashA > 0.003) {
    ctx.fillStyle = `rgba(255,255,255,${world.flashA})`;
    ctx.fillRect(0, 0, CFG.CANVAS_W, CFG.CANVAS_H);
  }
}
