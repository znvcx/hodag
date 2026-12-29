// L'ASCII art du terminal. Les dessins à la main prennent un dégradé de haut en bas ; ceux « en relief » sont ombrés caractère par caractère.
import { mix } from './color.js';

/** `tones` : les couleurs de la palette traversées de haut en bas. */
const art = (name, tones, text) => ({ name, group: 'texte', tones: tones.split(' '), art: text.replace(/^\n/, '').trimEnd().split('\n') });
/** `at(x, y, p)` rend [densité de 0 à 1, couleur], ou null. y va de -1 à 1, x un peu plus loin. */
const relief = (name, at) => ({ name, group: 'relief', shade: at });

const R = String.raw;
const clamp = (v) => Math.min(1, Math.max(0, v));
const ramp = (colors, t) => { const v = clamp(t) * (colors.length - 1); const i = Math.min(colors.length - 2, Math.floor(v)); return mix(colors[i], colors[i + 1], v - i); };
const dot = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
const LIGHT = [-0.5, -0.6, 0.62];
const lit = (x, y, z) => { const n = Math.hypot(x, y, z) || 1; return clamp((x * LIGHT[0] + y * LIGHT[1] + z * LIGHT[2]) / n); };
const speck = (x, y, p) => (dot(Math.round(x * 40), Math.round(y * 20)) < 0.035 ? [0.12, p.dim] : null);

