'use strict';

/* ============================================================
   SUNFLOWER COMPANION  🌻
   A tiny, jelly-like digital wellness companion.
   ============================================================ */

// ── Time unit ────────────────────────────────────────────────
// Set DEMO_MODE = true to run timers at 1/60 speed (1 s = 1 min)
// so you can test wellness reminders without waiting 45 minutes.
const DEMO_MODE = false;
const MIN = DEMO_MODE ? 1_000 : 60_000; // milliseconds per "minute"

// ── Stretch steps ────────────────────────────────────────────
const STRETCH_STEPS = [
  { text: 'okay, follow me 🌻',              emoji: '🌻',  anim: 'bounce',         dur: 2_500 },
  { text: 'hands up… reach high ✨',         emoji: '🙌',  anim: 'arms-up',        dur: 5_000 },
  { text: 'roll your shoulders slowly',      emoji: '🔄',  anim: 'shoulder-roll',  dur: 5_500 },
  { text: 'look left… now right 👀',         emoji: '👀',  anim: 'head-turn',      dur: 5_000 },
  { text: 'deep breath in… and out 🌻',     emoji: '🌬️', anim: 'breathe',        dur: 6_500 },
];

// ── Wellness reminder config ──────────────────────────────────
const WELLNESS = {
  hydration: {
    interval: 45,   // minutes
    messages: ['water time 💧', 'hey… water sip? 💧', "don't forget to hydrate 💧"],
  },
  eyeCare: {
    interval: 32,
    messages: ['look away for a bit 👀', 'rest your eyes? 👀', 'maybe look at something far 👀'],
  },
  movement: {
    interval: 65,
    messages: ['mini walk? 🌻', 'time to move a little 🌻', 'stretch your legs?'],
  },
};

// ── Misc copy pools ───────────────────────────────────────────
const AMBIENT_MSGS = [
  "you're doing good 😊",
  '🌻',
  "don't forget yourself…",
  null,                         // ambient mode: silent bounce
  "how's it going? 🌻",
  'staying hydrated? 💧',
  'take it easy 🌻',
  "you got this 😊",
];

const ENCOURAGEMENTS = [
  'nicee 😊', "that's it 🌻", 'good job…', 'perfect 🌻', 'keep going 🌻',
];

const COMPLETION_MSGS = [
  "i feel better already… you too? 🌻",
  "we did it 😊",
  "that felt good 🌻",
];

const STATES = ['calm', 'happy', 'concerned', 'excited', 'sleepy', 'stretching'];

// ── Utilities ─────────────────────────────────────────────────
const pick  = arr => arr[Math.floor(Math.random() * arr.length)];
const wait  = ms  => new Promise(res => setTimeout(res, ms));
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// ============================================================
//  MEMORY  (localStorage wrapper)
// ============================================================
const Mem = {
  KEY: '🌻-companion',
  _d: {},
  load() {
    try { this._d = JSON.parse(localStorage.getItem(this.KEY) || '{}'); }
    catch { this._d = {}; }
    return this;
  },
  save()         { localStorage.setItem(this.KEY, JSON.stringify(this._d)); },
  get(k, def)    { return this._d[k] !== undefined ? this._d[k] : def; },
  set(k, v)      { this._d[k] = v; this.save(); },
  push(k, item)  { const a = this._d[k] || []; a.push(item); this._d[k] = a; this.save(); },
};

// ============================================================
//  SUNFLOWER COMPANION CLASS
// ============================================================
class SunflowerCompanion {
  constructor() {
    Mem.load();

    // Persistent counters
    this.visits       = Mem.get('visits', 0) + 1;
    this.stretchCount = Mem.get('stretchCount', 0);
    this.ignoreCount  = Mem.get('ignoreCount', 0);
    this.growthLevel  = Mem.get('growthLevel', 0);  // 0–10

    Mem.set('visits', this.visits);

    // Runtime state
    this.state       = 'calm';
    this.isStretching = false;
    this.isDragging   = false;
    this._msgTimer    = null;
    this._wellTimers  = {};

    this._initDOM();
    this._initPosition();
    this._initInteractions();
    this._initKeyboardShortcuts();
    this._initWellnessTimers();
    this._scheduleAmbient();
    this._applyGrowth();
    this._welcome();
  }

