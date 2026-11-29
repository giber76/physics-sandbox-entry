// TUMBLEWORKS physics engine: rigid circles and boxes, gravity, joints, impulses.
// A small deterministic engine written for this game: fixed-step, seeded, no libraries.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const TAU = Math.PI * 2;

export function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** A body is a circle (shape 'circle', radius r) or a box (shape 'box', half extents hw/hh). */
export function makeBody(options) {
  const body = {
    id: 0,
    shape: options.shape || 'circle',
    x: options.x || 0,
    y: options.y || 0,
    vx: options.vx || 0,
    vy: options.vy || 0,
    angle: options.angle || 0,
    av: options.av || 0,
    r: options.r || 0,
    hw: options.hw || 0,
    hh: options.hh || 0,
    mass: options.mass || 1,
    invMass: 0,
    inertia: 0,
    invInertia: 0,
    restitution: options.restitution ?? 0.25,
    friction: options.friction ?? 0.4,
    fixed: !!options.fixed,
    material: options.material || 'wood',
    color: options.color || '#c98f4e',
    label: options.label || '',
    sleep: 0,
    dead: false,
    bornAt: options.bornAt || 0,
  };
  if (body.fixed) {
    body.invMass = 0;
    body.invInertia = 0;
  } else if (body.shape === 'circle') {
    body.invMass = 1 / body.mass;
    body.inertia = 0.5 * body.mass * body.r * body.r;
    body.invInertia = 1 / body.inertia;
  } else {
    body.invMass = 1 / body.mass;
    body.inertia = (body.mass * (4 * body.hw * body.hw + 4 * body.hh * body.hh)) / 12;
    body.invInertia = 1 / body.inertia;
  }
  return body;
}

export function bodyRadius(body) {
  return body.shape === 'circle' ? body.r : Math.hypot(body.hw, body.hh);
}

export function bodyHalfHeight(body) {
  if (body.shape === 'circle') return body.r;
  return Math.abs(body.hw * Math.sin(body.angle)) + Math.abs(body.hh * Math.cos(body.angle));
}

export function bodyHalfWidth(body) {
  if (body.shape === 'circle') return body.r;
  return Math.abs(body.hw * Math.cos(body.angle)) + Math.abs(body.hh * Math.sin(body.angle));
}

export function boxCorners(body) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  const pts = [];
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const lx = sx * body.hw;
    const ly = sy * body.hh;
    pts.push({ x: body.x + lx * c - ly * s, y: body.y + lx * s + ly * c });
  }
  return pts;
}

function projectOntoAxis(points, ax, ay) {
  let low = Infinity;
  let high = -Infinity;
  for (const p of points) {
    const d = p.x * ax + p.y * ay;
    if (d < low) low = d;
    if (d > high) high = d;
  }
  return { low, high };
}

/** SAT overlap between two boxes. Returns {nx, ny, depth} or null. */
function boxBoxCollision(a, b) {
  const ca = boxCorners(a);
  const cb = boxCorners(b);
  const axes = [];
  for (const angle of [a.angle, a.angle + Math.PI / 2, b.angle, b.angle + Math.PI / 2]) {
    axes.push({ x: Math.cos(angle), y: Math.sin(angle) });
  }
  let bestDepth = Infinity;
  let bestAxis = null;
  for (const axis of axes) {
    const pa = projectOntoAxis(ca, axis.x, axis.y);
    const pb = projectOntoAxis(cb, axis.x, axis.y);
    const overlap = Math.min(pa.high, pb.high) - Math.max(pa.low, pb.low);
    if (overlap <= 0) return null;
    if (overlap < bestDepth) {
      bestDepth = overlap;
      bestAxis = axis;
    }
  }
  let nx = bestAxis.x;
  let ny = bestAxis.y;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx * nx + dy * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  return { nx, ny, depth: bestDepth };
}

