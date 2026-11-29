// Cinder Clash — the CPU opponent. A small reactive brain: it watches the
// gap, its meter and the opponent's state, decides every `reaction` seconds,
// and sometimes makes a mistake on purpose so lower difficulties feel human.
// It writes into a virtual pad with the same shape as the keyboard pads.

import { makeVirtualPad, clearPad } from './input.js';
import { ARENA } from './config.js';

export class CpuBrain {
  constructor(level) {
    this.level = level;
    this.pad = makeVirtualPad();
    this.thinkT = 0;
    this.plan = 'approach';
    this.planT = 0;
    this.jumpT = 0;
  }

  // Decide what to do this step. `me` and `foe` are Fighters.
  update(dt, me, foe) {
    const pad = this.pad;
    clearPad(pad);
    this.thinkT -= dt;
    this.planT -= dt;

    const gap = Math.abs(foe.x - me.x);
    const towards = foe.x > me.x ? 1 : -1;
    me.facing = towards; // the engine recomputes this too; kept for clarity
    pad.right = towards > 0;
    pad.left = towards < 0;
    pad.forward = true;

    // Re-plan on the reaction clock or when the old plan expired.
    if (this.thinkT <= 0 || this.planT <= 0) {
      this.thinkT = this.level.reaction * (0.7 + Math.random() * 0.6);
      this.planT = 0.5 + Math.random() * 0.9;
      const r = Math.random();
      const foeAttacking = ['punch', 'kick', 'special'].includes(foe.state);
      if (foeAttacking && gap < 160 && Math.random() < this.level.blockChance) {
        this.plan = 'block';
      } else if (me.meter >= 50 && gap < 420 && r < this.level.aggression * 0.55) {
        this.plan = 'special';
      } else if (gap > 150) {
        this.plan = 'approach';
      } else if (r < this.level.aggression) {
        this.plan = Math.random() < 0.6 ? 'punch' : 'kick';
      } else {
        this.plan = 'retreat';
      }
      // Mistakes: sometimes the CPU just stands there or walks the wrong way.
      if (Math.random() < this.level.mistake) this.plan = 'idle';
    }

    switch (this.plan) {
      case 'approach':
        pad.forward = true;
        pad.backward = false;
        if (gap < 130) this.plan = Math.random() < 0.6 ? 'punch' : 'kick';
        break;
      case 'retreat':
        pad.forward = false;
        pad.backward = true;
        break;
      case 'block':
        pad.backward = true;
        pad.forward = false;
        break;
      case 'punch':
        pad.punchPressed = true;
        pad.punch = true;
        break;
      case 'kick':
        pad.kickPressed = true;
        pad.kick = true;
        break;
      case 'special':
        pad.specialPressed = true;
        pad.special = true;
        break;
      case 'idle':
      default:
        pad.forward = false;
        pad.backward = false;
        break;
    }

    // Occasionally hop over a crouching or knocked-down foe, or jump in.
    if (this.jumpT > 0) this.jumpT -= dt;
    if (this.jumpT <= 0 && gap > 220 && gap < 420 && Math.random() < 0.012) {
      pad.upPressed = true;
      pad.up = true;
      this.jumpT = 1.4;
    }
    // Dash to close a long gap.
    if (gap > 480 && Math.random() < 0.02) pad.dash = towards;

    // Keep the fighter inside the arena in the pad's terms (the engine
    // clamps position anyway).
    if (me.x < ARENA.LEFT + 30) { pad.left = false; pad.right = true; }
    if (me.x > ARENA.RIGHT - 30) { pad.right = false; pad.left = true; }
    return pad;
  }
}
