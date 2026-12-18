import { causeway } from './causeway';
import type { Scene } from './landing-scene';

export const layers = {
  hero: ['sky', 'strait', 'train', 'seal', 'scarf', 'glints'],
  pick: ['desk', 'pick', 'phone'],
  relax: ['berth', 'relax', 'birds'],
  watch: ['bridge', 'watch', 'birds', 'pier'],
  catch: ['bridge', 'catch', 'ticket', 'glints'],
  inbox: ['desk', 'inbox', 'letter'],
  why: ['platform', 'why', 'shield'],
  cta: ['arrival', 'cta', 'bag', 'birds'],
} satisfies Record<Scene, string[]>;

const { sin, cos } = Math;
export const duration = 5000;

export async function loadLayers(scene: Scene) {
  return Promise.all(
    layers[scene].map(async name => {
      const image = new Image();
      image.fetchPriority = 'low';
      image.src = '/brand/landing/layers/' + name + '.webp';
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
  const hero = scene === 'hero' ? causeway(c, images, feather) : undefined;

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
    if (scene === 'hero') {
      // Dissolve the outer window rim behind the cheek while keeping the sill under the paw.
      const rim = c.createLinearGradient(0.42, 0, 0.8, -0.06);
      rim.addColorStop(0, '#000');
      rim.addColorStop(0.25, '#000d');
      rim.addColorStop(0.75, '#0002');
      rim.addColorStop(1, 'transparent');
      c.fillStyle = rim;
      c.fillRect(-1, -1, 2, 2);
    }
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

  // Rotate around the contact point so resting poses stay on the seat or platform.
  function place(image: HTMLImageElement, x: number, base: number, width: number, angle = 0, breath = 0) {
    const height = (width * image.naturalHeight) / image.naturalWidth;
    c.save();
    c.translate(x, base);
    c.rotate(angle);
    c.scale(1, 1 + breath);
    c.drawImage(image, -width / 2, -height, width, height);
    c.restore();
  }

  return (elapsed: number) => {
    const t = 2 * Math.PI * ((elapsed % duration) / duration);
    const drift = sin(t),
      sway = sin(2 * t - 0.4);
    c.setTransform(canvas.width / 1536, 0, 0, canvas.height / 1024, 0, 0);
    c.clearRect(0, 0, 1536, 1024);
    if (hero) return hero(t);

    // All seven backgrounds contain architecture, track or a shoreline.
    // Keep the station trains parked and the pier planted on the bridge view.
    if (scene === 'watch' || scene === 'catch') {
      c.save();
      // Work in the bridge painting's native coordinates. Only the passing
      // carriages above the deck recede towards the vanishing point.
      // Frame the nearer spans, where the deck, piers and their painted
      // reflections stay distinct even at phone size.
      c.scale(2.2, 2.2);
      c.translate(-60, -126);
      c.drawImage(background, 0, 0);
      c.save();
      c.beginPath();
      c.moveTo(0, 298);
      c.bezierCurveTo(300, 337, 540, 383, 925, 387);
      c.lineTo(925, 393);
      c.bezierCurveTo(590, 394, 300, 375, 0, 369);
      c.clip();
      c.translate(925, 393);
      c.scale(1 + 0.017 * drift, 1 + 0.017 * drift);
      c.drawImage(background, -925, -393);
      c.restore();

      // Water below the last pier moves independently of the train.
      c.beginPath();
      c.rect(0, 450, 1080, 270);
      c.clip();
      const tide = 0.03 * sin(t);
      c.transform(1, 0, tide, 1, -450 * tide, 0);
      c.drawImage(background, 0, 0);
      c.restore();
    } else {
      c.drawImage(background, -36, -20, 1608, 1072);
    }

    // The pier and reflections extend to the edge of the original painting.
    if (scene === 'watch') c.drawImage(detail, -24, 65, 1584, 990);
    if (scene === 'catch') {
      c.globalAlpha = 0.58 + 0.37 * sin(3 * t);
      place(detail, 323 + 16 * sway, 947, 458);
      c.globalAlpha = 1;
    }
    feather();

    switch (scene) {
      case 'pick': {
        const tap = Math.pow((1 - cos(t)) / 2, 8);
        shadow(538, 895, 410, 72);
        shadow(1070, 889, 225, 40);
        place(prop, 1070 + 10 * tap, 873 + 14 * tap, 421, -0.04 + 0.025 * sway);
        place(pup, 535, 930, 865, 0.035 * tap - 0.012 * drift, 0.009 * sway);
        break;
      }
      case 'relax':
        place(prop, 885 + 123 * drift, 234 + 22 * sway, 244, 0.05 * drift);
        shadow(791, 892, 628, 95);
        place(pup, 770, 952, 1080, 0.006 * drift, 0.021 * cos(t));
        break;
      case 'watch':
        place(prop, 330 + 78 * drift, 274 + 32 * sway, 376, 0.09 * drift);
        shadow(1030, 925, 416, 72);
        place(pup, 1032, 950, 881, -0.046 * sin(t - 0.25), 0.008 * sway);
        break;
      case 'catch':
        place(pup, 585 + 33 * drift, 941 + 44 * cos(t), 872, 0.052 * drift);
        place(prop, 1152 + 33 * drift, 478 + 44 * cos(t) + 16 * sway, 455, -0.23 + 0.09 * sway);
        break;
      case 'inbox':
        shadow(1012, 900, 390, 75);
        place(pup, 1023, 923, 845, -0.025 * drift, 0.015 * sway);
        shadow(403, 903, 330, 45);
        place(prop, 422 + 19 * drift, 813 + 32 * sway, 526, -0.16 + 0.065 * drift);
        break;
      case 'why':
        shadow(556, 914, 405, 60);
        place(pup, 531, 934, 884, 0.016 * sway, 0.014 * drift);
        shadow(1110, 908, 245, 50);
        place(prop, 1092 + 9 * drift, 850 + 18 * sway, 398, 0.075 + 0.04 * drift);
        break;
      case 'cta':
        place(detail, 325 + 87 * drift, 249 + 21 * sway, 304, 0.06 * drift);
        shadow(922, 895, 412, 65);
        place(pup, 957, 939, 907, 0.035 * drift + 0.012 * sway, 0.013 * sway);
        shadow(408, 929, 338, 61);
        place(prop, 408 - 8 * drift, 941, 530);
        break;
    }
  };
}
