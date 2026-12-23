// ============================================================================
//  All the game's tuning values, in one place. (Hebrew guide: README.md)
//  Change a number, save, press F5 in Chrome — no build step needed.
// ============================================================================
// Ages 4–12, plus 13 = "adult" (for family games).
import { t as tr } from './i18n.js';
export const MIN_AGE = 4, ADULT_AGE = 13, MAX_AGE = ADULT_AGE;
export const ageLabel = (age) => (age >= ADULT_AGE ? tr('מבוגר') : String(age));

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
  sideThreshold: [0.32, 0.4, 0.44],  // the body must move (or lean) sideways this many torso-lengths for a side step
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
  voice: 'natural',  // 'natural' = the best Hebrew voice, also one from the internet; 'device' = never the internet
  control: 'big',    // choosing a game: 'big' = an arm to the side and both hands up, 'cursor' = the hand cursor
  dwellMs: 2000,     // hold a hand over a button this long to press it (changeable in the settings)
  together: true,    // the Magic Garden: two players at the same time (when there are two)
  gardenPath: 'plants', // the Magic Garden's poses: 'plants' (mountain, tree, butterfly) or 'animals' (starfish, flamingo, cat)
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
// Side steps. A step is measured from where the player stands when the crates are announced.
export const SIDE = {
  lead: 0.15,      // s: a quick step counts a little ahead, to make up for the camera's delay
  release: 0.55,   // back in the middle below this part of the threshold
  quiet: 0.35,     // swaying less than this part of the threshold (running in place) doesn't move the character
  settleSec: 2.5,  // standing aside this long with no crates coming: the new place slowly becomes the middle
  before: 0.35, after: 0.3, // s around the crates' arrival in which being aside counts
};
export const LANE_WIDTH = 2.2;  // meters the view moves for one side step
export const EYE_HEIGHT = 1.2;  // camera height above the road, m
export const HIT_SLOWDOWN = { factor: 0.3, recoverSec: 1.6 }; // speed drops to 30%, recovers in 1.6 s

// ---- Camera & detection ------------------------------------------------------------
export const CAMERA = { width: 640, height: 360 };
export const CALIBRATION_SEC = 3;
// The "turn on the light" hint: see LIGHT in src/platform/light.js

// ---- Hands-free control (the hand cursor) ------------------------------------------
// Distances are in torso lengths, measured from the shoulder of the hand in use.
export const HAND = {
  raise: -0.6,     // the cursor appears when the hand is above this height (0 = shoulder, -1 = hip)
  lower: -0.8,     // ...and disappears below this
  centre: 0.3,     // how far out to the side the hand is when the cursor is in the middle
  width: 1.8,      // hand travel for the whole screen width, before the edge boost (smaller = less arm movement)
  edge: 0.5,       // near the sides each hand movement goes further (0 = even): the edges without a fully straight arm
  top: 0.75,       // hand height for the top of the screen
  height: 1.3,     // hand travel for the whole screen height
  settleMs: 350,   // a hand passing over a button does nothing: the ring starts only after this
  steady: 0.55,    // ...and fills only while the hand rests (max speed, screen heights per second)
  againMs: 700,    // rest after a press
  snap: 5,         // the cursor catches buttons this close (% of the screen height)
  keep: 8,         // ...and keeps the button it has until this far, or until it is clearly inside another one
  pull: 0.6,       // the drawn cursor moves this much onto the button it has (it looks caught)
  wobble: 2.2,     // a hand moving a little (up to this many times 'steady') holds the ring, it doesn't empty it
  crossMs: 900,    // hold the arms crossed (X) this long to pause
  // A steady cursor (the hand check in the settings compares it with the old way):
  graceMs: 500,    // a hand not seen for a moment keeps the cursor where it is (no jump, no new start)
  lowerMs: 250,    // the hand has to stay down this long to let go of the cursor
  switchMs: 450,   // the other hand takes over only when clearly higher for this long, or once this one goes down
  anchor: 0.25,    // the shoulders, as the middle the hand is measured from, move this smoothly (per detection)
  restCut: 0.7,    // smoothing of a hand at rest (lower = steadier, a bit slower to start moving)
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
  stepHeight: [0.05, 0.055, 0.06], // how far a leg must move to count as a step (torso lengths; 0.05 = about 2 cm of a child)
};
export const GIANT = {
  pathMeters: 16, stepMeters: 0.42, // about 38 steps to the giant
  maxSpeed: 1.25,                   // m/s, however fast the steps are
  fruitAt: [0.34, 0.67, 1],         // where the fruit waits (1 = at the giant's feet)
  firstSleepSec: 6, sleepSec: [3.5, 7], // how long he sleeps between looks
  graceSec: 0.55,                   // time to freeze after the eyes opened
  sneezeSec: 3, blowAtSec: 1.1, blowSpeed: 4,
  mercy: 1.18, maxMercy: 1.8,       // every sneeze: he notices less, and blows less far
  deepSleepSec: 120,                // after this he doesn't wake up any more
  maxSec: 180,                      // ...and after this the game ends kindly
  tipAfterSec: 6,                   // no steps for this long: a spoken tip
};
export const giantLevel = (ages) => byAges(GIANT_AGES, ages);

