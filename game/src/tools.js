// Build tools: what the toolbar offers, and what each one spawns in the world.
// Every tool is a verb the player can predict: drop it, pin it, blow it up.
import { makeBody, makeJoint, jointAnchorWorld } from './physics.js';

export const TOOLS = [
  { id: 'ball', name: 'Ball', key: '1', icon: '●', tip: 'Bouncy ball — drop it, roll it, smash with it' },
  { id: 'box', name: 'Box', key: '2', icon: '■', tip: 'Wooden crate — stack it, build with it' },
  { id: 'plank', name: 'Plank', key: '3', icon: '▬', tip: 'Long plank — bridge gaps, make ramps' },
  { id: 'wheel', name: 'Wheel', key: '4', icon: '◉', tip: 'Heavy wheel — rolls downhill, crushes things' },
  { id: 'bomb', name: 'Bomb', key: '5', icon: '✹', tip: 'Bomb — click to detonate a blast' },
  { id: 'pin', name: 'Pin', key: '6', icon: '✚', tip: 'Pin — click two bodies to bolt them together' },
  { id: 'rope', name: 'Rope', key: '7', icon: '〰', tip: 'Rope — click two bodies to tie them' },
  { id: 'spring', name: 'Spring', key: '8', icon: '∿', tip: 'Spring — click two bodies for a bouncy link' },
  { id: 'sand', name: 'Sand', key: '9', icon: '∴', tip: 'Pour sand — hold and drag to pour' },
  { id: 'water', name: 'Water', key: '0', icon: '≈', tip: 'Pour water — hold and drag to pour' },
  { id: 'grab', name: 'Grab', key: 'G', icon: '✋', tip: 'Grab — drag any body around' },
  { id: 'erase', name: 'Erase', key: 'X', icon: '✕', tip: 'Erase — click a body to remove it' },
];

const MATERIALS = {
  ball: { color: '#ff5d5d', restitution: 0.7, friction: 0.3 },
  box: { color: '#c98f4e', restitution: 0.2, friction: 0.5 },
  plank: { color: '#a06b2e', restitution: 0.15, friction: 0.6 },
  wheel: { color: '#3d405b', restitution: 0.3, friction: 0.7 },
};

export function spawnForTool(toolId, x, y, world, random) {
  if (toolId === 'ball') {
    return world.addBody(makeBody({ shape: 'circle', x, y, r: 18 + random() * 10, mass: 1.6, material: 'ball', color: pick(['#ff5d5d', '#4ea8ff', '#4ecb71', '#ffd23e', '#c77dff'], random), restitution: 0.7, friction: 0.3 }));
  }
  if (toolId === 'box') {
    const s = 26 + random() * 14;
    return world.addBody(makeBody({ shape: 'box', x, y, hw: s / 2, hh: s / 2, mass: 1.4, material: 'box', color: '#c98f4e', restitution: 0.2, friction: 0.5 }));
  }
  if (toolId === 'plank') {
    return world.addBody(makeBody({ shape: 'box', x, y, hw: 70, hh: 8, mass: 1.2, material: 'plank', color: '#a06b2e', restitution: 0.15, friction: 0.6 }));
  }
  if (toolId === 'wheel') {
    return world.addBody(makeBody({ shape: 'circle', x, y, r: 26, mass: 3.5, material: 'wheel', color: '#3d405b', restitution: 0.3, friction: 0.7 }));
  }
  if (toolId === 'bomb') {
    const bomb = world.addBody(makeBody({ shape: 'circle', x, y, r: 16, mass: 1, material: 'bomb', color: '#22223b', restitution: 0.3, friction: 0.5 }));
    bomb.fuse = 0.9;
    return bomb;
  }
  return null;
}

function pick(list, random) {
  return list[Math.floor(random() * list.length)];
}

/** Find the topmost body under a point (small radius first, so pins hit planks). */
export function bodyAt(world, x, y) {
  let best = null;
  let bestScore = Infinity;
  for (const body of world.bodies) {
    if (body.fixed || body.dead) continue;
    const dx = x - body.x;
    const dy = y - body.y;
    let inside = false;
    let score = 0;
    if (body.shape === 'circle') {
      const d = Math.hypot(dx, dy);
      inside = d <= body.r + 6;
      score = d;
    } else {
      const c = Math.cos(-body.angle);
      const s = Math.sin(-body.angle);
      const lx = dx * c - dy * s;
      const ly = dx * s + dy * c;
      inside = Math.abs(lx) <= body.hw + 6 && Math.abs(ly) <= body.hh + 6;
      score = Math.max(Math.abs(lx) / body.hw, Math.abs(ly) / body.hh);
    }
    if (inside && score < bestScore) {
      best = body;
      bestScore = score;
    }
  }
  return best;
}

/** Link two bodies with a pin, rope or spring joint, anchored where clicked. */
export function linkBodies(kind, a, ax, ay, b, bx, by, world) {
  const local = (body, wx, wy) => {
    const c = Math.cos(-body.angle);
    const s = Math.sin(-body.angle);
    const dx = wx - body.x;
    const dy = wy - body.y;
    return { x: dx * c - dy * s, y: dx * s + dy * c };
  };
  const la = local(a, ax, ay);
  const lb = local(b, bx, by);
  const joint = makeJoint(kind, a, b, la.x, la.y, lb.x, lb.y, kind === 'spring' ? { stiffness: 0.5 } : {});
  world.addJoint(joint);
  return joint;
}

export function jointMidpoint(joint) {
  const pa = jointAnchorWorld(joint, 'a');
  const pb = jointAnchorWorld(joint, 'b');
  return { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 };
}
