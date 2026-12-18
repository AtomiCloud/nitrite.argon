// One master drawing in 720 × 798 units. Each row is an entire pose, including
// its eyelids. Never resample the open eye to draw a blink.
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';

const sharp = createRequire(createRequire(import.meta.url).resolve('next/package.json'))('sharp');
const out = process.env.ART_DIR || 'public/brand';
const ink = '#19284c';
const defs = `<defs>
 <radialGradient id="fur" cx=".35" cy=".26" r=".78">
 <stop stop-color="#fff6eb"/><stop offset=".45" stop-color="#e8e4eb"/><stop offset=".82" stop-color="#c6c4de"/><stop offset=".96" stop-color="#a8a7cc"/><stop offset="1" stop-color="#e4bcc1"/></radialGradient>
 <radialGradient id="cream" cx=".45" cy=".28" r=".72"><stop stop-color="#fffef6"/><stop offset=".75" stop-color="#fff3df"/><stop offset="1" stop-color="#f2ceb9"/></radialGradient>
 <linearGradient id="shade" x2=".4" y2="1"><stop stop-color="#9084ac"/><stop offset=".42" stop-color="#dbd5e2"/><stop offset="1" stop-color="#b5b4d1"/></linearGradient>
 <linearGradient id="pupil" x2="0" y2="1"><stop offset=".48" stop-color="#101c3e"/><stop offset="1" stop-color="#3a527d"/></linearGradient>
 <linearGradient id="coral" x2=".25" y2="1"><stop stop-color="#ffd692"/><stop offset=".42" stop-color="#ff8563"/><stop offset="1" stop-color="#dc414e"/></linearGradient>
 <radialGradient id="blush"><stop stop-color="#ff8986"/><stop offset="1" stop-color="#ffb28d" stop-opacity=".25"/></radialGradient>
 </defs>`;

function eye(x, frame) {
  const shape = frame === 0 ? 'M-54 0C-54-82 54-82 54 0C54 77-54 77-54 0Z' : 'M-54 3Q0-35 54 3C43 50-43 50-54 3Z';
  return `<g transform="translate(${x} 261)">
  ${
    frame === 2
      ? `<path d="M-48 16Q0-32 48 16" stroke="${ink}" stroke-width="14" fill="none"/>`
      : `<clipPath id="eye${x}-${frame}"><path d="${shape}"/></clipPath>
  <g clip-path="url(#eye${x}-${frame})">
   <rect x="-58" y="-65" width="116" height="130" fill="white"/>
   <ellipse cy="9" rx="${frame ? 60 : 47}" ry="54" fill="url(#pupil)"/>
   <circle cx="-14" cy="${frame ? 5 : -13}" r="${frame ? 10 : 17}" fill="white"/>
   <circle cx="22" cy="${frame ? 16 : 26}" r="7" fill="#fff6e4"/>
  </g><path d="${shape}" fill="none" stroke="${ink}" stroke-width="7"/>`
  }
 </g>`;
}

function face(frame, mood) {
  const worried = mood === 'worried';
  const rest = worried || mood === 'sleepy' || mood === 'relax';
  return `<g stroke-linecap="round" stroke-linejoin="round">
 <path d="M346 48C300 9 362 6 392 50C534 62 629 175 626 319C651 422 509 488 360 488C211 488 69 422 94 319C91 176 196 55 346 48Z" fill="url(#fur)" stroke="#554866" stroke-width="5"/>
 <path d="M112 276Q136 95 324 57Q163 98 112 276" fill="#ffdf9a"/>
 <path d="M111 348C126 309 177 312 215 318C288 332 291 280 360 280C429 280 432 332 505 318C543 312 594 309 609 348C625 430 493 484 360 484C227 484 95 430 111 348" fill="url(#cream)"/>
 <ellipse cx="360" cy="108" rx="19" ry="26" fill="#a5a1bc"/>
 ${[-1, 1]
   .map(
     s => `<g transform="translate(360 0) scale(${s} 1)">
 <ellipse cx="48" cy="124" rx="12" ry="17" fill="#aaa6c0" transform="rotate(36 48 124)"/>
 <path d="${worried ? 'M91 152Q110 175 151 177' : 'M117 168Q132 157 149 171'}" fill="none" stroke="${ink}" stroke-width="10"/>
 <ellipse cx="199" cy="355" rx="54" ry="29" fill="url(#blush)"/>
 <path d="M187 348l-5 9m21-7-5 9" stroke="#f47f77" stroke-width="5"/>
 <path d="M149 368Q181 361 213 376M147 383Q174 385 196 405" stroke="#443552" stroke-width="5" fill="none"/>
 </g>`,
   )
   .join('')}
 ${eye(241, frame)}${eye(479, frame)}
 ${
   rest
     ? ''
     : `<path d="M305 372Q359 343 415 372C397 451 323 451 305 372" fill="${ink}"/>
 <path d="M329 410Q360 383 391 410Q361 441 329 410" fill="#ff877f"/>`
 }
 <path d="${worried ? 'M314 393Q360 367 406 393' : 'M285 352C292 383 352 385 360 348C368 385 428 383 435 352'}" stroke="${ink}" fill="#fff7e9" stroke-width="8"/>
 <path d="M360 353C308 330 333 299 360 317C387 299 412 330 360 353Z" fill="url(#coral)" stroke="${ink}" stroke-width="6"/>
 <path d="M343 325q3-5 9-2" fill="none" stroke="white" stroke-width="4"/>
 </g>`;
}