// A table of [age 4, age 8, adult] rows → the values for these players (two: the middle between them).
export function byAges(table, ages) {
  const d = {};
  for (const [k, [a4, a8, adult]] of Object.entries(table)) {
    d[k] = ages.reduce((sum, age) => { const a = clamp(age, MIN_AGE, MAX_AGE); return sum + (a <= 8 ? lerp(a4, a8, (a - 4) / 4) : lerp(a8, adult, (a - 8) / (ADULT_AGE - 8))); }, 0) / ages.length;
  }
  return d;
}

// ---- Moon Guards: bubbles → meteors → storm clouds ---------------------------------------
export const MOON_AGES = {
  bubbleEvery: [1.6, 1.05, 0.75], bubbleLife: [9, 7, 5.5], bubbleMax: [3, 4, 5], // seconds between bubbles, how long one waits, how many at once
  grumpy: [0, 0.14, 0.2],           // chance of a tired old cloud that must not be touched
  meteorEvery: [3.8, 2.8, 2.1], meteorFlight: [3.4, 2.7, 2.2], // seconds between meteors, and until one arrives
  stormEvery: [2.7, 2.0, 1.5], swipe: [0.6, 0.95, 1.25],       // seconds between clouds, how fast the hand must move (m/s)
  reach: [0.2, 0.15, 0.12],         // extra distance that still counts as touching, m
};
export const MOON = {
  stageSec: [32, 34, 30], introSec: 4.2,
  blockWindow: 0.3,                 // a meteor is stopped when somebody is there up to this long before / after it arrives, s
  bigAt: [0.3, 0.8],                // when in the meteor stage the giant meteors come
  bigStars: 3, swipeSpeed: 0.4,     // m/s of the drifting storm clouds
};

// ---- Wings: flap to rise, tilt to turn, crouch to dive -------------------------------------
export const WINGS_AGES = {
  ringGap: [4.6, 3.5, 2.8],         // seconds between rings
  ringSize: [1.75, 1.4, 1.15],      // m
  wander: [0.5, 0.8, 1],            // how far from side to side and up and down the way goes
  assist: [0.34, 0.24, 0.12],         // the wind gently pushes toward the next ring
};
export const WINGS = {
  speed: 6.5, seconds: 75,          // m/s forward, length of the flight
  flapLift: 2.1,                    // m/s up for one torso length of pushing the arms down
  sink: 0.95, sinkClosed: 2.2, dive: 6.5, drag: 0.8, // falling: arms open / arms down / crouching (m/s²), air drag
  side: 3.8,                        // m/s sideways at a full tilt
  low: 0.9, high: 6.2, wide: 4.6,   // the space to fly in, m
};