export const ASCII = {
  rocket: art('Fusée', 'red yellow main blue', R`
        /\
       /  \
      /    \
     |  ()  |
     |      |
     |  ()  |
    /|      |\
   / |      | \
  /__|______|__\
      /_||_\
       )  (
      ( )( )
       (  )
        ()`),
  ghost: art('Fantôme', 'fg second magenta', R`
      .-"""""-.
    .'         '.
   /   _     _   \
  |   (o)   (o)   |
  |       .       |
  |      (_)      |
  |               |
  |               |
  |  .-.  .-.  .  |
   \/   \/   \/ \/`),
  coffee: art('Café', 'dim yellow main', R`
       (   )  (
        ) (    )
       (   )  (
     .------------.
     |~~~~~~~~~~~~|__
     |            |  \
     |            |   |
     |            |__/
      \          /
       '--------'
    ================`),
  pine: art('Sapin', 'yellow green green cyan', R`
          *
         /o\
        /  .\
       /_.___\
        / o \
       /  .  \
      /_o___._\
       /  .  \
      / o   . \
     /____o____\
         | |
   ~~~~~~~~~~~~~~~`),
  sailboat: art('Voilier', 'red main cyan blue', R`
            |\
           /| \
          / |  \
         /  |   \
        /   |    \
       /    |     \
      /_____|______\
    ________|__________
    \   o    o    o   /
  ~~~\_______________/~~
    ~~~  ~~~~~  ~~~  ~~~
  ~~~  ~~~~  ~~~~~  ~~~`),
  owl: art('Hibou', 'yellow main dim', R`
       /\_____/\
      /  _   _  \
     |  (O) (O)  |
     |     V     |
     /  \_____/  \
    |  / v v v \  |
    | |  v v v  | |
     \ \ v v v / /
      \_\_____/_/
         " "
   ====="="========`),
  robot: art('Robot', 'cyan main second', R`
           o
           |
      .----'----.
      | [#] [#] |
      |    _    |
      |  |===|  |
      '----.----'
     .-----'-----.
   /|  o  ::: --  |\
  | |  o  ::: --  | |
  | |_____________| |
   O   |  | |  |   O
       |__| |__|`),
  castle: art('Château', 'red magenta second dim', R`
      |>           |>
      |            |
    _   _        _   _
   | |_| |      | |_| |
   |     | _  _ |     |
   |  _  || || ||  _  |
   | | | ||____|| | | |
   |     |  __  |     |
   |     | /  \ |     |
   |_____||____||_____|
  """"""""""""""""""""""`),
  skull: art('Crâne', 'fg fg dim', R`
       .-------.
     .'         '.
    /             \
   |   __     __   |
   |  /##\   /##\  |
   |  \##/   \##/  |
    \      ^      /
     '-.  '-'  .-'
       | |||||  |
       | |||||  |
        '-----'`),
  torii: art('Torii', 'red red yellow', R`
   .__________________.
    \================/
       ||   ||   ||
    ================
       ||        ||
       ||        ||
       ||        ||
       ||        ||
       ||        ||
      _||_      _||_
   ~~~~~~~~~~~~~~~~~~~~`),
  gamepad: art('Manette', 'magenta main blue', R`
       ___         ___
     .'___'-------'___'.
    /    _           Y  \
   |   _| |_       X   B |
   |  |_   _|  = =   A   |
   |    |_|   _     _    |
   |        ( o ) ( o )  |
   |    .-----------.    |
    \  /             \  /
     '-               -'`),
  cassette: art('Cassette', 'yellow red magenta', R`
   .---------------------.
   | .-----------------. |
   | |  MIX  ~~~~~~  A | |
   | |  ~~~~~~~~~~~~~  | |
   | |-----------------| |
   | |  .-.  ===  .-.  | |
   | | ( * )=====( * ) | |
   | |  '-'  ===  '-'  | |
   | '-----------------' |
   |   /  o   o   o  \   |
   '--'---------------'--'`),
  whale: art('Baleine', 'cyan blue second', R`
         . : .
          \|/
        .--'-------.
      .'            '.    __
     /   o            \  /  |
    |                  \/  /
    |  \___             __/
     \      ~~~        /
      '.___________.-'
   ~~~~~~~  ~~~~~  ~~~~~~~
     ~~~~  ~~~~~~~  ~~~~`),
  fish: art('Poisson', 'yellow main red', R`
                    o
         ___       o
    .---'   '---.    o
   /  )  )  )    \
\ /  )  )  )  (o)  \
 X   )  )  )      =<
/ \  )  )  )       /
   \  )  )  )    _/
    '---.___.---'

  ~~~~~  ~~~~~~~  ~~~~`),
  butterfly: art('Papillon', 'magenta second cyan', R`
          \     /
    .--.   \   /   .--.
   / .. \   \ /   / .. \
  | (::) \  (o)  / (::) |
  |  ''   \  |  /   ''  |
   \   .---\ | /---.   /
    '-(     )|(     )-'
       \ o / | \ o /
        \_/  |  \_/
             '`),
  crown: art('Couronne', 'yellow yellow red', R`
            o
     o     /^\     o
    / \   /   \   / \
   |   \ /     \ /   |
   |    V   A   V    |
   |       <*>       |
   |        V        |
   |_________________|
   |  *   *   *   *  |
   '================='`),
  diamond: art('Diamant', 'fg cyan blue second', R`
       ______________
      /\    /\    /\
     /  \  /  \  /  \
    /____\/____\/____\
    \    /\    /\    /
     \  /  \  /  \  /
      \/    \/    \/
       \    /\    /
        \  /  \  /
         \/    \/
          \    /
           \  /
            \/`),
  computer: art('Ordinateur', 'green main dim', R`
    .-------------------.
    | .---------------. |
    | | $ hello world | |
    | | > _           | |
    | |               | |
    | |               | |
    | '---------------' |
    '---------.---------'
         _____|_____
     .-----------------.
    /  : : : : : : : :  \
   /   : : [_____] : :   \
   '---------------------'`),
  cactus: art('Cactus', 'yellow green green main', R`
           .-.
          | * |
     .-.  |   |
    |   | |   |  .-.
    |   | |   | |   |
    |   '-'   | |   |
     \        '-'   |
      '---.        /
          |   .---'
          |   |
          |   |
   ~~~~~~~'---'~~~~~~~~`),
  mushroom: art('Champignon', 'red red fg green', R`
         .-------.
      .-'  ( )    '-.
    .'          ( )  '.
   /  ( )    _         \
  |        ( _ )    ( ) |
   '-------------------'
         |       |
         |  o o  |
         |   -   |
          \_____/
   ,,;,,,,;,,,,,,;,,,;,,`),
  rabbit: art('Lapin', 'fg magenta main', R`
       /\      /\
      /  \    /  \
      | | |  | | |
      | | |  | | |
       \ \|  |/ /
      .-'      '-.
     /   o    o   \
    |  =    Y    = |
     \    '-^-'   /
      '-.______.-'
      (  )    (  )`),
  bear: art('Ours', 'yellow main dim', R`
     .--.       .--.
    ( () )-----( () )
     '-/         \-'
      |  o     o  |
      |   .---.   |
       \ (  O  ) /
        \ '-^-' /
      .-''-----''-.
     /  /       \  \
    |  |         |  |
     \__\_______/__/
      (___)   (___)`),
  dog: art('Chien', 'main yellow red', R`
       .---------.
     _/           \_
    / |  o     o  | \
   |  |     _     |  |
   |  |    (@)    |  |
    \_|   '-^-'   |_/
       \    U    /
        '-------'
       /  =[$]=  \
      |           |
      '-.__) (__.-'`),
  duck: art('Canard', 'yellow yellow red blue', R`
          .---.
         /  o  \___
         |      ___>
          \    /
    __     |   |
    \ '----'   '-.
     \   \___     \
      '.  \__/    /
        '-.____.-'
   ~~~~~~~~~~~~~~~~~~~
     ~~~~  ~~~~~  ~~~`),
  turtle: art('Tortue', 'green cyan main', R`
          _________
       .-'\__/ \__/'-.
     .'\__/  \_/  \__/'.   __
    /__/  \__/ \__/  \__\ / o\
   |   \__/  \_/  \__/   |   _|
    '-------------------'  .-'
      |__|         |__|---'`),
  snail: art('Escargot', 'second magenta main', R`
        .-----.         o   o
      .'  .-.  '.        \ /
     /  .'   '.  \      .-'-.
    |  |  (@)  |  |    / o   |
    |  |   |   |  |    |    /
     \  '-'   /  /     /   |
      '.____.'  /_____/    |
    .-----------          /
    '--------------------'`),
  spider: art('Araignée', 'dim main red', R`
             |
             |
             |
     __      |      __
    /  \   .-'-.   /  \
   /  __\_/ o o \_/__  \
     /  _|  www  |_  \
    /  / |       | \  \
      /  /\_____/\  \
     /  /         \  \
   `),
  crescent: art('Croissant de lune', 'yellow yellow second', R`
         _.---._      *
      .-'  .--''
    .'   .'         .
   /    /
  |    |      *        *
  |    |
  |    |          .
   \    \
    '.   '.      *    .
      '-.  '--..
         '-----'   *`),
  music: art('Musique', 'magenta main cyan', R`
          ____________
         |============|
         |            |
         |            |
         |            |
         |            |
      .--|         .--|
     /###|        /###|
     \##/         \##/

   ---o-----o---o------o--`),
  sword: art('Épée', 'fg fg yellow red', R`
            /\
           /  \
           | .|
           | .|
           | .|
           | .|
           | .|
           | .|
      o====[<>]====o
            ##
            ##
            ##
            ()`),
  potion: art('Potion', 'dim cyan green second', R`
          .===.
          |   |
          |   |
         .'   '.
       .'       '.
      /           \
     /~~~~~~~~~~~~~\
    |   o    .   o  |
    |     O     .   |
     \  .    o     /
      '-----------'`),
  hourglass: art('Sablier', 'main yellow red', R`
     =================
      |             |
      |:::::::::::::|
       \:::::::::::/
        '.:::::::.'
          '.:::.'
            |:|
          .' : '.
        .'   :   '.
       /    .:.    \
      |  .:::::::.  |
      |:::::::::::::|
     =================`),
  prompt: art('Invite', 'green main second', R`
   .------------------------.
   | o o o                  |
   |------------------------|
   |  ##                    |
   |    ##                  |
   |      ##                |
   |    ##                  |
   |  ##      ########      |
   |                        |
   '------------------------'`),
  hodag: art('Hodag', 'main second magenta', R`
  #   # ##### ####  ##### #####
  #   # #   # #   # #   # #
  ##### #   # #   # ##### #  ##
  #   # #   # #   # #   # #   #
  #   # ##### ####  #   # #####

        ^  ^  ^  ^  ^  ^
     .-'----------------'-.
   \/  o                   '--._
   /\  vvvv    __      __    __/
     '--------'  '----'  '--'`),

  sphere: relief('Sphère', (x, y, p) => {
    const r = x * x + y * y;
    if (r > 0.8) return speck(x, y, p);
    const l = lit(x, y, Math.sqrt(0.8 - r));
    return [0.08 + l * 0.92, ramp([p.blue, p.main, p.fg], l)];
  }),
  torus: relief('Anneau', (x, y, p) => {
    // Le rayon avance jusqu'au tore incliné.
    const d = (a, b, c) => { const v = b * 0.62 - c * 0.78; const w = b * 0.78 + c * 0.62; return [Math.hypot(Math.hypot(a, v) - 0.66, w) - 0.29, v, w]; };
    for (let z = -1.2, i = 0; i < 40; i++) {
      const [s, v, w] = d(x, y, z);
      if (s < 0.01) {
        const e = 0.01; const n = [d(x + e, y, z)[0] - s, d(x, y + e, z)[0] - s, d(x, y, z + e)[0] - s];
        const l = lit(n[0], n[1], -n[2]);
        return [0.1 + l * 0.9, ramp([p.magenta, p.red, p.yellow], l * 0.8 + (Math.atan2(v, x) + w) * 0.05)];
      }
      z += s;
      if (z > 1.4) break;
    }
    return null;
  }),
  cube: relief('Cube', (x, y, p) => {
    // Trois losanges : le dessus, la gauche, la droite.
    const [a, b] = [0.82, 0.46];
    const top = Math.abs(x) / a + Math.abs(y + 0.46) / b;
    if (top <= 1) return [0.3 + (top > 0.86 ? 0.5 : 0), p.yellow];
    if (Math.abs(x) > a) return null;
    const edge = -0.46 + b * (1 - Math.abs(x) / a);
    if (y < edge || y > edge + 0.9) return null;
    const rim = Math.abs(x) > a - 0.07 || Math.abs(x) < 0.05 || y > edge + 0.82;
    return x < 0 ? [rim ? 0.85 : 0.6, p.red] : [rim ? 1 : 0.85, p.magenta];
  }),
  helix: relief('ADN', (x, y, p) => {
    const a = y * 4.4;
    const [u, v] = [Math.sin(a) * 0.62, -Math.sin(a) * 0.62];
    const front = Math.cos(a) > 0;
    const [du, dv] = [Math.abs(x - u), Math.abs(x - v)];
    if (du < 0.11 && (front || dv >= 0.11)) return [front ? 0.95 : 0.5, p.main];
    if (dv < 0.11) return [front ? 0.5 : 0.95, p.magenta];
    const row = Math.round((y + 1) * 8);
    return row % 2 === 0 && x > Math.min(u, v) && x < Math.max(u, v) ? [0.3, x < 0 ? p.cyan : p.yellow] : null;
  }),
  heart: relief('Cœur', (x, y, p) => {
    const [a, b] = [x * 1.18, -y * 1.15 + 0.12];
    const f = (a * a + b * b - 0.62) ** 3 - a * a * b ** 3 * 1.35;
    if (f > 0) return null;
    const l = clamp(0.95 - Math.hypot(x + 0.32, y + 0.38) * 0.72);
    return [0.25 + l * 0.75, ramp([p.magenta, p.red, mix(p.red, p.fg, 0.55)], l)];
  }),
  spiral: relief('Spirale', (x, y, p) => {
    const r = Math.hypot(x, y);
    if (r > 0.98) return null;
    const v = Math.cos(Math.atan2(y, x) * 2 - r * 11) * 0.5 + 0.5;
    return v > 0.4 ? [(v - 0.25) * 1.3 * (1 - r * 0.45), ramp([p.yellow, p.red, p.magenta, p.blue], r)] : null;
  }),
  tunnel: relief('Tunnel', (x, y, p) => {
    const r = Math.max(Math.abs(x) / 1.05, Math.abs(y));
    const ring = Math.abs(((1 / (r + 0.06)) * 1.5) % 1 - 0.5) * 2;
    return r < 0.1 ? null : [clamp(r * (0.25 + ring * 0.85)), ramp([p.magenta, p.blue, p.cyan], r)];
  }),
  flame: relief('Flamme', (x, y, p) => {
    const up = (1 - y) / 2;
    const bend = Math.sin(up * 6) * 0.1 * up;
    const w = 0.62 * Math.sqrt(clamp(up * 5)) * (1 - up) ** 0.75;
    const d = Math.abs(x - bend) / (w || 0.01);
    if (d > 1) return dot(Math.round(x * 16), Math.round(y * 8)) < 0.05 && up > 0.4 ? [0.15, p.red] : null;
    const heat = clamp((1 - d) * 0.9 + (1 - up) * 0.35);
    return [0.2 + heat * 0.8, ramp([p.red, mix(p.red, p.yellow, 0.5), p.yellow, p.fg], heat)];
  }),
  swell: relief('Houle', (x, y, p) => {
    for (let i = 5; i >= 0; i--) {
      const top = -0.62 + i * 0.29 + Math.sin(x * (3.4 - i * 0.25) + i * 1.9) * 0.13;
      if (y > top) return [clamp(0.95 - (y - top) * 2.6), ramp([p.second, p.blue, p.cyan], i / 5)];
    }
    return speck(x, y, p);
  }),
  peaks: relief('Sommets', (x, y, p) => {
    for (const [cx, top, k, ink] of [[0.5, -0.1, 0.95, p.green], [-0.62, -0.3, 1, p.blue], [0.12, -0.86, 1.25, p.second]]) {
      const edge = top + Math.abs(x - cx) * k + (dot(Math.round(x * 16), 3) - 0.5) * 0.08;
      if (y > edge) return y - top < 0.34 ? [0.95, p.fg] : [x < cx ? 0.72 : 0.38, ink];
    }
    return Math.hypot(x + 0.62, y + 0.68) < 0.17 ? [0.9, p.yellow] : speck(x, y, p);
  }),
  eclipse: relief('Éclipse', (x, y, p) => {
    const r = Math.hypot(x, y);
    if (r < 0.52) return null;
    const ray = 0.75 + 0.25 * Math.cos(Math.atan2(y, x) * 10);
    const v = Math.exp(-(r - 0.52) * 4.2 / ray);
    return v > 0.1 ? [v, ramp([p.red, p.yellow, p.fg], v)] : null;
  }),
  saturn: relief('Saturne', (x, y, p) => {
    const [u, v] = [x * 0.94 + y * 0.34, (y * 0.94 - x * 0.34) * 3.4];
    const ring = Math.hypot(u, v);
    const r = Math.hypot(x, y);
    if (ring > 0.74 && ring < 1.06 && (v > 0 || r > 0.52)) return [ring > 0.87 && ring < 0.92 ? 0.15 : 0.55, p.yellow];
    if (r > 0.52) return speck(x, y, p);
    const l = lit(x, y, Math.sqrt(0.2704 - r * r));
    return [0.12 + l * 0.88, ramp([p.second, p.magenta, p.fg], l * 0.85 + Math.sin(v * 5) * 0.08)];
  }),
  knot: relief('Interférences', (x, y, p) => {
    const v = Math.cos(Math.hypot(x + 0.5, y) * 13) + Math.cos(Math.hypot(x - 0.5, y) * 13);
    return v > 0.1 ? [clamp(v / 2), ramp([p.cyan, p.main, p.magenta], (x + 1) / 2)] : null;
  }),
};

