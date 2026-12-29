// Les fonds calculés en direct par la carte graphique, sans dessin préalable : l'image fixe est la même scène, arrêtée.
// Chaque scène est une fonction GLSL `vec3 scene(vec2 q)` : q.x va de 0 à `asp`, q.y de 0 (en haut) à 1.
import { NOISE, ZOOM } from './shader.js';

/** `soft` : que du flou, on calcule un pixel sur quatre. `fast` : des objets filent, il faut 60 images par seconde. */
export const PATTERNS = {
  constellation: { name: 'Constellation', glsl: `
vec2 node(ivec2 c) { float a = hash(c), b = hash(c + 91); return vec2(c) + .5 + .42 * vec2(sin(t * (.14 + a * .22) + b * 40.), cos(t * (.12 + b * .22) + a * 40.)); }
vec3 tone(ivec2 c) { return hue(int(hash(c + 313) * 4.)); }
vec3 scene(vec2 q) {
  vec2 g = q * 9.; ivec2 c = ivec2(floor(g)); float px = 9. / res.y; vec3 col = mix(night, bg, .3);
  vec2 n[9]; vec3 k[9];
  for (int i = 0; i < 9; i++) { ivec2 o = c + ivec2(i % 3 - 1, i / 3 - 1); n[i] = node(o); k[i] = tone(o); }
  for (int i = 0; i < 12; i++) {
    int a = i < 8 ? 4 : i == 8 ? 1 : i == 9 ? 5 : i == 10 ? 7 : 3, b = i < 8 ? (i < 4 ? i : i + 1) : i == 8 ? 5 : i == 9 ? 7 : i == 10 ? 3 : 1;
    vec2 v = n[b] - n[a], w = g - n[a]; float far = length(v);
    float d = length(w - v * clamp(dot(w, v) / dot(v, v), 0., 1.));
    col = lay(col, mix(k[a], k[b], .5), smoothstep(px * 1.6, px * .3, d) * min(1., max(0., 1.4 - far) * 1.5));
  }
  for (int i = 0; i < 9; i++) { float d = length(g - n[i]); col = lay(col, k[i], smoothstep(.034, .016, d) + .3 * exp(-d * d * 110.)); }
  return col;
}` },
  diagonales: { name: 'Diagonales', glsl: `
float bar(vec2 p, vec4 r, float e) { vec2 h = r.zw * .5; vec2 d = abs(p - r.xy - h) - h + e; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - e; }
vec3 scene(vec2 q) {
  bool flip = hash(ivec2(3, 5)) < .5; if (flip) q.x = asp - q.x;
  float a = radians(-68. + (hash(ivec2(8, 1)) - .5) * 14.); vec2 o = vec2(max(asp - .463, asp * .6), .574);
  mat2 m = mat2(cos(a), -sin(a), sin(a), cos(a)); // de l'écran vers les barres
  vec3 col = mix(mix(bg, lead, .13), night, smoothstep(0., .9, length(q - vec2(asp * .85, .85))));
  col = lay(col, lead, .13 * exp(-3. * dot(q - vec2(asp * .9, .9), q - vec2(asp * .9, .9))));
  vec4 r[8] = vec4[8](vec4(-1200., -140., 2600., 8.), vec4(-1200., -100., 2600., 18.), vec4(-1200., -55., 2600., 5.), vec4(-450., -20., 700., 58.), vec4(-500., 65., 450., 16.), vec4(-1200., 105., 2600., 6.), vec4(-1200., 130., 2600., 24.), vec4(-1200., 175., 2600., 12.));
  float e[8] = float[8](3., 5., 2., 20., 6., 2., 6., 4.), base[8] = float[8](.15, .4, .4, .92, .4, .15, .4, .15);
  vec2 p = (m * (q - o)) * 1080., s1 = (m * (q - o + vec2(16., -16.) / 1080.)) * 1080., s2 = (m * (q - o + vec2(4., -4.) / 1080.)) * 1080.;
  float px = 1080. / res.y, dark = 0., lift[8];
  for (int i = 0; i < 8; i++) {
    // Chaque barre s'avance et s'illumine à son tour, comme au passage de la souris.
    float f = fract(t / 26. + hash(ivec2(i, 77))); lift[i] = smoothstep(0., .07, f) * smoothstep(.2, .11, f);
    r[i].x -= lift[i] * (i == 3 ? 70. : 50.);
    dark = max(dark, max(.75 * smoothstep(24., -20., bar(s1, r[i], e[i])), .5 * smoothstep(7., -5., bar(s2, r[i], e[i]))));
  }
  col *= 1. - dark * mix(.85, .16, light);
  for (int i = 0; i < 8; i++) {
    float d = bar(p, r[i], e[i]); vec3 ink = mix(mix(bg, lead, base[i]), lead, lift[i]);
    ink = mix(ink, vec3(1.), .1 * smoothstep(-3., 0., d)); // l'arête accroche la lumière
    col = mix(col, ink, smoothstep(px * .7, -px * .7, d));
  }
  return col;
}` },
  nebuleuse: { name: 'Nébuleuse', soft: true, glsl: `
vec3 scene(vec2 q) {
  vec2 p = q * 1.5; float z = t * .012;
  vec2 w = vec2(noise3(p + z), noise3(p + vec2(5.2, 1.3) - z)); float f = noise3(p + w * 2.6 + vec2(z * 2., 0.)), g = noise3(p * 1.7 - w * 1.8 + 7.);
  vec3 col = mix(night, bg, .4);
  col = lay(col, blue, smoothstep(.38, .85, f) * .55); col = lay(col, magenta, smoothstep(.45, .8, g) * smoothstep(.3, .7, w.x) * .62);
  col = lay(col, lead, smoothstep(.55, .85, f * .6 + g * .5) * .5);
  col = mix(col, night, smoothstep(.55, .25, w.y) * .6);
  return lay(col, fg, stars(q) * .9);
}` },
  galaxie: { name: 'Galaxie', glsl: `
vec3 scene(vec2 q) {
  vec2 p = q - vec2(asp * .5, .5); float a = -.45 + (hash(ivec2(1, 1)) - .5); p = mat2(cos(a), sin(a), -sin(a), cos(a)) * p; p.y *= 2.1;
  float r = length(p), th = atan(p.y, p.x) + t * .02; float swirl = th * 2. - log(r + .02) * 5.2;
  vec2 dust = vec2(cos(th), sin(th)) * r * 7.; float n = noise3(dust + 20.);
  float arm = pow(.5 + .5 * cos(swirl + (n - .5) * 1.6), 2.2) * smoothstep(.85, .1, r) * (.45 + n);
  vec3 col = mix(night, bg, .25); col = lay(col, fg, stars(q) * .8);
  col = lay(col, mix(magenta, blue, smoothstep(.1, .55, r)), arm * .75); col = lay(col, lead, arm * arm * .35);
  float grit = hash(ivec2(floor(dust * 26.))); col = lay(col, fg, step(.985, grit) * arm * .9);
  return lay(col, light > .5 ? mix(yellow, vec3(1.), .55) : mix(yellow, fg, .45), exp(-r * r * 75.) * .95 + exp(-r * 9.) * .5);
}` },
  hyperespace: { name: 'Hyperespace', fast: true, glsl: `
vec3 scene(vec2 q) {
  vec2 p = q - vec2(asp * .5, .5); float r = length(p), a = atan(p.y, p.x) / 6.28318 + .5; vec3 col = mix(night, bg, .2);
  col = lay(col, second, exp(-r * 5.) * .22);
  for (int i = 0; i < 4; i++) {
    float n = 70. + float(i) * 34., c = floor(a * n); float h = hash(ivec2(int(c), i)), z = fract(h * 9. + t * (.05 + h * .05));
    float head = pow(z, 2.6) * 1.5, tail = head * (.72 + .15 * h); float side = abs(fract(a * n) - .5) / n * 6.28318 * r;
    float w = .0007 + r * .0022; float line = smoothstep(w, w * .2, side) * smoothstep(tail, head, r) * step(r, head) * smoothstep(0., .12, z);
    col = lay(col, h < .5 ? mix(fg, blue, .3) : h < .8 ? lead : second, line * .95);
  }
  return col;
}` },
  encre: { name: 'Encre', soft: true, glsl: `
vec3 scene(vec2 q) {
  vec2 p = q * 1.15; float z = t * .016;
  vec2 a = vec2(noise(p + z), noise(p + 4.7 - z)) - .5, b = vec2(noise(p + a * 3.2 + 1.7), noise(p + a * 3.2 + 9.2 + z)) - .5;
  float f = noise(p + b * 3.4), fold = .5 + .5 * sin((f + b.x) * 17.);
  vec3 col = mix(night, mix(bg, second, .5), smoothstep(.2, .8, f)); col = mix(col, mix(bg, lead, .72), smoothstep(.1, .75, a.x + b.y + .3) * .85);
  col = mix(col, mix(bg, blue, .55), smoothstep(.05, .5, -b.x) * .6);
  col *= mix(.78, 1., fold); return lay(col, fg, pow(fold, 9.) * .1);
}` },
  soie: { name: 'Fils de soie', fast: true, glsl: `
vec3 scene(vec2 q) {
  vec3 col = mix(night, mix(bg, second, .12), q.y); float x = q.x * 1.25 + hash(ivec2(2, 2)) * 20.;
  for (int i = 0; i < 34; i++) {
    float k = float(i) / 33., s = t * .09;
    float y = .5 + .2 * sin(x * 1.3 + s + k * 1.5) + .13 * sin(x * 2.3 - s * 1.4 + k * 2.6) + (k - .5) * .32 * sin(x * .8 + s * .7 + 1.);
    float slope = .26 * cos(x * 1.3 + s + k * 1.5) + .3 * cos(x * 2.3 - s * 1.4 + k * 2.6), d = abs(q.y - y) / sqrt(1. + slope * slope * 1.6);
    vec3 ink = k < .5 ? mix(lead, magenta, k * 2.) : mix(magenta, blue, k * 2. - 1.);
    col = lay(col, ink, (smoothstep(1.5 / res.y, 0., d) * .5 + exp(-d * 130.) * .06) * (.35 + .65 * sin(k * 3.14159)));
  }
  return col;
}` },
  lucioles: { name: 'Lucioles', glsl: `
vec3 scene(vec2 q) {
  vec3 mist = mix(bg, green, .3), col = mix(night, mist, smoothstep(-.1, .85, q.y)); col = lay(col, fg, stars(q) * smoothstep(.5, .1, q.y) * .7);
  col = lay(col, lead, .2 * exp(-6. * dot(q - vec2(asp * .5, .7), q - vec2(asp * .5, .7))));
  for (int l = 0; l < 4; l++) {
    float k = float(l) / 3.; vec3 body = mix(mix(bg, green, .26 - k * .12), night * mix(.5, .9, light), k * .85); if (light > .5) body = mix(mist, mix(fg, green, .4), .2 + k * .7);
    col = mix(col, body, pines(q, .5 + k * .3, .2 + k * .16, l));
    vec2 g = q * (9. - float(l) * 1.8) + float(l) * 17.; g += .35 * vec2(sin(t * .13 + float(l)), cos(t * .17 + float(l) * 2.)); ivec2 c = ivec2(floor(g)); float h = hash(c + 200 * l);
    vec2 o = fract(g) - .5 - .28 * vec2(sin(t * (.2 + h * .3) + h * 50.), cos(t * (.25 + h * .2) + h * 90.)); float d = length(o), on = smoothstep(.1, .9, sin(t * (.4 + h * .7) + h * 70.));
    col = beam(col, mix(yellow, green, .12), step(h, .8) * on * smoothstep(.25, .5, q.y) * (smoothstep(.04, .014, d) + exp(-d * d * 45.) * .4 * smoothstep(.45, .3, d)));
  }
  return col;
}` },
  neige: { name: 'Nuit de neige', fast: true, glsl: `
vec3 scene(vec2 q) {
  vec3 col = mix(mix(night, bg, .3), mix(bg, blue, .42), smoothstep(0., .8, q.y)); vec2 m = q - vec2(asp * (.25 + .5 * hash(ivec2(4, 4))), .24); float d = length(m);
  col = beam(col, mix(light > .5 ? yellow : fg, yellow, .3), smoothstep(.066, .062, d) * .9 + exp(-d * 6.) * .28); vec3 snow = light > .5 ? vec3(1.) : mix(fg, blue, .28);
  for (int l = 0; l < 3; l++) {
    float k = float(l) / 2.; col = mix(col, mix(mix(bg, blue, .38 - k * .1), night * mix(.6, 1., light), k * .7), pines(q, .56 + k * .17, .17 + k * .12, l + 9) * (light > .5 ? .55 : 1.));
    float y = .66 + k * .17 + (noise(vec2(q.x * 1.3 + k * 9., k * 5.)) - .5) * .12; col = mix(col, mix(mix(bg, snow, .34 + k * .3), bg, smoothstep(y, y + .3, q.y) * .45), smoothstep(y, y + .003, q.y));
  }
  for (int l = 0; l < 6; l++) {
    float s = 24. - float(l) * 3.4; vec2 g = q * s; g.y -= t * (.45 + float(l) * .1) * 1.3; g.x += sin(t * .25 + g.y * .35 + float(l)) * .45; ivec2 c = ivec2(floor(g)); float h = hash(c + 77 * l), v = hash(c + 77 * l + 31);
    float r = .035 + .045 * v; col = mix(col, light > .5 ? mix(vec3(1.), blue, .25) : fg, step(h, .42) * smoothstep(r + .04, r * .4, length(fract(g) - .2 - .6 * vec2(v, fract(h * 17.)))) * (.35 + float(l) * .09));
  }
  return col;
}` },
  petales: { name: 'Pluie de pétales', fast: true, glsl: `
vec3 scene(vec2 q) {
  vec3 pink = mix(magenta, red, .35), col = mix(mix(bg, blue, .16), mix(bg, pink, .36), smoothstep(0., .9, q.y)); vec2 s = q - vec2(asp * (.3 + .4 * hash(ivec2(6, 6))), .38); float d = length(s);
  col = mix(col, mix(bg, mix(yellow, pink, .5), .62), smoothstep(.172, .168, d)); col = lay(col, pink, exp(-d * 4.) * .2);
  for (int l = 0; l < 3; l++) { float k = float(l), y = .7 + k * .1 + (noise(vec2(q.x * (1.1 + k * .5) + k * 7., k * 3.)) - .5) * .26; col = mix(col, mix(mix(bg, pink, .3 - k * .08), night, k * .32), smoothstep(y, y + .002, q.y)); }
  for (int l = 0; l < 6; l++) {
    float n = 13. - float(l) * 1.8; vec2 g = q * n; g += vec2(-t * .22 - .5 * sin(t * .3 + float(l)), -t * .32) * (1. + float(l) * .12); ivec2 c = ivec2(floor(g)); float h = hash(c + 57 * l), v = hash(c + 57 * l + 19); if (h > .42) continue;
    vec2 o = fract(g) - .3 - .4 * vec2(v, fract(h * 13.)); float a = t * (.3 + v) + v * 40.; o = mat2(cos(a), sin(a), -sin(a), cos(a)) * o; o.y /= .35 + .5 * abs(sin(t * (.5 + v * .5) + h * 30.));
    float r = length(o) + .035 * smoothstep(.05, .0, abs(o.y)) * step(0., o.x) , blur = l == 5 ? .07 : 1.5 * n / res.y + .012; vec3 ink = mix(pink, light > .5 ? vec3(1.) : fg, .15 + v * .5);
    col = mix(col, ink, smoothstep(.13 + blur * .5, .13 - blur * .5, r) * (.45 + float(l) * .09));
  }
  return col;
}` },
  abysses: { name: 'Fond marin', glsl: `
vec3 scene(vec2 q) {
  vec3 water = mix(blue, cyan, .5), col = mix(mix(bg, water, .5), night, smoothstep(-.1, .95, q.y)); vec2 p = q - vec2(asp * .45, -.35); float a = atan(p.x, p.y);
  float ray = noise(vec2(a * 9. + t * .03, t * .05)) * noise(vec2(a * 21. - t * .05, 3. + t * .04)); col = beam(col, mix(water, fg, .35), smoothstep(.16, .6, ray) * smoothstep(1.15, .1, length(p) - .3) * .6);
  for (int l = 0; l < 3; l++) {
    float k = float(l), y = .8 + k * .07 + (noise(vec2(q.x * (1.6 + k) + k * 8., k)) - .5) * .2; vec3 body = mix(mix(bg, water, .24 - k * .09), night, .3 + k * .32); if (light > .5) body = mix(bg, water, .35 + k * .18);
    float x = q.x * (7. + k * 2.) + k * 3.7, c = floor(x), h = hash(ivec2(int(c), l + 40)), top = y - (.08 + h * .3) * step(h, .75), up = max(0., y - q.y);
    float sway = sin(up * 9. - t * .45 + h * 30.) * up * 1.1, w = .13 * smoothstep(top, top + .16, q.y); float weed = smoothstep(.03, .0, abs(fract(x) - .5 + sway) - w) * step(top, q.y);
    col = mix(col, body, max(weed, smoothstep(y, y + .002, q.y)));
  }
  for (int l = 0; l < 4; l++) {
    float n = 7. + float(l) * 5.; vec2 g = q * n; g.y += t * (.22 + float(l) * .05); g.x += .18 * sin(g.y * 1.7 + t * .3); ivec2 c = ivec2(floor(g)); float h = hash(c + 91 * l); if (h > .22) continue;
    float r = .05 + h * .45, d = length(fract(g) - .5 - .3 * vec2(sin(h * 90.), cos(h * 70.))); col = beam(col, mix(water, fg, .6), (smoothstep(r, r * .85, d) * .12 + smoothstep(.02 + n / res.y, .0, abs(d - r)) * .5));
  }
  return col;
}` },
  braises: { name: 'Braises', fast: true, glsl: `
vec3 scene(vec2 q) {
  vec3 hot = mix(red, yellow, .45), col = mix(night, bg, .3); float up = 1. - q.y, smoke = noise3(vec2(q.x * 1.8, q.y * 2.4 + t * .09)) * noise(vec2(q.x * 3.1 + 4., q.y * 3. + t * .15));
  col = lay(col, red, smoothstep(.75, 0., up) * smoothstep(.1, .5, smoke) * .55); col = lay(col, hot, exp(-up * 5.5) * .55 * (.8 + .2 * sin(t * .8)));
  for (int l = 0; l < 6; l++) {
    float n = 9. + float(l) * 3.5; vec2 g = q * n; g.y += t * (.55 + float(l) * .13); g.x += sin(g.y * .8 + t * .35 + float(l) * 2.) * .5; ivec2 c = ivec2(floor(g)); float h = hash(c + 63 * l), v = hash(c + 63 * l + 11); if (h > .34) continue;
    vec2 o = fract(g) - .3 - .4 * vec2(v, fract(h * 23.)); o.y *= .6; float d = length(o), life = smoothstep(1.05, .15, up + v * .3) * (.55 + .45 * sin(t * (2. + v * 3.) + h * 60.));
    col = lay(col, mix(hot, yellow, v), life * (smoothstep(.05, .015, d) + exp(-d * d * 120.) * .35));
  }
  return col;
}` },
  nuages: { name: 'Mer de nuages', soft: true, glsl: `
vec3 scene(vec2 q) {
  vec3 warm = mix(lead, red, .3), col = mix(mix(bg, blue, .3), mix(bg, warm, .62 - light * .27), smoothstep(0., .55, q.y)); vec2 s = q - vec2(asp * (.3 + .4 * hash(ivec2(9, 2))), .4); float d = length(s);
  col = lay(col, fg, stars(q) * smoothstep(.32, 0., q.y) * .5 * (1. - light)); col = beam(col, warm, exp(-d * 3.6) * .5); col = mix(col, mix(yellow, light > .5 ? vec3(1.) : fg, .55), smoothstep(.085, .078, d));
  for (int l = 0; l < 6; l++) {
    float k = float(l) / 5.; float x = q.x * (2.4 - k * 1.1) + k * 13. + t * (.008 + k * .022), top = .47 + k * .4; float edge = top + (noise3(vec2(x, k * 7. + t * .006)) - .5) * .3 - abs(noise(vec2(x * 4., k * 3. + t * .012)) - .5) * .09;
    float in_ = smoothstep(edge - .006, edge + .02 + k * .02, q.y); vec3 lit = mix(mix(bg, warm, (.66 - k * .34) * (1. - light * .5)), light > .5 ? vec3(1.) : fg, .26 - k * .16), low = mix(mix(bg, light > .5 ? mix(blue, warm, .5) : second, .34 - k * .14), night, k * .55);
    col = mix(col, mix(lit, low, smoothstep(0., .2, q.y - edge)), in_ * .94);
  }
  return col;
}` },
  dunes: { name: 'Dunes', glsl: `
float crest(float x, float k) { float n = one(vec2(x * (.75 + k * .35) + k * 11., k * 3.)); float f = fract(x * .42 + k * .37 + n * .5); return (n - .5) * .26 - .16 * (f < .68 ? f / .68 : (1. - f) / .32); }
vec3 scene(vec2 q) {
  vec3 sand = mix(yellow, red, .32), col = mix(mix(bg, blue, .25), mix(bg, sand, .6 - light * .25), smoothstep(0., .6, q.y)); vec2 s = q - vec2(asp * (.55 + .3 * hash(ivec2(5, 3))), .27); float d = length(s);
  col = lay(col, fg, stars(q) * smoothstep(.35, .05, q.y) * .6 * (1. - light)); col = beam(col, sand, exp(-d * 4.) * .35); col = mix(col, mix(yellow, light > .5 ? vec3(1.) : fg, .6), smoothstep(.092, .089, d));
  for (int l = 0; l < 5; l++) {
    float k = float(l) / 4., x = q.x + k * 3. + shift.x * k; float y = .56 + k * .42 + crest(x, k), down = q.y - y, bend = x - down * .9 + (noise(vec2(x * 2., down * 5. + k * 6.)) - .5) * .3 * smoothstep(0., .1, down), dy = crest(bend + .004, k) - crest(bend, k);
    vec3 lit = mix(bg, sand, .66 - k * .2 - light * .2), dim_ = light > .5 ? mix(mix(bg, sand, .8), fg, .16) : mix(mix(bg, sand, .26 - k * .1), night, .25 + k * .4); float side = smoothstep(-.0012, .0012, dy + down * .0025);
    float ripple = sin((down * (150. - k * 60.) + noise(vec2(q.x * 5., down * 9. + k * 4.)) * 9.)) * .035 * smoothstep(0., .06, down);
    float drift = smoothstep(.55, .85, noise(vec2(q.x * 5. - t * .35, down * 60. + k * 9.))) * smoothstep(.05, .0, abs(down)) * .3; col = mix(col, mix(lit, dim_, clamp(side + ripple * 2. + down * .7, 0., 1.)), smoothstep(0., 1.6 / res.y, down)); col = beam(col, sand, drift);
  }
  return col;
}` },
  etang: { name: 'Ronds dans l’eau', fast: true, glsl: `
vec3 scene(vec2 q) {
  vec2 n = vec2(0.); float shine = 0.;
  for (int l = 0; l < 3; l++) {
    float s = 1.7 + float(l) * 1.3; vec2 g = q * s + float(l) * 7.3; ivec2 c0 = ivec2(floor(g));
    for (int i = 0; i < 9; i++) {
      ivec2 c = c0 + ivec2(i % 3 - 1, i / 3 - 1); float h = hash(c + 131 * l), tt = t * .11 + h * 7., turn = floor(tt), f = tt - turn; vec2 o = g - vec2(c) - vec2(hash(c + int(turn) * 7), hash(c + int(turn) * 13 + 5));
      float d = length(o), w = d - f * 1.15; float ring = sin(w * 34.) * exp(-w * w * 60.) * (1. - f) * smoothstep(0., .05, f); n += o / (d + .01) * ring; }
  }
  float calm = noise(q * 2. + vec2(t * .03, -t * .02)); vec3 water = mix(blue, cyan, .35), col = mix(mix(bg, water, .32), mix(night, bg, .6), smoothstep(.1, 1.2, q.y + (calm - .5) * .5 + n.y * .12));
  shine = clamp(dot(n, normalize(vec2(-.6, -.8))), -1., 1.); col = beam(col, mix(water, fg, .55), max(0., shine) * .55); col *= 1. - max(0., -shine) * mix(.35, .12, light);
  return lay(col, lead, pow(max(0., shine), 3.) * .35);
}` },
  bulles: { name: 'Lave', glsl: `
vec3 scene(vec2 q) {
  float f = 0.; vec3 mixc = vec3(0.);
  for (int i = 0; i < 9; i++) {
    float h = hash(ivec2(i, 5)), v = hash(ivec2(i, 9)); vec2 c = vec2(asp * (.5 + .46 * sin(t * (.03 + h * .04) + h * 60.)), .5 + .56 * sin(t * (.05 + v * .05) + v * 60.)); float r = .07 + .1 * h, d = dot(q - c, q - c), w = r * r / (d + .0004); f += w; mixc += w * hue(i % 5);
  }
  vec3 ink = mixc / f, col = mix(mix(night, bg, .5), mix(bg, ink, .3), smoothstep(.2, 1., f)); float body = smoothstep(1., 1. + 9. / res.y, f);
  vec3 lava = mix(ink, bg, .28 + .3 * q.y); lava = mix(lava, light > .5 ? vec3(1.) : fg, smoothstep(1.35, 1., f) * .3); return mix(col, lava, body);
}` },
  hexagones: { name: 'Hexagones', glsl: `
vec3 scene(vec2 q) {
  vec2 p = q * 9., s = vec2(1.7320508, 1.); vec4 c = floor(vec4(p, p - vec2(.8660254, .5)) / s.xyxy) + .5; vec4 h = vec4(p - c.xy * s, p - (c.zw + .5) * s);
  bool one_ = dot(h.xy, h.xy) < dot(h.zw, h.zw); vec2 o = one_ ? h.xy : h.zw, id = one_ ? c.xy : c.zw + 27.5; o = abs(o); float d = .5 - max(o.y, dot(o, vec2(.8660254, .5))); vec2 mid = one_ ? c.xy * s : (c.zw + .5) * s;
  float a = hash(ivec2(id * 2.)), wave = noise3(mid * .16 + vec2(t * .035, -t * .025)), lit = smoothstep(.5, .78, wave + a * .12), px = 9. / res.y; vec3 ink = mix(lead, second, smoothstep(.3, .7, noise(mid * .11 + 30.)));
  vec3 col = mix(night, bg, .35), tile = mix(mix(night, bg, .8 + a * .4), ink, lit * (.35 + .4 * a)); tile = mix(tile, light > .5 ? vec3(1.) : fg, .05 * smoothstep(.09, .04, d) * (1. + lit * 3.));
  col = lay(col, ink, smoothstep(.45, .8, wave) * .4); return mix(col, tile, smoothstep(.025, .025 + px * 1.5, d));
}` },
  vitrail: { name: 'Vitrail', glsl: `
vec3 scene(vec2 q) {
  vec2 g = q * 4.6; ivec2 c = ivec2(floor(g)); float best = 9.; vec2 near = vec2(0.); ivec2 id = c;
  for (int i = 0; i < 9; i++) { ivec2 k = c + ivec2(i % 3 - 1, i / 3 - 1); vec2 o = vec2(k) + .5 + .4 * sin(t * .13 + 6.28 * vec2(hash(k), hash(k + 91))) - g; float d = dot(o, o); if (d < best) { best = d; near = o; id = k; } }
  float edge = 9.; for (int i = 0; i < 25; i++) { ivec2 k = id + ivec2(i % 5 - 2, i / 5 - 2); if (k == id) continue; vec2 o = vec2(k) + .5 + .4 * sin(t * .13 + 6.28 * vec2(hash(k), hash(k + 91))) - g; edge = min(edge, dot(.5 * (near + o), normalize(o - near))); }
  float h = hash(id + 7), glow = noise(q * 1.1 + vec2(t * .04, t * .03)); vec3 ink = hue(int(h * 7.)); vec3 glass = mix(bg, ink, .2 + .5 * smoothstep(.25, .8, glow) + .12 * hash(id + 50)); glass = mix(glass, light > .5 ? vec3(1.) : fg, .1 * smoothstep(.0, .5, edge) * glow); glass *= .92 + .08 * noise(g * 7.);
  return mix(light > .5 ? mix(fg, bg, .25) : night * .6, glass, smoothstep(.022, .022 + 9. / res.y, edge));
}` },
  labyrinthe: { name: 'Méandres', glsl: `
vec3 scene(vec2 q) {
  vec2 g = q * 10.; ivec2 c = ivec2(floor(g)); vec2 f = fract(g) - .5; if (hash(c) > .5) f.x = -f.x; float px = 10. / res.y;
  vec2 a = f - .5, b = f + .5; float da = abs(length(a) - .5), db = abs(length(b) - .5), d = min(da, db); float flow_ = noise3(g * .13 + vec2(t * .06, -t * .045)), lit = smoothstep(.52, .68, flow_); vec3 ink = mix(lead, second, smoothstep(.35, .65, noise(g * .1 + 40.)));
  vec3 col = mix(night, bg, .45); col = mix(col, mix(bg, ink, .24), smoothstep(.1 + px, .1 - px, d)); col = mix(col, mix(bg, ink, .34 + lit * .66), smoothstep(.035 + px, .035 - px * .5, d)); col = lay(col, ink, lit * exp(-d * 11.) * .3);
  return col;
}` },
  houle: { name: 'Champ de points', glsl: `
vec3 scene(vec2 q) {
  vec3 col = mix(night, mix(bg, second, .24), smoothstep(.1, .55, q.y) * smoothstep(1.2, .4, q.y)); float ph = hash(ivec2(7, 7)) * 30.;
  for (int i = 0; i < 46; i++) {
    float z = float(i) / 45., depth = 1. / (.24 + z * 1.5), gap = .062 * depth * .62; float x = (q.x - asp * .5) / gap, c = floor(x + .5); float w = c * .19 , v = (1. - z) * 7.;
    float up = sin(w + t * .32 + ph) * .5 + sin(v * 1.3 - t * .27 + w * .5) * .5 + sin(w * .37 - v + t * .19) * .6; float y = .3 + .17 * depth - up * .031 * depth;
    float r = (.0011 + .0019 * smoothstep(-1., 1.4, up)) * depth, d = length(vec2((x - c) * gap, q.y - y)); vec3 ink = mix(second, lead, smoothstep(-.9, 1., up));
    col = lay(col, ink, smoothstep(r + 1. / res.y, r - .6 / res.y, d) * (.25 + .75 * smoothstep(.0, 2.4, depth)) * (.45 + .55 * smoothstep(-1.2, 1.2, up)));
  }
  return col;
}` },
  code: { name: 'Pluie de code', glsl: `
vec3 scene(vec2 q) {
  vec3 col = mix(night, bg, .2);
  for (int l = 0; l < 2; l++) {
    float n = l == 0 ? 62. : 38.; vec2 g = q * vec2(n * 1.35, n); g.x += float(l) * .4; float c = floor(g.x), h = hash(ivec2(int(c), 5 + l)), y = floor(g.y); float len = 12. + h * 22., head = fract(t * (.035 + h * .05) + h * 11.) * (n + len * 1.4), back = head - y; if (back < 0. || back > len || hash(ivec2(int(c), 60 + l)) > .8) continue;
    float flick = floor(t * .9 * (.3 + hash(ivec2(int(c), int(y) + 99))) + h * 9.); vec2 f = fract(g); ivec2 bit_ = ivec2(floor(f * vec2(6.4, 8.6) - .6)); float on_ = 0.;
    if (bit_.x >= 0 && bit_.x < 5 && bit_.y >= 0 && bit_.y < 7) { int mx = abs(bit_.x - 2) * (hash(ivec2(int(c) + 3, int(y))) > .4 ? 1 : 0) + bit_.x * (hash(ivec2(int(c) + 3, int(y))) > .4 ? 0 : 1); on_ = step(.52, hash(ivec2(int(c) * 31 + mx, int(y) * 17 + bit_.y * 3 + int(flick) * 101))); }
    float fade = pow(1. - back / len, 1.4); vec3 ink = back < 1. ? mix(green, light > .5 ? night * .3 : vec3(1.), .6) : mix(green, lead, h * .5); col = lay(col, ink, on_ * fade * (l == 0 ? .34 : .8)); col = lay(col, ink, back < 1. ? .08 : 0.);
  }
  return col;
}` },
};

