// Les dessins affichés à l'ouverture du terminal. Trois sortes : des caractères, des pixels posés à la main, des scènes calculées.
// Tous prennent les couleurs de la palette. Deux pixels tiennent dans un caractère : « ▀ » a une couleur de texte et une de fond.
import { ASCII, drawAscii } from './ascii.js';
import { isLight, mix } from './color.js';

/** Chaque lettre est une couleur de la palette ; en majuscule, la même en plus sombre. */
function inks(p) {
  const light = isLight(p.bg);
  const base = {
    m: p.main, s: p.second, r: p.red, y: p.yellow, g: p.green, c: p.cyan, b: p.blue, p: p.magenta, d: p.dim,
    o: mix(p.red, p.yellow, 0.5), n: mix(mix(p.red, p.yellow, 0.55), '#3a2a20', 0.45), w: light ? '#ffffff' : mix(p.fg, '#ffffff', 0.35), k: light ? p.fg : mix(p.bg, '#000000', 0.35),
  };
  const dark = Object.entries(base).map(([k, v]) => [k.toUpperCase(), mix(v, light ? '#30303a' : p.bg, k === 'w' ? 0.28 : 0.38)]);
  return { ...base, ...Object.fromEntries(dark) };
}

const art = (name, text) => ({ name, group: 'texte', art: text.replace(/^\n|\n$/g, '').split('\n') });
const grid = (text) => text.trim().split(/\s+/);
/** Dessin posé pixel par pixel. */
const pixels = (name, text) => ({ name, group: 'pixels', rows: grid(text) });
/** Seule la moitié gauche est écrite : l'autre est son reflet. */
const twin = (name, text) => ({ name, group: 'pixels', rows: grid(text).map((r) => r + [...r].reverse().join('')) });
/** Scène calculée : `at(x, y, p)` rend la couleur d'un point, ou null. y va de -1 à 1, x un peu plus loin : la scène est large. */
const scene = (name, at) => ({ name, group: 'scenes', at });

