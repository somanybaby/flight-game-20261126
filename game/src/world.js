// Skyline Courier — the flight itself. The world holds the plane, the route,
// the rings, the hazards and the valley below, and advances in fixed steps.
// Nothing here touches the screen: the renderer paints this state, and the
// same seed always deals the same valley, so a staged screenshot is a real
// flight played forward, not a picture posed for the camera.
import {
  ALT_MAX,
  ALT_MIN,
  ALT_START,
  CLIMB_RATE,
  HEADING_BASE,
  HEADING_SWING,
  INVULNERABLE_SECONDS,
  LANDING_POINTS,
  LANE_MAX,
  LANE_RATE,
  LIVES,
  RING_CENTRE_POINTS,
  RING_COUNT,
  RING_EDGE_POINTS,
  RING_GAP_NM,
  RING_RANGE_NM,
  ROUTE_NM,
  ROUTE_POINTS,
  SPEED_CRUISE,
  SPEED_MAX,
  SPEED_MIN,
  SPEED_RESPONSE,
  STAR_POINTS,
  TIME_LIMIT,
} from './config.js';
import { int, pick, range, wander } from './random.js';

/** A ring passed, a parcel collected, a crash, the flight over or done. */
export const EVENT_RING = 1;
export const EVENT_STAR = 2;
export const EVENT_HIT = 4;
export const EVENT_OVER = 8;
export const EVENT_DONE = 16;

/** A ground feature's kind. */
export const KIND_FIELD = 'field';
export const KIND_TREE = 'tree';
export const KIND_HOUSE = 'house';
export const KIND_POND = 'pond';
/** A hazard's kind. */
export const KIND_BALLOON = 'balloon';
export const KIND_STORM = 'storm';

/** How many nautical miles a feature takes to travel from the horizon to the viewer. */
const FEATURE_SPAN_NM = 3.1;
/** A feature spawns every this many nautical miles. */
const FEATURE_EVERY_NM = 0.38;
/** The river's ribbon wanders this far, in lane units. */
const RIVER_SWAY = 0.55;
/** The road runs this lane. */
const ROAD_LANE = 0.62;

/** A ring's lane and height, dealt from the seed. */
function dealRings(random) {
  const rings = [];
  let lane = 0;
  let alt = 1400;
  for (let index = 0; index < RING_COUNT; index += 1) {
    lane = wander(random, lane, 0.55, -0.8, 0.8);
    alt = wander(random, alt, 700, 800, 3200);
    rings.push({ dist: 2 + (index + 1) * RING_GAP_NM, lane, alt, done: false, result: '' });
  }
  return rings;
}

/** Parcels to collect, strung near the rings' line. */
function dealStars(random, rings) {
  const stars = [];
  for (let index = 0; index < 26; index += 1) {
    const ring = rings[Math.min(index, rings.length - 1)];
    stars.push({
      dist: 1.5 + index * 2.2 + range(random, -0.5, 0.5),
      lane: Math.max(-0.9, Math.min(0.9, ring.lane + range(random, -0.35, 0.35))),
      alt: Math.max(700, Math.min(3400, ring.alt + range(random, -450, 450))),
      taken: false,
    });
  }
  return stars;
}

/** The hazards: three balloons and two storm cells, dealt from the seed. */
function dealHazards(random) {
  const spots = [17, 26, 33, 41, 49];
  return spots.map((dist, index) => ({
    dist: dist + range(random, -1, 1),
    lane: range(random, -0.75, 0.75),
    alt: range(random, 900, 3000),
    kind: index % 2 === 0 ? KIND_BALLOON : KIND_STORM,
    done: false,
  }));
}

/** The far ridge: one height per slice, dealt once per flight. */
function dealRidge(random) {
  const ridge = [];
  let height = 0.45;
  for (let index = 0; index < 48; index += 1) {
    height = wander(random, height, 0.22, 0.12, 0.85);
    ridge.push(height);
  }
  return ridge;
}

/** Clouds: fixed places in the sky, drifting slowly. */
function dealClouds(random) {
  const clouds = [];
  for (let index = 0; index < 14; index += 1) {
    clouds.push({
      x: range(random, -80, 1360),
      y: range(random, 24, 250),
      scale: range(random, 0.5, 1.5),
      drift: range(random, 3, 9),
    });
  }
  return clouds;
}

/**
 * A fresh flight. `random` is the seeded source: the same seed deals the
 * same rings, hazards, ridge and clouds.
 */