const DENSITY = ' .:-=+*#%@';
const SIZE = { w: 34, h: 16 };

/** Un dessin en caractères : { w, h, lines, tint }, où `tint[y][x]` est la couleur de chaque caractère. */
export function drawAscii(l, p) {
  if (l.art) {
    const tones = (l.tones || ['main']).map((k) => p[k]);
    const w = Math.max(...l.art.map((s) => s.length));
    return { w, h: l.art.length, lines: l.art, tint: l.art.map((s, y) => Array(s.length).fill(tones.length > 1 ? ramp(tones, y / (l.art.length - 1)) : tones[0])) };
  }
  const { w, h } = SIZE;
  const cells = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_x, x) => l.shade((((x + 0.5) / w) * 2 - 1) * (w / h / 2), ((y + 0.5) / h) * 2 - 1, p)));
  return { w, h, lines: cells.map((row) => row.map((c) => (c ? DENSITY[Math.max(1, Math.min(9, Math.round(c[0] * 9)))] : ' ')).join('')), tint: cells.map((row) => row.map((c) => c?.[1] || p.main)) };
}

/** Une ligne découpée en morceaux d'une seule couleur : [texte, couleur]. */
export function runs(line, tint) {
  const out = [];
  [...line].forEach((ch, i) => {
    const last = out.at(-1);
    if (last && (ch === ' ' || last[1] === tint[i])) last[0] += ch; else out.push([ch, tint[i]]);
  });
  return out;
}
