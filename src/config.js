// ============================================================================
//  All the game's tuning values, in one place. (Hebrew guide: README.md)
//  Change a number, save, press F5 in Chrome — no build step needed.
// ============================================================================
// Ages 4–12, plus 13 = "adult" (for family games).
export const MIN_AGE = 4, ADULT_AGE = 13, MAX_AGE = ADULT_AGE;
export const ageLabel = (age) => (age >= ADULT_AGE ? 'מבוגר' : String(age));

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// ---- Difficulty by age: [age 4, age 8, adult] -------------------------------------
// Ages in between are interpolated (5–7 between the first two, 9–12 between the last two).
// Younger = slower, more time, more forgiving.
export const AGE_RANGES = {
  speed: [4.5, 8, 10],               // base running speed, m/s (running in place adds more)
  gapSec: [6.5, 3.2, 2.6],           // seconds between obstacles
  jumpThreshold: [0.17, 0.28, 0.3],  // hips must rise this many torso-lengths to count as a jump
  duckThreshold: [0.28, 0.42, 0.45], // shoulders must drop this many torso-lengths to count as a duck
  sideThreshold: [0.55, 0.85, 0.9],  // hips must move sideways this many torso-lengths for a side step
  graceBefore: [0.95, 0.55, 0.45],   // seconds before the obstacle arrives in which the move still counts
  graceAfter: [0.45, 0.2, 0.15],     // ...and seconds after it arrived
  poseSeconds: [5, 3, 2.5],          // time to copy a wall pose
  poseTolerance: [1.3, 1.0, 0.9],    // >1 widens every pose-angle threshold
  poseHoldMs: [250, 500, 600],       // how long the pose must be held
};

export function difficulty(age) {
  const a = clamp(age, MIN_AGE, MAX_AGE);
  const d = {};
  for (const [k, [a4, a8, adult]] of Object.entries(AGE_RANGES)) {
    d[k] = a <= 8 ? lerp(a4, a8, (a - 4) / 4) : lerp(a8, adult, (a - 8) / (ADULT_AGE - 8));
  }
  // Which obstacle kinds may appear. Age 4: no ducking and no pose wall.
  d.kinds = age <= 4 ? ['jump', 'side'] : ['jump', 'duck', 'side', 'pose'];
  return d;
}

// ---- Menu defaults (the menu saves the player's choice) -----------------------
export const DEFAULT_SETTINGS = {
  turnSeconds: 45,   // 30–60
  renderScale: 0.75, // fraction of the screen's physical pixels (0.5 = faster, 1 = sharper)
  fpsCap: 30,        // 30 leaves the shared GPU time for pose detection
  sound: true,       // sound effects + voice
  music: true,       // background music
  dwellMs: 2000,     // hold a hand over a button this long to press it (changeable in the settings)
  together: true,    // the Magic Garden: two players at the same time (when there are two)
  view: 'third',     // 'third' = see your character from behind, 'first' = through its eyes
  display: 'hdmi',   // 'hdmi' = cable to the TV, 'wireless' = Miracast / casting (adds delay)
};

// ---- Screen connection delay ---------------------------------------------------------
// A wireless picture reaches the TV later than a cable one. The game compensates: it shows
// the cues earlier by this much and accepts moves later by this much.
export const DISPLAY_LATENCY_MS = { hdmi: 0, wireless: 220 }; // defaults; the sync test measures the real value

// ---- Sync test (menu ⏱️): jump when the ring closes, the game measures the TV delay ----
export const SYNC = {
  rounds: 6,        // jumps to measure
  intervalMs: 2300, // time between rings
  ringMs: 1700,     // how long a ring takes to close
  baselineMs: 100,  // a jump is detected ~this long after the "real" moment, even on a cable
  maxMs: 500,       // never compensate more than this
};

// ---- Running in place makes you run faster ------------------------------------------
// "Activity" = how fast the knees move up and down in opposite directions (torso-lengths
// per second). Standing still → slowest, running in place hard → fastest.
export const RUN_BOOST = {
  minFactor: 0.7,      // speed × this when standing still
  maxFactor: 1.5,      // speed × this when running in place fast
  activityLow: 0.7,    // below this = standing (detection jitter alone is ~0.5)
  activityHigh: 3.0,   // above this = full speed
  noKneesFactor: 1.0,  // used when the knees aren't visible (or keyboard play)
};

// ---- Third-person view ------------------------------------------------------------
export const THIRD_PERSON = {
  back: 3.6,    // camera distance behind the character, m
  height: 2.6,  // camera height, m
  lookAhead: 7, // the camera looks at a point this far ahead of the character
};

// ---- "Now!" timing marker: seconds before the obstacle reaches you --------------
export const NOW_LEAD = { jump: 0.35, duck: 0.5, side: 1.0 };
export const SAY_BEFORE_NOW = 0.45; // the spoken instruction starts this long before "now"


// ---- How the on-screen jump feels (a bigger "game jump" than the real hop) ----
export const JUMP_FEEL = {
  height: 1.4,   // meters the view rises at the top of the jump
  dur: 750,      // ms from take-off to landing
  tilt: 0.22,    // radians the view tilts down at the top
  fovKick: 7,    // degrees the view widens at the top
  landDip: 0.16, // meters the view dips on landing
};

// ---- Pauses ----------------------------------------------------------------------
export const PAUSE = {
  lostAfterMs: 1500,    // camera can't see the player this long → pause
  backAfterMs: 500,     // player must be seen this long to count as "back"
  lostResumeSec: 5,     // countdown after the player is back
  manualResumeSec: 3,   // countdown after "continue"
  clearAheadSec: 2.5,   // on resume, remove obstacles closer than this
};