// A pair of webbed hind flippers taper out of the haunch. Both foreflippers
// originate under the cheeks. Point, reach and rest are drawn separately.
function pose(name, frame) {
  const left = ['cta', 'inbox', 'watch'].includes(name);
  const reach = ['seal', 'pick', 'catch', 'why', 'cta', 'wave'].includes(name);
  const scarf = name === 'seal';
  const body = `<g transform="${left ? 'translate(720 0) scale(-1 1)' : ''}" stroke="#574e71" stroke-width="5" stroke-linejoin="round">
 <path d="M235 642C175 641 113 667 77 719C52 755 99 760 119 757C123 783 194 774 256 733Z" fill="url(#fur)"/>
 <path d="M119 757Q134 736 166 721" fill="none" stroke="#958aab"/>
 <path d="M485 642C545 641 607 667 643 719C668 755 621 760 601 757C597 783 526 774 464 733Z" fill="url(#fur)"/>
 <path d="M601 757Q586 736 554 721" fill="none" stroke="#958aab"/>
 <path d="M211 409C122 524 100 753 314 777Q360 784 406 777C620 753 598 524 509 409Z" fill="url(#shade)"/>
 <ellipse cx="360" cy="623" rx="141" ry="149" fill="url(#cream)" stroke="none"/>
 ${
   scarf
     ? `<path d="M225 455Q131 457 40 544L110 537L89 575Q168 562 251 495Z" fill="url(#coral)" stroke="#bd3945"/>
 <path d="M186 429Q350 498 532 425L516 487Q350 558 200 483Z" fill="url(#coral)" stroke="#bd3945"/>
 <path d="M218 484Q370 530 489 484" fill="none" stroke="#ffb47c" stroke-width="8"/>`
     : ''
 }
 ${
   name === 'watch'
     ? `<path d="M227 459L324 607H396L493 459" fill="none" stroke="#1a4565" stroke-width="17"/>
 <rect x="286" y="552" width="148" height="46" rx="16" fill="#203758"/>
 ${[310, 410]
   .map(
     x => `<g transform="translate(${x} 0)"><rect x="-32" y="533" width="64" height="90" rx="17" fill="url(#pupil)" stroke="#243353"/>
 <circle cy="625" r="42" fill="#163858" stroke="#ffb647" stroke-width="8"/>
 <circle cy="625" r="29" fill="#4093b1"/><path d="M-18 626Q-16 612 0 609" fill="none" stroke="white" stroke-width="7"/></g>`,
   )
   .join('')}`
     : ''
 }
 ${
   name === 'catch'
     ? `<path d="M233 503C170 512 129 450 76 432C6 409 29 516 115 565Q209 623 248 584" fill="url(#fur)"/>
 <ellipse cx="130" cy="501" rx="15" ry="11" fill="#a19ab9" stroke="none"/>`
     : `<path d="M210 503C137 546 172 685 279 708C355 723 285 568 231 536" fill="url(#fur)"/>
 <g fill="#a19ab9" stroke="none"><ellipse cx="209" cy="565" rx="11" ry="16"/><circle cx="228" cy="594" r="8"/></g>`
 }
 ${
   reach
     ? `<path d="M487 503C550 512 591 450 644 432C714 409 691 516 605 565Q511 623 472 584" fill="url(#fur)"/>
 <g fill="#a19ab9" stroke="none"><ellipse cx="590" cy="501" rx="15" ry="11"/><circle cx="559" cy="514" r="8"/></g>`
     : `<path d="M510 503C583 546 548 685 441 708C365 723 435 568 489 536" fill="url(#fur)"/>
 <g fill="#a19ab9" stroke="none"><ellipse cx="511" cy="565" rx="11" ry="16"/><circle cx="492" cy="594" r="8"/></g>`
 }
 </g>`;
  return body + face(frame, name);
}

const svg = (content, w, h, box = '0 0 720 798') =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${box}">${defs}${content}</svg>`,
  );
async function strip(name, w, file) {
  const h = (w * 798) / 720;
  const rows = [0, 1, 2].map(i => `<g transform="translate(0 ${i * 798})">${pose(name, i)}</g>`).join('');
  await sharp(svg(rows, w, h * 3, '0 0 720 2394'))
    .webp({ quality: 77, alphaQuality: 76, effort: 4 })
    .toFile(file);
}
for (const dir of ['seal', 'landing/layers']) await mkdir(out + '/' + dir, { recursive: true });
for (const name of ['seal', 'pick', 'relax', 'watch', 'catch', 'inbox', 'why', 'cta'])
  await strip(name, 840, out + '/landing/layers/' + name + '.webp');
if (process.argv.includes('--landing-only')) process.exit(0);
for (const w of [360, 720, 1080]) {
  for (const mood of ['idle', 'wave', 'sleepy', 'worried'])
    await strip(mood, w, out + '/seal/' + mood + '-' + w + '.webp');
  await sharp(svg(pose('idle', 0), w, (w * 798) / 720))
    .webp({ quality: 91 })
    .toFile(out + '/mascot-' + w + '.webp');
}
for (const w of [96, 192, 384, 512, 180]) {
  const logo = sharp(svg(face(0), w, w >= 512 || w === 180 ? w : Math.round((w * 90) / 96), '78 -4 564 528'));
  if (w === 512 || w === 180) {
    const file = w === 512 ? 'icon.png' : 'apple-icon.png';
    if (w === 512)
      await logo
        .clone()
        .png()
        .toFile(out + '/logo-512.png');
    if (w === 180) logo.flatten({ background: '#fff6eb' });
    await logo.png().toFile(process.env.ART_DIR ? out + '/' + file : 'src/app/' + file);
  } else await logo.webp({ quality: 95 }).toFile(out + '/logo-' + w + '.webp');
}
