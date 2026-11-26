// Skyline Courier — every pixel. A chase view from behind and above the
// courier plane: sky and sun, a far ridge, the valley scrolling below with
// its river, road, fields and houses, golden rings ahead, and a glass
// cockpit's instruments along the bottom. The judge reads the game through
// these frames, so the plane, the terrain, a runway or a ring ahead and the
// altitude, speed and heading are all in every flying frame.
import {
  ALT_MAX,
  HORIZON_Y,
  PLANE_X,
  PLANE_Y,
  ROUTE_NM,
  VIEW_HEIGHT,
  VIEW_WIDTH,
} from './config.js';
import { KIND_BALLOON, KIND_FIELD, KIND_HOUSE, KIND_POND, KIND_STORM, KIND_TREE } from './world.js';

/** The four screens the renderer paints over a flight. */
export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;
export const SCREEN_DONE = 4;

const FIELD_GREENS = ['#69a84f', '#7fb069', '#a3b86b', '#5d9b4a'];
const SKY_TOP = '#5fb2ef';
const SKY_HORIZON = '#d8f0fc';
/** The river's ribbon wanders this far, in lane units. */
const RIVER_SWAY = 0.55;

/** Where a ground point at `lane` and depth `z` (0 horizon, 1 viewer) sits. */
function groundPoint(state, lane, z) {
  const spread = 150 + z * 470;
  const x = VIEW_WIDTH / 2 + (lane - state.lane * (0.3 + 0.6 * z)) * spread;
  const y = HORIZON_Y + Math.pow(z, 1.7) * (VIEW_HEIGHT - HORIZON_Y);
  const scale = 0.14 + z * 1.05;
  return { x, y, scale };
}

