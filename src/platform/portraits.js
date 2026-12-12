// Small pictures of the real characters, for the player cards, the turn screen and the results.
// Rendered once per character and shirt color with the game's own renderer, then kept.
import * as THREE from '../../vendor/three/three.module.js';
import { Person } from '../human.js';

const SIZE = 176, made = new Map();
let studio = null;
function open() {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, 0.1, 10), person = new Person();
  scene.add(new THREE.HemisphereLight('#ffffff', '#d3dcea', 2.4));
  const sun = new THREE.DirectionalLight('#fff2dd', 1.6); sun.position.set(0.5, 1, 1); scene.add(sun, person.root);
  return { scene, cam, person, target: new THREE.WebGLRenderTarget(SIZE, SIZE, { samples: 4 }), pixels: new Uint8Array(SIZE * SIZE * 4) };
}
const toScreen = new Uint8ClampedArray(256).map((_, i) => { const v = i / 255; return 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055); });

// → the address of a picture (data:), or null if it can't be drawn.
export function portrait(renderer, who, color) {
  const key = who + color; if (made.has(key)) return made.get(key);
  let url = null;
  try {
    const { scene, cam, person, target, pixels } = (studio ??= open());
    person.setLook(color, who, 1); person.shadow.visible = false; person.t = 0; person.facing = Math.PI;
    for (let i = 0; i < 3; i++) person.animate({ dt: 0.2, speed: 0, arc: 0, jumpHeight: 0, crouch: 0, lane: 0, world: null, lm: null, kbPose: 'rest', hit: 0, mood: 'mirror', boost: 0 });
    person._show('happy'); person.root.rotation.y = -0.28;
    const y = person.height - person.s.head * 1.15, d = person.s.head * 8.2; cam.position.set(0, y + 0.02, d); cam.lookAt(0, y, 0);
    const before = renderer.getRenderTarget(), clear = renderer.getClearAlpha(); renderer.setClearAlpha(0);
    renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, cam);
    renderer.readRenderTargetPixels(target, 0, 0, SIZE, SIZE, pixels); renderer.setRenderTarget(before); renderer.setClearAlpha(clear);
    const c = document.createElement('canvas'); c.width = c.height = SIZE; const g = c.getContext('2d'), img = g.createImageData(SIZE, SIZE);
    for (let r = 0; r < SIZE; r++) for (let k = 0; k < SIZE; k++) { // upside down, and from light values to screen values
      const a = ((SIZE - 1 - r) * SIZE + k) * 4, b = (r * SIZE + k) * 4, al = pixels[a + 3]; if (!al) continue;
      for (let i = 0; i < 3; i++) img.data[b + i] = toScreen[Math.min(255, pixels[a + i] * 255 / al | 0)]; img.data[b + 3] = al;
    }
    g.putImageData(img, 0, 0); url = c.toDataURL();
  } catch (e) { console.warn('portrait', e); }
  made.set(key, url); return url;
}
