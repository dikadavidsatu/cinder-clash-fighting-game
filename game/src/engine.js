// Cinder Clash — the fighting engine: one Fighter state machine per side,
// plus the Match that owns rounds, the timer, meter, hitstop, particles,
// projectiles and damage numbers. Fixed-step friendly: update(dt) with dt
// in seconds.

import { ARENA, FIGHT } from './config.js';
import { clearPad } from './input.js';

const STUN_HIT = 0.3;
const STUN_HEAVY = 0.45;
const STUN_BLOCK = 0.22;
const COMBO_WINDOW = 1.3;

let particleId = 0;

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

export class Fighter {
  constructor(def, side, x) {
    this.def = def;
    this.side = side; // 1 = left player, -1 = right player
    this.x = x;
    this.y = 0; // height above the floor
    this.vx = 0;
    this.vy = 0;
    this.facing = side;
    this.maxHp = def.hp;
    this.hp = def.hp;
    this.meter = 0;
    this.wins = 0;
    this.state = 'idle';
    this.stateT = 0;
    this.move = null; // current attack definition
    this.moveKind = null;
    this.moveHits = 0; // hits landed with the current move
    this.nextHitAt = 0;
    this.hurtT = 0; // white flash timer
    this.combo = 0;
    this.comboT = 0;
    this.dashT = 0;
    this.dashDir = 0;
    this.walkPhase = Math.random() * 6;
    this.airborne = false;
    this.blocking = false;
    this.crouching = false;
    this.projectileFired = false;
  }

  get alive() { return this.hp > 0; }
  get busy() { return ['punch', 'kick', 'special', 'hit', 'blockstun', 'ko', 'win'].includes(this.state); }
  get onGround() { return this.y <= 0; }

  reset(x, facing) {
    this.x = x;
    this.y = 0; this.vx = 0; this.vy = 0;
    this.facing = facing;
    this.hp = this.maxHp;
    this.meter = 0;
    this.state = 'idle';
    this.stateT = 0;
    this.move = null; this.moveKind = null; this.moveHits = 0;
    this.hurtT = 0; this.combo = 0; this.comboT = 0;
    this.dashT = 0; this.airborne = false;
    this.blocking = false; this.crouching = false;
    this.projectileFired = false;
  }

  _startMove(kind, match) {
    const move = this.def.moves[kind];
    if (!move) return false;
    if (kind === 'special') {
      if (this.meter < FIGHT.SPECIAL_COST) return false;
      this.meter -= FIGHT.SPECIAL_COST;
    }
    this.state = kind;
    this.moveKind = kind;
    this.move = move;
    this.stateT = 0;
    this.moveHits = 0;
    this.nextHitAt = move.startup;
    this.projectileFired = false;
    if (kind === 'special') match.sound.special();
    else match.sound.whiff();
    return true;
  }

  _takeHit(attacker, move, match, blocked) {
    const power = attacker.def.power;
    const raw = Math.round(move.damage * power);
    if (blocked) {
      this.hp = Math.max(1, this.hp - FIGHT.CHIP_DAMAGE);
      this.state = 'blockstun';
      this.stateT = 0;
      this.vx = attacker.facing * 140;
      match.sound.block();
      match.spawnSparks(this.x + attacker.facing * -30, ARENA.FLOOR_Y - 90, '#bfe9ff', 6);
    } else {
      this.hp = Math.max(0, this.hp - raw);
      this.state = 'hit';
      this.stateT = 0;
      this.vx = attacker.facing * move.knock;
      this.vy = move.knock > 400 ? 260 : 0;
      this.airborne = this.vy > 0;
      this.hurtT = 0.14;
      match.sound.punch();
      match.hitstop = Math.max(match.hitstop, move.hitstop);
      match.shake = Math.min(14, 4 + move.damage);
      match.spawnSparks(this.x, ARENA.FLOOR_Y - 95, attacker.def.palette.glow, 10 + move.damage);
      match.spawnNumber(this.x, ARENA.FLOOR_Y - 170, raw, attacker.def.palette.glow);
      if (move.damage >= 14) match.sound.kick();
    }
    // Meter for both sides, and the attacker's combo.
    attacker.meter = Math.min(FIGHT.MAX_METER, attacker.meter + FIGHT.METER_PER_HIT_DEALT);
    this.meter = Math.min(FIGHT.MAX_METER, this.meter + FIGHT.METER_PER_HIT_TAKEN);
    if (!blocked) {
      attacker.combo = attacker.comboT > 0 ? attacker.combo + 1 : 1;
      attacker.comboT = COMBO_WINDOW;
      if (attacker.combo >= 2) match.spawnNumber(attacker.x, ARENA.FLOOR_Y - 220, `${attacker.combo} HITS`, '#ffd23d');
      if (attacker.combo === 3) match.sound.counter();
    }
    if (this.hp <= 0) {
      this.state = 'ko';
      this.stateT = 0;
      this.vx = attacker.facing * 420;
      this.vy = 380;
      this.airborne = true;
      match.onKnockout(this);
    }
  }

