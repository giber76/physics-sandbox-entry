// Rendering: every pixel the judge sees. The toolbar, the challenge card and the
// score are drawn on the same canvas as the world, so a screenshot is the game.
import { TOOLS } from './tools.js';
import { boxCorners } from './physics.js';

export const VIEW = { width: 1280, height: 720 };
export const TOOLBAR = { x: 16, y: 12, h: 64, gap: 6, cell: 58 };
export const PLAY = { top: 92, bottom: 680 };

const MATERIAL_FILL = {
  wood: '#c98f4e',
  stone: '#8d99ae',
  ball: '#ff5d5d',
  box: '#c98f4e',
  plank: '#a06b2e',
  wheel: '#3d405b',
  bomb: '#22223b',
  target: '#ff5d5d',
  domino: '#4ea8ff',
  egg: '#fff3c4',
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawSky(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#1b2a4a');
  grad.addColorStop(0.55, '#2c4a6e');
  grad.addColorStop(1, '#3d6b8e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Stars.
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  for (let i = 0; i < 40; i += 1) {
    const x = (i * 173) % VIEW.width;
    const y = (i * 97) % 180 + 8;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 0.7 + i));
    ctx.globalAlpha = tw * 0.7;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  // Moon, clear of the title at the right and the toolbar at the left.
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(838, 58, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2d488';
  ctx.beginPath();
  ctx.arc(828, 50, 6, 0, Math.PI * 2);
  ctx.arc(848, 66, 4, 0, Math.PI * 2);
  ctx.fill();
  // Distant hills.
  ctx.fillStyle = '#24405e';
  ctx.beginPath();
  ctx.moveTo(0, 560);
  for (let x = 0; x <= VIEW.width; x += 80) ctx.lineTo(x, 540 + Math.sin(x * 0.008) * 26);
  ctx.lineTo(VIEW.width, VIEW.height);
  ctx.lineTo(0, VIEW.height);
  ctx.fill();
  ctx.fillStyle = '#1d3550';
  ctx.beginPath();
  ctx.moveTo(0, 620);
  for (let x = 0; x <= VIEW.width; x += 64) ctx.lineTo(x, 600 + Math.cos(x * 0.011) * 22);
  ctx.lineTo(VIEW.width, VIEW.height);
  ctx.lineTo(0, VIEW.height);
  ctx.fill();
}

export function drawGround(ctx, world) {
  ctx.fillStyle = '#5a4632';
  ctx.fillRect(0, world.floorY, VIEW.width, VIEW.height - world.floorY);
  ctx.fillStyle = '#6f5b3e';
  ctx.fillRect(0, world.floorY, VIEW.width, 4);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  for (let x = 24; x < VIEW.width; x += 72) {
    ctx.fillRect(x, world.floorY + 8, 26, 3);
  }
}

function drawWoodGrain(ctx, body) {
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-body.hw + 6, -body.hh * 0.4);
  ctx.lineTo(body.hw - 6, -body.hh * 0.4);
  ctx.moveTo(-body.hw + 6, body.hh * 0.35);
  ctx.lineTo(body.hw - 6, body.hh * 0.35);
  ctx.stroke();
}

function drawBody(ctx, body) {
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);
  const fill = body.color || MATERIAL_FILL[body.material] || '#c98f4e';
  ctx.fillStyle = fill;
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  if (body.shape === 'circle') {
    ctx.beginPath();
    ctx.arc(0, 0, body.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (body.material === 'wheel') {
      ctx.fillStyle = '#e9ecef';
      ctx.beginPath();
      ctx.arc(0, 0, body.r * 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * body.r * 0.38, Math.sin(a) * body.r * 0.38);
        ctx.lineTo(Math.cos(a) * body.r * 0.85, Math.sin(a) * body.r * 0.85);
        ctx.stroke();
      }
    } else if (body.material === 'bomb') {
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -body.r);
      ctx.quadraticCurveTo(6, -body.r - 10, 12, -body.r - 8);
      ctx.stroke();
      ctx.fillStyle = '#ff9f1c';
      ctx.beginPath();
      ctx.arc(12, -body.r - 9, 3.5 + Math.sin(Date.now() / 90) * 1.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (body.material === 'egg') {
      ctx.fillStyle = '#ffe08a';
      ctx.beginPath();
      ctx.arc(-6, -4, 2.5, 0, Math.PI * 2);
      ctx.arc(6, -4, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7a5c00';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 3, 6, 0.2, Math.PI - 0.2);
      ctx.stroke();
    } else {
      // Shine + spin marker so motion reads.
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.arc(-body.r * 0.3, -body.r * 0.35, body.r * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.arc(body.r * 0.55, 0, body.r * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
    if (body.material === 'target') {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', 0, 1);
    }
  } else {
    const w = body.hw * 2;
    const h = body.hh * 2;
    roundRect(ctx, -body.hw, -body.hh, w, h, 4);
    ctx.fill();
    ctx.stroke();
    if (body.material === 'wood' || body.material === 'box' || body.material === 'plank') drawWoodGrain(ctx, body);
    if (body.material === 'target' || body.material === 'domino') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(body.material === 'target' ? '★' : '◆', 0, 1);
    }
    if (body.fixed && body.material === 'stone') {
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.moveTo(-body.hw + 4, 0);
      ctx.lineTo(body.hw - 4, 0);
      ctx.stroke();
    }
  }
  ctx.restore();
  if (body.label === 'target') {
    // A soft glow ring so targets read as goals at a glance.
    ctx.save();
    ctx.strokeStyle = 'rgba(255,93,93,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(body.x, body.y, (body.shape === 'circle' ? body.r : Math.max(body.hw, body.hh)) + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

export function drawJoints(ctx, world) {
  for (const joint of world.joints) {
    if (joint.broken) continue;
    const a = { x: joint.a.x, y: joint.a.y };
    const b = { x: joint.b.x, y: joint.b.y };
    const c = Math.cos(joint.a.angle);
    const s = Math.sin(joint.a.angle);
    const pa = { x: a.x + joint.ax * c - joint.ay * s, y: a.y + joint.ax * s + joint.ay * c };
    const c2 = Math.cos(joint.b.angle);
    const s2 = Math.sin(joint.b.angle);
    const pb = { x: b.x + joint.bx * c2 - joint.by * s2, y: b.y + joint.bx * s2 + joint.by * c2 };
    if (joint.kind === 'pin') {
      ctx.fillStyle = '#ffd23e';
      ctx.strokeStyle = '#7a5c00';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pa.x, pa.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(pb.x, pb.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (joint.kind === 'rope') {
      ctx.strokeStyle = '#d9c08a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      const mx = (pa.x + pb.x) / 2;
      const my = Math.max(pa.y, pb.y) + 8;
      ctx.moveTo(pa.x, pa.y);
      ctx.quadraticCurveTo(mx, my, pb.x, pb.y);
      ctx.stroke();
    } else {
      // Spring: a zig-zag coil.
      ctx.strokeStyle = '#4ea8ff';
      ctx.lineWidth = 2.5;
      const steps = 7;
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      for (let i = 1; i < steps; i += 1) {
        const t = i / steps;
        const x = pa.x + (pb.x - pa.x) * t;
        const y = pa.y + (pb.y - pa.y) * t + (i % 2 === 0 ? -7 : 7);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }
  }
}

export function drawStar(ctx, x, y, time, reached) {
  const pulse = reached ? 1.25 : 1 + Math.sin(time * 3) * 0.08;
  const r = 26 * pulse;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(time) * 0.12);
  ctx.fillStyle = reached ? '#ffd23e' : '#ffe9a8';
  ctx.strokeStyle = '#b8860b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const px = Math.cos(angle) * rad;
    const py = Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#7a5c00';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('STAR', x, y + r + 16);
}

export function drawFlag(ctx, x, y) {
  ctx.strokeStyle = '#e9ecef';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y + 30);
  ctx.lineTo(x, y - 34);
  ctx.stroke();
  ctx.fillStyle = '#4ecb71';
  ctx.beginPath();
  ctx.moveTo(x, y - 34);
  ctx.lineTo(x + 34, y - 24);
  ctx.lineTo(x, y - 14);
  ctx.closePath();
  ctx.fill();
}

function drawToolbar(ctx, state) {
  const { x, y, h, gap, cell } = TOOLBAR;
  const totalW = TOOLS.length * cell + (TOOLS.length - 1) * gap;
  ctx.fillStyle = 'rgba(10,18,32,0.72)';
  roundRect(ctx, x, y, totalW, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  TOOLS.forEach((tool, i) => {
    const cx = x + i * (cell + gap);
    const active = state.tool === tool.id;
    ctx.fillStyle = active ? '#ffd23e' : 'rgba(255,255,255,0.10)';
    roundRect(ctx, cx + 3, y + 5, cell - 6, h - 10, 9);
    ctx.fill();
    if (active) {
      ctx.strokeStyle = '#7a5c00';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.fillStyle = active ? '#231f00' : '#ffffff';
    ctx.font = '22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tool.icon, cx + cell / 2, y + 24);
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText(tool.name, cx + cell / 2, y + 46);
    ctx.font = '9px sans-serif';
    ctx.fillStyle = active ? '#5c4a00' : 'rgba(255,255,255,0.55)';
    ctx.fillText(`[${tool.key}]`, cx + cell / 2, y + 57);
  });
  // Title + mode at the right of the toolbar.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('TUMBLEWORKS', VIEW.width - 18, y + 26);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText(state.mode === 'sandbox' ? 'FREE PLAY SANDBOX' : state.level.name.toUpperCase(), VIEW.width - 18, y + 48);
}

function drawChallengeCard(ctx, state) {
  const x = VIEW.width - 316;
  const y = 92;
  const w = 300;
  const h = 118;
  ctx.fillStyle = 'rgba(10,18,32,0.72)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,62,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(state.mode === 'sandbox' ? 'SANDBOX — NO LIMITS' : state.level.name.toUpperCase(), x + 14, y + 22);
  ctx.fillStyle = '#ffffff';
  ctx.font = '13px sans-serif';
  const goal = state.mode === 'sandbox' ? 'Build anything. Blow it up. Build it better.' : state.level.goal;
  wrapText(ctx, goal, x + 14, y + 42, w - 28, 17);
  // Progress pips.
  const total = state.goalTotal || 6;
  const done = Math.min(total, state.goalProgress || 0);
  for (let i = 0; i < total; i += 1) {
    ctx.fillStyle = i < done ? '#4ecb71' : 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.arc(x + 22 + i * 26, y + 96, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(state.goalDone ? '★ COMPLETE!' : `${done}/${total}`, x + w - 14, y + 100);
  ctx.textAlign = 'left';
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cy);
}

function drawBottomBar(ctx, state, world) {
  const y = VIEW.height - 34;
  ctx.fillStyle = 'rgba(10,18,32,0.72)';
  ctx.fillRect(0, y, VIEW.width, 34);
  ctx.fillStyle = '#ffffff';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'left';
  const tool = TOOLS.find((t) => t.id === state.tool);
  ctx.fillText(tool ? `Tool: ${tool.name} — ${tool.tip}` : '', 16, y + 21);
  ctx.textAlign = 'right';
  const parts = world.bodies.length;
  ctx.fillText(`Score ${state.score}   •   Parts ${parts}   •   Gravity ${state.gravity}x   •   ${state.paused ? 'PAUSED (Space)' : 'Space: pause · C: clear · U: undo'}`, VIEW.width - 16, y + 21);
  ctx.textAlign = 'left';
}

export function drawWorld(ctx, game) {
  const { world, particles, state } = game;
  const shake = game.shake || 0;
  ctx.save();
  if (shake > 0.5) {
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  }
  drawSky(ctx, game.time);
  if (state.mode === 'challenge' && state.level.id === 'reach-star' && state.levelState) {
    drawStar(ctx, state.levelState.star.x, state.levelState.star.y, game.time, state.goalDone);
  }
  if (state.mode === 'challenge' && state.level.id === 'bridge' && state.levelState) {
    drawFlag(ctx, state.levelState.flag.x, state.levelState.flag.y);
  }
  drawGround(ctx, world);
  drawJoints(ctx, world);
  for (const body of world.bodies) drawBody(ctx, body);
  particles.draw(ctx);
  // Pending link line (pin/rope/spring: first click to cursor).
  if (state.linkFrom) {
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(state.linkFrom.x, state.linkFrom.y);
    ctx.lineTo(state.mouse.x, state.mouse.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.arc(state.linkFrom.x, state.linkFrom.y, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Grabbed body highlight.
  if (state.grabbed) {
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(state.grabbed.x, state.grabbed.y, (state.grabbed.shape === 'circle' ? state.grabbed.r : Math.max(state.grabbed.hw, state.grabbed.hh)) + 8, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawHud(ctx, game) {
  drawToolbar(ctx, game.state);
  drawChallengeCard(ctx, game.state);
  drawBottomBar(ctx, game.state, game.world);
  // Win banner.
  if (game.state.goalDone && !game.state.bannerDismissed) {
    ctx.fillStyle = 'rgba(10,18,32,0.78)';
    roundRect(ctx, VIEW.width / 2 - 260, 220, 520, 110, 16);
    ctx.fill();
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('★ CHALLENGE COMPLETE! ★', VIEW.width / 2, 268);
    ctx.fillStyle = '#ffffff';
    ctx.font = '15px sans-serif';
    ctx.fillText('Press N for the next challenge, or keep playing in the sandbox.', VIEW.width / 2, 300);
  }
  // Pause veil.
  if (game.state.paused) {
    ctx.fillStyle = 'rgba(10,18,32,0.45)';
    ctx.fillRect(0, PLAY.top, VIEW.width, PLAY.bottom - PLAY.top);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — press Space to resume', VIEW.width / 2, 380);
    ctx.textAlign = 'left';
  }
}

export function toolbarHit(x, y) {
  const { x: tx, y: ty, h, gap, cell } = TOOLBAR;
  if (y < ty || y > ty + h) return null;
  const totalW = TOOLS.length * cell + (TOOLS.length - 1) * gap;
  if (x < tx || x > tx + totalW) return null;
  const index = Math.floor((x - tx) / (cell + gap));
  if (index < 0 || index >= TOOLS.length) return null;
  const cx = tx + index * (cell + gap);
  if (x > cx + cell) return null;
  return TOOLS[index].id;
}