  // ──────────────────────────────────────────────────────────
  //  DOM
  // ──────────────────────────────────────────────────────────
  _initDOM() {
    this.el         = document.getElementById('companion');
    this.flower     = document.getElementById('flower');
    this.bubble     = document.getElementById('bubble');
    this.bubbleTxt  = document.getElementById('bubbleText');
    this.stretchMod = document.getElementById('stretchModal');
    this.stretchTxt = document.getElementById('stretchText');
    this.stretchEmj = document.getElementById('stretchEmoji');
    this.stepDots   = document.getElementById('stepDots');
    this.skipBtn    = document.getElementById('skipBtn');
    this.cmdPanel   = document.getElementById('cmdPanel');
    this.cmdInput   = document.getElementById('cmdInput');
    this.sparkleBox = document.getElementById('sparkleDust');

    // Skip button
    this.skipBtn.addEventListener('click', () => this._skipStretch());

    // Command panel — submit on Enter
    this.cmdInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        const txt = this.cmdInput.value.trim();
        if (txt) { this._handleCommand(txt); this.cmdInput.value = ''; }
        this._showCmd(false);
      }
      if (e.key === 'Escape') this._showCmd(false);
    });

    // Clicking outside the command panel closes it
    document.addEventListener('click', e => {
      if (!this.cmdPanel.classList.contains('hidden') &&
          !this.cmdPanel.contains(e.target) &&
          !this.el.contains(e.target)) {
        this._showCmd(false);
      }
    });
  }

  // ──────────────────────────────────────────────────────────
  //  POSITION
  // ──────────────────────────────────────────────────────────
  _initPosition() {
    const maxX = window.innerWidth  - 170;
    const maxY = window.innerHeight - 240;
    this.pos = {
      x: clamp(Mem.get('pos.x', window.innerWidth  - 185), 0, maxX),
      y: clamp(Mem.get('pos.y', window.innerHeight - 245), 0, maxY),
    };
    this._applyPos();
  }

  _applyPos() {
    // Clear the CSS fallback right/bottom so left/top are unambiguous
    this.el.style.right  = '';
    this.el.style.bottom = '';
    this.el.style.left   = `${this.pos.x}px`;
    this.el.style.top    = `${this.pos.y}px`;
  }

  // ──────────────────────────────────────────────────────────
  //  INTERACTIONS  (tap · hold/pet · drag)
  // ──────────────────────────────────────────────────────────
  _initInteractions() {
    const el = this.el;

    let startMouse = { x: 0, y: 0 };
    let startPos   = { x: 0, y: 0 };
    let moved      = false;
    let holdTimer  = null;

    const maxX = () => window.innerWidth  - 170;
    const maxY = () => window.innerHeight - 240;

    /* ── Mouse ── */
    el.addEventListener('mousedown', e => {
      if (e.button !== 0) return;
      moved      = false;
      startMouse = { x: e.clientX, y: e.clientY };
      startPos   = { x: this.pos.x, y: this.pos.y };

      holdTimer = setTimeout(() => {
        if (!moved) this._onPet();
      }, 650);
    });

    document.addEventListener('mousemove', e => {
      if (!(e.buttons & 1)) return;
      const dx = e.clientX - startMouse.x;
      const dy = e.clientY - startMouse.y;

      if (!moved && (Math.abs(dx) > 5 || Math.abs(dy) > 5)) {
        moved = true;
        clearTimeout(holdTimer);
        this.isDragging = true;
        this.flower.classList.add('dragging');
      }

      if (this.isDragging) {
        this.pos.x = clamp(startPos.x + dx, 0, maxX());
        this.pos.y = clamp(startPos.y + dy, 0, maxY());
        this._applyPos();
      }
    });

    document.addEventListener('mouseup', () => {
      clearTimeout(holdTimer);
      if (this.isDragging) {
        this.flower.classList.remove('dragging');
        this.isDragging = false;
        this._onDrop();
      }
    });

    el.addEventListener('click', () => {
      if (!moved) this._onTap();
    });

    el.addEventListener('dblclick', () => {
      this._showCmd();
    });

    /* ── Touch ── */
    el.addEventListener('touchstart', e => {
      const t  = e.touches[0];
      moved      = false;
      startMouse = { x: t.clientX, y: t.clientY };
      startPos   = { x: this.pos.x, y: this.pos.y };
      holdTimer  = setTimeout(() => { if (!moved) this._onPet(); }, 650);
    }, { passive: true });

    el.addEventListener('touchmove', e => {
      const t  = e.touches[0];
      const dx = t.clientX - startMouse.x;
      const dy = t.clientY - startMouse.y;

      if (!moved && (Math.abs(dx) > 5 || Math.abs(dy) > 5)) {
        moved = true;
        clearTimeout(holdTimer);
        this.isDragging = true;
        this.flower.classList.add('dragging');
      }

      if (this.isDragging) {
        this.pos.x = clamp(startPos.x + dx, 0, maxX());
        this.pos.y = clamp(startPos.y + dy, 0, maxY());
        this._applyPos();
      }
      e.preventDefault();
    }, { passive: false });

    el.addEventListener('touchend', () => {
      clearTimeout(holdTimer);
      if (this.isDragging) {
        this.flower.classList.remove('dragging');
        this.isDragging = false;
        this._onDrop();
      } else if (!moved) {
        this._onTap();
      }
    });
  }

  // ──────────────────────────────────────────────────────────
  //  KEYBOARD SHORTCUTS  (developer / demo helpers)
  // ──────────────────────────────────────────────────────────
  _initKeyboardShortcuts() {
    document.addEventListener('keydown', e => {
      // Don't fire when typing in the command input
      if (e.target === this.cmdInput) return;

      switch (e.key.toUpperCase()) {
        case 'W': this._showWellnessReminder(pick(Object.keys(WELLNESS)));  break;
        case 'S': this._initiateStretch(); break;
        case 'D': this._showCmd(); break;
        case 'ESCAPE':
          this._showCmd(false);
          this._skipStretch();
          break;
      }
    });
  }

  // ──────────────────────────────────────────────────────────
  //  INTERACTION HANDLERS
  // ──────────────────────────────────────────────────────────
  _onTap() {
    this._animate('wiggle');
    this._showMsg('hi 😊', 2_000);
    this._sparkles(2);
  }

  _onPet() {
    this._setState('happy');
    this._showMsg('that feels nice… 🌻', 3_500);
    this._sparkles(4);
    setTimeout(() => this._setState('calm'), 3_500);
  }

  _onDrop() {
    this._showMsg('i like this spot 🌻', 2_200);
    Mem.set('pos.x', this.pos.x);
    Mem.set('pos.y', this.pos.y);
  }

  // ──────────────────────────────────────────────────────────
  //  MESSAGE BUBBLE
  // ──────────────────────────────────────────────────────────
  _showMsg(text, duration = 3_000) {
    clearTimeout(this._msgTimer);
    this.bubbleTxt.textContent = text;

    // Ensure it's in the DOM flow (display: block)
    this.bubble.classList.add('visible');
    // Force reflow so the opacity transition fires from 0
    void this.bubble.offsetHeight;
    this.bubble.classList.add('show');

    this._msgTimer = setTimeout(() => {
      this.bubble.classList.remove('show');
      // After fade-out, remove from layout
      setTimeout(() => this.bubble.classList.remove('visible'), 300);
    }, duration);
  }

  // ──────────────────────────────────────────────────────────
  //  EMOTIONAL STATES
  // ──────────────────────────────────────────────────────────
  _setState(s) {
    STATES.forEach(st => this.flower.classList.remove(`state-${st}`));
    this.state = s;
    this.flower.classList.add(`state-${s}`);
  }

  // ──────────────────────────────────────────────────────────
  //  ANIMATION
  // ──────────────────────────────────────────────────────────
  _animate(name) {
    const durations = {
      wiggle:         520,
      bounce:         720,
      'arms-up':      3_200,
      'shoulder-roll':4_200,
      'head-turn':    4_500,
      breathe:        5_500,
    };
    this.flower.classList.remove(`anim-${name}`);
    void this.flower.offsetHeight;
    this.flower.classList.add(`anim-${name}`);
    setTimeout(() => this.flower.classList.remove(`anim-${name}`), durations[name] || 800);
  }

  // ──────────────────────────────────────────────────────────
  //  WELLNESS REMINDERS
  // ──────────────────────────────────────────────────────────
  _initWellnessTimers() {
    Object.entries(WELLNESS).forEach(([type, cfg]) => {
      const jitter = cfg.interval * 0.12 * (Math.random() - 0.5); // ±12% jitter
      this._wellTimers[type] = setTimeout(() => {
        this._showWellnessReminder(type);
      }, (cfg.interval + jitter) * MIN);
    });

    // Stretch trigger: 75 min
    this._wellTimers.stretch = setTimeout(() => {
      this._initiateStretch();
    }, 75 * MIN);
  }

  _showWellnessReminder(type) {
    const cfg = WELLNESS[type];
    if (!cfg) return;

    this._setState('concerned');
    this._showMsg(pick(cfg.messages), 5_000);
    this._sparkles(1);

    setTimeout(() => this._setState('calm'), 5_500);

    // Reschedule
    clearTimeout(this._wellTimers[type]);
    this._wellTimers[type] = setTimeout(() => {
      this._showWellnessReminder(type);
    }, cfg.interval * MIN);
  }

  // ──────────────────────────────────────────────────────────
  //  STRETCH SYSTEM
  // ──────────────────────────────────────────────────────────
  _initiateStretch() {
    if (this.isStretching) return;

    const softMode = this.ignoreCount > 2;
    const invite   = softMode
      ? 'maybe later… just checking in 🌻'
      : pick([
          'stretch with me? just 20 seconds 🌻',
          "let's loosen up together?",
          'come, tiny stretch break 😊',
        ]);

    this._setState('excited');
    this._showMsg(invite, 4_500);

    let accepted = false;

    const acceptNow = () => {
      if (accepted) return;
      accepted = true;
      this.el.removeEventListener('click', acceptNow);
      this._startStretch();
    };

    this.el.addEventListener('click', acceptNow);

    // Auto-start after 5 s if user neither clicked nor dismissed (spec: "accepts OR does not reject")
    setTimeout(() => {
      if (accepted) return;
      accepted = true;
      this.el.removeEventListener('click', acceptNow);

      if (!softMode) {
        this._startStretch();
      } else {
        this.ignoreCount++;
        Mem.set('ignoreCount', this.ignoreCount);
        this._setState('calm');
        this._showMsg("okay… i'll wait 🌻", 2_500);
      }
    }, 5_000);

    // Reschedule stretch trigger
    clearTimeout(this._wellTimers.stretch);
    this._wellTimers.stretch = setTimeout(() => {
      this._initiateStretch();
    }, 75 * MIN);
  }

  async _startStretch() {
    this.isStretching = true;
    this._setState('stretching');

    // Show modal
    this.stretchMod.classList.remove('hidden');
    await wait(30);
    this.stretchMod.classList.add('show');

    // Build step-progress dots (exclude step 0 which is the intro)
    this._buildDots(STRETCH_STEPS.length - 1);

    for (let i = 0; i < STRETCH_STEPS.length; i++) {
      if (!this.isStretching) break;

      const step = STRETCH_STEPS[i];

      // Fade text out → update → fade in
      this.stretchTxt.style.opacity = '0';
      await wait(220);
      this.stretchTxt.textContent = step.text;
      this.stretchEmj.textContent = step.emoji;
      this.stretchTxt.style.opacity = '1';

      // Activate dot (offset by 1 because step 0 = intro)
      if (i > 0) this._activateDot(i - 1);

      // Trigger matching animation on the main flower
      if (step.anim) this._animate(step.anim);

      // Mid-step encouragement
      if (i > 1) {
        const encTimer = setTimeout(() => {
          if (this.isStretching) this._showMsg(pick(ENCOURAGEMENTS), step.dur - 800);
        }, step.dur * 0.45);
        await wait(step.dur);
        clearTimeout(encTimer);
      } else {
        await wait(step.dur);
      }
    }

    if (this.isStretching) this._completeStretch();
  }

  _completeStretch() {
    this.isStretching = false;
    this._closeStretchModal();

    this.stretchCount++;
    Mem.set('stretchCount', this.stretchCount);

    this.ignoreCount = 0;
    Mem.set('ignoreCount', 0);

    this.growthLevel = Math.min(10, this.growthLevel + 1);
    Mem.set('growthLevel', this.growthLevel);

    this._setState('happy');
    this._sparkles(9);
    this._applyGrowth();
    this._showMsg(pick(COMPLETION_MSGS), 4_500);

    // Positive reinforcement after a short pause
    setTimeout(() => {
      this._showMsg("you're taking care of yourself… i like that 🌻", 5_000);
    }, 6_500);

    setTimeout(() => this._setState('calm'), 4_500);
  }

  _skipStretch() {
    if (!this.isStretching && this.stretchMod.classList.contains('hidden')) return;

    this.isStretching = false;
    this.ignoreCount++;
    Mem.set('ignoreCount', this.ignoreCount);
    this._closeStretchModal();
    this._setState('calm');
    this._showMsg("maybe later… i'll wait 🌻", 3_000);
  }

  _closeStretchModal() {
    this.stretchMod.classList.remove('show');
    setTimeout(() => this.stretchMod.classList.add('hidden'), 420);
  }

  // Step dots helpers
  _buildDots(count) {
    this.stepDots.innerHTML = '';
    for (let i = 0; i < count; i++) {
      const d = document.createElement('div');
      d.className   = 'step-dot';
      d.dataset.idx = i;
      this.stepDots.appendChild(d);
    }
  }

  _activateDot(idx) {
    this.stepDots.querySelectorAll('.step-dot').forEach((d, i) => {
      d.classList.toggle('done',   i < idx);
      d.classList.toggle('active', i === idx);
    });
  }

  // ──────────────────────────────────────────────────────────
  //  COMMAND PANEL
  // ──────────────────────────────────────────────────────────
  _showCmd(show) {
    const wasHidden = this.cmdPanel.classList.contains('hidden');
    const shouldShow = show === undefined ? wasHidden : show;

    this.cmdPanel.classList.toggle('hidden', !shouldShow);
    if (shouldShow) {
      this.cmdInput.focus();
      this._showMsg('tell me something 🌻', 2_500);
    }
  }

  _handleCommand(raw) {
    const txt = raw.toLowerCase();

    if (/remind|reminder/.test(txt)) {
      Mem.push('reminders', { text: raw, at: Date.now() });
      this._showMsg("got it! i'll remember 🌻", 3_000);

    } else if (/note|save this|remember this/.test(txt)) {
      Mem.push('notes', { text: raw, at: Date.now() });
      this._showMsg('noted 😊', 2_500);

    } else if (/stretch/.test(txt)) {
      this._initiateStretch();

    } else if (/water|drink|hydrate/.test(txt)) {
      this._setState('happy');
      this._showMsg('yay, hydrating! 💧', 3_000);
      this._sparkles(3);
      setTimeout(() => this._setState('calm'), 3_000);

    } else if (/tired|sleepy|exhausted|sleep/.test(txt)) {
      this._setState('sleepy');
      this._showMsg('maybe rest a bit? 🌙', 3_500);
      setTimeout(() => this._setState('calm'), 3_500);

    } else if (/hi|hello|hey/.test(txt)) {
      this._onTap();

    } else if (/good|great|happy|yay/.test(txt)) {
      this._setState('excited');
      this._showMsg("that's great!! 🌻✨", 3_000);
      this._sparkles(5);
      setTimeout(() => this._setState('calm'), 3_000);

    } else {
      this._showMsg('got it 🌻', 2_000);
    }
  }

  // ──────────────────────────────────────────────────────────
  //  AMBIENT MESSAGES
  // ──────────────────────────────────────────────────────────
  _scheduleAmbient() {
    const send = () => {
      if (!this.isStretching) {
        const msg = pick(AMBIENT_MSGS);
        if (msg === null) {
          this._animate('bounce'); // silent ambient: just a little wiggle
        } else {
          this._showMsg(msg, 4_000);
        }
      }

      // 18–28 minute random interval
      setTimeout(send, (18 + Math.random() * 10) * MIN);
    };

    // First ambient at 12–20 min after load
    setTimeout(send, (12 + Math.random() * 8) * MIN);
  }

  // ──────────────────────────────────────────────────────────
  //  WELCOME
  // ──────────────────────────────────────────────────────────
  _welcome() {
    let msg = 'hi there 🌻';
    if (this.visits >= 10) msg = "we've been together a while 🌻";
    else if (this.visits >= 5)  msg = "good to see you again 😊";
    else if (this.visits >= 2)  msg = "hey, you're back 🌻";

    setTimeout(() => {
      this._showMsg(msg, 3_500);
      this._animate('bounce');
    }, 900);

    // Late-night mode
    const h = new Date().getHours();
    if (h >= 22 || h < 6) {
      setTimeout(() => {
        this._setState('sleepy');
        this._showMsg('maybe we slow down? 🌙', 4_000);
      }, 5_500);
    }
  }

  // ──────────────────────────────────────────────────────────
  //  GROWTH SYSTEM  (visual glow increases with stretches)
  // ──────────────────────────────────────────────────────────
  _applyGrowth() {
    const lvl       = this.growthLevel;
    const glowPx    = Math.min(lvl * 2.8, 24);
    const glowAlpha = Math.min(lvl * 0.06, 0.52);

    this.flower.style.filter = lvl > 0
      ? `drop-shadow(0 0 ${glowPx}px rgba(255, 220, 50, ${glowAlpha}))`
      : '';

    // Subtle petal size increase (CSS var)
    this.flower.style.setProperty('--growth', `${(1 + lvl * 0.007).toFixed(3)}`);
  }

  // ──────────────────────────────────────────────────────────
  //  SPARKLES
  // ──────────────────────────────────────────────────────────
  _sparkles(count) {
    const rect    = this.el.getBoundingClientRect();
    const symbols = ['✨', '🌟', '⭐', '💫', '🌻'];

    for (let i = 0; i < count; i++) {
      setTimeout(() => {
        const p = document.createElement('div');
        p.className   = 'sparkle-particle';
        p.textContent = pick(symbols);
        p.style.left  = `${rect.left + 10 + Math.random() * (rect.width  - 20)}px`;
        p.style.top   = `${rect.top  + 10 + Math.random() * (rect.height * 0.55)}px`;
        this.sparkleBox.appendChild(p);
        setTimeout(() => p.remove(), 1_400);
      }, i * 130);
    }
  }
}

// ============================================================
//  BOOT
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  window.sunflower = new SunflowerCompanion();
});