  // Resolve one attack's active window against the opponent.
  _tryHit(foe, match) {
    if (!this.move || this.stateT < this.nextHitAt) return;
    if (this.moveKind === 'special' && this.def.moves.special.projectile) {
      if (!this.projectileFired) {
        this.projectileFired = true;
        match.spawnProjectile(this);
      }
      return;
    }
    const reach = this.move.range + 34;
    const dx = (foe.x - this.x) * this.facing;
    const verticalOk = foe.y < 110 && this.y < 120;
    if (dx > -10 && dx < reach && verticalOk) {
      const blocked = foe.blocking && foe.onGround && foe.state !== 'hit' && foe.state !== 'ko';
      foe._takeHit(this, this.move, match, blocked);
      this.moveHits += 1;
      const maxHits = this.move.hits || 1;
      if (this.moveHits >= maxHits) this.nextHitAt = Infinity;
      else this.nextHitAt = this.stateT + 0.15;
    }
  }

  update(dt, pad, foe, match) {
    this.stateT += dt;
    if (this.hurtT > 0) this.hurtT -= dt;
    if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; }
    this.facing = this.x < foe.x ? 1 : -1;

    switch (this.state) {
      case 'ko':
      case 'win':
        break;
      case 'hit': {
        const stun = this.move && this.move.damage >= 14 ? STUN_HEAVY : STUN_HIT;
        if (this.stateT >= stun && this.onGround) { this.state = 'idle'; this.stateT = 0; }
        break;
      }
      case 'blockstun':
        if (this.stateT >= STUN_BLOCK) { this.state = 'idle'; this.stateT = 0; }
        break;
      case 'punch':
      case 'kick':
      case 'special': {
        const m = this.move;
        const total = m.startup + m.active + m.recover;
        this._tryHit(foe, match);
        // Gale's cyclone and Ash's rush carry the fighter forward.
        if (this.moveKind === 'special' && (this.def.id === 'gale' || this.def.id === 'ash')) {
          this.vx = this.facing * 300;
        }
        if (this.stateT >= total) { this.state = 'idle'; this.stateT = 0; this.move = null; }
        break;
      }
      default: {
        // Idle / walk / jump / crouch: read the pad.
        this.blocking = Boolean(pad.backward && this.onGround);
        this.crouching = Boolean(pad.down && this.onGround);
        if (this.dashT > 0) {
          this.dashT -= dt;
          this.vx = this.dashDir * FIGHT.DASH_SPEED;
          this.state = 'walk';
        } else if (pad.dash !== 0 && this.onGround) {
          this.dashT = 0.16;
          this.dashDir = pad.dash;
          this.vx = pad.dash * FIGHT.DASH_SPEED;
          match.sound.dash();
          this.state = 'walk';
        } else if (pad.punchPressed) {
          this._startMove('punch', match);
        } else if (pad.kickPressed) {
          this._startMove('kick', match);
        } else if (pad.specialPressed) {
          if (!this._startMove('special', match) && this.meter < FIGHT.SPECIAL_COST) {
            match.spawnNumber(this.x, ARENA.FLOOR_Y - 200, 'NEED METER', '#9fb4c7');
          }
        } else if (pad.upPressed && this.onGround) {
          this.vy = FIGHT.JUMP_SPEED * this.def.jump;
          this.airborne = true;
          this.state = 'jump';
          match.sound.jump();
        } else if (this.onGround) {
          const dir = (pad.right ? 1 : 0) - (pad.left ? 1 : 0);
          if (dir !== 0 && !this.blocking) {
            this.vx = dir * FIGHT.WALK_SPEED * this.def.speed;
            this.state = 'walk';
            this.walkPhase += dt * 9;
          } else {
            this.vx = 0;
            this.state = this.crouching ? 'crouch' : 'idle';
            this.walkPhase += dt * 2.2;
          }
        }
        break;
      }
    }

