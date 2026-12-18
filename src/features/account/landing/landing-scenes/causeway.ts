/** Shared side elevation. The rail, road, pier caps, shafts and reflections
 * are a single fixed painting. Only the train travels along the rail.
 * Wrap its nose back to the left once the last coach has left the canvas. */
export function causeway(c: CanvasRenderingContext2D, [sky, , bridge, train]: HTMLImageElement[], phase: number) {
  c.drawImage(sky, 0, -84, 1536, 1108);
  c.save();
  c.beginPath();
  c.rect(0, 689, 1536, 335);
  c.clip();
  const tide = 0.04 * Math.sin(phase * 2 * Math.PI);
  c.transform(1, 0, tide, 1, -689 * tide, 0);
  c.drawImage(sky, 0, -84, 1536, 1108);
  c.restore();
  const nose = ((phase + 0.209) * (1536 + 1740)) % (1536 + 1740);
  c.drawImage(train, nose - 1740, 427);
  c.drawImage(bridge, 0, 560);
}