// ---- The Crazy Kitchen: catch → stir → season → flip → the dragon tastes -----------------------
export const KITCHEN_AGES = {
  fallSec: [3.5, 2.8, 2.3], every: [2.3, 1.75, 1.4],  // how long an ingredient falls, seconds between them
  need: [7, 9, 11],                 // ingredients for a full pot
  catchR: [0.38, 0.31, 0.26], wander: [0.5, 0.75, 0.95], // how near is a catch, how far to the sides they fall (m)
  turns: [6, 9, 12], shakes: [18, 28, 38], // rounds with the spoon; quick hand movements while seasoning
  flipEvery: [4.8, 4.1, 3.5], window: [0.65, 0.5, 0.38], // seconds between pancakes, how exact the jump must be (± s)
  jump: [0.12, 0.15, 0.18],         // how high counts as a jump (torso lengths)
};
export const KITCHEN = { introSec: 3.6, catchMax: 34, stirMax: 18, seasonMax: 13, flips: 5, late: 0.18, tasteSec: 9 }; // late: how much later than the ring a jump may come

// ---- Climbing to the clouds: hand over hand up a giant beanstalk ------------------------------
export const CLIMB_AGES = {
  pull: [0.3, 0.38, 0.46],          // how far apart the hands go to count as a pull (torso lengths)
  rise: [1.0, 0.85, 0.72],          // meters for one pull
  leafEvery: [9, 7, 5.5],           // meters between big leaves in the way
  birdEvery: [17, 13, 10], warn: [2.6, 2.1, 1.7], // seconds between birds, and from the warning until one passes
  side: [0.16, 0.2, 0.24],          // how far to lean or step aside (m on the screen)
};
export const CLIMB = { height: 74, introSec: 4.5, maxSec: 110, slide: 0.7, stations: [0.28, 0.54, 0.8], waitSec: 12, speed: 3.4, leafWaitSec: 4 };

// ---- Monster Band: the monsters show a move, the players answer --------------------------------
export const BAND_AGES = {
  bpm: [84, 94, 104],               // beats in a minute
  need: [0.5, 0.75, 1],             // how much of the move is enough (1 = once on every second beat)
};
// ---- Snowball fight: throw, dodge, scoop, and a giant snowman --------------------------------
export const SNOW_AGES = {
  throw: [0.34, 0.42, 0.48],        // how far the hand must come down to count as a throw (torso lengths)
  popEvery: [1.5, 1.15, 0.9], popLife: [7, 5.5, 4.3], popMax: [3, 4, 5], // seconds between snow friends, how long one peeks out, how many at once
  coolEvery: [7.5, 5, 3.6], flight: [2.6, 2.1, 1.7], // seconds between snowballs thrown at us, and until one lands
  dodge: [0.26, 0.34, 0.42],        // how far aside is safe (m)
  giant: [12, 18, 24],              // hits until the giant snowman gives up laughing (for one player)
};
export const SNOW = { introSec: 4.6, stageIntro: 3.4, fieldSec: 38, duelSec: 34, giantMax: 48, balls: 6, refill: 2.4, shotSec: 0.62 }; // refill: seconds until one ball comes by itself

// ---- Goalkeeper: stop the octopus's balls, or kick with a real leg while the other one keeps ------
export const KEEPER_AGES = {
  flight: [2.5, 2.0, 1.6],          // seconds from the kick until the ball is here
  reach: [0.33, 0.26, 0.2],         // how near a hand must be (m)
  wide: [0.95, 1.15, 1.3],          // how far from the middle balls come (m)
  ring: [0, 0.12, 0.3],             // which part of the flight passes before the ring shows where it will come
  kick: [0.2, 0.24, 0.28],          // how high a foot must rise to count as a kick (torso lengths)
  stormEvery: [2.1, 1.55, 1.2],     // seconds between balls in the ball storm
};
export const KEEPER = { introSec: 5, stageIntro: 3.8, shots: 7, duelShots: 5, stormSec: 25, readySec: 1.1, windSec: 1.0, afterSec: 1.5, remindSec: 5, waitSec: 11, early: 0.32, late: 0.14 }; // early, late: the hand may be there this long before / after the ball (camera delay)

