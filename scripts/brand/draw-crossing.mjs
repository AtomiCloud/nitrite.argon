// Side elevation of the causeway. The train and the deck are separate
// paintings so no pixels of rail or concrete ever follow the train.
import { encodeArt } from './encode-art.mjs';
import { createRequire } from 'node:module';
const sharp = createRequire(createRequire(import.meta.url).resolve('next/package.json'))('sharp');
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
const gradient = (id, ...colors) =>
  `<linearGradient id="${id}" x2="0" y2="1">${colors.map((c, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
async function paint(name, width, height, art) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
 <defs>${gradient('window', '#152c56', '#235990', '#99c5d2')}${gradient('concrete', '#554669', '#c78c78', '#ffcb94')}${gradient('wall', '#ffebba', '#edb680', '#9c6674')}${gradient('steel', '#fff9cd', '#f3f1e7', '#b6bed5')}${gradient('road', '#8b7990', '#b49995')}</defs>
 ${art}</svg>`;
  const quality = { bridge: 54, train: 77, sign: 75 }[name];
  const path = (process.env.ART_DIR || 'public/brand') + '/landing/layers/' + name + '-v2.avif';
  await encodeArt(sharp(Buffer.from(svg)), path, quality, 12_000);
}
const car = (x, y, color) => `<g transform="translate(${x} ${y})">
 <ellipse cx="47" cy="33" rx="55" ry="5" fill="#463c59" opacity=".62"/>
 <path d="M0 29V17L16 14L31 1H66L80 15L96 20V30Z" fill="${color}" stroke="#564361" stroke-width="2"/>
 <path d="M23 15L33 4H47V15ZM51 4H64L75 15H51Z" fill="url(#window)"/>
 <path d="M2 18H89" stroke="#ffedc1" stroke-width="3"/>
 ${[18, 75].map(x => `<circle cx="${x}" cy="29" r="9" fill="#32304d"/><circle cx="${x}" cy="29" r="4" fill="#ccc3ba"/>`).join('')}</g>`;
await paint(
  'bridge',
  1536,
  280,
  `
${repeat(
  8,
  i => `<g transform="translate(${i * 210 + 24} 0)">
 <path d="M-49 116H49V141L26 161V231H-26V161L-49 141Z" fill="url(#concrete)"/>
 <path d="M-49 140L-25 161V230H-10V151Z" fill="#ffdaa0"/>
 <path d="M26 161L49 141H18L5 153V230H26Z" fill="#42466b"/>
 <path d="M-29 208H26V231H-29Z" fill="#345174" opacity=".8"/>
 <path d="M-44 230H37M-24 239H52M-28 247H14M-42 258H24" stroke="#155e7e" stroke-width="7" opacity=".65"/>
 <path d="M-55 230H-18M-25 236H3M-28 252H-12" stroke="#ffdfab" stroke-width="4"/>
 </g>`,
)}
 <path d="M0 0H1536V129H0Z" fill="#37395f"/>
 <path d="M0 8H1536V23H0Z" fill="#ffdeb1"/>
 <path d="M0 23H1536V91H0Z" fill="url(#road)"/>
 <path d="M0 52H1536" stroke="#ffefc8" stroke-dasharray="49 32" stroke-width="5"/>
 ${car(133, 12, '#f58055')}${car(324, 39, '#ffefd9')}${car(567, 9, '#3d89ad')}${car(741, 39, '#f7bd43')}${car(1005, 18, '#ffedbb')}${car(1190, 40, '#da6548')}
 <path d="M0 86H1536V113H0Z" fill="url(#wall)"/>
 <path d="M0 84H1536M0 4H1536" stroke="#fff2c9" stroke-width="5"/>
 ${repeat(38, i => `<path d="M${i * 42} 86v27" stroke="#83586a" stroke-width="2"/>`)}
 <path d="M0 116H1536" stroke="#ac6e68" stroke-width="5"/>`,
);

// Three coaches and a rounded cab. Keep wheel bottoms exactly on the rail.
await paint(
  'train',
  1740,
  133,
  `<path d="M12 66H1700" stroke="#29314e" stroke-width="79"/>
${repeat(
  4,
  i => `<g transform="translate(${i * 420} 0)">
 <path d="M7 11Q9 2 27 2H399Q413 2 413 16V112H7Z" fill="url(#steel)" stroke="#414970" stroke-width="3"/>
 <path d="M8 18H413M8 102H413" stroke="#175992" stroke-width="18"/>
 <path d="M8 83H413" stroke="#ffc637" stroke-width="17"/>
 <path d="M8 8H413" stroke="#ffeda7" stroke-width="4"/>
 ${repeat(6, j => `<rect x="${74 + j * 48}" y="33" width="42" height="35" rx="6" fill="url(#window)"/><path d="M${80 + j * 48} 62l19-25" stroke="#c7dfed" opacity=".38" stroke-width="7"/>`)}
 ${[18, 366].map(x => `<g transform="translate(${x} 0)"><rect y="25" width="36" height="82" rx="3" stroke="#474664" stroke-width="2" fill="url(#steel)"/><rect x="5" y="33" width="26" height="36" rx="4" fill="url(#window)"/><path d="M18 25v82" stroke="#464667" stroke-width="2"/></g>`).join('')}
 ${[38, 79, 343, 384].map(x => `<circle cx="${x}" cy="119" r="14" fill="#242443"/><circle cx="${x}" cy="119" r="7" fill="#867d8b"/>`).join('')}
 </g>`,
)}
 <path d="M1670 3Q1718 0 1737 88L1732 116H1669Z" fill="#115490"/>
 <path d="M1682 5Q1722 18 1736 85L1724 94H1670V74H1715Z" fill="#ffbe23"/>
 <path d="M1693 20Q1713 23 1729 64H1710Z" fill="url(#window)"/>
 <path d="M1703 84l20-2" stroke="#fff5bd" stroke-width="7"/>`,
);
// Enamel wayfinding at the waterfront. Only place names, no operator marks.
await paint(
  'sign',
  574,
  99,
  `
 <rect x="4" y="4" width="566" height="89" rx="16" fill="#153b66" stroke="#edac59" stroke-width="7"/>
 <rect x="12" y="12" width="550" height="73" rx="10" stroke="#ffedb0" stroke-width="3" fill="none"/>
 <text x="287" y="63" text-anchor="middle" font-family="DejaVu Sans,sans-serif" font-weight="bold" font-size="38" fill="#fffada">Woodlands ↔ JB Sentral</text>`,
);
