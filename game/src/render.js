// Cinder Clash — everything drawn on the canvas: the two stages, the HUD,
// and every menu screen. The engine owns the rules; this module owns the
// look. All art is procedural: gradients, shapes and the fighters from
// fighters.js.

import { VIEW, ARENA, ROSTER, STAGES, CPU_LEVELS, FIGHT } from './config.js';
import { drawFighter } from './fighters.js';

export function lerp(a, b, t) { return a + (b - a) * t; }

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, colour, align = 'center', font = 'bold') {
  ctx.fillStyle = colour;
  ctx.font = `${font} ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function textStroke(ctx, str, x, y, size, colour, stroke, align = 'center') {
  ctx.font = `bold ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(2, size / 8);
  ctx.strokeStyle = stroke;
  ctx.strokeText(str, x, y);
  ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
}

// --- Stages ---------------------------------------------------------------

export function drawStage(ctx, stage, t, ambient) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.H);
  stage.sky.forEach((c, i) => g.addColorStop(i / (stage.sky.length - 1), c));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);

  if (stage.id === 'forge') {
    // Distant forge glow and chimney silhouettes.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(120, 210, 90, 402);
    ctx.fillRect(980, 170, 110, 442);
    ctx.fillRect(620, 260, 60, 352);
    const glow = ctx.createRadialGradient(640, 470, 20, 640, 470, 420);
    glow.addColorStop(0, 'rgba(255,122,26,0.55)');
    glow.addColorStop(1, 'rgba(255,122,26,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(220, 60, 840, 560);
    // The furnace mouth.
    ctx.fillStyle = '#1a0d08';
    roundRect(ctx, 560, 420, 160, 110, 12);
    ctx.fill();
    ctx.fillStyle = '#ff7a1a';
    roundRect(ctx, 580, 450, 120, 60, 8);
    ctx.fill();
    ctx.fillStyle = '#ffd23d';
    roundRect(ctx, 596, 462, 88, 36, 6);
    ctx.fill();
    // Anvil.
    ctx.fillStyle = '#20242e';
    ctx.fillRect(180, 540, 120, 18);
    ctx.fillRect(215, 558, 50, 54);
    ctx.fillStyle = '#3a4152';
    ctx.fillRect(180, 532, 120, 10);
  } else {
    // Storm pier: skyline, rain haze, pier posts and a lighthouse beam.
    ctx.fillStyle = 'rgba(6,12,22,0.55)';
    for (let i = 0; i < 7; i += 1) {
      const bx = 60 + i * 170;
      const bh = 150 + ((i * 67) % 140);
      ctx.fillRect(bx, 420 - bh, 110, bh + 192);
    }
    // Lighthouse beam sweeping slowly.
    const ang = Math.sin(t * 0.25) * 0.5;
    ctx.save();
    ctx.translate(1120, 130);
    ctx.rotate(ang + 0.5);
    const beam = ctx.createLinearGradient(0, 0, 500, 0);
    beam.addColorStop(0, 'rgba(255,244,180,0.28)');
    beam.addColorStop(1, 'rgba(255,244,180,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(0, -8); ctx.lineTo(500, -70); ctx.lineTo(500, 70); ctx.lineTo(0, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#0b1524';
    ctx.fillRect(1100, 60, 40, 130);
    ctx.fillStyle = '#ffe9a8';
    circle(ctx, 1120, 52, 10, '#ffe9a8');
    // Pier posts under the floor.
    ctx.fillStyle = '#101a28';
    for (let x = 120; x < VIEW.W; x += 180) ctx.fillRect(x, ARENA.FLOOR_Y, 26, VIEW.H - ARENA.FLOOR_Y);
  }

  // Floor.
  const fg = ctx.createLinearGradient(0, ARENA.FLOOR_Y, 0, VIEW.H);
  fg.addColorStop(0, stage.floor);
  fg.addColorStop(1, '#0a0810');
  ctx.fillStyle = fg;
  ctx.fillRect(0, ARENA.FLOOR_Y, VIEW.W, VIEW.H - ARENA.FLOOR_Y);
  ctx.fillStyle = stage.floorLine;
  ctx.fillRect(0, ARENA.FLOOR_Y, VIEW.W, 3);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let x = 40; x < VIEW.W; x += 120) ctx.fillRect(x, ARENA.FLOOR_Y + 14, 70, 2);

  // Ambient motes: embers rising in the forge, rain streaks on the pier.
  for (const m of ambient) {
    if (stage.embers) {
      ctx.globalAlpha = m.a;
      circle(ctx, m.x, m.y, m.r, m.c);
      ctx.globalAlpha = 1;
    } else {
      ctx.strokeStyle = 'rgba(160,200,255,0.4)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(m.x - 6, m.y + 16);
      ctx.stroke();
    }
  }
}