// ---- Sounds & voice ---------------------------------------------------------------
export const AUDIO = {
  musicVolume: 0.32,
  musicBpm: [124, 150], // tempo when walking … running fast (follows your running)
  milestoneMeters: 100, // announce every N meters
  praiseChance: 0.45,   // chance of a spoken "great!" after a cleared obstacle
};

// ---- Obstacles & camera ------------------------------------------------------------
export const IMPLEMENTED_KINDS = ['jump', 'duck', 'side', 'pose'];
// How long before an obstacle arrives the voice/sound cue plays (on top of graceBefore).
export const CUE_LEAD = { jump: 0.9, duck: 0.9, side: 1.5, pose: 0 }; // pose: cue at poseSeconds instead
export const LANE_WIDTH = 2.2;  // meters the view moves for one side step
export const EYE_HEIGHT = 1.2;  // camera height above the road, m
export const HIT_SLOWDOWN = { factor: 0.3, recoverSec: 1.6 }; // speed drops to 30%, recovers in 1.6 s

// ---- Camera & detection ------------------------------------------------------------
export const CAMERA = { width: 640, height: 360 };
export const CALIBRATION_SEC = 3;
export const LOW_LIGHT_FPS = 20; // camera below this for a few seconds → "turn on the light"

// ---- Hands-free control (the hand cursor) ------------------------------------------
// Distances are in torso lengths, measured from the shoulder of the hand in use.
export const HAND = {
  raise: -0.6,     // the cursor appears when the hand is above this height (0 = shoulder, -1 = hip)
  lower: -0.8,     // ...and disappears below this
  centre: 0.4,     // how far out to the side the hand is when the cursor is in the middle
  width: 2.0,      // hand travel for the whole screen width (smaller = less arm movement)
  top: 0.75,       // hand height for the top of the screen
  height: 1.3,     // hand travel for the whole screen height
  settleMs: 350,   // a hand passing over a button does nothing: the ring starts only after this
  steady: 0.55,    // ...and fills only while the hand rests (max speed, screen heights per second)
  againMs: 700,    // rest after a press
  snap: 3,         // the cursor catches buttons this close (% of the screen height)
  crossMs: 900,    // hold the arms crossed (X) this long to pause
};

// ---- The Magic Garden: calm poses that make a garden grow -----------------------------
export const GARDEN = {
  holdSec: [6, 10, 14],     // seconds of holding a pose until its plant is grown: [age 4, age 8, adult]
  breaths: 3,               // slow breaths at the start
  closingBreaths: 2,        // ...and at the end
  inhaleSec: 4, exhaleSec: 5,
  stillLow: 0.2,            // body movement (torso lengths per second) that still counts as completely calm
  stillHigh: 1.1,           // moving this much = not calm at all
  minGrowth: 0.4,           // wobbling slows the growing down to this, it never stops while the pose is right
  graceMs: 700,             // losing the pose for a moment (a wobble) doesn't count
  helpAfterSec: 5,          // not in the pose for this long: a spoken tip
  maxPoseSec: 45,           // after this, move on kindly, whatever happened
};
export function holdSeconds(age) {
  const [a4, a8, adult] = GARDEN.holdSec, a = clamp(age, MIN_AGE, MAX_AGE);
  return a <= 8 ? lerp(a4, a8, (a - 4) / 4) : lerp(a8, adult, (a - 8) / (ADULT_AGE - 8));
}

// ---- The Sleeping Giant: sneak up to him, and be a statue when he opens his eyes --------
// By age: [age 4, age 8, adult].
export const GIANT_AGES = {
  stirSec: [1.9, 1.4, 1.0],        // warning before the eyes open
  lookSec: [1.8, 2.8, 3.6],        // how long he looks around
  moveLimit: [0.45, 0.3, 0.22],    // how far a hand, knee or head may move (torso lengths) without waking him
  backMeters: [1.5, 3.0, 4.0],     // how far the sneeze blows the players back
  stepHeight: [0.08, 0.1, 0.12],   // how high a foot must be lifted to count as a step (torso lengths)
};
export const GIANT = {
  pathMeters: 16, stepMeters: 0.32, // about 50 steps to the giant
  maxSpeed: 1.1,                    // m/s, however fast the steps are
  fruitAt: [0.34, 0.67, 1],         // where the fruit waits (1 = at the giant's feet)
  firstSleepSec: 6, sleepSec: [3.5, 7], // how long he sleeps between looks
  graceSec: 0.55,                   // time to freeze after the eyes opened
  sneezeSec: 3, blowAtSec: 1.1, blowSpeed: 4,
  mercy: 1.18, maxMercy: 1.8,       // every sneeze: he notices less, and blows less far
  deepSleepSec: 120,                // after this he doesn't wake up any more
  maxSec: 180,                      // ...and after this the game ends kindly
  tipAfterSec: 6,                   // no steps for this long: a spoken tip
};
export function giantLevel(ages) { // two players: the middle between them
  const d = {};
  for (const [k, [a4, a8, adult]] of Object.entries(GIANT_AGES)) {
    d[k] = ages.reduce((sum, age) => { const a = clamp(age, MIN_AGE, MAX_AGE); return sum + (a <= 8 ? lerp(a4, a8, (a - 4) / 4) : lerp(a8, adult, (a - 8) / (ADULT_AGE - 8))); }, 0) / ages.length;
  }
  return d;
}