    // Physics: gravity, floor, arena walls, and separation.
    if (!this.onGround || this.vy !== 0) {
      this.vy -= ARENA.GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.y <= 0) {
        this.y = 0; this.vy = 0; this.airborne = false;
        if (this.state === 'jump') { this.state = 'idle'; this.stateT = 0; }
      }
    }
    if (this.state !== 'walk' && this.dashT <= 0) {
      // Friction when not actively walking.
      this.vx *= Math.pow(0.0015, dt);
      if (Math.abs(this.vx) < 8) this.vx = 0;
    }
    this.x += this.vx * dt;
    this.x = clamp(this.x, ARENA.LEFT, ARENA.RIGHT);
    // Push apart when bodies overlap.
    const gap = foe.x - this.x;
    if (Math.abs(gap) < 56 && Math.abs(this.y - foe.y) < 90) {
      const push = (56 - Math.abs(gap)) / 2;
      const dir = gap >= 0 ? 1 : -1;
      this.x -= dir * push;
      foe.x += dir * push;
      this.x = clamp(this.x, ARENA.LEFT, ARENA.RIGHT);
      foe.x = clamp(foe.x, ARENA.LEFT, ARENA.RIGHT);
    }
  }

  // Pose handed to the renderer.
  pose() {
    const p = {
      crouch: this.state === 'crouch' ? 1 : 0,
      punch: 0, kick: 0, lean: 0, jump: 0,
      block: this.blocking && (this.state === 'idle' || this.state === 'crouch'),
      hurt: this.state === 'hit',
      down: this.state === 'ko',
      spin: 0, special: false, specialReady: false,
      walkPhase: this.walkPhase,
      flash: this.hurtT > 0,
    };
    if (this.state === 'walk') p.lean = 6 * (this.vx > 0 ? 1 : -1) * this.facing;
    if (this.state === 'jump' || !this.onGround) p.jump = Math.min(1, this.y / 140);
    if (this.state === 'punch' && this.move) {
      const m = this.move;
      p.punch = this.stateT < m.startup ? (this.stateT / m.startup) * 0.4 : this.stateT < m.startup + m.active ? 1 : 0.5;
    }
    if (this.state === 'kick' && this.move) {
      const m = this.move;
      p.kick = this.stateT < m.startup ? (this.stateT / m.startup) * 0.4 : this.stateT < m.startup + m.active ? 1 : 0.5;
    }
    if (this.state === 'special' && this.move) {
      p.special = true;
      if (this.def.id === 'gale') p.spin = Math.min(1, this.stateT * 3);
      if (this.def.id === 'ash') p.punch = 0.6 + 0.4 * Math.sin(this.stateT * 30);
      if (this.def.id === 'flint') p.punch = this.stateT < this.move.startup ? 0.3 : 1;
      if (this.def.id === 'lumen') p.punch = 0.8;
    }
    if (this.meter >= FIGHT.SPECIAL_COST && this.state !== 'ko') p.specialReady = true;
    if (this.state === 'win') p.punch = 0.4;
    return p;
  }
}

export class Match {
  constructor(defA, defB, stage, sound, opts = {}) {
    this.stage = stage;
    this.sound = sound;
    this.opts = opts;
    this.p1 = new Fighter(defA, 1, 420);
    this.p2 = new Fighter(defB, -1, 860);
    this.round = 1;
    this.timer = FIGHT.ROUND_TIME;
    this.phase = 'intro'; // intro | fight | roundEnd | matchEnd
    this.phaseT = 0;
    this.banner = 'ROUND 1';
    this.winner = null;
    this.loser = null;
    this.hitstop = 0;
    this.shake = 0;
    this.slowmo = 0;
    this.timeScale = 1;
    this.particles = [];
    this.numbers = [];
    this.projectiles = [];
    this.events = [];
    this.roundWinner = null;
  }

  resetRound() {
    this.p1.reset(420, 1);
    this.p2.reset(860, -1);
    this.timer = FIGHT.ROUND_TIME;
    this.phase = 'intro';
    this.phaseT = 0;
    this.banner = `ROUND ${this.round}`;
    this.projectiles = [];
    this.hitstop = 0;
    this.slowmo = 0;
    this.timeScale = 1;
  }

  onKnockout(loser) {
    if (this.phase !== 'fight') return;
    this.winner = loser === this.p1 ? this.p2 : this.p1;
    this.loser = loser;
    this.roundWinner = this.winner;
    this.winner.wins += 1;
    this.phase = 'roundEnd';
    this.phaseT = 0;
    this.slowmo = 1.1;
    this.sound.ko();
    this.events.push({ type: 'ko', round: this.round });
    if (this.winner.wins >= FIGHT.ROUNDS_TO_WIN) {
      this.winner.state = 'win';
      this.banner = `${this.winner.def.name} WINS THE MATCH`;
    } else {
      this.banner = 'K.O.!';
    }
  }

