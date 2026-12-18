const { sin } = Math;
const tau = Math.PI * 2;

/** Coordinates in the 1536 × 1024 painting. Cache the fur samples, shadow and silk once per player. */
export function causeway(
  c: CanvasRenderingContext2D,
  [sky, strait, train, seal, scarf, glints]: HTMLImageElement[],
  feather: () => void,
) {
  // Cache the soft sill shadow with the entire pup instead of blurring it every frame.
  const pup = document.createElement('canvas');
  pup.width = pup.height = 1374;
  const painted = pup.getContext('2d')!;
  painted.shadowColor = 'rgba(64,26,40,.44)';
  painted.shadowBlur = 21;
  painted.shadowOffsetX = 14;
  painted.shadowOffsetY = 21;
  painted.drawImage(seal, 60, 60, 1254, 1254);
  function pivot(x: number, y: number, angle: number) {
    c.translate(x, y);
    c.rotate(angle);
    c.translate(-x, -y);
  }

  // The fabric is pinned at its knot. A travelling wave loses amplitude towards the neck.
  const silk = document.createElement('canvas');
  silk.width = 1000;
  silk.height = 394;
  const fabric = silk.getContext('2d')!;
  const cloth = document.createElement('canvas');
  cloth.width = 1000;
  cloth.height = 310;
  const tex = cloth.getContext('2d')!;
  tex.imageSmoothingQuality = 'high';
  tex.drawImage(scarf, 0, 0, 1000, 310);
  // Two-pixel strips past the moving tip stay fixed at the knot.
  const pinned = 546;
  for (let i = pinned; i < silk.width; i += 2) {
    const tuck = i > 585 ? 36 * Math.pow((i - 585) / 415, 2) : 0;
    fabric.drawImage(cloth, i, 0, 2, 310, i, 42 + tuck, 2, 310);
  }
  function wind(t: number) {
    fabric.clearRect(0, 0, pinned, silk.height);
    for (let i = 0; i < pinned; i += 2) {
      const u = 1 - i / 545;
      const lift = u * u * (36 * sin(4 * t - u * 6.3) + 11 * sin(7 * t - u * 8));
      fabric.drawImage(cloth, i, 0, 2, 310, i, 42 + lift, 2, 310);
    }
    c.drawImage(silk, 448, 513, 906, 336);
  }

  // Two lids travel over the painted eyes. The pup itself is a single, uncut layer.
  // Feather the lids into the surrounding fur, following the cream cheek line.
  function eyelid(right: boolean) {
    const lid = document.createElement('canvas');
    lid.width = lid.height = 276;
    const p = lid.getContext('2d')!;
    p.translate(138, 138);
    p.drawImage(pup, 544, 349, 233, 233, -138, -138, 276, 276);
    p.fillStyle = right ? 'rgba(117,114,160,.18)' : 'rgba(255,229,206,.12)';
    p.fillRect(-138, -138, 276, 276);
    p.beginPath();
    // Keep the scallops aligned to the original cheeks, including where
    // they disappear behind the lower edges of the open eyes.
    if (right) {
      p.moveTo(-140, 52);
      p.bezierCurveTo(-99, 68, -78, 115, -12, 109);
      p.bezierCurveTo(64, 109, 74, 60, 140, 51);
    } else {
      p.moveTo(-140, 100);
      p.bezierCurveTo(-66, 70, -40, 112, 20, 105);
      p.bezierCurveTo(87, 102, 83, 53, 140, 56);
    }
    p.lineTo(140, 140);
    p.lineTo(-140, 140);
    p.closePath();
    p.save();
    p.clip();
    p.drawImage(pup, 470, 849, 168, 77, -140, 34, 280, 106);
    p.restore();
    p.resetTransform();
    const mask = document.createElement('canvas');
    mask.width = mask.height = 276;
    const m = mask.getContext('2d')!;
    const fade = m.createRadialGradient(138, 138, 114, 138, 138, 137);
    fade.addColorStop(0, 'black');
    fade.addColorStop(1, 'transparent');
    m.fillStyle = fade;
    m.fillRect(0, 0, 276, 276);
    p.globalCompositeOperation = 'destination-in';
    p.drawImage(mask, 0, 0);
    return lid;
  }
  const lids = [eyelid(false), eyelid(true)];
  function blink(x: number, y: number, angle: number, progress: number) {
    if (!progress) return;
    c.save();
    c.translate(x, y);
    c.save();
    c.rotate(angle);
    // A narrowing almond leaves rounded eye corners during the half blink.
    // Its top and bottom meet on the same happy arc at full closure.
    const r = 85 + 51 * (1 - progress) ** 2.6;
    const end = 20 * progress;
    const opening = 135 * (1 - progress);
    const arch = 36 * progress;

    const reach = r * (0.98 - 0.32 * progress);
    c.beginPath();
    c.rect(-210, -210, 420, 420);
    c.moveTo(-r, end);
    c.bezierCurveTo(-reach, end - ((opening + arch) * 4) / 3, reach, end - ((opening + arch) * 4) / 3, r, end);
    c.bezierCurveTo(reach, end + ((opening - arch) * 4) / 3, -reach, end + ((opening - arch) * 4) / 3, -r, end);
    c.closePath();
    c.clip('evenodd');
    c.rotate(-angle);
    c.drawImage(lids[Number(x > 600)], -138, -138);
    c.restore();
    c.rotate(angle);
    if (progress < 0.32) {
      c.restore();
      return;
    }
    const weight = Math.min(1, (progress - 0.32) * 4);
    // A tapered arc with the same thick centre and fine tips as the brows.
    c.beginPath();
    c.moveTo(-r, end);
    c.bezierCurveTo(
      -reach,
      end - ((opening + arch) * 4) / 3 - 13 * weight,
      reach,
      end - ((opening + arch) * 4) / 3 - 13 * weight,
      r,
      end,
    );
    c.quadraticCurveTo(r + 5 * weight, end + 10 * weight, r - 6 * weight, end + 7 * weight);
    c.bezierCurveTo(
      reach - 6 * weight,
      end - ((opening + arch) * 4) / 3 + 9 * weight,
      -reach + 6 * weight,
      end - ((opening + arch) * 4) / 3 + 9 * weight,
      -r + 6 * weight,
      end + 7 * weight,
    );
    c.quadraticCurveTo(-r - 5 * weight, end + 10 * weight, -r, end);
    c.fillStyle = '#122346';
    c.fill();
    c.restore();
  }
  // In the train layer's 1100 × 733 coordinates, the far end meets the
  // skyline. Bring the curve and pier feet inside the feathered margin.
  const deck = new Path2D('M0 543 Q110 529 200 547 Q271 565 320 615 L316 840 H0 Z');
  const carriages = new Path2D(deck);
  carriages.rect(0, 0, 1100, 840);
  function railway() {
    c.drawImage(train, 0, 0);
    // Continue the near carriage below the original crop into the fade.
    c.drawImage(train, 302, 732, 798, 1, 302, 732, 798, 108);
  }

  // Centre, foot and width of each pier in the same painting. Mirror
  // short, broken slices of the sunlit and shaded faces below the surface.
  const piers = [
    [281, 707, 28],
    [247, 651, 24],
    [217, 619, 20],
    [191, 595, 16],
    [169, 582, 12],
    [154, 573, 10],
    [138, 566, 9],
    [124, 560, 8],
    [110, 556, 7],
    [101, 554, 6],
    [93, 552, 5],
    [84, 550, 5],
  ];
  function waterline(t: number) {
    for (const [x, y, width] of piers) {
      const centre = 10 + 1.56 * x;
      const surface = 1.35 * y + 0.29 * x - 184;
      c.save();
      c.translate(centre, surface);
      c.scale(width, width);
      for (let i = 0; i < 9; i++) {
        const ripple = sin(3 * t + x + i * 5);
        c.globalAlpha = (9 - i) * 0.065;
        c.drawImage(
          train,
          x - width / 2,
          y - width * (0.25 + i * 0.12),
          width,
          width * 0.12,
          -0.83 + 0.21 * ripple,
          i * 0.21,
          1.66,
          0.18,
        );
      }
      c.globalAlpha = 0.8 + 0.18 * sin(4 * t + x);
      c.drawImage(glints, -2, -0.22, 4, 0.74);
      c.restore();
    }
  }

  return function draw(t: number) {
    c.drawImage(sky, -94 + 39 * sin(t - 0.48), -6 + 4 * sin(t), 1580, 824);
    c.drawImage(strait, -38, 253, 1670, 806);
    // Shear the water about the horizon. Displacement is zero at the join.
    c.save();
    c.beginPath();
    c.rect(0, 580, 1536, 444);
    c.clip();
    const tide = 0.032 * sin(t);
    c.transform(1, 0, tide, 1, -580 * tide, 0);
    c.drawImage(strait, -38, 253, 1670, 806);
    c.restore();
    // Broken reflections brighten on alternating ripples.
    for (const [x, y, w, phase] of [
      [25, 927, 382, 0],
      [-50, 769, 276, 2],
      [188, 657, 167, 4],
      [-68, 688, 165, 1],
    ]) {
      const beat = sin(3 * t + phase);
      c.globalAlpha = 0.54 + 0.44 * beat;
      c.drawImage(glints, x + 13 * sin(2 * t + phase), y + 5 * beat, w, w * 0.33);
    }
    c.globalAlpha = 1;
    waterline(t);
    // The solid deck and piers occlude both the tide and the reflections.
    c.save();
    c.transform(1.56, 0.29, 0, 1.35, 10, -184);
    c.save();
    c.translate(2, -2);
    c.clip(deck);
    c.translate(-2, 2);
    railway();
    c.restore();
    c.clip(carriages, 'evenodd');
    pivot(100, 870, 0.009 * sin(t));
    railway();
    c.restore();
    feather();
    c.save();
    pivot(132, 1240, 0.009 * sin(t));
    c.translate(4 * sin(t + 0.5), 4 * sin(2 * t - 0.8) + 2 * sin(3 * t - 0.9));
    pivot(1030, 842, 0.019 * sin(t - 0.6) + 0.007 * sin(2 * t));
    c.save();
    c.translate(573, 23);
    c.scale(0.778, 0.746);
    c.drawImage(pup, -60, -60);
    const d = Math.abs(t / tau - 0.635);
    const p = Math.min(1, Math.max(0, (0.027 - d) / 0.02));
    const lid = p * p * (3 - 2 * p);
    blink(406, 566, -0.15, lid);
    blink(836, 494, -0.15, lid);
    c.restore();
    wind(t);
    c.restore();
  };
}