// ---- Color hunt: the chameleon lost its colors; find things at home and show them to the camera ---
export const HUNT_AGES = {
  need: [0.08, 0.1, 0.12],          // which part of the magnifying glass the color must fill (more than before)
  hold: [0.7, 0.8, 0.9],            // seconds to hold it there
  colors: [4, 6, 6],                // how many colors to bring back
  maxSec: [50, 45, 40],             // after this long another color is asked for
};
export const HUNT = { introSec: 8, askSec: 1.6, gotSec: 3.4, huntMax: 200, finalSec: 45, finalIntro: 4.5, size: 0.62, quick: [14, 28] }; // size: how much of the picture's height the glass sees; quick: seconds for 3 / 2 stars

// ---- Who blinked first?: a staring contest with the owl, or between two, then blinking lights up fireflies ---
export const STARE_AGES = {
  owl: [6, 9, 12],                  // alone: the owl blinks after about this many seconds (a little later each round)
  longest: [15, 20, 24],            // no round is longer than this: eyes need a rest
};
export const STARE = { introSec: 8, rounds: 3, seenSec: 1.2, readySec: 4.2, grace: 0.5, tie: 0.3, showSec: 4.6, restSec: 5.5, lostSec: 0.9, funnyFrom: 2.6, funnyEvery: 3.4, flySec: 18, flyIntro: 5, maxFlies: 24 }; // tie: two blinks closer than this are together

// ---- Light painters: trace a picture, it wakes up; then paint freely --------------------------
export const PAINT_AGES = {
  near: [0.34, 0.26, 0.2],          // how near the hand must pass (torso lengths)
  dots: [16, 22, 28],               // lights along one picture
  enough: [0.8, 0.88, 0.94],        // which part of them is enough
};
export const PAINT = { introSec: 5, pictures: 3, maxSec: 26, aliveSec: 5.5, freeSec: 38, penUp: -0.72 }; // penUp: a hand lower than this does not paint (torso lengths from the shoulders)

// ---- Rescue team: well → fire → branches → carrying home ---------------------------------------
export const RESCUE_AGES = {
  pull: [0.3, 0.38, 0.46], pulls: [12, 17, 22],     // size and number of pulls at the well (one player)
  pumps: [2, 2.6, 3.2],             // pushes on the pump for one flame
  steps: [26, 36, 46],              // steps along each path
  aim: [0.75, 0.55, 0.42],          // how exact the hose must point (m)
  level: [0.5, 0.36, 0.28],         // how crooked the basket may be held
};
export const RESCUE = { introSec: 4.8, stageIntro: 4.2, happySec: 4.2, maxSec: [30, 38, 40, 38], flames: 5, branches: [0.24, 0.5, 0.76], waitSec: 5 };

// ---- The shy friend: read his ears, come slowly, wait, be small, and in the end a hug ------------------
export const SHY_AGES = {
  steps: [5, 7, 9],                 // small steps each time he lets you come closer
  waits: [3, 3, 4],                 // how many times he asks to wait
  calmSec: [2, 2.8, 3.6],           // how long to wait quietly
  warnSec: [1.7, 1.3, 1],           // from ears down until it counts
  moveLimit: [0.5, 0.38, 0.3],      // how much one may move while waiting (torso lengths); larger = easier
  fast: [5, 4.4, 3.8],              // more steps a second than this is running, and too much for him
  low: [0.2, 0.24, 0.28],           // how deep to crouch (torso lengths)
  lowSec: [1, 1.5, 2],              // ...and for how long
  remind: [1, 0.4, 0],              // how often a sign comes with a picture and a voice, after its first time
};
export const SHY = { introSec: 6, gapSec: 1.5, hideSec: 2.6, helpSec: 13, mirrorSec: 9, hugSec: 7.5, mercy: 0.8 }; // helpSec: after this long he helps by himself; mercy: after every fright he needs less

// ---- Me and me: record a dance, meet your echo, dance with it, magic, and the band -----------------
export const DUET_AGES = {
  recSec: [6, 8, 10],               // how long the recorded dance is
  matchAt: [0.72, 0.78, 0.84],      // how alike the body has to be to the echo in the duet (0..1)
};
export const DUET = { introSec: 5.5, readySec: 3.4, magicSec: 7, canonSec: 1.1, bowSec: 3.5, syncSec: 0.6, moveFull: 6, moveStar: 1.4, minSeen: 0.35, lags: [-0.35, -0.18, 0, 0.18, 0.35] };

