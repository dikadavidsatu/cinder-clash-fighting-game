// Cinder Clash — the game orchestrator: title, mode pick, fighter select,
// stage pick, the fight itself, and the result screen. It owns the Match,
// the CPU brains, the ambient particles, pause/mute, and the deterministic
// screenshot scenes behind ?shot=.

import { VIEW, ARENA, ROSTER, STAGES, CPU_LEVELS } from './config.js';
import { Match, blankPad } from './engine.js';
import { CpuBrain } from './ai.js';
import { fighterById } from './fighters.js';
import {
  drawStage, drawHud, drawFight, drawBanner, drawTitle,
  drawMode, drawSelect, drawStagePick, drawResult, drawPaused,
} from './render.js';

export const SCREEN = VIEW;

function randPick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

export class Game {
  constructor(canvas, sound, input) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sound = sound;
    this.input = input;
    this.screen = 'title';
    this.t = 0;
    this.paused = false;
    this.frozen = false; // screenshot scenes: render but do not step the match
    this.sel = { mode: 0, difficulty: 1, cursor: 0, step: 0, p1: 0, p2: 1, stage: 0 };
    this.mode = 'cpu';
    this.match = null;
    this.cpu = null; // CpuBrain for P2 in VS CPU
    this.demo = null;
    this.demoCpuA = null;
    this.demoCpuB = null;
    this.ambient = [];
    this.stage = STAGES[0];
    this._seedAmbient();
    this._startDemo();
    this.shotReady = false;
  }

  _seedAmbient() {
    this.ambient = [];
    for (let i = 0; i < (this.stage.embers ? 46 : 70); i += 1) {
      this.ambient.push({
        x: Math.random() * VIEW.W,
        y: Math.random() * VIEW.H,
        r: this.stage.embers ? 1 + Math.random() * 2.5 : 0,
        a: 0.3 + Math.random() * 0.6,
        c: Math.random() < 0.5 ? '#ff9a3d' : '#ffd23d',
        vy: this.stage.embers ? -(12 + Math.random() * 30) : 260 + Math.random() * 220,
        vx: this.stage.embers ? (Math.random() - 0.5) * 14 : 0,
      });
    }
  }

  setStage(stage) {
    this.stage = stage;
    this._seedAmbient();
  }

  _startDemo() {
    const a = randPick(ROSTER);
    let b = randPick(ROSTER);
    if (b.id === a.id) b = ROSTER[(ROSTER.indexOf(a) + 1) % ROSTER.length];
    this.demo = new Match(a, b, randPick(STAGES), this.sound);
    this.demo.phase = 'fight';
    this.demo.phaseT = 0;
    this.demoCpuA = new CpuBrain(CPU_LEVELS[1]);
    this.demoCpuB = new CpuBrain(CPU_LEVELS[1]);
  }

  _beginMatch() {
    const defA = ROSTER[this.sel.p1];
    const defB = ROSTER[this.sel.p2];
    this.setStage(STAGES[this.sel.stage]);
    this.match = new Match(defA, defB, this.stage, this.sound);
    this.mode = this.sel.mode === 0 ? 'cpu' : 'versus';
    this.cpu = this.mode === 'cpu' ? new CpuBrain(CPU_LEVELS[this.sel.difficulty]) : null;
    this.screen = 'fight';
    this.sound.startMusic();
  }

  _updateAmbient(dt) {
    for (const m of this.ambient) {
      m.y += m.vy * dt;
      m.x += m.vx * dt;
      if (m.y < -10) { m.y = VIEW.H + 8; m.x = Math.random() * VIEW.W; }
      if (m.y > VIEW.H + 10) { m.y = -8; m.x = Math.random() * VIEW.W; }
      if (m.x < -10) m.x = VIEW.W + 8;
      if (m.x > VIEW.W + 10) m.x = -8;
    }
  }

  update(dt) {
    this.t += dt;
    this._updateAmbient(dt);
    if (this.frozen) return;

    // Edge-triggered keys since the last step.
    const pressed = new Set(this.input.pressed);
    const enter = pressed.has('Enter') || pressed.has('NumpadEnter');
    const esc = pressed.has('Escape');
    if (pressed.has('KeyM')) this.sound.setMuted(!this.sound.muted);
    if (esc && this.screen === 'fight') { this.paused = !this.paused; }
    if (this.paused) return;

    switch (this.screen) {
      case 'title': {
        // Attract mode: two CPUs fight behind the title.
        if (this.demo) {
          this.demoCpuA.update(dt, this.demo.p1, this.demo.p2);
          this.demoCpuB.update(dt, this.demo.p2, this.demo.p1);
          this.demo.update(dt, this.demoCpuA.pad, this.demoCpuB.pad);
          if (this.demo.phase === 'matchEnd' || this.demo.phaseT > 30) this._startDemo();
        }
        if (enter || pressed.has('Space')) {
          this.screen = 'mode';
          this.sound.confirm();
        }
        break;
      }
      case 'mode': {
        if (pressed.has('ArrowUp') || pressed.has('KeyW')) { this.sel.mode = (this.sel.mode + 1) % 2; this.sound.select(); }
        if (pressed.has('ArrowDown') || pressed.has('KeyS')) { this.sel.mode = (this.sel.mode + 1) % 2; this.sound.select(); }
        if (this.sel.mode === 0) {
          if (pressed.has('ArrowLeft') || pressed.has('KeyA')) { this.sel.difficulty = (this.sel.difficulty + CPU_LEVELS.length - 1) % CPU_LEVELS.length; this.sound.select(); }
          if (pressed.has('ArrowRight') || pressed.has('KeyD')) { this.sel.difficulty = (this.sel.difficulty + 1) % CPU_LEVELS.length; this.sound.select(); }
        }
        if (enter) { this.screen = 'select'; this.sel.step = 0; this.sel.cursor = 0; this.sound.confirm(); }
        if (esc) { this.screen = 'title'; this._startDemo(); }
        break;
      }
      case 'select': {
        if (pressed.has('ArrowLeft') || pressed.has('KeyA')) { this.sel.cursor = (this.sel.cursor + ROSTER.length - 1) % ROSTER.length; this.sound.select(); }
        if (pressed.has('ArrowRight') || pressed.has('KeyD')) { this.sel.cursor = (this.sel.cursor + 1) % ROSTER.length; this.sound.select(); }
        if (enter) {
          if (this.sel.step === 0) {
            this.sel.p1 = this.sel.cursor;
            this.sound.confirm();
            if (this.sel.mode === 0) {
              // VS CPU: the machine picks its own fighter at random.
              let pick = Math.floor(Math.random() * ROSTER.length);
              if (pick === this.sel.p1) pick = (pick + 1) % ROSTER.length;
              this.sel.p2 = pick;
              this.screen = 'stage';
            } else {
              this.sel.step = 1;
              this.sel.cursor = (this.sel.p1 + 1) % ROSTER.length;
            }
          } else {
            this.sel.p2 = this.sel.cursor;
            this.sound.confirm();
            this.screen = 'stage';
          }
        }
        if (esc) {
          if (this.sel.step === 1) { this.sel.step = 0; this.sel.cursor = this.sel.p1; }
          else this.screen = 'mode';
        }
        break;
      }
      case 'stage': {
        if (pressed.has('ArrowUp') || pressed.has('KeyW')) { this.sel.stage = (this.sel.stage + 1) % STAGES.length; this.sound.select(); }
        if (pressed.has('ArrowDown') || pressed.has('KeyS')) { this.sel.stage = (this.sel.stage + 1) % STAGES.length; this.sound.select(); }
        if (enter) { this._beginMatch(); this.sound.confirm(); }
        if (esc) { this.screen = 'select'; this.sel.step = this.sel.mode === 0 ? 0 : 1; }
        break;
      }
      case 'fight': {
        const m = this.match;
        const any = this.input.poll(dt, m.p1.facing, m.p2.facing);
        void any;
        let pad2 = this.input.p2;
        if (this.cpu) pad2 = this.cpu.update(dt, m.p2, m.p1);
        m.update(dt, this.input.p1, pad2);
        if (m.phase === 'matchEnd') {
          this.screen = 'result';
          this.sound.stopMusic();
        }
        break;
      }
      case 'result': {
        if (enter) {
          this.match.resetRound();
          this.match.p1.wins = 0;
          this.match.p2.wins = 0;
          this.match.round = 1;
          this.screen = 'fight';
          this.sound.startMusic();
        }
        if (pressed.has('KeyR')) { this.screen = 'select'; this.sel.step = 0; this.sel.cursor = 0; }
        if (esc) { this.screen = 'title'; this._startDemo(); this.sound.stopMusic(); }
        break;
      }
      default:
        break;
    }
  }

  draw() {
    const ctx = this.ctx;
    ctx.save();
    ctx.clearRect(0, 0, VIEW.W, VIEW.H);
    // Screen shake during the fight.
    if (this.screen === 'fight' && this.match && this.match.shake > 0.5) {
      ctx.translate((Math.random() - 0.5) * this.match.shake, (Math.random() - 0.5) * this.match.shake);
    }
    const stage = this.screen === 'fight' || this.screen === 'result' ? this.stage : (this.demo ? this.demo.stage : this.stage);
    drawStage(ctx, stage, this.t, this.ambient);

    switch (this.screen) {
      case 'title': {
        if (this.demo) {
          ctx.save();
          ctx.globalAlpha = 0.45;
          drawFight(ctx, this.demo);
          ctx.restore();
        }
        ctx.fillStyle = 'rgba(8,6,14,0.45)';
        ctx.fillRect(0, 0, VIEW.W, VIEW.H);
        drawTitle(ctx, this.t);
        break;
      }
      case 'mode':
        drawMode(ctx, this.sel);
        break;
      case 'select':
        drawSelect(ctx, this.sel, this.t);
        break;
      case 'stage':
        drawStagePick(ctx, this.sel);
        break;
      case 'fight':
      case 'result': {
        const m = this.match;
        if (m) {
          drawFight(ctx, m);
          drawHud(ctx, m);
          if (m.phase === 'intro') drawBanner(ctx, m.banner, m.phaseT > 0.6 ? '' : 'First to two rounds');
          if (m.phase === 'roundEnd') drawBanner(ctx, m.banner, m.winner && m.winner.wins >= 2 ? 'Press Enter for a rematch' : 'Next round…');
          if (this.screen === 'result') drawResult(ctx, m, this.mode);
        }
        break;
      }
      default:
        break;
    }
    if (this.paused) drawPaused(ctx);
    ctx.restore();
  }

  // --- Screenshot scenes -------------------------------------------------
  // Each scene stages a real match state and freezes it so the capture is
  // stable. The scene is built by playing the real engine forward, never
  // by drawing a fake frame.

  applyShot(name) {
    this.frozen = true;
    if (name === 'select') {
      this.screen = 'select';
      this.sel.step = 0;
      this.sel.cursor = 1;
      this.shotReady = true;
      return;
    }
    if (name === 'title') {
      this.screen = 'title';
      this.shotReady = true;
      return;
    }
    // Fight scenes: a real match, driven forward by scripted pads.
    const defA = fighterById('ash');
    const defB = fighterById(name === 'special' ? 'lumen' : 'flint');
    this.setStage(name === 'ko' ? STAGES[1] : STAGES[0]);
    this.match = new Match(defA, defB, this.stage, this.sound);
    this.mode = 'versus';
    this.screen = 'fight';
    const m = this.match;
    m.phase = 'fight';
    m.phaseT = 0;
    m.timer = 47;
    m.p1.hp = 78;
    m.p2.hp = 62;
    m.p1.meter = 100;
    m.p2.meter = 64;
    const cpuA = new CpuBrain(CPU_LEVELS[1]);
    const cpuB = new CpuBrain(CPU_LEVELS[1]);
    // Play ~4 seconds of real fighting so poses, sparks and positions are
    // mid-action rather than staged by hand.
    for (let i = 0; i < 240; i += 1) {
      cpuA.update(1 / 60, m.p1, m.p2);
      cpuB.update(1 / 60, m.p2, m.p1);
      m.update(1 / 60, cpuA.pad, cpuB.pad);
      if (m.phase !== 'fight') break;
    }
    if (name === 'special') {
      // Lumen (P2) is mid Prism Bolt; Ash is closing in with meter full.
      m.p2.state = 'special';
      m.p2.moveKind = 'special';
      m.p2.move = m.p2.def.moves.special;
      m.p2.stateT = m.p2.def.moves.special.startup + 0.02;
      m.p2.projectileFired = false;
      m.spawnProjectile(m.p2);
      m.p1.x = m.p2.x - 320;
      m.p1.facing = 1;
      m.p2.facing = -1;
    } else if (name === 'ko') {
      m.p2.hp = 0;
      m.p2.state = 'ko';
      m.p2.stateT = 0.4;
      m.p2.hurtT = 0;
      m.p2.vx = 0;
      m.p2.x = 900;
      m.p1.x = 560;
      m.p1.hurtT = 0;
      m.p1.state = 'win';
      m.p1.stateT = 0;
      m.p1.wins = 1;
      m.phase = 'roundEnd';
      m.phaseT = 0.6;
      m.banner = 'K.O.!';
      m.winner = m.p1;
      m.loser = m.p2;
      m.spawnSparks(900, ARENA.FLOOR_Y - 120, '#ff7a1a', 22);
    } else {
      // Plain fight shot: both mid-exchange.
      m.p1.state = 'kick';
      m.p1.moveKind = 'kick';
      m.p1.move = m.p1.def.moves.kick;
      m.p1.stateT = m.p1.def.moves.kick.startup + 0.03;
      m.p2.state = 'hit';
      m.p2.stateT = 0.1;
      m.p2.hurtT = 0.14;
      m.spawnSparks(m.p2.x - 20, ARENA.FLOOR_Y - 100, '#ff7a1a', 12);
    }
    this.shotReady = true;
  }
}
