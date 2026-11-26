// Skyline Courier — shared constants. One logical field, 1280 by 800, drawn
// onto whatever canvas the browser gives it; the game steps in fixed 1/60 s
// slices so a staged screenshot and a live game advance the same way.

/** The logical field, in pixels. */
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 800;
/** Where the horizon sits when the plane flies level. */
export const HORIZON_Y = 292;
/** One simulation step, in seconds. */
export const STEP = 1 / 60;
/** The route, in nautical miles, and the clock for it, in seconds. */
export const ROUTE_NM = 60;
export const TIME_LIMIT = 150;
/** Airframes: a crash costs one. */
export const LIVES = 3;
/** Golden rings along the route. */
export const RING_COUNT = 20;
/** Ring spacing, in nautical miles. */
export const RING_GAP_NM = 2.85;
/** How far ahead, in nautical miles, a ring first appears. */
export const RING_RANGE_NM = 3;
/** A ring passed dead centre, and one clipped on its edge. */
export const RING_CENTRE_POINTS = 100;
export const RING_EDGE_POINTS = 25;
/** A parcel collected on the way. */
export const STAR_POINTS = 10;
/** Landing on the destination runway, and finishing the route at all. */
export const LANDING_POINTS = 500;
export const ROUTE_POINTS = 100;
/** Speed, in knots: cruise, slowest and fastest. */
export const SPEED_CRUISE = 140;
export const SPEED_MIN = 90;
export const SPEED_MAX = 230;
/** How fast speed answers the throttle, in knots per second. */
export const SPEED_RESPONSE = 55;
/** Altitude, in feet: the floor, the ceiling and where the flight starts. */
export const ALT_MIN = 0;
export const ALT_MAX = 4000;
export const ALT_START = 900;
/** Climb and descent, in feet per second at full stick. */
export const CLIMB_RATE = 620;
/** The lateral lane, -1 (far left) to 1 (far right), and how fast it moves. */
export const LANE_MAX = 1;
export const LANE_RATE = 0.85;
/** How far a banked turn swings the heading, in degrees. */
export const HEADING_SWING = 26;
/** The base heading of the route, in degrees. */
export const HEADING_BASE = 90;
/** The plane's screen spot: centre-x of the field, and its height at cruise. */
export const PLANE_X = 640;
export const PLANE_Y = 505;
/** A crash leaves the plane untouchable for this long, in seconds. */
export const INVULNERABLE_SECONDS = 2.5;
/** The title screen's demo flight runs this many seconds before a shot. */
export const TITLE_DEMO_SECONDS = 6;
/** The best score's localStorage key. */
export const BEST_KEY = 'skyline-courier-best';