function circle(ctx, x, y, r, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

// --- HUD ------------------------------------------------------------------

function healthBar(ctx, x, y, w, frac, flip, colour) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  roundRect(ctx, x - 3, y - 3, w + 6, 26, 6);
  ctx.fill();
  ctx.fillStyle = '#3a0d0d';
  roundRect(ctx, x, y, w, 20, 4);
  ctx.fill();
  const fw = Math.max(0, w * frac);
  const bx = flip ? x + w - fw : x;
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, '#ffe14d');
  grad.addColorStop(1, colour);
  ctx.fillStyle = grad;
  roundRect(ctx, bx, y, fw, 20, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(bx, y, fw, 4);
}

function meterBar(ctx, x, y, w, frac, flip, colour) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  roundRect(ctx, x - 2, y - 2, w + 4, 12, 5);
  ctx.fill();
  const fw = Math.max(0, w * frac);
  ctx.fillStyle = colour;
  roundRect(ctx, flip ? x + w - fw : x, y, fw, 8, 3);
  ctx.fill();
  if (frac >= 0.5) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px Verdana, sans-serif';
    ctx.textAlign = flip ? 'right' : 'left';
    ctx.fillText('SPECIAL READY', flip ? x + w : x, y - 8);
  }
}

export function drawHud(ctx, match) {
  const { p1, p2 } = match;
  // Names.
  text(ctx, `P1 · ${p1.def.name}`, 60, 34, 20, '#ffffff', 'left');
  text(ctx, `${p2.def.name} · P2`, VIEW.W - 60, 34, 20, '#ffffff', 'right');
  // Health bars (P2 drains right-to-left).
  healthBar(ctx, 60, 52, 480, p1.hp / p1.maxHp, false, '#ff5a3c');
  healthBar(ctx, VIEW.W - 540, 52, 480, p2.hp / p2.maxHp, true, '#4db2ff');
  // Round pips.
  for (let i = 0; i < FIGHT.ROUNDS_TO_WIN; i += 1) {
    circle(ctx, 560 + i * 26, 62, 9, i < p1.wins ? '#ffd23d' : 'rgba(255,255,255,0.18)', '#ffd23d');
    circle(ctx, VIEW.W - 560 - i * 26, 62, 9, i < p2.wins ? '#ffd23d' : 'rgba(255,255,255,0.18)', '#ffd23d');
  }
  // Timer.
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, VIEW.W / 2 - 42, 34, 84, 52, 8);
  ctx.fill();
  text(ctx, String(Math.max(0, Math.ceil(match.timer))), VIEW.W / 2, 61, 34, '#ffffff');
  // Meter bars.
  meterBar(ctx, 60, 86, 220, p1.meter / FIGHT.MAX_METER, false, p1.def.palette.glow);
  meterBar(ctx, VIEW.W - 280, 86, 220, p2.meter / FIGHT.MAX_METER, true, p2.def.palette.glow);
  // Round label.
  text(ctx, `ROUND ${match.round}`, VIEW.W / 2, 104, 13, 'rgba(255,255,255,0.75)');
  // Stage name, bottom-left, subtle.
  text(ctx, match.stage.name, 60, VIEW.H - 26, 13, 'rgba(255,255,255,0.45)', 'left');
}

// --- Fighters, particles, projectiles --------------------------------------