// ---- Laser thieves: rooms of beams to pass, a safe with a secret pose, and the diamond ------------
export const LASER_AGES = {
  rooms: [3, 4, 4],                 // how many rooms
  walls: [5, 6, 7],                 // walls of beams in the first room (one more in the next ones)
  gap: [4.2, 3.2, 2.5],             // seconds between walls
  lead: [3.8, 3.1, 2.6],            // seconds a wall is seen before it passes
  low: [0.05, 0.08, 0.11],          // the low beam, in standing heights: jump over it
  high: [0.84, 0.78, 0.73],         // the high beam: duck under it
  side: [-0.03, 0.02, 0.06],        // half a wall: how far past the middle to step
  tol: [0.5, 0.38, 0.3],            // ± seconds around the moment a wall passes: the best moment counts
  sweep: [0, 1, 1], combo: [0, 0, 1], // a beam that moves up and down (room 3), two at once (room 4)
};
export const LASER = { introSec: 6, teachSec: 1.8, afterSec: 1.4, lag: 0.15, penalty: 2, holdSec: 1, vaultHelp: 9, escapeSec: 6 };

// ---- A guest in the living room: Poof visits, on the live picture ----------------------------------
export const GUEST_AGES = {
  warmSec: [3, 3.5, 4],             // seconds to warm the egg with both hands
  tilt: [0.95, 0.75, 0.55],         // how far the hand may be below the shoulder before he slides back (torso lengths)
  fruits: [3, 4, 5], escape: [0, 0.3, 0.6], // how many fruits, and how often one dodges the first hand
  petSec: [4, 5, 6], startle: [7, 5.5, 4.5], // seconds of petting, and the hand speed that scares him (torso lengths/s)
  hides: [2, 3, 4], find: [0.8, 0.68, 0.58], // hiding places, and how near a hand has to come
  tricks: [2, 3, 3], rockSec: [6, 7, 8],
};
export const GUEST = { arriveSec: 4.5, gapSec: 1.6, walkSec: 8, loopSec: 1.8, helpSec: 13, giftSec: 7 };

// ---- The crazy mirrors: the live picture bends the players ---------------------------------------------
export const MIRROR_AGES = {
  stars: [6, 8, 10], aim: [27, 20, 14],          // stars to catch, and how exactly the arm has to point (degrees)
  bubbles: [6, 8, 10], balloon: [1.75, 1.7, 1.6], fall: [0.16, 0.22, 0.3], every: [1.5, 1.1, 0.8], wide: [0.7, 1, 1.3], // how far aside the bubbles come (torso lengths)
  turns: [4, 6, 6], low: [0.22, 0.28, 0.34], hold: [0.15, 0.25, 0.4], warn: [2.4, 1.9, 1.4], duckSec: [3, 2.6, 2.2],
  coins: [6, 8, 10], lively: [0.8, 1, 1.2], jellySec: [7, 8, 9], danceSec: [6, 7, 7],
};
export const MIRRORS = { openSec: 3.4, cheerSec: 2.8, helpSec: 11 };

// ---- The good giant: a tiny city at the players' feet, on the live picture -----------------------------
export const CITY_AGES = {
  planes: [3, 4, 5], steady: [2.6, 1.9, 1.3], staySec: [1.5, 1.8, 2.2], // hand speeds in torso lengths a second
  fires: [2, 3, 4], wide: [1.7, 1.3, 1], rainSec: [1.6, 2, 2.3],
  balls: [5, 7, 10], fall: [0.16, 0.24, 0.32], every: [1.8, 1.2, 0.8], many: [0, 0, 1], bounce: [0.62, 0.55, 0.5],
  trains: [1, 2, 2], train: [7, 8, 10], gentle: [4, 3, 2.3], lift: [0.22, 0.2, 0.18],
};
export const CITY = { openSec: 3.6, cheerSec: 3, helpSec: 12, showSec: 9 };

export const BAND = { rounds: 8, introBars: 2, finaleBars: 8, again: 1 }; // again: how many times a missed move comes back
