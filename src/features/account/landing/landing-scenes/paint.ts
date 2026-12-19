import { causeway } from './causeway';
import type { Scene } from './landing-scene';

export const layers = {
  hero: ['sky', 'seal', 'bridge', 'train', 'pier', 'sign'],
  pick: ['desk', 'pick', 'phone'],
  relax: ['berth', 'relax', 'glints'],
  watch: ['sky', 'watch', 'bridge', 'train', 'pier', 'birds'],
  catch: ['sky', 'catch', 'bridge', 'train', 'ticket'],
  inbox: ['desk', 'inbox', 'letter'],
  why: ['arrival', 'why', 'shield'],
  cta: ['arrival', 'cta', 'bag', 'birds'],
} satisfies Record<Scene, string[]>;

// Centre, baseline and width on the 1536 × 1024 artboard.
export const poses = {
  hero: [1018, 960, 818],
  pick: [552, 935, 735],
  relax: [622, 905, 985],
  watch: [1010, 965, 740],
  catch: [518, 954, 796],
  inbox: [1008, 940, 718],
  why: [561, 944, 742],
  cta: [1003, 946, 736],
} satisfies Record<Scene, [number, number, number]>;

const { sin, cos } = Math;
export const duration = 5000;

export async function loadLayers(scene: Scene) {
  return Promise.all(
    layers[scene].map(async name => {
      const image = new Image();
      image.fetchPriority = 'low';
      image.src = '/brand/landing/layers/' + name + '-v2.avif';
      await image.decode();
      return image;
    }),
  );
}

/** Every pose, including both flippers and the tail, occupies one painting.
 * Coordinates use the original 3:2 artboard, independent of display density. */
export function painter(canvas: HTMLCanvasElement, scene: Scene, images: HTMLImageElement[]) {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas unavailable');
  const c = context;
  const [background, pup, prop, detail] = images;

  // Fade only the scenery. The actual section colour shows through the
  // transparent canvas and the posters rendered from this same frame.
  function feather() {
    c.save();
    c.translate(768, 512);
    c.scale(768, 512);
    const wash = c.createRadialGradient(0, 0, 0.52, 0, 0, 0.985);
    wash.addColorStop(0, '#000');
    wash.addColorStop(0.2, '#000e');
    wash.addColorStop(0.5, '#0008');
    wash.addColorStop(0.8, '#0002');
    wash.addColorStop(1, 'transparent');
    c.globalCompositeOperation = 'destination-in';
    c.fillStyle = wash;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }

  function shadow(x: number, y: number, width: number, depth: number) {
    c.save();
    c.globalCompositeOperation = 'source-atop';
    c.translate(x, y);
    c.scale(width, depth);
    const shade = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    shade.addColorStop(0, 'rgba(26,20,62,.72)');
    shade.addColorStop(0.55, 'rgba(26,20,62,.38)');
    shade.addColorStop(1, 'rgba(26,20,62,0)');
    c.fillStyle = shade;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }

  function place(image: HTMLImageElement, x: number, base: number, width: number, angle = 0) {
    const height = (width * image.naturalHeight) / image.naturalWidth;
    c.save();
    c.translate(x, base);
    c.rotate(angle);
    c.drawImage(image, -width / 2, -height, width, height);
    c.restore();
  }

  return (elapsed: number) => {
    const phase = (elapsed % duration) / duration;
    const t = 2 * Math.PI * phase;
    const drift = sin(t),
      sway = sin(2 * t - 0.4);
    const [x, base, width] = poses[scene];
    const blinks = scene === 'hero' || scene === 'why';
    const frameHeight = pup.naturalHeight / (blinks ? 3 : 1);
    const height = (width * frameHeight) / pup.naturalWidth;
    c.setTransform(canvas.width / 1536, 0, 0, canvas.height / 1024, 0, 0);
    c.clearRect(0, 0, 1536, 1024);

    if (scene === 'hero' || scene === 'watch' || scene === 'catch') {
      c.save();
      if (scene === 'catch') {
        c.translate(1536, 0);
        c.scale(-1, 1);
      }
      causeway(c, images, phase);
      c.restore();
      if (scene !== 'catch') c.drawImage(images[4], 0, 134, 1536, 920);
      if (scene === 'watch') place(images[5], 510 + 95 * drift, 214 + 16 * sway, 294);
    } else {
      if (scene === 'why') {
        c.save();
        c.translate(1536, 0);
        c.scale(-1, 1);
      }
      c.drawImage(background, -36, -20, 1608, 1072);
      if (scene === 'why') c.restore();
      if (scene === 'cta') place(detail, 466 + 74 * drift, 231 + 18 * sway, 284);
      if (scene === 'relax') {
        c.globalAlpha = 0.6 + 0.31 * sway;
        place(prop, 1060 + 20 * drift, 658, 424);
        c.globalAlpha = 1;
      }
    }
    feather();
    if (scene === 'hero') c.drawImage(images[5], 189, 790, 574, 99);
    shadow(x, base - 26, width * 0.52, 60);
    // Each row is a full figure with the same baseline and the same face.
    // A blink changes the opening of both eyelids in lockstep.
    const d = Math.abs(phase - 0.63);
    const row = !blinks ? 0 : d < 0.009 ? 2 : d < 0.022 ? 1 : 0;
    const tap = Math.pow((1 - cos(t)) / 2, 8);
    const lift = scene === 'catch' ? 54 * (1 - cos(t)) : scene === 'relax' ? 5 * sway : 0;
    c.save();
    c.translate(x, base - lift);
    c.rotate(scene === 'pick' ? 0.046 * tap : scene === 'relax' ? 0.011 * drift : 0.028 * drift);
    c.drawImage(pup, 0, row * frameHeight, pup.naturalWidth, frameHeight, -width / 2, -height, width, height);
    c.restore();

    switch (scene) {
      case 'pick':
        shadow(1082, 892, 231, 44);
        place(prop, 1082 + 8 * tap, 872 + 13 * tap, 413, -0.04 + 0.025 * sway);
        break;
      case 'catch':
        place(images[4], 1107 + 25 * drift, 520 - lift + 12 * sway, 436, -0.19 + 0.09 * sway);
        break;
      case 'inbox':
        shadow(419, 888, 293, 45);
        place(prop, 404 + 13 * drift, 804 + 28 * sway, 501, -0.13 + 0.055 * drift);
        break;
      case 'why':
        shadow(1110, 906, 245, 50);
        place(prop, 1102 + 9 * drift, 861 + 18 * sway, 398, 0.075 + 0.04 * drift);
        break;
      case 'cta':
        shadow(432, 931, 308, 61);
        place(prop, 432 - 8 * drift, 940, 473);
        break;
    }
  };
}
