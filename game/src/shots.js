// The screenshot scenes behind ?shot=start|cover|cruise|finale. Each one
// plays the real rules forward from a fresh world for a fixed time, steered
// by a simple autopilot (aim at the next ring, step aside for a balloon or
// a storm cell), so the frame is what a short flight really looks like and
// the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_DONE, EVENT_OVER } from './world.js';
import { SCREEN_DONE, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const COVER_SECONDS = 42;
const CRUISE_SECONDS = 55;
const FINALE_DIST_NM = 57.5;
const FINALE_LIMIT_SECONDS = 145;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/**
 * Steer at the next ring, stepping aside for a hazard in the way. `mode`
 * is 'ring' (aim at the ring), 'high' (the same lane, but up at 3,400 ft
 * among the clouds) or 'final' (no rings left: line up on the runway).
 */
function autopilot(world, mode) {
  const state = world.state;
  const ring = world.nextRing();
  let targetLane = 0;
  let targetAlt = 1400;
  if (ring !== null) {
    targetLane = ring.lane;
    targetAlt = mode === 'high' ? 3400 : ring.alt;
  } else if (mode === 'final') {
    targetLane = 0;
    targetAlt = 260;
  }
  for (const hazard of state.hazards) {
    if (hazard.done) continue;
    const ahead = hazard.dist - state.dist;
    if (ahead <= 0 || ahead >= 1.5) continue;
    if (Math.abs(hazard.lane - targetLane) < 0.3 && Math.abs(hazard.alt - targetAlt) < 420) {
      targetLane = hazard.lane > 0 ? hazard.lane - 0.5 : hazard.lane + 0.5;
      targetAlt = hazard.alt > 2000 ? hazard.alt - 650 : hazard.alt + 650;
    }
  }
  return {
    bank: clamp((targetLane - state.lane) * 1.6, -1, 1),
    climb: clamp((targetAlt - state.alt) / 500, -1, 1),
    throttle: 1,
    boost: false,
  };
}

/**
 * Set `world` to the named scene (start, cover, cruise or finale; any other
 * name is start) and return the screen to draw over it and the best score
 * to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'cover' && name !== 'cruise' && name !== 'finale') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { bank: 0, climb: 0, throttle: 0, boost: false }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const seconds = name === 'cover' ? COVER_SECONDS : name === 'cruise' ? CRUISE_SECONDS : FINALE_LIMIT_SECONDS;
  const mode = name === 'cruise' ? 'high' : name === 'finale' ? 'final' : 'ring';
  let events = 0;
  for (let index = 0; index < seconds / STEP; index += 1) {
    events = world.step(STEP, autopilot(world, mode), false);
    // The finale stops on final approach, with the runway ahead — not on
    // the done screen, which would hide it behind the overlay.
    if (name === 'finale' && world.state.dist >= FINALE_DIST_NM) break;
    if (events & (EVENT_DONE | EVENT_OVER)) break;
  }
  if (events & EVENT_DONE) return { screen: SCREEN_DONE, best: world.state.score };
  if (events & EVENT_OVER) return { screen: SCREEN_OVER, best: world.state.score };
  return { screen: SCREEN_PLAY, best: world.state.score };
}