export function drawFight(ctx, match) {
  const { p1, p2 } = match;
  // Projectiles under the fighters.
  for (const pr of match.projectiles) {
    ctx.save();
    ctx.shadowColor = pr.colour;
    ctx.shadowBlur = 22;
    ctx.fillStyle = pr.colour;
    ctx.beginPath();
    ctx.arc(pr.x, pr.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(pr.x, pr.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  drawFighter(ctx, p1.def, p1.pose(), p1.facing, p1.x, ARENA.FLOOR_Y - p1.y);
  drawFighter(ctx, p2.def, p2.pose(), p2.facing, p2.x, ARENA.FLOOR_Y - p2.y);
  // Particles.
  for (const pt of match.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    circle(ctx, pt.x, pt.y, pt.size, pt.colour);
  }
  ctx.globalAlpha = 1;
  // Damage numbers.
  for (const n of match.numbers) {
    ctx.globalAlpha = Math.max(0, n.life / n.max);
    textStroke(ctx, n.text, n.x, n.y, n.text.includes('HITS') ? 26 : 30, n.colour, 'rgba(0,0,0,0.8)');
  }
  ctx.globalAlpha = 1;
}

// --- Banners and menus ------------------------------------------------------

export function drawBanner(ctx, main, sub) {
  const cx = VIEW.W / 2;
  const cy = VIEW.H / 2 - 60;
  ctx.save();
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = 'rgba(8,6,14,0.55)';
  ctx.fillRect(0, cy - 74, VIEW.W, 148);
  ctx.restore();
  textStroke(ctx, main, cx, cy - 8, 84, '#ffd23d', '#7a1d00');
  if (sub) text(ctx, sub, cx, cy + 52, 22, '#ffffff');
}

export function drawTitle(ctx, t) {
  const cx = VIEW.W / 2;
  textStroke(ctx, 'CINDER', cx, 168, 110, '#ff7a1a', '#3d0d00');
  textStroke(ctx, 'CLASH', cx, 268, 110, '#ffd23d', '#3d0d00');
  text(ctx, 'A TWO-PLAYER FIGHTING GAME', cx, 348, 22, '#f2ead9');
  text(ctx, 'Four fighters · Two stages · Best of three rounds', cx, 380, 16, '#b9aec9');
  const blink = Math.sin(t * 4) > -0.2;
  if (blink) text(ctx, 'Press ENTER — versus a friend, or against the CPU', cx, 470, 20, '#ffffff');
  text(ctx, 'P1  WASD move · F punch · G kick · H special', cx, 540, 15, '#b9aec9');
  text(ctx, 'P2  Arrows move · J punch · K kick · L special', cx, 566, 15, '#b9aec9');
  text(ctx, 'Hold away to block · Double-tap forward to dash · M mute · Esc pause', cx, 592, 15, '#b9aec9');
}

export function drawMode(ctx, sel) {
  ctx.fillStyle = 'rgba(8,6,14,0.55)';
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);
  const cx = VIEW.W / 2;
  textStroke(ctx, 'CHOOSE YOUR BATTLE', cx, 120, 44, '#ffd23d', '#3d0d00');
  const modes = [
    { id: 'cpu', title: 'VS CPU', desc: 'Fight the machine — pick a difficulty.' },
    { id: 'versus', title: 'VS FRIEND', desc: 'Two players, one keyboard.' },
  ];
  modes.forEach((m, i) => {
    const y = 230 + i * 120;
    const active = sel.mode === i;
    ctx.fillStyle = active ? 'rgba(255,122,26,0.22)' : 'rgba(0,0,0,0.45)';
    roundRect(ctx, cx - 320, y - 48, 640, 96, 12);
    ctx.fill();
    ctx.strokeStyle = active ? '#ffb35c' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = active ? 3 : 1.5;
    roundRect(ctx, cx - 320, y - 48, 640, 96, 12);
    ctx.stroke();
    text(ctx, m.title, cx, y - 12, 30, active ? '#ffd23d' : '#ffffff');
    text(ctx, m.desc, cx, y + 22, 16, '#b9aec9');
  });
  if (sel.mode === 0) {
    text(ctx, 'Difficulty', cx, 500, 18, '#ffffff');
    CPU_LEVELS.forEach((lvl, i) => {
      const x = cx + (i - 1) * 190;
      const active = sel.difficulty === i;
      ctx.fillStyle = active ? '#ff7a1a' : 'rgba(0,0,0,0.5)';
      roundRect(ctx, x - 80, 522, 160, 44, 10);
      ctx.fill();
      text(ctx, lvl.name, x, 545, 18, active ? '#1a1210' : '#ffffff');
    });
  }
  text(ctx, '↑ ↓ choose · Enter confirm', cx, 620, 15, '#b9aec9');
}

export function drawSelect(ctx, sel, t) {
  ctx.fillStyle = 'rgba(8,6,14,0.55)';
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);
  const cx = VIEW.W / 2;
  textStroke(ctx, sel.step === 0 ? 'PLAYER 1 — CHOOSE YOUR FIGHTER' : 'PLAYER 2 — CHOOSE YOUR FIGHTER', cx, 92, 34, '#ffd23d', '#3d0d00');
  const cardW = 250;
  const gap = 26;
  const total = ROSTER.length * cardW + (ROSTER.length - 1) * gap;
  ROSTER.forEach((def, i) => {
    const x = cx - total / 2 + i * (cardW + gap);
    const y = 150;
    const active = sel.cursor === i;
    const picked = sel.p1 === i || sel.p2 === i;
    ctx.fillStyle = active ? 'rgba(255,122,26,0.25)' : 'rgba(0,0,0,0.5)';
    roundRect(ctx, x, y, cardW, 330, 14);
    ctx.fill();
    ctx.strokeStyle = picked ? def.palette.glow : active ? '#ffb35c' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = active || picked ? 3 : 1.5;
    roundRect(ctx, x, y, cardW, 330, 14);
    ctx.stroke();
    // Fighter portrait: the real in-game figure, mid idle-bob.
    drawFighter(ctx, def, { walkPhase: t * 2 + i, specialReady: false }, 1, x + cardW / 2, y + 250);
    text(ctx, def.name, x + cardW / 2, y + 285, 26, '#ffffff');
    text(ctx, def.title, x + cardW / 2, y + 312, 13, def.palette.trim);
    if (picked) text(ctx, sel.p1 === i ? '◀ P1' : 'P2 ▶', x + cardW / 2, y + 34, 16, def.palette.glow);
  });
  const def = ROSTER[sel.cursor];
  text(ctx, `"${def.quote}"`, cx, 520, 18, '#f2ead9');
  text(ctx, `Special: ${def.special.name} — ${def.special.blurb}`, cx, 550, 15, '#b9aec9');
  text(ctx, `Speed ${'●'.repeat(Math.round(def.speed * 3))}   Power ${'●'.repeat(Math.round(def.power * 3))}   Health ${def.hp}`, cx, 580, 15, '#b9aec9');
  text(ctx, sel.step === 0 ? '← → choose · Enter lock in P1' : '← → choose · Enter lock in P2 · Esc back', cx, 630, 15, '#b9aec9');
}

export function drawStagePick(ctx, sel) {
  ctx.fillStyle = 'rgba(8,6,14,0.55)';
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);
  const cx = VIEW.W / 2;
  textStroke(ctx, 'CHOOSE THE STAGE', cx, 120, 44, '#ffd23d', '#3d0d00');
  STAGES.forEach((st, i) => {
    const y = 230 + i * 130;
    const active = sel.stage === i;
    ctx.fillStyle = active ? 'rgba(255,122,26,0.22)' : 'rgba(0,0,0,0.45)';
    roundRect(ctx, cx - 360, y - 52, 720, 104, 12);
    ctx.fill();
    ctx.strokeStyle = active ? st.accent : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = active ? 3 : 1.5;
    roundRect(ctx, cx - 360, y - 52, 720, 104, 12);
    ctx.stroke();
    text(ctx, st.name, cx, y - 14, 30, active ? '#ffffff' : '#f2ead9');
    text(ctx, st.sub, cx, y + 22, 16, '#b9aec9');
  });
  text(ctx, '↑ ↓ choose · Enter fight', cx, 620, 15, '#b9aec9');
}

export function drawResult(ctx, match, mode) {
  const cx = VIEW.W / 2;
  const w = match.winner;
  const name = w ? w.def.name : 'NOBODY';
  textStroke(ctx, `${name} WINS`, cx, 200, 72, '#ffd23d', '#3d0d00');
  text(ctx, `${w ? w.def.title : ''} takes the match ${w ? w.wins : 0}–${match.loser ? match.loser.wins : 0}`, cx, 280, 20, '#ffffff');
  text(ctx, mode === 'cpu' ? 'Rematch? Press Enter to fight again.' : 'Press Enter for a rematch, or Esc for the title screen.', cx, 340, 16, '#b9aec9');
  text(ctx, 'R to change fighters · Esc title screen', cx, 372, 15, '#b9aec9');
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);
  textStroke(ctx, 'PAUSED', VIEW.W / 2, VIEW.H / 2 - 10, 64, '#ffffff', '#000000');
  text(ctx, 'Esc resume · M mute', VIEW.W / 2, VIEW.H / 2 + 56, 18, '#b9aec9');
}