/** Closest point on a box to a circle centre, in world space. */
function closestPointOnBox(box, px, py) {
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const dx = px - box.x;
  const dy = py - box.y;
  const lx = clamp(dx * c - dy * s, -box.hw, box.hw);
  const ly = clamp(dx * s + dy * c, -box.hh, box.hh);
  const wc = Math.cos(box.angle);
  const ws = Math.sin(box.angle);
  return { x: box.x + lx * wc - ly * ws, y: box.y + lx * ws + ly * wc };
}

function applyImpulse(body, ix, iy, px, py) {
  if (body.fixed) return;
  body.vx += ix * body.invMass;
  body.vy += iy * body.invMass;
  const rx = px - body.x;
  const ry = py - body.y;
  body.av += body.invInertia * (rx * iy - ry * ix);
}

function velocityAt(body, px, py) {
  const rx = px - body.x;
  const ry = py - body.y;
  return { x: body.vx - body.av * ry, y: body.vy + body.av * rx };
}

function resolvePair(a, b, nx, ny, depth, px, py) {
  const va = velocityAt(a, px, py);
  const vb = velocityAt(b, px, py);
  const rvx = vb.x - va.x;
  const rvy = vb.y - va.y;
  const vn = rvx * nx + rvy * ny;
  const rest = Math.min(a.restitution, b.restitution);
  const totalInv = a.invMass + b.invMass;
  if (totalInv === 0) return;
  // Positional correction (split by inverse mass).
  const percent = 0.8;
  const slop = 0.5;
  const correction = (Math.max(depth - slop, 0) / totalInv) * percent;
  if (!a.fixed) {
    a.x -= nx * correction * a.invMass;
    a.y -= ny * correction * a.invMass;
  }
  if (!b.fixed) {
    b.x += nx * correction * b.invMass;
    b.y += ny * correction * b.invMass;
  }
  if (vn >= 0) return;
  const e = vn < -60 ? rest : 0;
  const rax = px - a.x;
  const ray = py - a.y;
  const rbx = px - b.x;
  const rby = py - b.y;
  const rnA = rax * ny - ray * nx;
  const rnB = rbx * ny - rby * nx;
  const kn = totalInv + a.invInertia * rnA * rnA + b.invInertia * rnB * rnB;
  const jn = (-(1 + e) * vn) / kn;
  applyImpulse(a, -jn * nx, -jn * ny, px, py);
  applyImpulse(b, jn * nx, jn * ny, px, py);
  // Friction.
  const tx = -ny;
  const ty = nx;
  const va2 = velocityAt(a, px, py);
  const vb2 = velocityAt(b, px, py);
  const vt = (vb2.x - va2.x) * tx + (vb2.y - va2.y) * ty;
  const mu = Math.sqrt(a.friction * b.friction);
  const rtA = rax * ty - ray * tx;
  const rtB = rbx * ty - rby * tx;
  const kt = totalInv + a.invInertia * rtA * rtA + b.invInertia * rtB * rtB;
  let jt = -vt / kt;
  jt = clamp(jt, -jn * mu, jn * mu);
  applyImpulse(a, -jt * tx, -jt * ty, px, py);
  applyImpulse(b, jt * tx, jt * ty, px, py);
}

