// Challenge levels: each one is a goal beyond free play, with a build that can be
// broken, fixed and improved. Goals are checked live from the world state.
import { makeBody } from './physics.js';

export const LEVELS = [
  {
    id: 'knockdown',
    name: '1 · Knockdown',
    tagline: 'Topple the tower — every block off its perch.',
    goal: 'Knock all 6 target blocks off the ledge',
    hint: 'Spawn balls or drop a bomb. Aim for the base!',
    build(world, random) {
      // A ledge with a pyramid of target blocks, held up by two stone columns.
      const ledge = makeBody({ shape: 'box', x: 880, y: 560, hw: 150, hh: 12, fixed: true, material: 'stone', color: '#8d99ae' });
      world.addBody(ledge);
      for (const legX of [760, 1000]) {
        world.addBody(makeBody({ shape: 'box', x: legX, y: 622, hw: 14, hh: 50, fixed: true, material: 'stone', color: '#7d8aa0' }));
      }
      const targets = [];
      const rows = [3, 2, 1];
      let y = 548 - 18;
      for (const count of rows) {
        const startX = 880 - ((count - 1) * 42) / 2;
        for (let i = 0; i < count; i += 1) {
          const block = makeBody({ shape: 'box', x: startX + i * 42, y, hw: 19, hh: 19, mass: 1.2, material: 'target', color: '#ff5d5d', label: 'target' });
          world.addBody(block);
          targets.push(block);
        }
        y -= 40;
      }
      return { targets, ledge };
    },
    check(world, state) {
      const left = state.targets.filter((t) => !t.dead && t.y < 560 && Math.abs(t.x - 880) < 160).length;
      return { done: left === 0, progress: 6 - left, total: 6 };
    },
  },
  {
    id: 'reach-star',
    name: '2 · Reach the Star',
    tagline: 'Build a tower tall enough to touch the star.',
    goal: 'Get any body within reach of the star',
    hint: 'Stack boxes and planks. Pin planks together so they hold!',
    build(world, random) {
      const star = { x: 900, y: 150 };
      const ground = makeBody({ shape: 'box', x: 900, y: 662, hw: 130, hh: 10, fixed: true, material: 'stone', color: '#8d99ae' });
      world.addBody(ground);
      // A starter crate so the player is not building from bare ground.
      const crate = makeBody({ shape: 'box', x: 900, y: 622, hw: 30, hh: 30, mass: 2, material: 'wood', color: '#c98f4e' });
      world.addBody(crate);
      return { star };
    },
    check(world, state) {
      const star = state.star;
      const reached = world.bodies.some((b) => !b.fixed && Math.hypot(b.x - star.x, b.y - star.y) < 90);
      const highest = world.bodies.reduce((best, b) => (!b.fixed ? Math.min(best, b.y) : best), 640);
      const progress = Math.max(0, Math.min(6, Math.round((640 - highest) / 80)));
      return { done: reached, progress, total: 6 };
    },
  },
  {
    id: 'bridge',
    name: '3 · Bridge the Gap',
    tagline: 'Span the canyon so the wheel can roll across.',
    goal: 'Roll a wheel from the left cliff to the right cliff',
    hint: 'Lay planks, pin them, then spawn a wheel on the left.',
    build(world, random) {
      // Two solid mesas with a canyon between them.
      const left = makeBody({ shape: 'box', x: 240, y: 586, hw: 240, hh: 86, fixed: true, material: 'stone', color: '#8d99ae' });
      const right = makeBody({ shape: 'box', x: 1040, y: 586, hw: 240, hh: 86, fixed: true, material: 'stone', color: '#8d99ae' });
      world.addBody(left);
      world.addBody(right);
      const flag = { x: 1040, y: 470 };
      return { flag, left, right };
    },
    check(world, state) {
      const crossed = world.bodies.some((b) => b.shape === 'circle' && b.material === 'wheel' && b.x > 980 && b.y < 560 && Math.abs(b.y - 500) < 80);
      const planks = world.bodies.filter((b) => b.material === 'plank' && b.x > 460 && b.x < 820).length;
      return { done: crossed, progress: Math.min(6, planks), total: 6 };
    },
  },
  {
    id: 'protect-egg',
    name: '4 · Protect the Egg',
    tagline: 'Shelter the egg before the wrecking balls swing in.',
    goal: 'Keep the egg unbroken for 12 seconds',
    hint: 'Build walls around it. The balls arrive in 3 seconds!',
    build(world, random) {
      const egg = makeBody({ shape: 'circle', x: 640, y: 630, r: 22, mass: 1.5, material: 'egg', color: '#fff3c4', label: 'egg' });
      world.addBody(egg);
      const pad = makeBody({ shape: 'box', x: 640, y: 662, hw: 60, hh: 10, fixed: true, material: 'stone', color: '#8d99ae' });
      world.addBody(pad);
      const balls = [];
      for (let i = 0; i < 3; i += 1) {
        balls.push({ x: 180 + i * 60, y: 120 + i * 40, delay: 3 + i * 1.6 });
      }
      return { egg, balls, timer: 0, spawned: 0 };
    },
    check(world, state) {
      const egg = state.egg;
      const alive = egg && !egg.dead && egg.y < 640;
      const survived = alive ? Math.min(12, state.timer) : 0;
      return { done: alive && state.timer >= 12, progress: Math.floor(survived / 2), total: 6, eggAlive: alive };
    },
  },
  {
    id: 'chain',
    name: '5 · Chain Reaction',
    tagline: 'One push, five targets — topple them all.',
    goal: 'Knock over all 5 domino towers',
    hint: 'Line up dominoes, then tip the first one.',
    build(world, random) {
      const targets = [];
      for (let t = 0; t < 5; t += 1) {
        const baseX = 420 + t * 150;
        for (let i = 0; i < 3; i += 1) {
          const d = makeBody({ shape: 'box', x: baseX, y: 652 - i * 42, hw: 14, hh: 20, mass: 0.9, material: 'domino', color: t % 2 ? '#4ea8ff' : '#ffd23e', label: 'domino' });
          world.addBody(d);
          targets.push(d);
        }
      }
      // One starter ball the player can roll into the first tower.
      const ball = makeBody({ shape: 'circle', x: 240, y: 632, r: 20, mass: 2, material: 'ball', color: '#ff5d5d' });
      world.addBody(ball);
      return { targets };
    },
    check(world, state) {
      const fallen = state.targets.filter((t) => !t.dead && Math.abs(t.angle) > 0.5).length;
      return { done: fallen >= 12, progress: Math.min(6, Math.floor(fallen / 2)), total: 6 };
    },
  },
];
