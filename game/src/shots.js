// Screenshot scenes: each one plays the real rules forward from a fresh world for
// a fixed number of steps, so the frame is what a short game really looks like and
// the same seed always gives the same frame. ?shot=cover|play|build|chaos&seed=N
import { LEVELS } from './levels.js';
import { spawnForTool, linkBodies } from './tools.js';
import { makeBody } from './physics.js';

const STEP = 1 / 60;

function stepWorld(game, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) game.fixedStep(STEP);
}

function dropBalls(game, count, x0, y0, spread) {
  for (let i = 0; i < count; i += 1) {
    const x = x0 + (game.random() - 0.5) * spread;
    spawnForTool('ball', x, y0 - i * 46, game.world, game.random);
  }
}

/**
 * Set the game to the named scene and return the mode to draw. Any other name is
 * the cover: a tower mid-collapse under a rain of balls, one bomb going off.
 */
export function stageShot(name, game) {
  const random = game.random;
  if (name === 'play') {
    // Bridge challenge: planks laid across the canyon, pinned to each other and
    // to the cliffs, a wheel rolling across mid-span.
    game.startChallenge(2);
    const world = game.world;
    const { left, right } = game.state.levelState;
    const planks = [];
    for (let i = 0; i < 4; i += 1) {
      const p = spawnForTool('plank', 500 + i * 130, 478, world, random);
      p.angle = (random() - 0.5) * 0.04;
      planks.push(p);
    }
    linkBodies('pin', left, 470, 500, planks[0], 440, 478, world);
    for (let i = 0; i < planks.length - 1; i += 1) {
      linkBodies('pin', planks[i], planks[i].x + 60, planks[i].y, planks[i + 1], planks[i + 1].x - 60, planks[i + 1].y, world);
    }
    linkBodies('pin', planks[3], 950, 478, right, 810, 500, world);
    const wheel = spawnForTool('wheel', 540, 430, world, random);
    wheel.vx = 120;
    // A third of a second in: the wheel is on the bridge and it is sagging but
    // still holding — the crossing caught mid-flight, not after the fall.
    stepWorld(game, 0.35);
    game.state.goalProgress = 4;
    game.state.goalTotal = 6;
    return;
  }
  if (name === 'build') {
    // Sandbox: a little car (plank + two pinned wheels) flying off a ramp, sand pouring.
    game.startSandbox();
    const world = game.world;
    const ramp = makeBody({ shape: 'box', x: 330, y: 560, hw: 200, hh: 12, angle: -0.32, fixed: true, material: 'stone', color: '#8d99ae' });
    world.addBody(ramp);
    const chassis = spawnForTool('plank', 420, 470, world, random);
    chassis.angle = -0.3;
    const w1 = spawnForTool('wheel', 370, 500, world, random);
    const w2 = spawnForTool('wheel', 480, 500, world, random);
    linkBodies('pin', chassis, 370, 478, w1, 370, 500, world);
    linkBodies('pin', chassis, 480, 478, w2, 480, 500, world);
    chassis.vx = 200;
    w1.vx = 200;
    w2.vx = 200;
    dropBalls(game, 5, 900, 300, 220);
    game.pourAt(1050, 130, 'sand', 40);
    game.pourAt(1150, 220, 'sand', 30);
    // Caught just as the car leaves the ramp: still in one piece, mid-flight.
    stepWorld(game, 0.8);
    game.state.score = 340;
    return;
  }
  if (name === 'chaos') {
    // Sandbox: bombs, wheels and balls everywhere, one blast frozen mid-burst.
    game.startSandbox();
    const world = game.world;
    dropBalls(game, 12, 640, 180, 700);
    for (let i = 0; i < 4; i += 1) spawnForTool('wheel', 300 + i * 220, 200, world, random);
    for (let i = 0; i < 3; i += 1) spawnForTool('box', 480 + i * 160, 340, world, random);
    const bomb = spawnForTool('bomb', 640, 480, world, random);
    stepWorld(game, 0.6);
    game.detonate(bomb);
    // A blink after the blast: sparks bright, bodies still flying.
    stepWorld(game, 0.12);
    game.state.score = 720;
    return;
  }
  // Cover: reach-the-star challenge, a tall stack mid-build with balls raining
  // in and a bomb going off beside it — the tower caught mid-topple.
  game.startChallenge(1);
  const world = game.world;
  const stack = [];
  for (let i = 0; i < 5; i += 1) {
    const box = spawnForTool('box', 900 + (i % 2 === 0 ? -6 : 6), 600 - i * 56, world, random);
    stack.push(box);
  }
  const plank = spawnForTool('plank', 900, 320, world, random);
  linkBodies('pin', stack[4], 900, 320, plank, 900, 320, world);
  const bomb = spawnForTool('bomb', 740, 430, world, random);
  dropBalls(game, 7, 640, 200, 320);
  stepWorld(game, 0.8);
  game.detonate(bomb);
  stepWorld(game, 0.12);
  game.state.score = 480;
  game.state.goalProgress = 5;
  game.state.goalTotal = 6;
}
