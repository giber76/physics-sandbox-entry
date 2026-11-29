// TUMBLEWORKS — a physics sandbox game. Entry point: the loop, the input, the
// toolbar and the challenge flow. Physics lives in physics.js, drawing in render.js.
import { World, makeBody, mulberry32, clamp } from './physics.js';
import { ParticleSystem } from './particles.js';
import { LEVELS } from './levels.js';
import { TOOLS, spawnForTool, bodyAt, linkBodies } from './tools.js';
import { SoundBank } from './audio.js';
import { VIEW, PLAY, drawWorld, drawHud, toolbarHit } from './render.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;
const MAX_BODIES = 220;

function queryParam(name) {
  const match = new RegExp(`[?&]${name}=([^&]*)`).exec(window.location.search);
  return match ? decodeURIComponent(match[1]) : null;
}

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.random = mulberry32(parseInt(queryParam('seed') || '7', 10) || 7);
    this.world = new World(VIEW.width, VIEW.height, 900);
    this.particles = new ParticleSystem();
    this.sound = new SoundBank();
    this.time = 0;
    this.shake = 0;
    this.history = [];
    this.state = {
      mode: 'sandbox',
      level: null,
      levelIndex: 0,
      levelState: null,
      tool: 'ball',
      score: 0,
      paused: false,
      gravity: 1,
      goalProgress: 0,
      goalTotal: 6,
      goalDone: false,
      bannerDismissed: false,
      linkFrom: null,
      linkBody: null,
      grabbed: null,
      mouse: { x: 640, y: 360 },
      pouring: null,
      eggTimer: 0,
    };
    this.shotMode = queryParam('shot');
    this.staged = false;
  }

  startSandbox() {
    this.world = new World(VIEW.width, VIEW.height, 900 * this.state.gravity);
    this.history = [];
    this.state.mode = 'sandbox';
    this.state.level = null;
    this.state.levelState = null;
    this.state.goalProgress = 0;
    this.state.goalTotal = 6;
    this.state.goalDone = false;
    this.state.bannerDismissed = false;
    this.state.linkFrom = null;
    this.state.linkBody = null;
    this.state.eggTimer = 0;
    this.buildGroundProps();
  }

  startChallenge(index) {
    const level = LEVELS[index % LEVELS.length];
    this.startSandbox();
    this.state.mode = 'challenge';
    this.state.level = level;
    this.state.levelIndex = index % LEVELS.length;
    this.state.levelState = level.build(this.world, this.random);
    this.state.goalProgress = 0;
    this.state.goalTotal = 6;
    this.state.goalDone = false;
    this.state.bannerDismissed = false;
  }

  buildGroundProps() {
    // A few starter props so the sandbox is never an empty room.
    const props = [
      { shape: 'box', x: 180, y: 640, hw: 34, hh: 34 },
      { shape: 'box', x: 180, y: 572, hw: 34, hh: 34 },
      { shape: 'circle', x: 260, y: 660, r: 24 },
    ];
    for (const p of props) {
      const body = makeBody({
        shape: p.shape,
        x: p.x,
        y: p.y,
        r: p.r || 0,
        hw: p.hw || 0,
        hh: p.hh || 0,
        mass: 1.5,
        material: p.shape === 'circle' ? 'ball' : 'box',
        color: p.shape === 'circle' ? '#4ea8ff' : '#c98f4e',
      });
      this.world.addBody(body);
    }
  }

  snapshot() {
    this.history.push(JSON.stringify(this.world.bodies.map((b) => ({
      shape: b.shape, x: b.x, y: b.y, vx: b.vx, vy: b.vy, angle: b.angle, av: b.av,
      r: b.r, hw: b.hw, hh: b.hh, mass: b.mass, material: b.material, color: b.color,
      label: b.label, restitution: b.restitution, friction: b.friction,
    }))));
    if (this.history.length > 40) this.history.shift();
  }

  undo() {
    const last = this.history.pop();
    if (!last) return;
    const bodies = JSON.parse(last);
    this.world.bodies = [];
    this.world.joints = [];
    for (const data of bodies) this.world.addBody(makeBody(data));
  }

  clear() {
    this.snapshot();
    if (this.state.mode === 'challenge') this.startChallenge(this.state.levelIndex);
    else this.startSandbox();
  }

  pourAt(x, y, kind, count) {
    this.particles.pour(x, y, kind, count);
  }

  detonate(bomb) {
    if (!bomb || bomb.dead) return;
    const x = bomb.x;
    const y = bomb.y;
    this.world.removeBody(bomb);
    this.world.explode(x, y, 190, 620);
    this.particles.burst(x, y, { kind: 'spark', count: 42, speed: 420, color: '#ff9f1c', life: 0.8 });
    this.particles.burst(x, y, { kind: 'smoke', count: 16, speed: 90, color: '#8d99ae', life: 1.4, size: 9 });
    this.particles.burst(x, y, { kind: 'spark', count: 18, speed: 260, color: '#ffd23e', life: 0.5 });
    this.shake = 16;
    this.sound.boom();
    this.state.score += 25;
  }

  fixedStep(dt) {
    this.time += dt;
    // Bombs tick and blow on their own fuse.
    for (const body of [...this.world.bodies]) {
      if (body.material === 'bomb' && body.fuse !== undefined) {
        body.fuse -= dt;
        if (body.fuse <= 0) this.detonate(body);
      }
    }
    this.world.step(dt);
    this.particles.update(dt, this.world.floorY);
    if (this.world.impact > 200) {
      this.shake = Math.max(this.shake, Math.min(14, this.world.impact * 0.03));
      this.sound.thud(this.world.impact);
    }
    this.shake *= 0.88;
    if (this.shake < 0.3) this.shake = 0;
    // Challenge goals.
    if (this.state.mode === 'challenge' && this.state.level && this.state.levelState) {
      const levelState = this.state.levelState;
      if (this.state.level.id === 'protect-egg') {
        levelState.timer += dt;
        // Wrecking balls swing in on schedule.
        while (levelState.spawned < levelState.balls.length && levelState.timer > levelState.balls[levelState.spawned].delay) {
          const spec = levelState.balls[levelState.spawned];
          const ball = makeBody({ shape: 'circle', x: spec.x, y: spec.y, r: 30, mass: 6, material: 'ball', color: '#22223b', restitution: 0.4, friction: 0.4 });
          ball.vx = 320;
          this.world.addBody(ball);
          levelState.spawned += 1;
        }
      }
      const result = this.state.level.check(this.world, levelState);
      this.state.goalProgress = result.progress;
      this.state.goalTotal = result.total;
      if (result.done && !this.state.goalDone) {
        this.state.goalDone = true;
        this.state.score += 500;
        this.particles.confetti(640, 300, 90);
        this.sound.win();
      }
    }
  }

  pointerPos(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
      y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
    };
  }

  onPointerDown(event) {
    this.sound.ensure();
    const pos = this.pointerPos(event);
    this.state.mouse = pos;
    const tool = toolbarHit(pos.x, pos.y);
    if (tool) {
      this.state.tool = tool;
      this.state.linkFrom = null;
      this.state.linkBody = null;
      this.sound.click();
      return;
    }
    if (pos.y < PLAY.top) return;
    const id = this.state.tool;
    if (id === 'grab') {
      const body = bodyAt(this.world, pos.x, pos.y);
      if (body) {
        this.state.grabbed = body;
        this.snapshot();
      }
      return;
    }
    if (id === 'erase') {
      const body = bodyAt(this.world, pos.x, pos.y);
      if (body && !body.fixed) {
        this.snapshot();
        this.world.removeBody(body);
        this.particles.burst(pos.x, pos.y, { kind: 'spark', count: 10, speed: 120, color: '#8d99ae', life: 0.5 });
        this.sound.pop();
      }
      return;
    }
    if (id === 'pin' || id === 'rope' || id === 'spring') {
      const body = bodyAt(this.world, pos.x, pos.y);
      if (!body) return;
      if (!this.state.linkBody) {
        this.state.linkBody = body;
        this.state.linkFrom = { x: pos.x, y: pos.y };
        this.sound.click();
        return;
      }
      if (body !== this.state.linkBody) {
        this.snapshot();
        linkBodies(id, this.state.linkBody, this.state.linkFrom.x, this.state.linkFrom.y, body, pos.x, pos.y, this.world);
        this.sound.pop();
      }
      this.state.linkBody = null;
      this.state.linkFrom = null;
      return;
    }
    if (id === 'sand' || id === 'water') {
      this.state.pouring = { kind: id, x: pos.x, y: pos.y };
      this.pourAt(pos.x, pos.y, id, 8);
      return;
    }
    if (id === 'bomb') {
      this.snapshot();
      spawnForTool('bomb', pos.x, pos.y, this.world, this.random);
      this.sound.click();
      return;
    }
    if (this.world.bodies.length >= MAX_BODIES) return;
    this.snapshot();
    spawnForTool(id, pos.x, pos.y, this.world, this.random);
    this.sound.pop();
  }

  onPointerMove(event) {
    const pos = this.pointerPos(event);
    this.state.mouse = pos;
    if (this.state.pouring) {
      this.state.pouring.x = pos.x;
      this.state.pouring.y = pos.y;
      this.pourAt(pos.x, pos.y, this.state.pouring.kind, 5);
    }
    if (this.state.grabbed) {
      const body = this.state.grabbed;
      body.vx = (pos.x - body.x) * 12;
      body.vy = (pos.y - body.y) * 12;
      body.x += (pos.x - body.x) * 0.35;
      body.y += (pos.y - body.y) * 0.35;
    }
  }

  onPointerUp() {
    this.state.pouring = null;
    this.state.grabbed = null;
  }

  onKey(event) {
    const key = event.key.toLowerCase();
    const tool = TOOLS.find((t) => t.key.toLowerCase() === key);
    if (tool) {
      this.state.tool = tool.id;
      this.state.linkFrom = null;
      this.state.linkBody = null;
      return;
    }
    if (key === ' ') {
      this.state.paused = !this.state.paused;
      event.preventDefault();
    } else if (key === 'c') {
      this.clear();
    } else if (key === 'u') {
      this.undo();
    } else if (key === 'n') {
      if (this.state.mode === 'sandbox') this.startChallenge(0);
      else this.startChallenge(this.state.levelIndex + 1);
    } else if (key === 's') {
      this.startSandbox();
    } else if (key === 'g') {
      this.state.gravity = this.state.gravity >= 1.5 ? 0.5 : this.state.gravity + 0.25;
      this.world.gravity = 900 * this.state.gravity;
    } else if (key === 'm') {
      this.sound.enabled = !this.sound.enabled;
    }
  }

  draw() {
    drawWorld(this.ctx, this);
    drawHud(this.ctx, this);
  }

  frame() {
    if (this.shotMode && !this.staged) {
      this.staged = true;
      stageShot(this.shotMode, this);
      // One frozen frame: no loop, and never the pause veil over a screenshot.
      this.draw();
      return;
    }
    if (!this.state.paused) {
      this.fixedStep(STEP);
      // Score trickles up while the world is alive and moving.
      if (this.world.impact > 150) this.state.score += 1;
    }
    this.draw();
    window.requestAnimationFrame(() => this.frame());
  }

  start() {
    this.canvas.addEventListener('pointerdown', (e) => this.onPointerDown(e));
    window.addEventListener('pointermove', (e) => this.onPointerMove(e));
    window.addEventListener('pointerup', () => this.onPointerUp());
    window.addEventListener('keydown', (e) => this.onKey(e));
    if (!this.shotMode) this.startSandbox();
    window.requestAnimationFrame(() => this.frame());
  }
}

const canvas = document.getElementById('game');
const game = new Game(canvas);
game.start();