function collidePair(a, b) {
  if (a.shape === 'circle' && b.shape === 'circle') {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const distSq = dx * dx + dy * dy;
    const minDist = a.r + b.r;
    if (distSq >= minDist * minDist || distSq === 0) return 0;
    const dist = Math.sqrt(distSq);
    const nx = dx / dist;
    const ny = dy / dist;
    const px = a.x + nx * a.r;
    const py = a.y + ny * a.r;
    resolvePair(a, b, nx, ny, minDist - dist, px, py);
    return Math.abs(dist - minDist);
  }
  if (a.shape === 'circle' && b.shape === 'box') {
    const closest = closestPointOnBox(b, a.x, a.y);
    const dx = a.x - closest.x;
    const dy = a.y - closest.y;
    const distSq = dx * dx + dy * dy;
    if (distSq >= a.r * a.r) return 0;
    let nx;
    let ny;
    let depth;
    if (distSq > 0.0001) {
      const dist = Math.sqrt(distSq);
      nx = dx / dist;
      ny = dy / dist;
      depth = a.r - dist;
    } else {
      // Centre inside the box: push out along the smallest penetration axis.
      const c = Math.cos(-b.angle);
      const s = Math.sin(-b.angle);
      const lx = (a.x - b.x) * c - (a.y - b.y) * s;
      const ly = (a.x - b.x) * s + (a.y - b.y) * c;
      const pxPen = b.hw - Math.abs(lx);
      const pyPen = b.hh - Math.abs(ly);
      if (pxPen < pyPen) {
        const sign = lx >= 0 ? 1 : -1;
        nx = Math.cos(b.angle) * sign;
        ny = Math.sin(b.angle) * sign;
        depth = pxPen + a.r;
      } else {
        const sign = ly >= 0 ? 1 : -1;
        nx = -Math.sin(b.angle) * sign;
        ny = Math.cos(b.angle) * sign;
        depth = pyPen + a.r;
      }
    }
    resolvePair(b, a, nx, ny, depth, closest.x, closest.y);
    return depth;
  }
  if (a.shape === 'box' && b.shape === 'circle') {
    return collidePair(b, a);
  }
  const hit = boxBoxCollision(a, b);
  if (!hit) return 0;
  const px = (a.x + b.x) / 2;
  const py = (a.y + b.y) / 2;
  resolvePair(a, b, hit.nx, hit.ny, hit.depth, px, py);
  return hit.depth;
}

/** A distance joint: pin (rigid), rope (max distance) or spring. */
export function makeJoint(kind, a, b, ax, ay, bx, by, options = {}) {
  const dx = b.x + bx - (a.x + ax);
  const dy = b.y + by - (a.y + ay);
  return {
    kind,
    a,
    b,
    ax,
    ay,
    bx,
    by,
    rest: Math.hypot(dx, dy),
    stiffness: options.stiffness ?? 0.9,
    strength: options.strength ?? 1,
    broken: false,
  };
}

export function jointAnchorWorld(joint, which) {
  const body = which === 'a' ? joint.a : joint.b;
  const lx = which === 'a' ? joint.ax : joint.bx;
  const ly = which === 'a' ? joint.ay : joint.by;
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return { x: body.x + lx * c - ly * s, y: body.y + lx * s + ly * c };
}

function solveJoint(joint) {
  if (joint.broken) return;
  const pa = jointAnchorWorld(joint, 'a');
  const pb = jointAnchorWorld(joint, 'b');
  let dx = pb.x - pa.x;
  let dy = pb.y - pa.y;
  const dist = Math.hypot(dx, dy);
  if (dist === 0) return;
  dx /= dist;
  dy /= dist;
  const a = joint.a;
  const b = joint.b;
  const totalInv = a.invMass + b.invMass;
  if (totalInv === 0) return;
  let error = 0;
  if (joint.kind === 'pin') error = dist - joint.rest;
  else if (joint.kind === 'rope') error = Math.max(0, dist - joint.rest);
  else if (joint.kind === 'spring') error = (dist - joint.rest) * 0.5;
  if (error === 0) return;
  const k = joint.kind === 'spring' ? 0.25 : joint.stiffness;
  const impulse = (error * k) / totalInv;
  if (!a.fixed) {
    a.x += dx * impulse * a.invMass;
    a.y += dy * impulse * a.invMass;
  }
  if (!b.fixed) {
    b.x -= dx * impulse * b.invMass;
    b.y -= dy * impulse * b.invMass;
  }
}

export class World {
  constructor(width, height, gravity) {
    this.width = width;
    this.height = height;
    this.gravity = gravity;
    this.bodies = [];
    this.joints = [];
    this.nextId = 1;
    this.time = 0;
    this.impact = 0; // strongest impact this step, for shake/sound
    // The floor sits above the bottom HUD bar, so resting bodies stay visible.
    this.floorY = height - 48;
  }

