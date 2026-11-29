// Cinder Clash — keyboard input for two players on one keyboard.
// Tracks held keys and fresh presses (edges), plus double-tap-forward dash
// detection per player. The game polls this object every fixed step.

const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS',
  punch: 'KeyF', kick: 'KeyG', special: 'KeyH',
};
const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown',
  punch: 'KeyJ', kick: 'KeyK', special: 'KeyL',
};

const DASH_WINDOW = 0.28; // seconds between two forward taps to count as a dash

function freshPad() {
  return {
    left: false, right: false, up: false, down: false,
    punch: false, kick: false, special: false,
    punchPressed: false, kickPressed: false, specialPressed: false,
    upPressed: false, dash: 0, // dash: -1 back, +1 forward (relative to facing)
  };
}

export class Input {
  constructor() {
    this.held = new Set();
    this.pressed = new Set(); // codes pressed since last poll, cleared on poll
    this.p1 = freshPad();
    this.p2 = freshPad();
    this.anyKeyPressed = false;
    this.lastForwardTap = { p1: 0, p2: 0 };
    this.lastForwardDir = { p1: 0, p2: 0 };
    this.time = 0;
    this.onFirstGesture = null;
    this._gestured = false;
    this._onKeyDown = (e) => {
      if (e.repeat) return;
      this.held.add(e.code);
      this.pressed.add(e.code);
      this.anyKeyPressed = true;
      if (!this._gestured) { this._gestured = true; if (this.onFirstGesture) this.onFirstGesture(); }
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    };
    this._onKeyUp = (e) => { this.held.delete(e.code); };
    this._onBlur = () => { this.held.clear(); };
  }

  attach() {
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
  }

  detach() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
  }

  // Read one pad from the current key state. `facing` is +1 (facing right)
  // or -1; forward/backward are resolved against it so "hold away to block"
  // works whichever side the fighter stands on.
  _readPad(map, pad, facing, tag) {
    const h = this.held;
    const p = this.pressed;
    const fwd = facing > 0 ? map.right : map.left;
    const back = facing > 0 ? map.left : map.right;
    pad.left = h.has(map.left);
    pad.right = h.has(map.right);
    pad.up = h.has(map.up);
    pad.down = h.has(map.down);
    pad.punch = h.has(map.punch);
    pad.kick = h.has(map.kick);
    pad.special = h.has(map.special);
    pad.punchPressed = p.has(map.punch);
    pad.kickPressed = p.has(map.kick);
    pad.specialPressed = p.has(map.special);
    pad.upPressed = p.has(map.up);
    pad.forward = h.has(fwd);
    pad.backward = h.has(back);
    pad.dash = 0;
    if (p.has(fwd)) {
      if (this.lastForwardDir[tag] === facing && this.time - this.lastForwardTap[tag] < DASH_WINDOW) {
        pad.dash = facing;
      }
      this.lastForwardTap[tag] = this.time;
      this.lastForwardDir[tag] = facing;
    }
    return pad;
  }

  // Advance the clock and refresh both pads. Call once per fixed step.
  poll(dt, facing1, facing2) {
    this.time += dt;
    this._readPad(P1_KEYS, this.p1, facing1, 'p1');
    this._readPad(P2_KEYS, this.p2, facing2, 'p2');
    this.pressed.clear();
    const any = this.anyKeyPressed;
    this.anyKeyPressed = false;
    return any;
  }
}

// A virtual pad with the same shape as Input's pads, driven by the CPU or
// by scripted screenshot scenes instead of the keyboard.
export function makeVirtualPad() {
  const pad = freshPad();
  pad.forward = false;
  pad.backward = false;
  return pad;
}

export function clearPad(pad) {
  pad.left = pad.right = pad.up = pad.down = false;
  pad.punch = pad.kick = pad.special = false;
  pad.punchPressed = pad.kickPressed = pad.specialPressed = false;
  pad.upPressed = false;
  pad.forward = pad.backward = false;
  pad.dash = 0;
}