  _endRoundByTime() {
    const a = this.p1.hp, b = this.p2.hp;
    this.roundWinner = a === b ? null : a > b ? this.p1 : this.p2;
    if (this.roundWinner) {
      this.winner = this.roundWinner;
      this.loser = this.roundWinner === this.p1 ? this.p2 : this.p1;
      this.winner.wins += 1;
      this.banner = 'TIME UP';
      this.events.push({ type: 'timeout', round: this.round });
      if (this.winner.wins >= FIGHT.ROUNDS_TO_WIN) {
        this.winner.state = 'win';
        this.banner = `${this.winner.def.name} WINS THE MATCH`;
      }
    } else {
      this.banner = 'DRAW';
      this.events.push({ type: 'draw', round: this.round });
    }
    this.phase = 'roundEnd';
    this.phaseT = 0;
  }

  spawnSparks(x, y, colour, n) {
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const sp = 120 + Math.random() * 320;
      this.particles.push({
        id: particleId += 1, kind: 'spark', x, y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80,
        life: 0.28 + Math.random() * 0.22, max: 0.5, colour, size: 2 + Math.random() * 3,
      });
    }
  }

  spawnNumber(x, y, text, colour) {
    this.numbers.push({ id: particleId += 1, x, y, text: String(text), colour, life: 0.9, max: 0.9 });
  }

  spawnProjectile(fighter) {
    this.projectiles.push({
      id: particleId += 1,
      x: fighter.x + fighter.facing * 60,
      y: ARENA.FLOOR_Y - 105,
      vx: fighter.facing * 720,
      owner: fighter,
      colour: fighter.def.palette.glow,
      life: 1.4,
    });
    this.spawnSparks(fighter.x + fighter.facing * 60, ARENA.FLOOR_Y - 105, fighter.def.palette.glow, 8);
  }

  update(dt, pad1, pad2) {
    this.phaseT += dt;
    // Hitstop freezes the fighters but not the particles.
    if (this.hitstop > 0) {
      this.hitstop -= dt;
      this._updateFx(dt);
      return;
    }
    let scale = 1;
    if (this.slowmo > 0) { this.slowmo -= dt; scale = 0.3; }
    const sdt = dt * scale;

    if (this.phase === 'intro') {
      if (this.phaseT > 0.6) this.banner = 'FIGHT!';
      if (this.phaseT > 1.35) {
        this.phase = 'fight';
        this.phaseT = 0;
        this.sound.roundStart();
      }
    } else if (this.phase === 'fight') {
      this.timer -= sdt;
      if (this.timer <= 0) { this.timer = 0; this._endRoundByTime(); }
      this.p1.update(sdt, pad1, this.p2, this);
      this.p2.update(sdt, pad2, this.p1, this);
      // Projectiles travel and hit.
      for (const pr of this.projectiles) {
        pr.x += pr.vx * sdt;
        pr.life -= sdt;
        const foe = pr.owner === this.p1 ? this.p2 : this.p1;
        if (Math.abs(pr.x - foe.x) < 44 && foe.y < 120 && foe.state !== 'ko') {
          const blocked = foe.blocking && foe.onGround;
          foe._takeHit(pr.owner, pr.owner.def.moves.special, this, blocked);
          pr.life = 0;
          this.spawnSparks(pr.x, pr.y, pr.colour, 14);
        }
      }
      this.projectiles = this.projectiles.filter((pr) => pr.life > 0 && pr.x > 0 && pr.x < VIEW_W());
    } else if (this.phase === 'roundEnd') {
      // The loser stays down; the winner idles. After a beat, advance.
      this.p1.update(sdt, blankPad(), this.p2, this);
      this.p2.update(sdt, blankPad(), this.p1, this);
      if (this.phaseT > 2.4) {
        if (this.winner && this.winner.wins >= FIGHT.ROUNDS_TO_WIN) {
          this.phase = 'matchEnd';
          this.phaseT = 0;
        } else {
          this.round += 1;
          this.resetRound();
        }
      }
    }
    this._updateFx(dt);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 30);
  }

  _updateFx(dt) {
    for (const pt of this.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 500 * dt;
      pt.life -= dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);
    for (const n of this.numbers) { n.y -= 46 * dt; n.life -= dt; }
    this.numbers = this.numbers.filter((n) => n.life > 0);
  }
}

function VIEW_W() { return 1280; }

const _blank = { left: false, right: false, up: false, down: false, punch: false, kick: false, special: false, punchPressed: false, kickPressed: false, specialPressed: false, upPressed: false, forward: false, backward: false, dash: 0 };
export function blankPad() { return _blank; }
export { clearPad };