  addBody(body) {
    body.id = this.nextId;
    this.nextId += 1;
    this.bodies.push(body);
    return body;
  }

  removeBody(body) {
    body.dead = true;
    this.joints = this.joints.filter((j) => j.a !== body && j.b !== body);
  }

  addJoint(joint) {
    this.joints.push(joint);
    return joint;
  }

  /** Radial blast: impulse + returns bodies hit, for particles and sound. */
  explode(x, y, radius, power) {
    const hit = [];
    for (const body of this.bodies) {
      if (body.fixed || body.dead) continue;
      const dx = body.x - x;
      const dy = body.y - y;
      const dist = Math.hypot(dx, dy);
      if (dist > radius + bodyRadius(body)) continue;
      const falloff = 1 - Math.min(dist / radius, 1) * 0.7;
      const nx = dist > 0.01 ? dx / dist : 0;
      const ny = dist > 0.01 ? dy / dist : -1;
      const kick = (power * falloff) / Math.max(body.mass, 0.5);
      body.vx += nx * kick;
      body.vy += ny * kick - power * falloff * 0.15;
      body.av += (Math.random() - 0.5) * 6;
      hit.push(body);
    }
    this.impact = Math.max(this.impact, power * 0.5);
    return hit;
  }

  step(dt) {
    this.time += dt;
    this.impact = 0;
    const g = this.gravity;
    for (const body of this.bodies) {
      if (body.fixed || body.dead) continue;
      body.vy += g * dt;
      // Gentle air drag so chaos settles instead of sliding forever.
      body.vx *= 1 - 0.02 * dt * 60 * 0.016;
      body.vy *= 1 - 0.005 * dt * 60 * 0.016;
      body.x += body.vx * dt;
      body.y += body.vy * dt;
      body.angle += body.av * dt;
      body.av *= 1 - 0.05 * dt * 60 * 0.016;
    }
    // World bounds: floor and walls, using each body's true extents so boxes
    // rest flush on the floor instead of floating on their corner radius.
    for (const body of this.bodies) {
      if (body.fixed || body.dead) continue;
      const halfH = bodyHalfHeight(body);
      const halfW = bodyHalfWidth(body);
      if (body.y + halfH > this.floorY) {
        body.y = this.floorY - halfH;
        if (body.vy > 0) {
          if (body.vy > 240) this.impact = Math.max(this.impact, body.vy * 0.4);
          body.vy = -body.vy * body.restitution;
          body.vx *= 0.92;
          body.av *= 0.8;
        }
      }
      if (body.x - halfW < 4) {
        body.x = 4 + halfW;
        if (body.vx < 0) body.vx = -body.vx * body.restitution;
      }
      if (body.x + halfW > this.width - 4) {
        body.x = this.width - 4 - halfW;
        if (body.vx > 0) body.vx = -body.vx * body.restitution;
      }
      if (body.y - halfH < 4) {
        body.y = 4 + halfH;
        if (body.vy < 0) body.vy = -body.vy * body.restitution;
      }
    }
    // Collisions, two passes for stability.
    for (let pass = 0; pass < 2; pass += 1) {
      for (let i = 0; i < this.bodies.length; i += 1) {
        const a = this.bodies[i];
        if (a.dead) continue;
        for (let j = i + 1; j < this.bodies.length; j += 1) {
          const b = this.bodies[j];
          if (b.dead) continue;
          if (a.fixed && b.fixed) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const reach = bodyRadius(a) + bodyRadius(b);
          if (dx * dx + dy * dy > reach * reach) continue;
          const before = this.impact;
          collidePair(a, b);
          if (this.impact === before) {
            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const speed = Math.hypot(rvx, rvy);
            if (speed > 260) this.impact = Math.max(this.impact, speed * 0.35);
          }
        }
      }
      for (const joint of this.joints) solveJoint(joint);
    }
    this.bodies = this.bodies.filter((b) => !b.dead);
  }
}