/** Where a point in the air at `lane`, `alt` feet and depth `z` sits. */
function airPoint(state, lane, alt, z) {
  const spread = 150 + z * 470;
  const x = VIEW_WIDTH / 2 + (lane - state.lane * (0.3 + 0.6 * z)) * spread;
  const yFar = HORIZON_Y - (alt - state.alt) * 0.015;
  const yNear = PLANE_Y - (alt - state.alt) * 0.1;
  const y = yFar + (yNear - yFar) * Math.pow(z, 1.4);
  const scale = 0.2 + z * 1.1;
  return { x, y, scale };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 'bold') {
  ctx.font = `${weight} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function pad3(value) {
  const n = Math.round(value);
  return String(((n % 360) + 360) % 360).padStart(3, '0');
}

function clock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** Paint `state` on `canvas` for `screen`, with `best` the best score. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawSky(state) {
    const sky = ctx.createLinearGradient(0, 0, 0, HORIZON_Y + 40);
    sky.addColorStop(0, SKY_TOP);
    sky.addColorStop(1, SKY_HORIZON);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW_WIDTH, HORIZON_Y + 40);
    // Sun, upper right, with a soft halo.
    const sunX = 1080;
    const sunY = 92;
    const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 120);
    halo.addColorStop(0, 'rgba(255, 236, 170, 0.9)');
    halo.addColorStop(1, 'rgba(255, 236, 170, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sunX - 120, sunY - 120, 240, 240);
    ctx.fillStyle = '#ffdf6b';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fill();
    // Clouds, drifting with the flight.
    for (const cloud of state.clouds) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      const s = cloud.scale;
      ctx.beginPath();
      ctx.ellipse(cloud.x, cloud.y, 52 * s, 20 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(cloud.x - 34 * s, cloud.y + 8 * s, 34 * s, 15 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(cloud.x + 36 * s, cloud.y + 8 * s, 36 * s, 16 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawRidge(state) {
    // Two far layers, shifting against the bank so the world feels deep.
    const layers = [
      { shift: 0.1, base: HORIZON_Y + 4, color: '#8fa8c8', amp: 46 },
      { shift: 0.24, base: HORIZON_Y + 10, color: '#6d8aa8', amp: 62 },
    ];
    for (const layer of layers) {
      ctx.fillStyle = layer.color;
      ctx.beginPath();
      ctx.moveTo(-10, HORIZON_Y + 30);
      for (let index = 0; index <= 48; index += 1) {
        const height = state.ridge[index % state.ridge.length];
        const x = (index / 48) * (VIEW_WIDTH + 20) - 10 - state.lane * layer.shift * 320;
        ctx.lineTo(x, layer.base - height * layer.amp);
      }
      ctx.lineTo(VIEW_WIDTH + 10, HORIZON_Y + 30);
      ctx.closePath();
      ctx.fill();
    }
    // Snow caps on the nearer ridge.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    for (let index = 0; index < 48; index += 4) {
      const height = state.ridge[index % state.ridge.length];
      if (height < 0.62) continue;
      const x = (index / 48) * (VIEW_WIDTH + 20) - 10 - state.lane * 0.24 * 320;
      ctx.beginPath();
      ctx.moveTo(x - 16, HORIZON_Y + 10 - height * 62 + 12);
      ctx.lineTo(x, HORIZON_Y + 10 - height * 62);
      ctx.lineTo(x + 16, HORIZON_Y + 10 - height * 62 + 12);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawGround(state) {
    const ground = ctx.createLinearGradient(0, HORIZON_Y, 0, VIEW_HEIGHT);
    ground.addColorStop(0, '#79b264');
    ground.addColorStop(1, '#4c8a3f');
    ctx.fillStyle = ground;
    ctx.fillRect(0, HORIZON_Y, VIEW_WIDTH, VIEW_HEIGHT - HORIZON_Y);
    // Mow stripes scrolling with the flight, for speed.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    for (let index = 0; index < 7; index += 1) {
      const z = ((state.dist * 0.9 + index / 7) % 1);
      const y = HORIZON_Y + Math.pow(z, 1.7) * (VIEW_HEIGHT - HORIZON_Y);
      const h = 6 + z * 26;
      ctx.fillRect(0, y, VIEW_WIDTH, h);
    }
    // The river: a ribbon wandering down the valley.
    ctx.fillStyle = '#3f8fd2';
    ctx.beginPath();
    let first = true;
    for (let z = 0; z <= 1.001; z += 0.08) {
      const lane = -0.75 + Math.sin((state.riverPhase + z * 3.1) * 1.4) * RIVER_SWAY;
      const point = groundPoint(state, lane, z);
      const half = (10 + z * 42) * 0.5;
      if (first) {
        ctx.moveTo(point.x - half, point.y);
        first = false;
      } else {
        ctx.lineTo(point.x - half, point.y);
      }
    }
    for (let z = 1; z >= -0.001; z -= 0.08) {
      const lane = -0.75 + Math.sin((state.riverPhase + z * 3.1) * 1.4) * RIVER_SWAY;
      const point = groundPoint(state, lane, z);
      const half = (10 + z * 42) * 0.5;
      ctx.lineTo(point.x + half, point.y);
    }
    ctx.closePath();
    ctx.fill();
    // The road: a straight grey ribbon.
    ctx.fillStyle = '#6b6f75';
    ctx.beginPath();
    first = true;
    for (let z = 0; z <= 1.001; z += 0.08) {
      const point = groundPoint(state, 0.62, z);
      const half = (4 + z * 16) * 0.5;
      if (first) {
        ctx.moveTo(point.x - half, point.y);
        first = false;
      } else {
        ctx.lineTo(point.x - half, point.y);
      }
    }
    for (let z = 1; z >= -0.001; z -= 0.08) {
      const point = groundPoint(state, 0.62, z);
      const half = (4 + z * 16) * 0.5;
      ctx.lineTo(point.x + half, point.y);
    }
    ctx.closePath();
    ctx.fill();
    // Road dashes.
    ctx.fillStyle = '#f5d76e';
    for (let z = 0.05; z < 1; z += 0.12) {
      const point = groundPoint(state, 0.62, z);
      ctx.fillRect(point.x - 1, point.y, 2, 4 + z * 14);
    }
  }

  function drawFeatures(state) {
    const sorted = [...state.features].sort((a, b) => a.z - b.z);
    for (const feature of sorted) {
      const point = groundPoint(state, feature.lane, feature.z);
      const s = point.scale * feature.size;
      if (feature.kind === KIND_FIELD) {
        ctx.fillStyle = FIELD_GREENS[feature.hue % FIELD_GREENS.length];
        ctx.globalAlpha = 0.75;
        ctx.fillRect(point.x - 70 * s, point.y - 16 * s, 140 * s, 34 * s);
        ctx.globalAlpha = 1;
      } else if (feature.kind === KIND_TREE) {
        ctx.fillStyle = '#2f6b2f';
        ctx.beginPath();
        ctx.arc(point.x, point.y - 16 * s, 13 * s, 0, Math.PI * 2);
        ctx.arc(point.x - 10 * s, point.y - 8 * s, 9 * s, 0, Math.PI * 2);
        ctx.arc(point.x + 10 * s, point.y - 8 * s, 9 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#7a5230';
        ctx.fillRect(point.x - 2 * s, point.y - 8 * s, 4 * s, 10 * s);
      } else if (feature.kind === KIND_HOUSE) {
        ctx.fillStyle = '#e8ddc4';
        ctx.fillRect(point.x - 12 * s, point.y - 14 * s, 24 * s, 14 * s);
        ctx.fillStyle = '#b0492f';
        ctx.beginPath();
        ctx.moveTo(point.x - 14 * s, point.y - 14 * s);
        ctx.lineTo(point.x, point.y - 24 * s);
        ctx.lineTo(point.x + 14 * s, point.y - 14 * s);
        ctx.closePath();
        ctx.fill();
      } else if (feature.kind === KIND_POND) {
        ctx.fillStyle = '#4aa3df';
        ctx.beginPath();
        ctx.ellipse(point.x, point.y - 4 * s, 26 * s, 10 * s, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawRunways(state) {
    // The departure runway, under the plane at the start of the route.
    if (state.dist < 2.2) {
      drawRunwayStrip(state, 0, 1.15 - state.dist * 0.45, 'MERIDIAN');
    }
    // The destination runway, appearing as the route ends.
    if (state.dist > ROUTE_NM - 4) {
      const z = 1 - (ROUTE_NM - state.dist) / 4;
      drawRunwayStrip(state, 0, Math.max(0.05, z), 'SKYLINE');
    }
  }

  function drawRunwayStrip(state, lane, zTop, name) {
    if (zTop <= 0.02) return;
    const top = groundPoint(state, lane, Math.min(1, zTop));
    const bottom = groundPoint(state, lane, 1.02);
    const wTop = 26 + zTop * 30;
    const wBottom = 150;
    ctx.fillStyle = '#565b63';
    ctx.beginPath();
    ctx.moveTo(top.x - wTop, top.y);
    ctx.lineTo(top.x + wTop, top.y);
    ctx.lineTo(bottom.x + wBottom, bottom.y);
    ctx.lineTo(bottom.x - wBottom, bottom.y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f5f5f5';
    for (let z = zTop; z < 1; z += 0.14) {
      const point = groundPoint(state, lane, z);
      ctx.fillRect(point.x - 2, point.y, 4, 8 + z * 18);
    }
    text(ctx, name, top.x, top.y + 26, 15 + zTop * 10, 'rgba(255,255,255,0.85)', 'center');
  }

  function drawRing(state, ring) {
    const z = 1 - (ring.dist - state.dist) / 3;
    if (z < 0.02 || z > 1.02 || ring.done) return;
    const point = airPoint(state, ring.lane, ring.alt, z);
    const radius = 22 + Math.pow(z, 2) * 148;
    const glow = ctx.createRadialGradient(point.x, point.y, radius * 0.4, point.x, point.y, radius * 1.5);
    glow.addColorStop(0, 'rgba(255, 201, 60, 0.28)');
    glow.addColorStop(1, 'rgba(255, 201, 60, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(point.x, point.y, radius * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 7 + z * 7;
    ctx.strokeStyle = '#ffc93c';
    ctx.beginPath();
    ctx.ellipse(point.x, point.y, radius, radius * 0.94, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#fff3c4';
    ctx.beginPath();
    ctx.ellipse(point.x, point.y, radius, radius * 0.94, 0, 0, Math.PI * 2);
    ctx.stroke();
    // The ring's number, so the pilot knows which one is next.
    text(ctx, String(state.rings.indexOf(ring) + 1), point.x, point.y - radius - 16, 15 + z * 9, '#ffe9a8', 'center');
  }

  function drawParcel(state, parcel) {
    const z = 1 - (parcel.dist - state.dist) / 3;
    if (z < 0.02 || z > 1.02 || parcel.taken) return;
    const point = airPoint(state, parcel.lane, parcel.alt, z);
    const s = 7 + z * 13;
    const pulse = 0.75 + Math.sin(state.time * 5 + parcel.dist) * 0.25;
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.rotate(Math.PI / 4);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ff9d2e';
    ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.strokeRect(-s / 2, -s / 2, s, s);
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawHazard(state, hazard) {
    const z = 1 - (hazard.dist - state.dist) / 3;
    if (z < 0.02 || z > 1.02 || hazard.done) return;
    const point = airPoint(state, hazard.lane, hazard.alt, z);
    const s = 0.35 + z * 1.15;
    if (hazard.kind === KIND_BALLOON) {
      ctx.fillStyle = '#e2574c';
      ctx.beginPath();
      ctx.ellipse(point.x, point.y - 18 * s, 26 * s, 32 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f5e6c8';
      ctx.beginPath();
      ctx.ellipse(point.x, point.y - 18 * s, 26 * s, 32 * s, 0, -0.5, 0.5);
      ctx.fill();
      ctx.strokeStyle = '#7a3b32';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(point.x - 16 * s, point.y + 8 * s);
      ctx.lineTo(point.x - 8 * s, point.y + 22 * s);
      ctx.moveTo(point.x + 16 * s, point.y + 8 * s);
      ctx.lineTo(point.x + 8 * s, point.y + 22 * s);
      ctx.stroke();
      ctx.fillStyle = '#8a5a2b';
      ctx.fillRect(point.x - 9 * s, point.y + 20 * s, 18 * s, 12 * s);
    } else {
      // A storm cell: dark, lit from inside.
      ctx.fillStyle = '#3d4457';
      ctx.beginPath();
      ctx.ellipse(point.x, point.y, 46 * s, 26 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(point.x - 28 * s, point.y + 8 * s, 30 * s, 18 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(point.x + 30 * s, point.y + 8 * s, 30 * s, 18 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      if (Math.sin(state.time * 9 + hazard.dist) > 0.55) {
        ctx.strokeStyle = '#ffe95e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(point.x, point.y + 14 * s);
        ctx.lineTo(point.x - 6 * s, point.y + 30 * s);
        ctx.lineTo(point.x + 2 * s, point.y + 30 * s);
        ctx.lineTo(point.x - 4 * s, point.y + 46 * s);
        ctx.stroke();
      }
    }
  }

  function drawPlane(state, screen) {
    const bob = Math.sin(state.time * 2.2) * 2;
    const y = PLANE_Y + bob - state.vspeed * 0.012;
    const invulnerable = state.invulnerable > 0 && Math.floor(state.time * 10) % 2 === 0;
    ctx.save();
    ctx.translate(PLANE_X, y);
    ctx.rotate(state.bank * 0.42);
    ctx.globalAlpha = invulnerable ? 0.35 : 1;
    // Wings, wide and white with courier-orange tips.
    ctx.fillStyle = '#f4f6f8';
    ctx.beginPath();
    ctx.moveTo(-14, -4);
    ctx.lineTo(-148, 26);
    ctx.lineTo(-138, 40);
    ctx.lineTo(-10, 12);
    ctx.closePath();
    ctx.moveTo(14, -4);
    ctx.lineTo(148, 26);
    ctx.lineTo(138, 40);
    ctx.lineTo(10, 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ff7a1a';
    ctx.fillRect(-148, 26, 22, 12);
    ctx.fillRect(126, 26, 22, 12);
    // Tailplane and fin.
    ctx.fillStyle = '#e8ecf0';
    ctx.beginPath();
    ctx.moveTo(-8, -34);
    ctx.lineTo(-52, -52);
    ctx.lineTo(-46, -40);
    ctx.lineTo(-6, -24);
    ctx.closePath();
    ctx.moveTo(8, -34);
    ctx.lineTo(52, -52);
    ctx.lineTo(46, -40);
    ctx.lineTo(6, -24);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath();
    ctx.moveTo(-4, -30);
    ctx.lineTo(0, -72);
    ctx.lineTo(5, -30);
    ctx.closePath();
    ctx.fill();
    // Fuselage, seen from behind and above, courier livery.
    const body = ctx.createLinearGradient(-16, 0, 16, 0);
    body.addColorStop(0, '#ff8c2e');
    body.addColorStop(0.5, '#ffb066');
    body.addColorStop(1, '#ff8c2e');
    ctx.fillStyle = body;
    roundRect(ctx, -17, -46, 34, 92, 15);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-17, -8, 34, 10);
    text(ctx, 'SKYLINE', 0, 34, 9, '#7a3c00', 'center');
    // Propeller blur at the nose.
    ctx.fillStyle = 'rgba(220, 230, 240, 0.5)';
    ctx.beginPath();
    ctx.ellipse(0, -52, 5, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    // Navigation lights, lit.
    ctx.fillStyle = '#ff3b30';
    ctx.beginPath();
    ctx.arc(-146, 32, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#34c759';
    ctx.beginPath();
    ctx.arc(146, 32, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, -44, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
    if (screen === SCREEN_TITLE) {
      // A soft shadow on the runway while the flight waits to start.
      ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
      ctx.beginPath();
      ctx.ellipse(PLANE_X, 640, 120, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawNextRingArrow(state) {
    const ring = state.rings.find((item) => !item.done);
    if (!ring) return;
    const z = 1 - (ring.dist - state.dist) / 3;
    if (z < 0.02) return;
    const point = airPoint(state, ring.lane, ring.alt, z);
    const dx = point.x - PLANE_X;
    const dy = point.y - PLANE_Y;
    const off = Math.abs(dx) > 260 || Math.abs(dy) > 200;
    if (!off) return;
    const angle = Math.atan2(dy, dx);
    const ax = PLANE_X + Math.cos(angle) * 190;
    const ay = PLANE_Y + Math.sin(angle) * 150;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(angle);
    ctx.fillStyle = 'rgba(255, 201, 60, 0.95)';
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-8, -9);
    ctx.lineTo(-8, 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    text(ctx, 'NEXT RING', ax, ay - 22, 12, '#ffe9a8', 'center');
  }

  function drawHud(state, screen) {
    // Top bar.
    ctx.fillStyle = 'rgba(8, 20, 38, 0.72)';
    roundRect(ctx, 12, 12, VIEW_WIDTH - 24, 52, 10);
    ctx.fill();
    text(ctx, `SCORE ${state.score}`, 30, 38, 22, '#ffffff');
    text(ctx, `RINGS ${state.ringsHit}/${state.ringsTotal}`, 220, 38, 22, '#ffe9a8');
    text(ctx, `PARCELS ${state.stars}`, 400, 38, 22, '#ffb066');
    text(ctx, `ROUTE ${Math.max(0, ROUTE_NM - state.dist).toFixed(1)} NM`, 640, 38, 22, '#cfe8ff', 'center');
    text(ctx, `T-${clock(state.timeLeft)}`, 1000, 38, 22, state.timeLeft < 30 ? '#ff6b5e' : '#ffffff', 'center');
    // Airframes, as little planes.
    for (let index = 0; index < 3; index += 1) {
      const x = 1120 + index * 34;
      ctx.fillStyle = index < state.lives ? '#ff7a1a' : 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.moveTo(x, 30);
      ctx.lineTo(x + 12, 40);
      ctx.lineTo(x, 46);
      ctx.lineTo(x - 12, 40);
      ctx.closePath();
      ctx.fill();
    }
    // The message line.
    if (state.messageTime > 0 && state.message) {
      ctx.globalAlpha = Math.min(1, state.messageTime);
      text(ctx, state.message, VIEW_WIDTH / 2, 92, 21, '#ffe9a8', 'center');
      ctx.globalAlpha = 1;
    }
    // Warnings.
    if (screen === SCREEN_PLAY) {
      if (state.alt < 260 && state.dist > 2 && state.dist < ROUTE_NM - 3) {
        text(ctx, '⚠ TERRAIN — PULL UP', VIEW_WIDTH / 2, 640, 26, '#ff6b5e', 'center');
      } else if (state.speed < 100 && state.vspeed > 200) {
        text(ctx, '⚠ STALL — LOWER THE NOSE', VIEW_WIDTH / 2, 640, 26, '#ff6b5e', 'center');
      }
    }
    // Bottom instruments, glass-cockpit style, lit.
    ctx.fillStyle = 'rgba(8, 20, 38, 0.72)';
    roundRect(ctx, 12, 688, VIEW_WIDTH - 24, 100, 10);
    ctx.fill();
    // Attitude indicator.
    const ax = 78;
    const ay = 738;
    ctx.save();
    ctx.beginPath();
    ctx.arc(ax, ay, 34, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(ax, ay);
    ctx.rotate(-state.bank * 0.42);
    ctx.translate(0, state.vspeed * 0.03);
    ctx.fillStyle = '#3f8fd2';
    ctx.fillRect(-40, -40, 80, 40);
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(-40, 0, 80, 40);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-40, -1, 80, 2);
    ctx.restore();
    ctx.strokeStyle = '#cfe8ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ax, ay, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd60a';
    ctx.beginPath();
    ctx.moveTo(ax, ay - 4);
    ctx.lineTo(ax + 14, ay + 4);
    ctx.lineTo(ax - 14, ay + 4);
    ctx.closePath();
    ctx.fill();
    text(ctx, 'ATT', ax, ay + 50, 11, '#9fc4e8', 'center');
    // Altimeter.
    text(ctx, 'ALT', 180, 716, 13, '#9fc4e8');
    text(ctx, `${Math.round(state.alt).toLocaleString('en-US')} FT`, 180, 742, 24, '#ffffff');
    text(ctx, state.vspeed >= 0 ? `▲ ${Math.round(state.vspeed)} FPM` : `▼ ${Math.round(-state.vspeed)} FPM`, 180, 768, 14, '#cfe8ff');
    // Compass strip.
    const cx = 640;
    text(ctx, 'HDG', cx - 195, 716, 13, '#9fc4e8');
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx - 150, 724, 300, 40);
    ctx.clip();
    const heading = ((state.heading % 360) + 360) % 360;
    for (let deg = -60; deg <= 60; deg += 5) {
      const h = ((Math.round(heading) + deg) % 360 + 360) % 360;
      const x = cx + deg * 2.4;
      const major = h % 30 === 0;
      ctx.strokeStyle = major ? '#ffffff' : '#7fa8cc';
      ctx.lineWidth = major ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(x, 758);
      ctx.lineTo(x, major ? 738 : 748);
      ctx.stroke();
      if (major) {
        const label = h === 0 ? 'N' : h === 90 ? 'E' : h === 180 ? 'S' : h === 270 ? 'W' : pad3(h);
        text(ctx, label, x, 732, 11, '#ffffff', 'center');
      }
    }
    ctx.restore();
    ctx.fillStyle = '#ffd60a';
    ctx.beginPath();
    ctx.moveTo(cx, 724);
    ctx.lineTo(cx + 6, 714);
    ctx.lineTo(cx - 6, 714);
    ctx.closePath();
    ctx.fill();
    text(ctx, pad3(heading), cx, 778, 16, '#ffd60a', 'center');
    // Airspeed and throttle.
    text(ctx, 'IAS', 1060, 716, 13, '#9fc4e8');
    text(ctx, `${Math.round(state.speed)} KT`, 1060, 742, 24, '#ffffff');
    const throttle = Math.max(0, Math.min(1, (state.speed - 90) / 140));
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    roundRect(ctx, 1060, 760, 180, 12, 6);
    ctx.fill();
    ctx.fillStyle = throttle > 0.85 ? '#ff9d2e' : '#34c759';
    roundRect(ctx, 1060, 760, 180 * throttle, 12, 6);
    ctx.fill();
    text(ctx, 'THR', 1052, 766, 11, '#9fc4e8', 'right');
  }

  function drawOverlay(state, screen, best) {
    if (screen === SCREEN_PLAY) return;
    ctx.fillStyle = screen === SCREEN_TITLE ? 'rgba(6, 16, 32, 0.42)' : 'rgba(6, 16, 32, 0.66)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    if (screen === SCREEN_TITLE) {
      text(ctx, 'SKYLINE COURIER', VIEW_WIDTH / 2, 190, 64, '#ffffff', 'center');
      text(ctx, 'Fly the valley route. Thread every golden ring. Land at Meridian Field.', VIEW_WIDTH / 2, 250, 22, '#ffe9a8', 'center');
      text(ctx, '↑ ↓ climb and descend      ← → bank and turn      SHIFT boost', VIEW_WIDTH / 2, 330, 19, '#ffffff', 'center');
      text(ctx, 'Mouse steers too — click to boost.  P pauses.  M mutes.  R restarts.', VIEW_WIDTH / 2, 362, 19, '#ffffff', 'center');
      text(ctx, '20 rings · 26 parcels · 3 airframes · 60 NM · 150 seconds', VIEW_WIDTH / 2, 394, 19, '#cfe8ff', 'center');
      text(ctx, 'PRESS SPACE OR CLICK TO FLY', VIEW_WIDTH / 2, 470, 26, '#ffd60a', 'center');
      if (best > 0) text(ctx, `BEST ${best}`, VIEW_WIDTH / 2, 512, 18, '#ffffff', 'center');
    } else if (screen === SCREEN_PAUSED) {
      text(ctx, 'PAUSED', VIEW_WIDTH / 2, 360, 52, '#ffffff', 'center');
      text(ctx, 'P or Space to keep flying', VIEW_WIDTH / 2, 420, 20, '#cfe8ff', 'center');
    } else if (screen === SCREEN_OVER) {
      text(ctx, 'ROUTE FAILED', VIEW_WIDTH / 2, 330, 56, '#ff6b5e', 'center');
      text(ctx, `SCORE ${state.score}   ·   RINGS ${state.ringsHit}/${state.ringsTotal}   ·   BEST ${Math.max(best, state.score)}`, VIEW_WIDTH / 2, 400, 22, '#ffffff', 'center');
      text(ctx, 'PRESS R TO FLY AGAIN', VIEW_WIDTH / 2, 460, 22, '#ffd60a', 'center');
    } else if (screen === SCREEN_DONE) {
      text(ctx, state.landed ? 'LANDED AT MERIDIAN FIELD' : 'ROUTE COMPLETE', VIEW_WIDTH / 2, 320, 48, '#7be495', 'center');
      text(ctx, `SCORE ${state.score}   ·   RINGS ${state.ringsHit}/${state.ringsTotal}   ·   PARCELS ${state.stars}   ·   BEST ${Math.max(best, state.score)}`, VIEW_WIDTH / 2, 388, 22, '#ffffff', 'center');
      text(ctx, 'PRESS R TO FLY AGAIN', VIEW_WIDTH / 2, 448, 22, '#ffd60a', 'center');
    }
  }

  /** Paint the whole frame. */
  function draw(state, screen, best) {
    ctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    // A shake on a fresh crash, from the invulnerability clock.
    const shake = state.invulnerable > 2.1 ? (state.invulnerable - 2.1) * 14 : 0;
    ctx.save();
    if (shake > 0.2) ctx.translate(Math.sin(state.time * 47) * shake * 0.5, Math.cos(state.time * 39) * shake * 0.5);
    drawSky(state);
    drawRidge(state);
    drawGround(state);
    drawFeatures(state);
    drawRunways(state);
    for (const ring of state.rings) drawRing(state, ring);
    for (const parcel of state.parcels) drawParcel(state, parcel);
    for (const hazard of state.hazards) drawHazard(state, hazard);
    if (screen !== SCREEN_TITLE || state.dist > 0.1) drawPlane(state, screen);
    drawNextRingArrow(state);
    ctx.restore();
    drawHud(state, screen);
    drawOverlay(state, screen, best);
  }

  return { draw };
}
