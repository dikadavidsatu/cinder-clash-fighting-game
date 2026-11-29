// Cinder Clash — the fighters as they look on screen.
// Every character is drawn procedurally from its roster palette: no image
// files, no borrowed art. Each fighter has a distinct build (height and
// shoulder width), a signature extra (headband, armour plates, scarf, hood)
// and a glow colour that tints its attacks.

import { ROSTER } from './config.js';

export function fighterById(id) {
  return ROSTER.find((f) => f.id === id) || ROSTER[0];
}

// Build per-fighter proportions from the roster numbers.
function build(def) {
  const heavy = def.id === 'flint';
  const light = def.id === 'gale';
  return {
    height: heavy ? 148 : light ? 138 : 144,
    shoulders: heavy ? 58 : light ? 40 : 48,
    hips: heavy ? 50 : 38,
    headR: heavy ? 17 : 15,
  };
}

function limb(ctx, x1, y1, x2, y2, w, colour) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function circle(ctx, x, y, r, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

// pose: { crouch 0..1, punch 0..1, kick 0..1, lean (px), jump (0..1),
//         block bool, hurt bool, down bool, spin 0..1, special bool,
//         walkPhase (radians), flash bool }
// `facing` is +1 (right) or -1. `x` is the fighter's centre, `groundY` the
// floor line; the figure is drawn standing on it.
export function drawFighter(ctx, def, pose, facing, x, groundY) {
  const p = def.palette;
  const b = build(def);
  const dir = facing;
  const crouch = pose.crouch || 0;
  const bob = Math.sin((pose.walkPhase || 0) * 2) * 2;
  const squash = 1 - crouch * 0.22;
  const h = b.height * squash;
  const hipY = groundY - h * 0.42 - (pose.jump ? pose.jump * 46 : 0);
  const shoulderY = hipY - h * 0.42;
  const headY = shoulderY - b.headR - 6;
  const lean = (pose.lean || 0) + (pose.hurt ? -10 * dir : 0) + (pose.punch ? 8 * dir : 0);
  const cx = x + lean;

  ctx.save();
  if (pose.down) {
    // Knocked out: lying flat, head toward the side they fell from.
    ctx.translate(x, groundY - 14);
    ctx.rotate(-dir * 0.08);
    ctx.fillStyle = p.dark;
    ctx.beginPath();
    ctx.ellipse(0, 0, 62, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    limb(ctx, -dir * 46, -4, -dir * 78, 2, 13, p.cloth);
    limb(ctx, dir * 40, -4, dir * 74, 4, 13, p.cloth);
    circle(ctx, dir * 56, -8, b.headR, p.skin);
    ctx.fillStyle = p.trim;
    ctx.beginPath();
    ctx.arc(dir * 56, -8, b.headR, Math.PI, Math.PI * 2);
    ctx.fill();
    // dizzy stars
    ctx.fillStyle = p.glow;
    for (let i = 0; i < 3; i += 1) {
      const a = -Math.PI / 2 + (i - 1) * 0.5;
      circle(ctx, dir * 56 + Math.cos(a) * 26, -26 + Math.sin(a) * 10, 3, p.glow);
    }
    ctx.restore();
    return;
  }

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, groundY + 4, 52 - (pose.jump ? pose.jump * 22 : 0), 8, 0, 0, Math.PI * 2);
  ctx.fill();

  const flash = pose.flash;
  const skin = flash ? '#ffffff' : p.skin;
  const cloth = flash ? '#ffffff' : p.cloth;
  const trim = flash ? '#ffe9a8' : p.trim;

  // Back leg, then front leg (kick extends the front leg forward).
  const legSwing = Math.sin(pose.walkPhase || 0) * 10;
  const kickExt = (pose.kick || 0) * 62;
  limb(ctx, cx, hipY, cx - dir * 16 + legSwing, groundY, 13, p.dark);
  limb(ctx, cx, hipY, cx + dir * (18 + kickExt), groundY - kickExt * 0.35, 13, cloth);

  // Torso: a tapered shape in the fighter's cloth colour.
  ctx.fillStyle = cloth;
  ctx.beginPath();
  ctx.moveTo(cx - b.shoulders / 2, shoulderY);
  ctx.lineTo(cx + b.shoulders / 2, shoulderY);
  ctx.lineTo(cx + b.hips / 2, hipY + 6);
  ctx.lineTo(cx - b.hips / 2, hipY + 6);
  ctx.closePath();
  ctx.fill();
  // Belt / trim stripe.
  ctx.fillStyle = trim;
  ctx.fillRect(cx - b.hips / 2, hipY - 2, b.hips, 5);

  // Back arm (guard), then the striking arm.
  const guardY = shoulderY + 16;
  const punchExt = (pose.punch || 0) * 58;
  const spin = pose.spin || 0;
  if (spin > 0) {
    // Spinning special: both arms out, body blurred by a motion arc.
    ctx.strokeStyle = p.glow;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, shoulderY + 20, 44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  limb(ctx, cx - dir * 8, guardY, cx - dir * 26, guardY + 18, 11, p.dark);
  const armY = guardY + (pose.block ? -6 : 4);
  limb(ctx, cx + dir * 6, armY, cx + dir * (26 + punchExt), armY + (pose.kick ? 6 : 2), 11, skin);
  // Glowing fist when the arm is extended or a special is running.
  if (punchExt > 12 || pose.special) {
    ctx.save();
    ctx.shadowColor = p.glow;
    ctx.shadowBlur = 18;
    circle(ctx, cx + dir * (30 + punchExt), armY + 2, pose.special ? 13 : 9, p.glow);
    ctx.restore();
  }

  // Head.
  circle(ctx, cx, headY, b.headR, skin);
  // Headband / hood / helm per fighter.
  ctx.fillStyle = trim;
  if (def.id === 'ash') {
    ctx.fillRect(cx - b.headR, headY - 6, b.headR * 2, 6);
    // trailing band
    ctx.beginPath();
    ctx.moveTo(cx - dir * b.headR, headY - 4);
    ctx.lineTo(cx - dir * (b.headR + 22) + Math.sin((pose.walkPhase || 0) * 3) * 4, headY + 2);
    ctx.lineTo(cx - dir * b.headR, headY + 2);
    ctx.closePath();
    ctx.fill();
  } else if (def.id === 'flint') {
    ctx.fillStyle = p.trim;
    ctx.beginPath();
    ctx.arc(cx, headY - 2, b.headR + 1, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(cx - b.headR, headY - 8, b.headR * 2, 4);
  } else if (def.id === 'gale') {
    // scarf flowing behind
    ctx.strokeStyle = trim;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(cx - dir * 6, headY + 8);
    ctx.quadraticCurveTo(cx - dir * 34, headY + 2 + Math.sin((pose.walkPhase || 0) * 4) * 5, cx - dir * 52, headY + 10);
    ctx.stroke();
  } else {
    // Lumen's hood
    ctx.fillStyle = cloth;
    ctx.beginPath();
    ctx.arc(cx, headY - 2, b.headR + 3, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fill();
    ctx.fillStyle = p.glow;
    circle(ctx, cx + dir * 6, headY - 1, 3, p.glow);
  }
  // Eye: a single determined dot on the facing side.
  ctx.fillStyle = '#1a1210';
  circle(ctx, cx + dir * 6, headY - 2, 2.4, '#1a1210');

  // Block shimmer.
  if (pose.block) {
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = p.glow;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx + dir * 26, shoulderY + 22, 34, -Math.PI / 2.4, Math.PI / 2.4);
    ctx.stroke();
    ctx.restore();
  }

  // Idle bob: handled by the caller through walkPhase; add a subtle glow
  // under a fighter whose special is ready.
  if (pose.specialReady) {
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.15 * Math.sin((pose.walkPhase || 0) * 3);
    ctx.fillStyle = p.glow;
    ctx.beginPath();
    ctx.ellipse(cx, groundY + 4, 58, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}
