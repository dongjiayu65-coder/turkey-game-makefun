// UI module: HUD panels, floating score text, big event popups, speech
// bubbles, stage banners, the tutorial strip, the title screen, the
// settlement screens with their rank stamp, the Turkey Almanac, and a
// pocket WebAudio synth for bleeps (no audio assets, everything is code).
// All copy comes from the string table in strings.js.

import { CFG, PALETTE } from './config.js';
import { STR, ALMANAC } from './strings.js';
import { clamp, lerp } from './utils.js';
import { rr, drawTurkey } from './render.js';

// Buttons are rebuilt every frame by whichever screen is showing; the game
// hit-tests clicks against this list.
export const uiButtons = [];

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(51,40,63,0.88)';
  rr(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,197,49,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function label(ctx, text, x, y, size, color, align = 'left') {
  ctx.fillStyle = color;
  ctx.font = `900 ${size}px "Trebuchet MS", "Segoe UI", Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

function bigNumber(ctx, text, x, y, size, color, align = 'left') {
  ctx.font = `900 ${size}px "Trebuchet MS", "Segoe UI", Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 5;
  ctx.strokeStyle = PALETTE.outline;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// --- HUD ----------------------------------------------------------------------------

function drawDrumstick(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.5);
  ctx.fillStyle = '#C97B3D';
  ctx.beginPath();
  ctx.ellipse(0, 0, 10 * s, 13 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.outline;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = PALETTE.ivory;
  rr(ctx, 4 * s, 8 * s, 5 * s, 13 * s, 2.5 * s);
  ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(6.5 * s, 22 * s, 3.4 * s, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawFeatherIcon(ctx, x, y, filled, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.5);
  ctx.fillStyle = filled ? color : 'rgba(120,105,90,0.5)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 6, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.outline;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
}

export function drawHUD(ctx, world) {
  const s = world.score;
  const t = world.turkey;

  // Score panel, top-left.
  panel(ctx, 16, 14, 252, 74);
  label(ctx, STR.LBL_SCORE, 32, 34, 13, 'rgba(255,248,231,0.75)');
  bigNumber(ctx, String(Math.floor(s.points)), 32, 62, 31, PALETTE.ivory);
  label(ctx, STR.LBL_BEST + ' ' + Math.floor(Math.max(s.high, s.points)), 150, 66, 13, 'rgba(255,248,231,0.6)');

  // Freak-out + multiplier panel.
  panel(ctx, 16, 98, 252, 92);
  drawDrumstick(ctx, 40, 122, 0.85);
  label(ctx, STR.LBL_FREAK, 62, 118, 12.5, 'rgba(255,248,231,0.75)');
  const full = t.freak >= CFG.FREAK_MAX;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  rr(ctx, 62, 128, 188, 15, 7);
  ctx.fill();
  const freakGrad = ctx.createLinearGradient(62, 0, 250, 0);
  freakGrad.addColorStop(0, '#FF8A3A');
  freakGrad.addColorStop(1, '#FFC531');
  ctx.fillStyle = freakGrad;
  if (t.freak > 0) {
    rr(ctx, 62, 128, Math.max(12, 188 * (t.freak / CFG.FREAK_MAX)), 15, 7);
    ctx.fill();
  }
  if (full) {
    ctx.strokeStyle = `rgba(255,197,49,${0.6 + 0.4 * Math.sin(world.realTime * 8)})`;
    ctx.lineWidth = 2.5;
    rr(ctx, 62, 128, 188, 15, 7);
    ctx.stroke();
  }
  label(ctx, STR.LBL_MULT, 32, 162, 12.5, 'rgba(255,248,231,0.75)');
  bigNumber(ctx, 'x' + s.mult.toFixed(1), 168, 164, 27, full ? '#FFD23F' : PALETTE.gold);

  // Tail feathers panel.
  panel(ctx, 16, 200, 252, 56);
  label(ctx, STR.LBL_FEATHERS, 32, 228, 12.5, 'rgba(255,248,231,0.75)');
  const cols = [PALETTE.featherA, PALETTE.featherB, PALETTE.featherC];
  for (let i = 0; i < CFG.MAX_FEATHERS; i++) {
    drawFeatherIcon(ctx, 196 + i * 24, 228, i < t.feathers, cols[i]);
  }

  // Clock / oven panel, top-center.
  if (world.finale) {
    panel(ctx, 502, 14, 276, 74);
    label(ctx, STR.LBL_OVEN, 640, 34, 13, 'rgba(255,248,231,0.75)', 'center');
    const temp = Math.round(CFG.OVEN_TEMP_MAX * clamp((world.time - CFG.T_FINALE) / (CFG.MATCH_DURATION - CFG.T_FINALE), 0, 1));
    const hot = temp > 340;
    bigNumber(ctx, temp + '°F', 640, 63, 30, hot ? '#FF6B4A' : PALETTE.gold, 'center');
  } else {
    panel(ctx, 532, 14, 216, 74);
    label(ctx, STR.LBL_TIME, 640, 34, 13, 'rgba(255,248,231,0.75)', 'center');
    const remain = Math.max(0, CFG.MATCH_DURATION - world.time);
    const mm = Math.floor(remain / 60);
    const ss = Math.floor(remain % 60);
    bigNumber(ctx, mm + ':' + String(ss).padStart(2, '0'), 640, 63, 30, PALETTE.ivory, 'center');
  }

  // Tutorial strip for the first eight seconds.
  if (world.state === 'playing' && world.time < 8.2 && !world.turkey.dead) {
    const idx = Math.min(STR.TUTORIAL.length - 1, Math.floor(world.time / (8 / STR.TUTORIAL.length)));
    const tip = STR.TUTORIAL[idx];
    ctx.font = '700 16.5px "Trebuchet MS", "Segoe UI", Arial, sans-serif';
    const w = ctx.measureText(tip).width + 44;
    panel(ctx, 640 - w / 2, 716, w, 44);
    label(ctx, tip, 640, 739, 16.5, PALETTE.ivory, 'center');
  }
}

// --- floating text, popups, bubbles, banners -------------------------------------------

export function drawFloaters(ctx, world) {
  for (const f of world.floaters) {
    const k = f.t / f.life;
    ctx.save();
    ctx.globalAlpha = 1 - k * k;
    const size = f.kind === 'mid' ? 19 : 14.5;
    ctx.font = `900 ${size}px "Trebuchet MS", Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = PALETTE.outline;
    const y = f.y - k * 44;
    ctx.strokeText(f.text, f.x, y);
    ctx.fillStyle = f.kind === 'mid' ? PALETTE.gold : PALETTE.ivory;
    ctx.fillText(f.text, f.x, y);
    ctx.restore();
  }
}

export function drawPopups(ctx, world) {
  for (const p of world.popups) {
    const inK = clamp(p.t / 0.14, 0, 1);
    const outK = clamp((p.life - p.t) / 0.3, 0, 1);
    const scale = 0.6 + 0.4 * (1 - (1 - inK) * (1 - inK));
    ctx.save();
    ctx.translate(p.x, p.y - p.t * 12);
    ctx.scale(scale, scale);
    ctx.globalAlpha = Math.min(1, outK + 0.25);
    const size = p.big ? 40 : 21;
    ctx.font = `900 ${size}px "Trebuchet MS", Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = p.big ? 8 : 5;
    ctx.strokeStyle = PALETTE.outline;
    ctx.strokeText(p.text, 0, 0);
    ctx.fillStyle = p.big ? PALETTE.gold : PALETTE.ivory;
    ctx.fillText(p.text, 0, 0);
    ctx.restore();
  }
}

export function drawBubbles(ctx, world) {
  ctx.textBaseline = 'middle';
  for (const b of world.bubbles) {
    const x = b.e ? b.e.x : b.x;
    const y = (b.e ? b.e.y - b.e.radius - 30 : b.y);
    ctx.font = '700 13.5px "Trebuchet MS", Arial, sans-serif';
    const w = Math.min(320, ctx.measureText(b.text).width + 22);
    const h = 30;
    ctx.save();
    ctx.globalAlpha = clamp(b.t / 0.18, 0, 1) * clamp((b.life - b.t) / 0.3, 0, 1);
    ctx.fillStyle = 'rgba(255,248,231,0.95)';
    rr(ctx, x - w / 2, y - h, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 6, y - 1);
    ctx.lineTo(x + 6, y - 1);
    ctx.lineTo(x, y + 8);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,248,231,0.95)';
    ctx.fill();
    ctx.fillStyle = '#3A2A1A';
    ctx.textAlign = 'center';
    // Shrink the font until a long line fits the bubble.
    let size = 13.5;
    while (ctx.measureText(b.text).width > 306 && size > 9) {
      size -= 0.7;
      ctx.font = `700 ${size}px "Trebuchet MS", Arial, sans-serif`;
    }
    ctx.fillText(b.text, x, y - h / 2 + 1);
    ctx.restore();
  }
}

export function drawBanner(ctx, world) {
  const b = world.banner;
  if (!b) return;
  const inK = clamp(b.t / 0.22, 0, 1);
  const outK = clamp((b.life - b.t) / 0.4, 0, 1);
  ctx.save();
  ctx.globalAlpha = Math.min(inK, outK + 0.15);
  const y = 168 + (1 - inK) * -16;
  ctx.font = '900 37px "Trebuchet MS", Arial, sans-serif';
  const w = ctx.measureText(b.text).width + 58;
  panel(ctx, 640 - w / 2, y - 30, w, 60);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 7;
  ctx.strokeStyle = PALETTE.outline;
  ctx.strokeText(b.text, 640, y + 1);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(b.text, 640, y + 1);
  ctx.restore();
}

export function drawAlmanacToast(ctx, world) {
  const toast = world.almanacToast;
  if (!toast) return;
  const slide = clamp(toast.t / 0.3, 0, 1);
  const outK = clamp((toast.life - toast.t) / 0.4, 0, 1);
  const w = 330;
  const px = CFG.CANVAS_W - 16 - w + (1 - slide) * (w + 30);
  ctx.save();
  ctx.globalAlpha = Math.min(1, outK + 0.2);
  panel(ctx, px, 104, w, 66);
  label(ctx, STR.LBL_ALMANAC, px + 16, 124, 11.5, 'rgba(255,248,231,0.7)');
  label(ctx, toast.entry.title, px + 16, 144, 15.5, PALETTE.gold);
  label(ctx, toast.entry.desc, px + 16, 161, 12, PALETTE.ivory);
  ctx.restore();
}

// Debug overlay: the last judged hazard distances (acceptance spot-checks).
export function drawDebug(ctx, world) {
  if (!world.debugD) return;
  ctx.font = '700 13px monospace';
  ctx.textAlign = 'center';
  for (const d of world.debugD) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    const txt = 'd=' + d.d;
    const w = ctx.measureText(txt).width + 10;
    ctx.fillRect(d.x - w / 2, d.y - 30, w, 18);
    ctx.fillStyle = '#7CFC98';
    ctx.fillText(txt, d.x, d.y - 20);
  }
}

// --- title screen --------------------------------------------------------------------------

export function drawTitle(ctx, world) {
  // A soft dusk dimmer over the yard (scenery only was already drawn).
  ctx.fillStyle = 'rgba(30,16,40,0.22)';
  ctx.fillRect(0, 0, CFG.CANVAS_W, CFG.CANVAS_H);

  // The cover scene: Tom on an upside-down roasting pan, Fred closing in.
  const panX = 640; const panY = 596;
  ctx.fillStyle = 'rgba(58,42,26,0.3)';
  ctx.beginPath(); ctx.ellipse(panX, panY + 26, 120, 16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8E979F';
  ctx.beginPath(); ctx.ellipse(panX, panY + 8, 108, 30, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PALETTE.outline; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#AEB7BE';
  ctx.beginPath(); ctx.ellipse(panX, panY + 2, 92, 22, 0, 0, Math.PI * 2); ctx.fill();
  world.titleTurkey.x = panX;
  world.titleTurkey.y = panY - 44;
  drawTurkey(ctx, world, world.titleTurkey);
  world.titleFred.x = 1064;
  world.titleFred.y = 566;
  world.titleFred.face = Math.PI;
  // (Fred himself is drawn by the caller through the enemy renderer.)

  // Title block.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 92px "Trebuchet MS", "Segoe UI", Arial, sans-serif';
  ctx.lineWidth = 16;
  ctx.strokeStyle = PALETTE.outline;
  ctx.strokeText(STR.TITLE, 640, 208);
  const grad = ctx.createLinearGradient(0, 160, 0, 256);
  grad.addColorStop(0, '#FFE066');
  grad.addColorStop(1, '#FF8A3A');
  ctx.fillStyle = grad;
  ctx.fillText(STR.TITLE, 640, 208);
  ctx.font = '700 25px "Trebuchet MS", Arial, sans-serif';
  ctx.lineWidth = 6;
  ctx.strokeText(STR.SUBTITLE, 640, 272);
  ctx.fillStyle = PALETTE.ivory;
  ctx.fillText(STR.SUBTITLE, 640, 272);

  // The one big button.
  const bw = 300; const bh = 64;
  const bx = 640 - bw / 2; const by = 648;
  const hover = world.input.x >= bx && world.input.x <= bx + bw && world.input.y >= by && world.input.y <= by + bh;
  ctx.save();
  if (hover) { ctx.translate(640, by + bh / 2); ctx.scale(1.04, 1.04); ctx.translate(-640, -(by + bh / 2)); }
  ctx.fillStyle = PALETTE.gold;
  rr(ctx, bx, by, bw, bh, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.outline;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#3A2A1A';
  ctx.font = '900 27px "Trebuchet MS", Arial, sans-serif';
  ctx.fillText(STR.START_BUTTON, 640, by + bh / 2 + 1);
  ctx.restore();
  uiButtons.push({ id: 'start', x: bx, y: by, w: bw, h: bh });

  label(ctx, STR.LOADING_TIP, 640, by + bh + 26, 14.5, 'rgba(255,248,231,0.75)', 'center');

  // High score + almanac progress, bottom corners.
  if (world.score.high > 0) {
    label(ctx, STR.LBL_BEST + ': ' + Math.floor(world.score.high), 24, 768, 15, 'rgba(255,248,231,0.85)');
  }
  const un = world.score.almanacUnlocked.size;
  const ax = 1010; const ay = 748; const aw = 246; const ah = 38;
  ctx.fillStyle = 'rgba(51,40,63,0.88)';
  rr(ctx, ax, ay, aw, ah, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,197,49,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  label(ctx, STR.LBL_ALMANAC + '  ' + un + '/' + ALMANAC.length, ax + aw / 2, ay + ah / 2 + 1, 14.5, PALETTE.ivory, 'center');
  uiButtons.push({ id: 'almanac', x: ax, y: ay, w: aw, h: ah });

  if (world.showAlmanac) drawAlmanacPanel(ctx, world);
}

function drawAlmanacPanel(ctx, world) {
  ctx.fillStyle = 'rgba(20,12,28,0.72)';
  ctx.fillRect(0, 0, CFG.CANVAS_W, CFG.CANVAS_H);
  const w = 620; const h = 520;
  const x = 640 - w / 2; const y = 140;
  panel(ctx, x, y, w, h);
  label(ctx, STR.LBL_ALMANAC, 640, y + 38, 24, PALETTE.gold, 'center');
  let row = y + 78;
  for (const entry of ALMANAC) {
    const got = world.score.almanacUnlocked.has(entry.id);
    label(ctx, got ? entry.title : '???', x + 34, row, 15.5, got ? PALETTE.ivory : 'rgba(255,248,231,0.4)');
    if (got) {
      ctx.font = '400 13px "Trebuchet MS", Arial, sans-serif';
      ctx.fillStyle = 'rgba(255,248,231,0.75)';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(entry.desc, x + w - 30, row);
      ctx.textAlign = 'left';
    }
    row += 39;
  }
  label(ctx, 'Click anywhere to close', 640, y + h - 24, 12.5, 'rgba(255,248,231,0.55)', 'center');
}

// --- settlement -------------------------------------------------------------------------------

function drawStamp(ctx, world, cx, cy) {
  const st = world.score.settlement;
  const slam = clamp(world.settleT / 0.32, 0, 1);
  const scale = 2.3 - 1.3 * (1 - (1 - slam) * (1 - slam));
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.13);
  ctx.scale(scale, scale);
  ctx.globalAlpha = clamp(slam * 1.6, 0, 1);
  const w = 300; const h = 118;
  ctx.fillStyle = 'rgba(255,248,231,0.12)';
  rr(ctx, -w / 2, -h / 2, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = st.rank === 'S' || st.rank === 'A' ? '#3F9E4D' : st.rank === 'B' ? '#3E6FB0' : '#B03A2E';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 54px "Trebuchet MS", Arial, sans-serif';
  ctx.fillStyle = ctx.strokeStyle;
  ctx.fillText(st.rank, 0, -22);
  ctx.font = '900 16.5px "Trebuchet MS", Arial, sans-serif';
  ctx.fillText(st.rankLabel, 0, 26);
  ctx.restore();
}

function settlementPanel(ctx, world, titleText, subText) {
  const st = world.score.settlement;
  const w = 480; const h = 486;
  const x = 640 - w / 2; const y = 158;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 43px "Trebuchet MS", Arial, sans-serif';
  ctx.lineWidth = 8;
  ctx.strokeStyle = PALETTE.outline;
  ctx.strokeText(titleText, 640, y + 46);
  ctx.fillStyle = st.escaped ? '#7ED491' : '#FF8A75';
  ctx.fillText(titleText, 640, y + 46);
  ctx.font = '700 15.5px "Trebuchet MS", Arial, sans-serif';
  ctx.fillStyle = PALETTE.ivory;
  ctx.fillText(subText, 640, y + 82);
  if (st.soClose) {
    ctx.font = '700 14.5px "Trebuchet MS", Arial, sans-serif';
    ctx.fillStyle = '#FFD23F';
    ctx.fillText(STR.SO_CLOSE, 640, y + 106);
  }
  // Stat + bonus lines.
  let row = y + 132;
  const s = world.score;
  const rows = [
    [STR.STAT_CLOSE_CALLS, String(s.stats.closeCalls)],
    [STR.STAT_BEST_COMBO, String(s.bestCombo)],
    [STR.STAT_FARMERS_FLATTENED, String(s.stats.farmersFlattened)],
    [STR.STAT_PUMPKINS, String(s.stats.pumpkinsWeaponized)],
    [STR.STAT_FEATHERS_LOST, String(s.stats.feathersLost)],
  ];
  for (const line of st.lines) rows.push([line.label, '+' + line.value]);
  ctx.font = '700 15.5px "Trebuchet MS", Arial, sans-serif';
  for (const [k, v] of rows) {
    ctx.fillStyle = 'rgba(255,248,231,0.8)';
    ctx.textAlign = 'left';
    ctx.fillText(k, x + 44, row);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.ivory;
    ctx.fillText(v, x + w - 44, row);
    row += 25;
  }
  ctx.textAlign = 'center';
  bigNumber(ctx, String(Math.floor(st.total)), 640, row + 16, 37, PALETTE.gold, 'center');
  if (s.isNewHigh) {
    label(ctx, STR.NEW_HIGH, 640, row + 52, 14.5, '#7ED491', 'center');
  }
  // Buttons.
  const bw = 206; const bh = 50;
  const by = y + h - 62;
  ctx.fillStyle = PALETTE.gold;
  rr(ctx, 640 - bw - 12, by, bw, bh, 13); ctx.fill();
  ctx.strokeStyle = PALETTE.outline; ctx.lineWidth = 3.5; ctx.stroke();
  ctx.fillStyle = '#3A2A1A';
  ctx.font = '900 15.5px "Trebuchet MS", Arial, sans-serif';
  ctx.fillText(STR.BTN_AGAIN, 640 - bw / 2 - 12, by + bh / 2 + 1);
  uiButtons.push({ id: 'again', x: 640 - bw - 12, y: by, w: bw, h: bh });
  ctx.fillStyle = 'rgba(255,248,231,0.92)';
  rr(ctx, 640 + 12, by, bw, bh, 13); ctx.fill();
  ctx.strokeStyle = PALETTE.outline; ctx.stroke();
  ctx.fillStyle = '#3A2A1A';
  ctx.fillText(STR.BTN_MENU, 640 + bw / 2 + 12, by + bh / 2 + 1);
  uiButtons.push({ id: 'menu', x: 640 + 12, y: by, w: bw, h: bh });
}

export function drawWinScene(ctx, world) {
  // Moonlit hill, and Tom — sunglasses on — driving off on a stolen tractor.
  const grad = ctx.createLinearGradient(0, 0, 0, 800);
  grad.addColorStop(0, '#1D1E42');
  grad.addColorStop(1, '#3A3F6E');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CFG.CANVAS_W, CFG.CANVAS_H);
  ctx.fillStyle = '#F4F1DE';
  ctx.beginPath(); ctx.arc(1050, 110, 44, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#23244A';
  ctx.beginPath();
  ctx.ellipse(420, 880, 900, 330, 0, 0, Math.PI * 2);
  ctx.fill();
  // The farm, a mess, far behind.
  ctx.fillStyle = 'rgba(10,10,26,0.8)';
  ctx.fillRect(120, 470, 120, 70);
  ctx.beginPath();
  ctx.moveTo(108, 470); ctx.lineTo(180, 428); ctx.lineTo(252, 470);
  ctx.closePath(); ctx.fill();
  // Tractor + Tom (right of the settlement panel, in the moonlight).
  const tx = 1085; const ty = 610;
  ctx.fillStyle = '#10101F';
  ctx.beginPath(); ctx.arc(tx - 40, ty + 34, 30, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(tx + 44, ty + 42, 19, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7E2A20';
  rr(ctx, tx - 52, ty - 6, 104, 40, 8); ctx.fill();
  ctx.strokeStyle = PALETTE.outline; ctx.lineWidth = 3; ctx.stroke();
  world.titleTurkey.x = tx - 6;
  world.titleTurkey.y = ty - 40;
  world.titleTurkey.face = 0.5;
  drawTurkey(ctx, world, world.titleTurkey);
  // Sunglasses.
  ctx.fillStyle = '#14100C';
  const hx = world.titleTurkey.x + 6;
  const hy = world.titleTurkey.y - 33;
  rr(ctx, hx - 15, hy - 6, 30, 11, 4);
  ctx.fill();
  settlementPanel(ctx, world, STR.WIN_TITLE, STR.WIN_SUB);
  drawStamp(ctx, world, 1010, 210);
}

export function drawLoseScene(ctx, world) {
  const grad = ctx.createLinearGradient(0, 0, 0, 800);
  grad.addColorStop(0, '#241A20');
  grad.addColorStop(1, '#453023');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CFG.CANVAS_W, CFG.CANVAS_H);
  // The dining table and the pan, left of the settlement panel.
  ctx.fillStyle = '#5D4630';
  rr(ctx, 40, 560, 350, 30, 6); ctx.fill();
  ctx.fillStyle = '#8E979F';
  ctx.beginPath(); ctx.ellipse(215, 548, 170, 52, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PALETTE.outline; ctx.lineWidth = 3.5; ctx.stroke();
  ctx.fillStyle = '#AEB7BE';
  ctx.beginPath(); ctx.ellipse(215, 538, 150, 42, 0, 0, Math.PI * 2); ctx.fill();
  // Tom in the pan, wearing the chef's hat, deeply unimpressed, blinking.
  world.titleTurkey.x = 215;
  world.titleTurkey.y = 512;
  world.titleTurkey.face = -Math.PI / 2;
  drawTurkey(ctx, world, world.titleTurkey);
  const blinkNow = Math.sin(world.realTime * 1.4) > 0.92;
  ctx.fillStyle = PALETTE.chefWhite;
  rr(ctx, 197, 448, 36, 26, 5); ctx.fill();
  ctx.strokeStyle = PALETTE.outline; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(215, 446, 30, 13, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  if (blinkNow) {
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(203, 475); ctx.lineTo(215, 475);
    ctx.moveTo(219, 474); ctx.lineTo(229, 474);
    ctx.stroke();
  }
  settlementPanel(ctx, world, STR.LOSE_TITLE, STR.LOSE_SUB);
  drawStamp(ctx, world, 1010, 210);
}

export function drawPause(ctx, world) {
  ctx.fillStyle = 'rgba(18,10,26,0.55)';
  ctx.fillRect(0, 0, CFG.CANVAS_W, CFG.CANVAS_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 54px "Trebuchet MS", Arial, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = PALETTE.outline;
  ctx.strokeText(STR.PAUSED, 640, 380);
  ctx.fillStyle = PALETTE.ivory;
  ctx.fillText(STR.PAUSED, 640, 380);
  label(ctx, STR.PAUSED_HINT, 640, 428, 16, 'rgba(255,248,231,0.8)', 'center');
  void world;
}

// --- tiny synth --------------------------------------------------------------------------------

export function createSfx() {
  let ac = null;
  function ensure() {
    if (ac) return ac;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ac = new AC();
    } catch (err) { ac = null; }
    return ac;
  }
  function tone(freq0, freq1, dur, type, gain) {
    const ctx = ensure();
    if (!ctx) return;
    try {
      const t0 = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq0, t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq1), t0 + dur);
      g.gain.setValueAtTime(gain, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(g).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch (err) { /* audio is garnish */ }
  }
  return {
    unlock() { ensure(); if (ac && ac.state === 'suspended') ac.resume(); },
    play(name) {
      if (!ac) return;
      if (name === 'dash') tone(300, 90, 0.16, 'sine', 0.16);
      else if (name === 'close') { tone(880, 880, 0.09, 'triangle', 0.14); setTimeout(() => tone(1318, 1318, 0.12, 'triangle', 0.12), 55); }
      else if (name === 'perfect') { tone(784, 784, 0.08, 'triangle', 0.13); setTimeout(() => tone(1046, 1046, 0.08, 'triangle', 0.13), 60); setTimeout(() => tone(1568, 1568, 0.14, 'triangle', 0.13), 120); }
      else if (name === 'hurt') tone(160, 60, 0.22, 'square', 0.12);
      else if (name === 'corn') tone(620, 900, 0.07, 'sine', 0.12);
      else if (name === 'chain') tone(420, 990, 0.16, 'triangle', 0.13);
      else if (name === 'turbo') tone(180, 880, 0.3, 'sawtooth', 0.08);
      else if (name === 'boom') tone(120, 38, 0.3, 'square', 0.16);
      else if (name === 'slip') tone(700, 180, 0.28, 'sine', 0.1);
      else if (name === 'launch') tone(240, 980, 0.2, 'sine', 0.1);
      else if (name === 'thud') tone(140, 70, 0.1, 'sine', 0.14);
      else if (name === 'horn') { tone(392, 392, 0.12, 'square', 0.08); setTimeout(() => tone(392, 392, 0.16, 'square', 0.08), 150); }
      else if (name === 'bark') { tone(300, 140, 0.07, 'square', 0.1); setTimeout(() => tone(300, 140, 0.07, 'square', 0.1), 110); }
      else if (name === 'tractor') tone(82, 82, 0.4, 'sawtooth', 0.06);
    },
  };
}