const SIZE = { w: 28, h: 22 };
const dot = (x, y, k = 0) => { const v = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
const clamp = (v) => Math.min(1, Math.max(0, v));
const ramp = (colors, t) => { const v = clamp(t) * (colors.length - 1); const i = Math.min(colors.length - 2, Math.floor(v)); return mix(colors[i], colors[i + 1], v - i); };
const star = (x, y, p, k, much = 0.03) => (dot(Math.round(x * 50), Math.round(y * 50), k) < much ? mix(p.bg, p.fg, 0.35 + dot(x, y, k + 1) * 0.55) : null);
const moonlight = (p) => (isLight(p.bg) ? mix(p.yellow, '#ffffff', 0.72) : mix(p.yellow, p.fg, 0.55));
const shade = (p) => (isLight(p.bg) ? p.dim : p.bg);
const night = (p) => mix(p.bg, '#000000', isLight(p.bg) ? 0.12 : 0.3);

export const LOGOS = {
  bowl: art('Bol de riz', `
     (  (   (  (     
      )  )   )  )    
    .-~~-.-~~~-.-.   
  .(  ~  . ~ .  ~ ).  
 [=================] 
  \\               /  
   \\             /   
    '-._______.-'    
      [_______]      `),
  monster: art('Monstre', `
    /\\         /\\    
   /  \\_______/  \\   
  |   _       _   |  
  |  (O)     (O)  |  
  |       ^       |  
  |  \\/\\/\\/\\/\\/\\  |  
  |  /\\/\\/\\/\\/\\/  |  
   \\_____________/   
     ||       ||     `),
  cat: art('Chat', `
                     
      /\\_____/\\      
     /  o   o  \\     
    ( ==  ^  == )    
     )         (     
    (           )    
   ( (  )   (  ) )   
  (__(__)___(__)__)  `),
  windows: art('Fenêtres', `
  ########  ######## 
  ########  ######## 
  ########  ######## 
  ########  ######## 
                     
  ########  ######## 
  ########  ######## 
  ########  ######## 
  ########  ######## `),
  sunset: scene('Soleil synthwave', (x, y, p) => {
    if (y > 0.42) {
      const depth = (y - 0.42) / 0.58;
      const line = Math.abs(((x / (0.25 + depth)) * 3.2) % 1);
      return line < 0.2 || line > 0.86 || Math.abs((Math.sqrt(depth) * 4) % 1) < 0.26 ? mix(night(p), p.cyan, 0.4 + depth * 0.5) : mix(night(p), p.magenta, 0.22);
    }
    const r = Math.hypot(x, (y - 0.08) * 0.9);
    if (r < 0.62 && !(y > -0.05 && Math.floor((y + 0.05) * 11) % 2 === 1)) return ramp([p.yellow, p.red, p.magenta], (y + 0.55) / 0.95);
    return star(x, y, p, 3) || ramp([night(p), mix(p.bg, p.magenta, 0.45)], (y + 1) / 1.4);
  }),
  planet: scene('Planète', (x, y, p) => {
    const u = x * Math.cos(0.4) + y * Math.sin(0.4);
    const v = -x * Math.sin(0.4) + y * Math.cos(0.4);
    const ring = Math.hypot(u, v * 3.6);
    const r = Math.hypot(x, y);
    const onRing = ring > 0.74 && ring < 1.02 && !(ring > 0.86 && ring < 0.9);
    if (onRing && (v > 0 || r > 0.56)) return ramp([p.yellow, p.main, mix(p.main, p.bg, 0.4)], (ring - 0.74) / 0.28);
    if (r < 0.56) return mix(ramp([p.second, p.blue, p.second, p.magenta], (v + 0.56) / 1.12 + Math.sin(u * 7) * 0.05), night(p), clamp((x + y) * 0.75 + 0.15));
    return star(x, y, p, 9, 0.04);
  }),
  mountains: scene('Montagnes', (x, y, p) => {
    const ridge = (k, base, amp) => base - amp * (1 - Math.abs((((x + k) * 1.15) % 1 + 1) % 1 - 0.5) * 2) + (dot(Math.round(x * 14), 1, k) - 0.5) * 0.08;
    const near = ridge(0.35, 0.95, 0.65); const mid = ridge(0.95, 0.62, 0.75);
    if (y > near) return mix(p.green, night(p), 0.55 + (y - near) * 0.35);
    if (y > mid) return y - mid < 0.2 && mid < 0.2 ? mix(p.fg, p.blue, 0.25) : mix(p.blue, p.bg, 0.45 + (y - mid) * 0.25);
    if (Math.hypot(x - 0.45, y + 0.6) < 0.2) return moonlight(p);
    return star(x, y, p, 5) || ramp([night(p), mix(p.bg, p.second, 0.35), mix(p.bg, p.red, 0.5)], (y + 1) / 1.4);
  }),
  moon: scene('Pleine lune', (x, y, p) => {
    const r = Math.hypot(x, y);
    if (r > 0.8) return star(x, y, p, 2, 0.05) || (r < 0.95 ? mix(p.bg, p.yellow, 0.14) : null);
    const hole = [[-0.3, -0.25, 0.2], [0.25, 0.1, 0.25], [-0.2, 0.4, 0.15], [0.35, -0.45, 0.12], [-0.55, 0.12, 0.11], [0.12, 0.6, 0.1]].some(([a, b, c]) => Math.hypot(x - a, y - b) < c);
    return mix(moonlight(p), shade(p), clamp((hole ? 0.28 : 0.03) + Math.max(0, x * 0.35 + y * 0.35)));
  }),
  galaxy: scene('Galaxie', (x, y, p) => {
    const u = x * 0.95 + y * 0.3; const v = (y * 0.95 - x * 0.3) * 1.7;
    const r = Math.hypot(u, v);
    const arm = Math.cos(2 * Math.atan2(v, u) - r * 7.5) * 0.5 + 0.5;
    const glow = clamp(Math.exp(-r * r * 9) * 1.2 + arm * arm * clamp(1.05 - r) * 0.95);
    if (glow > 0.16) return mix(p.bg, ramp([p.fg, p.yellow, p.magenta, p.blue, p.blue], r * 1.05), clamp(glow * 1.25 + dot(x, y, 4) * 0.12));
    return star(x, y, p, 7, 0.05);
  }),
  blackhole: scene('Trou noir', (x, y, p) => {
    const r = Math.hypot(x, y); const disc = Math.hypot(x, (y - 0.04) * 5.2);
    if (disc < 1 && disc > 0.38 && (y > 0 || r > 0.4)) return ramp([p.fg, p.yellow, p.red, mix(p.red, p.bg, 0.6)], (disc - 0.38) / 0.62);
    if (r < 0.4) return mix(p.bg, '#000000', 0.8);
    if (r < 0.62) return ramp([mix(p.yellow, p.fg, 0.4), p.red, mix(p.red, p.bg, 0.75)], (r - 0.4) / 0.22);
    return star(x, y, p, 8, 0.05);
  }),
  donut: scene('Donut', (x, y, p) => {
    const r = Math.hypot(x, y * 1.12); const a = Math.atan2(y, x);
    if (r > 0.88 || r < 0.27) return null;
    if (r > 0.77 + Math.sin(a * 7) * 0.05 || r < 0.33) return mix(mix(p.yellow, p.red, 0.35), p.bg, 0.25);
    const sprinkle = dot(Math.round(x * 13), Math.round(y * 10), 6);
    if (sprinkle < 0.17) return [p.yellow, p.cyan, p.green, p.blue, p.fg][Math.floor(sprinkle * 29)];
    return mix(p.magenta, r < 0.6 && y < 0 ? p.fg : p.bg, r < 0.6 && y < 0 ? 0.22 : clamp(y * 0.3 + 0.05));
  }),
  ocean: scene('Lune sur la mer', (x, y, p) => {
    const glow = moonlight(p);
    if (y > 0.18) {
      const path = 0.1 + (y - 0.18) * 0.5;
      const sea = ramp([mix(p.blue, p.bg, 0.35), mix(p.blue, night(p), 0.75)], (y - 0.18) / 0.8);
      return Math.abs(x + (dot(Math.round(y * 11), 2) - 0.5) * 0.25) < path && dot(Math.round(x * 11), Math.round(y * 11), 3) < 0.72 ? mix(glow, sea, 0.15 + (y - 0.18) * 0.5) : dot(Math.round(x * 8), Math.round(y * 11), 5) < 0.12 ? mix(sea, p.cyan, 0.45) : sea;
    }
    if (Math.hypot(x, y + 0.28) < 0.4) return mix(glow, shade(p), clamp(x * 0.35 + 0.05));
    return star(x, y, p, 12) || ramp([night(p), mix(p.bg, p.magenta, 0.4)], (y + 1) / 1.2);
  }),
  aurora: scene('Aurore', (x, y, p) => {
    const ground = 0.62 + Math.sin(x * 5) * 0.06 - dot(Math.round(x * 14), 3) * 0.3;
    if (y > ground) return mix(p.bg, '#000000', 0.5);
    let c = star(x, y, p, 6) || ramp([night(p), mix(p.bg, p.blue, 0.3)], (y + 1) / 1.7);
    [[p.green, -0.05, 0], [p.magenta, -0.35, 2]].forEach(([ink, base, k]) => {
      const low = base + Math.sin(x * 3 + k) * 0.25 + 0.2;
      if (y < low) c = mix(c, ink, clamp(0.85 - (low - y) * 1.1) * (0.65 + 0.35 * Math.sin(x * 17 + k)));
    });
    return c;
  }),
  lava: scene('Lampe à lave', (x, y, p) => {
    const half = 0.24 + 0.3 * clamp(1 - Math.abs(y - 0.15) * 0.9);
    if (y < -0.78 || y > 0.72) return Math.abs(x) < (y > 0 ? 0.2 + (y - 0.6) * 0.7 : 0.24) ? mix(p.dim, p.bg, 0.2) : null;
    if (Math.abs(x) > half) return null;
    const heat = [[0.05, 0.5, 0.26], [-0.14, 0.05, 0.17], [0.13, -0.25, 0.14], [-0.05, -0.6, 0.1]].reduce((s, [a, b, r]) => s + (r * r) / ((x - a) ** 2 + (y - b) ** 2 + 0.002), 0);
    return heat > 1 ? ramp([p.yellow, p.red, p.magenta], (1 - y) / 1.8) : mix(p.bg, p.magenta, 0.3 + (y + 1) * 0.1);
  }),
  'ghost-px': twin('Fantôme', `
    .....mmm ...mmmmm ..mmmmmm .mmmmmmm .mwwwmmm .wwwwwmm .wwkkwmm .wwkkwmm
    .mwwwmmm .mmmmmmm .mmmmmmm .mmmmmmm .MmmmmmM .MMmmMMm .MM.MMM. ..M..M..`),
  invader: twin('Envahisseur', `
    ........ ..g..... ..gg.... ...gg... ...ggggg ..gggggg .ggkkggg .ggkkggg
    gggggggg gggggggg g.gggggg g.gGGGGG g.g..... ...gg... ..gg.... ........`),
  mage: twin('Magicien', `
    .......b ......bb ......by .....bbb ....bbbb ....byyy BBBBBBBB ....ookk
    ....oooo ...wwwoo ...wwwww ..bwwwww ..bbwwww .bbbbwww .bBbbbww .bBbbbbb`),
  'skull-px': twin('Crâne', `
    ....wwww ..wwwwww .wwwwwww .wwwwwww .wwwwwww .wkkkkww .wkrkkww .wkkkkww
    .wwwwwwk ..wwwwwk ...wwwww ...WWWWW ...wkwkw ...wkwkw ...WkWkW ........`),
  kitty: twin('Chaton', `
    .m...... .mm..... .mpm.... .mppmmmm .mmmmmmm mmmmmmmm mmmmmmmm mmgkmmmm
    mmgkmmmm mmmmmmmp mmmmmwwk mpmmwwww .mmmmwww .Mmmmmww ..MMmmmm ....MMMM`),
  fox: twin('Renard', `
    o....... oo...... oko..... okkoo..o okkooooo oooooooo oooooooo ookkoooo
    wokkoooo wwoooooo wwwooooo .wwwwooo ..wwwwoo ...wwwwk ....wwwk ......ww`),
  frog: twin('Grenouille', `
    ..ggg... .gwwwg.. .gwkwg.. .gwkwggg .ggggggg gggggggg gggggggg ggpggggg
    gkgggggg ggkkkkkk .ggggggg ..gyyyyy .ggyyyyy gggyyyyy gGggyyyy GG.GGGGG`),
  panda: twin('Panda', `
    .kk..... kkkk.www kkkwwwww kkwwwwww .wwwwwww .wwkkwww wwkkkkww wwkwkkww
    wwkkkwww wwkkwwwk wpwwwwwk .wwwwwkw .WwwwwwW ..WWwwww ....WWWW ........`),
  penguin: twin('Manchot', `
    .....BBB ....BBBB ...BBBBB ...BwwBB ...wkwwB ...wwwww ...wwwoo ..BBwwwo
    .BBBwwww .BBwwwww BBBwwwww BBBwwwww B.Bwwwww ..BBwwww ...ooow. ..oooo..`),
  octopus: twin('Pieuvre', `
    ....pppp ..pppppp .ppppppp .ppppppp .pwwpppp .pkwpppp .pkwpppp .ppppppp
    .pppppkk .ppppppp pppppppp pPppPppP pP.pP.pp p..p..p. pp.pp.p. .p..p...`),
  'owl-px': twin('Hibou', `
    .n...... .nn..... .nnnnnnn .nnnnnnn .nyyynnn nyyyyynn nyykkyny nyykkyyo
    nyyyyyno .nyyynnn nnnnnnnn nnNwNwNw nnwNwNwN NnNwNwNw .NnnnnnN ...oo...`),
  'robot-px': twin('Robot', `
    .......r .......d ......dd .ddddddd .dDDDDDD .dDccDDD ddDccDDD ddDDDDDD
    .dDDwwww .ddddddd ...ddddd .ddddddd .d.ddyyr .d.ddddd ...dd... ..ddd...`),
  alien: twin('Alien', `
    ....gggg ..gggggg .ggggggg .ggggggg gggggggg gkkggggg gkkkkggg gkwkkkgg
    .kkkkkgg .gkkkggg ..gggggg ..gggggg ...ggggk ....gggg .....ggg ......GG`),
  ufo: twin('Soucoupe', `
    ......cc ....cccc ...ccwcc ...ccccc ..dddddd .ddddddd ddyddydd dddddddd
    .DDDDDDD ...DDDDD .....yyy ....yyyy ....yyyy ...yyyyy ...yyyyy ..yyyyyy`),
  'rocket-px': twin('Fusée', `
    .......r ......rr ......rr .....www .....www .....wbb .....wbc .....wbb
    .....www ....rwww ...rrwww ..rrrwww ..rr.WWW ......oo ......yo .......y`),
  'mushroom-px': twin('Champignon', `
    .....rrr ...rrrww ..rrrwww .rrrrwww .wwrrrww wwwwrrrr wwwwrrrr wwwrrrrr
    rrrrrrrr RRRwwwww ...wkwww ...wkwww ...wwwww ...wwwww ...WWwww ....WWWW`),
  'flame-px': twin('Flamme', `
    .......r ......rr .....rrr .....rro ....rroo ..r.rroo .rr.rooo .rrrrooy
    .rrroooy rrroooyy rrrooyyy rrrooyyw rrrooyww .rrrooyw ..rrrooy ....rrrr`),
  'heart-px': twin('Cœur', `
    ........ ..rrr... .rrrrr.. rrwwrrr. rwwrrrrr rwrrrrrr rrrrrrrr rrrrrrrr
    Rrrrrrrr .rrrrrrr ..rrrrrr ...rrrrr ....rrrr .....rrr ......rr .......r`),
  gem: twin('Diamant', `
    ........ ........ ...ccccc ..ccwwww .ccwwccc cccwcccc CCCCCCCC cCcccccc
    .cCccccc ..cCcccc ...cCccc ....cCcc .....cCc ......cC .......c ........`),
  'potion-px': twin('Potion', `
    .....nnn .....nnn ....dddd .....dww .....d.. .....d.. ....dd.. ...dd..m
    ..dd..mm .ddmmmmm .dmmwmmm .dmwmmmm .dmmmmsm .dmmsmmm ..dmmmmm ...ddddd`),
  'crown-px': twin('Couronne', `
    ........ ........ .......r r......y y.....yy yy..g.yy yyy.yyyy yyyyyyyy
    ywyyyyyy yyyyyyyy yYyyyyYY ybyyrryy yYyyyyYY YYYYYYYY ........ ........`),
  'torii-px': twin('Torii', `
    ........ rr...... rrrrrrrr .RRRRRRR ..rr...R ..rr...r ..rrrrrr ..RRRRRR
    ..rr.... ..rr.... ..rr.... ..rr.... ..rr.... ..rr.... .kkkk... GGGGGGGG`),
  tulip: twin('Tulipe', `
    ........ ...p...p ...pp.pp ...ppppp ...ppPpp ...ppPpp ....pPpp .....ppp
    .......g .......g .g.....g .gg....g ..gg...g ...ggg.g ....gggg ......gg`),
  lotus: twin('Lotus', `
    ........ .......p ......pp ......pw ..p..ppw ..pp.ppw p.ppPppw pppPPpww
    .ppppPpw .pPppPpp ..pPppPp ...ppppp gg..pppp .ggggggg ..GGGGGG ........`),
  ramen: pixels('Ramen', `
    ...........n..n. ..........n..n.. .........n..n... ....ww..n..n....
    ...w..wn..n..... ..gg..wyyyoo.... .gyyywwyyyooog.. .yywyywyyyyyyyy.
    rrrrrrrrrrrrrrrr rwrrwwrrwwrrwwrr rrwwrrwwrrwwrrwr .rrrrrrrrrrrrrr.
    .RrrrrrrrrrrrrR. ..RrrrrrrrrrrR.. ...RRrrrrrrRR... .....RRRRRR.....`),
  'coffee-px': pixels('Café', `
    ....d...d....... .....d...d...... ....d...d....... ................
    ..wwwwwwwwww.... .wnnnnnnnnnnw... .wwnnnnnnnnwwww. .wwwwwwwwwwww.ww
    .wwwwwwwwwwww..w .wwwmwwmwwwww..w .wwmmmmmmwwww.ww .wwwmmmmwwwwwww.
    .wwwwmmwwwwww... ..WwwwwwwwwW.... ...WWWWWWWW..... DDDDDDDDDDDDDD..`),
  'cactus-px': pixels('Cactus', `
    .......pp....... ......pyyp...... ......gggg...... ......gGgg..gg..
    .gg...gggg..gg.. .gG...ggGg..Gg.. .gg...gGgg..gg.. .gGg..gggg.ggg..
    .ggggggGgggGg... ..gGggggGggg.... ......gGgg...... ......ggGg......
    ...oooooooooo... ...OOOOOOOOOO... ....oooooooo.... .....oooooo.....`),
  bonsai: pixels('Bonsaï', `
    .....gggg....... ...gggggggg..... ..ggGgggggGg.... ..GggggGggggg...
    ....GGnGGGg.ggg. .......n..gggggg ..ggg..nn.nGggG. .gggggg.nnn..G..
    .GGgGGnnn....... ......nnN....... .......nnN...... .......nnNn.....
    ..bbbbbbbbbbbb.. ..BbbbbbbbbbbB.. ...BBBBBBBBBB... ....B......B....`),
  'whale-px': pixels('Baleine', `
    ....c..c........ .....cc......... ......c.......b. ......c......bb.
    ...bbbbbb..bb.b. ..bbbbbbbb..bbb. .bbbbbbbbbb..b.. bbbbbbbbbbbbbb..
    bbkbbbbbbbbbbb.. bbbbbbbbbbbbbb.. wwwwwwbbbbbbb... wwwwwwwbBbbb....
    .wwwwwwBBbb..... ...wwwwww....... c..cc...cc..cc.. .cc..ccc..cc..cc`),
  'duck-px': pixels('Canard', `
    .....yyyy....... ....yyyyyy...... ....yykyyy...... ..ooyyyyyy......
    .oooyyyyyy...... ....yyyyyy...... .....yyyy.....y. ...yyyyyyyyyyyy.
    ..yyyyyyyyyyyyy. ..yyyyyYYYyyyyy. ..yyyyyyyYYyyyy. ..Yyyyyyyyyyyy..
    ...YyyyyyyyyyY.. ccc.YYYYYYYY.ccc .cccccccccccccc. ...cc.ccccc.cc..`),
  gameboy: pixels('Console', `
    ...wwwwwwwwww... ...wDDDDDDDDw... ...wDggggggDw... ...wDgGggGgDw...
    ...wDggggggDw... ...wDgGGGGgDw... ...wDDDDDDDDw... ...wwwwwwwwww...
    ...wwkwwwwwww... ...wkkkwwwrww... ...wwkwwwrwww... ...wwwwwwwwww...
    ...wwwkwkwwww... ...wwwwwwwwDw... ...wwwwwwwDwW... ....WWWWWWWW....`),
  floppy: pixels('Disquette', `
    bbbbbbbbbbbbbb.. bbBwwwwwwwBbbbb. bbBwwwwkkwBbbbbb bbBwwwwkkwBbbbbb
    bbBwwwwkkwBbbbbb bbBwwwwwwwBbbbbb bbbbbbbbbbbbbbbb bbbbbbbbbbbbbbbb
    bbwwwwwwwwwwwwbb bbwddddddddddwbb bbwwwwwwwwwwwwbb bbwdddddddwwwwbb
    bbwwwwwwwwwwwwbb bbwddddddddwwwbb bbwwwwwwwwwwwwbb BBWWWWWWWWWWWWBB`),
  'sword-px': pixels('Épée', `
    .............ccc ............ccwc ...........ccwcc ..........ccwcc.
    .........ccwcc.. ........ccwcc... .......ccwcc.... ......ccwcc.....
    .yy..ccwcc...... .yyyccwcc....... ..yyycc......... ...yyy..........
    ..nnyyy......... .nnn.yyy........ yyn...yy........ yy..............`),
  key: pixels('Clé', `
    ................ ................ ................ ...yyyy.........
    ..yyyyyy........ .yyy..yyy....... .yy....yyyyyyyyy .yy....yyyyyyyyy
    .yyy..yyYYYYyYyy ..yyyyyy....yy.y ...YYYY.....yy.y ............yy..
    ................ ................ ................ ................`),
  dragon: pixels('Dragon', `
    ......y..y...... .....gy.gy...... ....gggggg...... ...ggwkgggg.....
    .ggggkkgggggy... gggggggggggg.... gkggggggGggggy.. rrrrggGGGggg...r
    ..wggggG.gggy.rr r..gGG..ggggrrrr rr.....gyygggrr. or....gyyggggr..
    o....ggyygggggg. .....gyyggGgg.gg .....gyyggGggGgg ....ggg.gggGGGg.`),
  sakura: pixels('Cerisier', `
    .....pppp....... ...ppwppppp..... ..ppppppPppppp.. .pppPpwppppwppp.
    .pwpppppppPpppp. ppppppPpwpppppPp PpppwppppppPppp. .PppnpPppnppPP..
    ...PnnPPnnPP.... ..p..nnnn....p.. ......nnN....... ..p...nnN.p.....
    .p....nnN....... .....nnnN..p.... ..ggggnnNggggg.. .GGGGGGGGGGGGGG.`),
  ...ASCII,
};

export const LOGO_GROUPS = { pixels: 'Pixels', scenes: 'Paysages et espace', texte: 'ASCII art', relief: 'ASCII en relief' };

/** Une image rapportée par l'utilisateur, réduite à quelques pixels : 6 chiffres par pixel, ou 6 points si rien. */
const MAX_MOSAIC = 40;
export function cleanMosaic(o) {
  if (!o || typeof o !== 'object' || typeof o.data !== 'string') return null;
  const ok = [o.w, o.h].every((n) => Number.isInteger(n) && n >= 2 && n <= MAX_MOSAIC) && o.h % 2 === 0;
  return ok && o.data.length === o.w * o.h * 6 && /^(?:[0-9a-f]{6}|\.{6})+$/.test(o.data) ? { w: o.w, h: o.h, data: o.data } : null;
}

/**
 * Le dessin choisi, prêt à peindre : { w, h, px } en pixels (couleur ou null), ou { w, h, lines, tint } en caractères.
 */
export function logo({ logo: id, mosaic }, p) {
  if (id === 'image' && mosaic) return { w: mosaic.w, h: mosaic.h, px: Array.from({ length: mosaic.w * mosaic.h }, (_, i) => { const c = mosaic.data.slice(i * 6, i * 6 + 6); return c[0] === '.' ? null : `#${c}`; }) };
  const l = LOGOS[id] || LOGOS.bowl;
  if (l.art || l.shade) return drawAscii(l, p);
  if (l.rows) {
    const ink = inks(p);
    return { w: l.rows[0].length, h: l.rows.length, px: l.rows.flatMap((r) => [...r].map((k) => ink[k] || null)) };
  }
  const { w, h } = SIZE;
  return { w, h, px: Array.from({ length: w * h }, (_, i) => l.at(((((i % w) + 0.5) / w) * 2 - 1) * (w / h), ((Math.floor(i / w) + 0.5) / h) * 2 - 1, p)) };
}