export function createWorld(random) {
  const seed = random;
  const state = {
    time: 0,
    dist: 0,
    timeLeft: TIME_LIMIT,
    speed: 0,
    throttle: 0,
    alt: ALT_START,
    vspeed: 0,
    lane: 0,
    bank: 0,
    heading: HEADING_BASE,
    score: 0,
    ringsHit: 0,
    ringsTotal: RING_COUNT,
    stars: 0,
    lives: LIVES,
    invulnerable: 0,
    message: '',
    messageTime: 0,
    finished: false,
    landed: false,
    rings: [],
    parcels: [],
    hazards: [],
    features: [],
    clouds: [],
    ridge: [],
    riverPhase: 0,
    nextFeatureAt: 0,
    takeoffAssist: 0,
  };

  function reset() {
    state.time = 0;
    state.dist = 0;
    state.timeLeft = TIME_LIMIT;
    state.speed = 0;
    state.throttle = 0;
    state.alt = ALT_START;
    state.vspeed = 0;
    state.lane = 0;
    state.bank = 0;
    state.heading = HEADING_BASE;
    state.score = 0;
    state.ringsHit = 0;
    state.stars = 0;
    state.lives = LIVES;
    state.invulnerable = 0;
    state.message = 'SKYLINE COURIER — FLY THE VALLEY ROUTE';
    state.messageTime = 4;
    state.finished = false;
    state.landed = false;
    state.rings = dealRings(seed);
    state.parcels = dealStars(seed, state.rings);
    state.hazards = dealHazards(seed);
    state.features = [];
    state.clouds = dealClouds(seed);
    state.ridge = dealRidge(seed);
    state.riverPhase = 0;
    state.nextFeatureAt = 0.2;
    state.takeoffAssist = 8;
  }

  function say(text, seconds) {
    state.message = text;
    state.messageTime = seconds;
  }

  function crash(why) {
    state.lives -= 1;
    state.speed = 110;
    state.alt = Math.max(state.alt, 900);
    state.bank = 0;
    state.invulnerable = INVULNERABLE_SECONDS;
    say(why, 3);
    return state.lives <= 0 ? EVENT_HIT | EVENT_OVER : EVENT_HIT;
  }

  function spawnFeature() {
    const kind = pick(seed, [
      KIND_FIELD, KIND_FIELD, KIND_TREE, KIND_TREE, KIND_TREE,
      KIND_HOUSE, KIND_HOUSE, KIND_POND, KIND_FIELD, KIND_TREE,
    ]);
    state.features.push({
      z: 0,
      lane: range(seed, -1.9, 1.9),
      kind,
      hue: int(seed, 0, 3),
      size: range(seed, 0.7, 1.4),
    });
  }

  /**
   * One fixed step. `input` is { bank, climb, throttle, boost }: each of
   * bank, climb and throttle in [-1, 1]; boost holds full speed. `demo`
   * flies the plane itself, gently, for the title screen. Returns events.
   */
  function step(dt, input, demo) {
    let events = 0;
    if (state.finished) return events;
    state.time += dt;
    state.timeLeft -= dt;
    if (state.messageTime > 0) state.messageTime -= dt;
    if (state.invulnerable > 0) state.invulnerable -= dt;

    const steer = demo ? { bank: Math.sin(state.time * 0.25) * 0.25, climb: 0, throttle: 0, boost: false } : input;
    // Throttle: the stick sets a target speed; boost holds the fastest.
    state.throttle = Math.max(0, Math.min(1, state.throttle + (steer.throttle ?? 0) * dt * 0.6));
    const target = steer.boost ? SPEED_MAX : SPEED_MIN + state.throttle * (SPEED_MAX - SPEED_MIN);
    const cruising = demo ? SPEED_CRUISE : target;
    state.speed += Math.max(-SPEED_RESPONSE * dt, Math.min(SPEED_RESPONSE * dt, cruising - state.speed));

    // Bank and climb answer the stick; the lane follows the bank.
    const bankWant = demo ? steer.bank : (steer.bank ?? 0);
    state.bank += Math.max(-2.4 * dt, Math.min(2.4 * dt, bankWant - state.bank));
    state.lane = Math.max(-LANE_MAX, Math.min(LANE_MAX, state.lane + state.bank * LANE_RATE * dt));
    state.vspeed = (steer.climb ?? 0) * CLIMB_RATE;
    state.alt += state.vspeed * dt;
    // Takeoff assist: the first seconds lift the plane off the runway by
    // themselves, unless the pilot is pushing down on purpose.
    if (state.takeoffAssist > 0) {
      state.takeoffAssist -= dt;
      if (state.alt < 900 && (steer.climb ?? 0) >= 0) state.alt += 320 * dt;
    }
    if (state.alt > ALT_MAX) {
      state.alt = ALT_MAX;
      state.vspeed = 0;
      say('CEILING — LEVEL OFF', 1.2);
    }
    if (state.alt < ALT_MIN) state.alt = ALT_MIN;
    state.heading = HEADING_BASE + state.bank * HEADING_SWING;

    // The route advances with speed; the valley scrolls with it.
    const advance = state.speed * 0.0039 * dt;
    state.dist += advance;
    state.riverPhase += advance;
    while (state.nextFeatureAt <= state.dist) {
      spawnFeature();
      state.nextFeatureAt += FEATURE_EVERY_NM;
    }
    for (let index = state.features.length - 1; index >= 0; index -= 1) {
      const feature = state.features[index];
      feature.z += advance / FEATURE_SPAN_NM;
      if (feature.z > 1.06) state.features.splice(index, 1);
    }
    for (const cloud of state.clouds) {
      cloud.x -= cloud.drift * dt + state.bank * 14 * dt;
      if (cloud.x < -180) cloud.x = 1420;
      if (cloud.x > 1460) cloud.x = -160;
    }

    // Rings: as one reaches the plane, judge the pass.
    for (const ring of state.rings) {
      if (ring.done) continue;
      const z = 1 - (ring.dist - state.dist) / RING_RANGE_NM;
      if (z < 1) continue;
      ring.done = true;
      const laneOff = Math.abs(ring.lane - state.lane);
      const altOff = Math.abs(ring.alt - state.alt);
      if (laneOff < 0.26 && altOff < 320) {
        state.score += RING_CENTRE_POINTS;
        state.ringsHit += 1;
        say(`RING DEAD CENTRE +${RING_CENTRE_POINTS}`, 1.6);
        events |= EVENT_RING;
      } else if (laneOff < 0.5 && altOff < 650) {
        state.score += RING_EDGE_POINTS;
        state.ringsHit += 1;
        say(`RING CLIPPED +${RING_EDGE_POINTS}`, 1.6);
        events |= EVENT_RING;
      } else {
        say('RING MISSED', 1.6);
      }
    }

    // Parcels: close enough as one passes to pocket it.
    for (const parcel of state.parcels) {
      if (parcel.taken) continue;
      const z = 1 - (parcel.dist - state.dist) / RING_RANGE_NM;
      if (z < 1) continue;
      parcel.taken = true;
      if (Math.abs(parcel.lane - state.lane) < 0.24 && Math.abs(parcel.alt - state.alt) < 320) {
        state.score += STAR_POINTS;
        state.stars += 1;
        say(`PARCEL +${STAR_POINTS}`, 1.2);
        events |= EVENT_STAR;
      }
    }

    // Hazards: a balloon or a storm cell in the way costs an airframe.
    for (const hazard of state.hazards) {
      if (hazard.done) continue;
      const z = 1 - (hazard.dist - state.dist) / RING_RANGE_NM;
      if (z < 1) continue;
      hazard.done = true;
      if (state.invulnerable <= 0 && Math.abs(hazard.lane - state.lane) < 0.26 && Math.abs(hazard.alt - state.alt) < 340) {
        events |= crash(hazard.kind === KIND_BALLOON ? 'BALLOON STRIKE — AIRFRAME LOST' : 'STORM CELL — AIRFRAME LOST');
      }
    }

    // Terrain: below 120 feet anywhere but the runways, the ground wins.
    const onRunway = state.dist < 1.6 || state.dist > ROUTE_NM - 3;
    if (state.alt < 120 && !onRunway && state.invulnerable <= 0) {
      events |= crash('TERRAIN — PULL UP');
    }

    // The end of the route: land it, or just finish it.
    if (state.dist >= ROUTE_NM) {
      state.finished = true;
      if (state.alt < 400 && Math.abs(state.lane) < 0.3) {
        state.landed = true;
        state.score += LANDING_POINTS;
        say(`LANDED +${LANDING_POINTS}`, 4);
      } else {
        state.score += ROUTE_POINTS;
        say(`ROUTE COMPLETE +${ROUTE_POINTS}`, 4);
      }
      return events | EVENT_DONE;
    }
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      return events | EVENT_OVER;
    }
    return events;
  }

  /** The next ring not yet passed, or null when the route is flown. */
  function nextRing() {
    for (const ring of state.rings) if (!ring.done) return ring;
    return null;
  }

  reset();
  return { state, reset, step, nextRing };
}