/** Les couleurs que reçoit une scène. `lead` est la couleur dominante, `main` dans la palette : le mot est pris en GLSL. */
export const INKS = ['bg', 'fg', 'lead', 'second', 'red', 'yellow', 'green', 'cyan', 'blue', 'magenta'];

/** Le programme complet d'une scène. */
export const patternShader = (kind) => `#version 300 es
precision highp float; precision highp int;
uniform int seed;
uniform vec2 res, shift;
uniform float t, dim, light;
uniform vec3 black, ${INKS.join(', ')};
out vec4 frag;
float asp; vec3 night;
${NOISE}
vec3 hue(int i) { return i == 0 ? lead : i == 1 ? second : i == 2 ? blue : i == 3 ? green : i == 4 ? magenta : i == 5 ? cyan : yellow; }
/** Pose une lumière sur un fond sombre, ou une encre sur un fond clair. */
vec3 lay(vec3 c, vec3 ink, float a) { a = clamp(a, 0., 1.); return light > .5 ? mix(c, ink, a) : 1. - (1. - c) * (1. - ink * a); }
/** Une source de lumière : claire même sur un thème clair. */
vec3 beam(vec3 c, vec3 ink, float a) { return lay(c, light > .5 ? mix(ink, vec3(1.), .8) : ink, a); }
/** Une lisière de sapins : 1 à l'intérieur. */
float pines(vec2 q, float base, float tall, int k) {
  float on_ = smoothstep(0., 2. / res.y, q.y - base - (noise(vec2(q.x * 1.4 + float(k) * 5., float(k))) - .5) * .12);
  for (int j = 0; j < 2; j++) {
    float n = (j == 0 ? 1.9 : 2.7) / tall, x = q.x * n + float(k * 3 + j) * 7.7, c = floor(x), h = hash(ivec2(int(c), k * 2 + j)); float mid = (c + .5 + (h - .5) * .3 - float(k * 3 + j) * 7.7) / n, foot = base + (noise(vec2(mid * 1.4 + float(k) * 5., float(k))) - .5) * .12 + .03;
    float high = tall * (.55 + h * .6), y = (q.y - foot + high) / high; if (y < 0. || y > 1.) continue; float tooth = fract(y * 7. + h), w = y * high * .23 * (.62 + .38 * tooth); on_ = max(on_, smoothstep(1.5 / res.y, 0., abs(q.x - mid) - w));
  }
  return on_;
}
${PATTERNS[kind].glsl}
void main() {
  asp = res.x / res.y; night = light > .5 ? mix(bg, vec3(1.), .25) : bg * .62;
  vec2 s = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y) / res, uv = (s - .5) / ${ZOOM.toFixed(2)} + .5 + shift;
  vec3 c = clamp(scene(vec2(uv.x * asp, uv.y)), 0., 1.);
  c = max(vec3(0.), c - black) / (1. - black); c = mix(c, vec3(light), dim);
  float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  if (any(greaterThan(c, vec3(.0005)))) c += (n - .5) / 255.;
  frag = vec4(max(c, 0.), 1.);
}`;
