// Le programme de la carte graphique : un plan du fond, et l'effet qui l'anime.

/** Marge dessinée au-delà de l'écran, pour que les plans glissent sans montrer leur bord. */
export const ZOOM = 1.1;
/** Les effets, dans l'ordre des numéros `fx` du programme. */
export const FX = ['plain', 'sky', 'glow', 'mist', 'water', 'city', 'grid', 'aurora', 'contours', 'swell', 'ring', 'planet', 'flow', 'photo'];

export const VERT = `#version 300 es
void main() { gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1., 0., 1.); }`;

/** Bruit et étoiles, communs à tous les programmes. Il leur faut `seed`, `res` et `t`. */
export const NOISE = `// Le même bruit que wallpaper.js, au bit près : les effets suivent exactement le dessin.
float hash(ivec2 p) {
  uint h = uint(p.x) * 374761393u ^ uint(p.y) * 668265263u ^ uint(seed + 1) * 1274126177u;
  h = (h ^ (h >> 13)) * 1274126177u;
  return float(h ^ (h >> 16)) / 4294967296.;
}
float one(vec2 p) {
  ivec2 i = ivec2(floor(p)); vec2 f = p - floor(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + ivec2(1, 0)), f.x), mix(hash(i + ivec2(0, 1)), hash(i + ivec2(1, 1)), f.x), f.y);
}
float noise(vec2 p) { return (one(p) + one(p * 2.) * .5) / 1.5; }
float noise3(vec2 p) { return (one(p) + one(p * 2.) * .5 + one(p * 4.) * .25) / 1.75; }
float stars(vec2 q) {
  float sum = 0.;
  for (int l = 0; l < 2; l++) {
    vec2 g = q * (l == 0 ? 26. : 13.) + float(l) * 40.; ivec2 c = ivec2(floor(g));
    float a = hash(c), b = hash(c + 91), d = hash(c + 313);
    if (d > .42) continue;
    vec2 o = fract(g) - vec2(.15 + a * .7, .15 + b * .7);
    float r = (l == 0 ? .028 : .022) * (.5 + d * 1.6);
    float px = (l == 0 ? 26. : 13.) / res.y;
    sum += smoothstep(r + px, r * .3, length(o)) * (.35 + .65 * (.5 + .5 * sin(t * (.4 + a * 1.7) + b * 40.))) * (.35 + b * .65);
  }
  return sum;
}`;

export const FRAG = `#version 300 es
precision highp float; precision highp int;
uniform sampler2D tex;
uniform int fx, seed;
uniform vec2 res, shift;      // taille en pixels ; décalage du plan, en largeurs d'écran
uniform vec2 crop;            // début et hauteur de la bande gardée dans la texture
uniform float t, dim, y0, starry, light, phase;
uniform vec3 black, color, ink0, ink1, ink2, at;
out vec4 frag;

${NOISE}
// Bruit qui se transforme sur place : fondu entre deux tranches éloignées.
float morph(vec2 p, float z) {
  float k = floor(z), f = z - k; f = f * f * (3. - 2. * f);
  return mix(noise3(p + k * 17.31), noise3(p + (k + 1.) * 17.31), f);
}

vec4 tap(vec2 uv) { return texture(tex, vec2(uv.x, (uv.y - crop.x) / crop.y)); }

float rain(vec2 q, float size, float speed, float k) {
  q.x += q.y * .18; q *= size;
  float col = floor(q.x * 9.); float a = hash(ivec2(int(col), int(k)));
  float y = q.y * .9 - t * speed * (.8 + a * .5) + a * 31.;
  float b = hash(ivec2(int(col), int(floor(y)) + 57));
  float x = abs(fract(q.x * 9.) - .5), f = fract(y);
  return step(b, .5) * smoothstep(.07, .0, x) * smoothstep(0., .35, f) * smoothstep(.42, .36, f);
}

void main() {
  vec2 s = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y) / res;   // écran, origine en haut à gauche
  float asp = res.x / res.y;
  vec2 uv = (s - .5) / ${ZOOM.toFixed(2)} + .5 + shift;           // position dans le dessin
  vec2 q = vec2(uv.x * asp, uv.y);                               // même repère, en hauteurs d'écran
  vec4 add = vec4(0.);

  if (fx == 9) uv.y += (sin(t * .55 + q.x * 2.1 + phase) * .011 + sin(t * .34 - q.x * 3.7 + phase * 2.) * .006) * smoothstep(.36, .6, uv.y);
  if (fx == 5 && uv.y > y0) {
    float d = (uv.y - y0) / (1. - y0);
    uv.x += (sin(uv.y * 210. - t * 1.7) + sin(uv.y * 97. + t * 1.1) + (noise(vec2(q.x * 9., uv.y * 60. - t)) - .5) * 2.) * .0011 * (.25 + d);
  }
  if (fx == 11) {
    vec2 o = (uv - at.xy) * vec2(asp, 1.) / at.z; float in_ = smoothstep(.97, .6, length(o));
    float c = cos(.42), n = sin(.42); vec2 r = vec2(c * o.x - n * o.y, n * o.x + c * o.y);
    float wave = (noise(vec2(r.x * 2.6 - t * .09, r.y * 6.)) - .5) * .11 + (noise(vec2(r.x * 7. - t * .16, r.y * 13.)) - .5) * .045;
    uv += vec2(n, c) * wave * at.z * in_ / vec2(asp, 1.);
  }
  if (fx == 13) uv = (uv - .5) * (1. - .02 * (.5 + .5 * sin(t * .05))) + .5;

  vec4 c;
  if (fx == 12) {
    // Deux copies qui avancent le long du courant et se relaient : le flux ne s'arrête jamais.
    float a = noise(q * 1.25) * 13.19469;
    vec2 v = vec2(cos(a) / asp, sin(a)) * .045;
    float p1 = fract(t * .07), p2 = fract(t * .07 + .5);
    c = mix(tap(uv - v * (p1 - .5)), tap(uv - v * (p2 - .5)), abs(p1 * 2. - 1.));
  } else c = tap(uv);

  if (c.a < .003) discard;   // rien à cet endroit de ce plan : inutile de calculer sa brume

  if (starry > .5) add.rgb += color * stars(q) * smoothstep(y0, y0 * .6, uv.y) * .85;
  if (fx == 2) c *= .93 + .07 * sin(t * .22);
  if (fx == 3) {
    float band = smoothstep(y0 - .12, y0 + .1, uv.y) * smoothstep(y0 + .5, y0 + .12, uv.y);
    float m = noise3(vec2(q.x * 1.5 - t * .022, q.y * 5. + sin(t * .05) * .4)) * noise(vec2(q.x * .7 + t * .013, q.y * 2.3 + 9.));
    float k = smoothstep(.16, .5, m) * band * .6 * c.a;
    c.rgb = mix(c.rgb, color * c.a, k);
  }
  if (fx == 4) {
    float l = dot(c.rgb, vec3(.3, .59, .11));
    float g = one(vec2(q.x * 16. + t * .25, q.y * 190. - t * .5)) * one(vec2(q.x * 7. - t * .32, q.y * 90.));
    c.rgb += color * smoothstep(.38, .75, g) * smoothstep(.16, .5, l) * .42 * c.a;
    c.rgb *= 1. + (noise(vec2(q.x * 1.3 - t * .05, q.y * 2.)) - .5) * .16;
  }
  if (fx == 5) {
    float l = max(c.r, max(c.g, c.b));
    ivec2 cell = ivec2(floor(q * vec2(60., 48.)));
    float h = hash(cell), slow = sin(t * (.15 + h * .4) + h * 60.);
    if (uv.y < y0 && h > .55) c.rgb *= mix(1., .35, smoothstep(.55, .95, slow) * smoothstep(.48, .62, l));
    float r = rain(q, 1.6, 2.1, 1.) * .5 + rain(q + 3., 2.7, 2.6, 2.) * .32 + rain(q + 7., 4.4, 3., 3.) * .2;
    c.rgb = mix(c.rgb, color, r * mix(.42, .5, light));
  }
  if (fx == 6 && uv.y > y0) {
    float v = (uv.y - y0) / (1. - y0);
    float z = pow(v, 1. / 2.3) * 15. - t * .55, w = fwidth(pow(v, 1. / 2.3) * 15.);
    float x = (uv.x - .5) * asp / (mix(.32, 2.6, v) * .16), wx = fwidth(x);
    float dz = abs(fract(z + .5) - .5) / w, dx = abs(fract(x + .5) - .5) / wx, px = res.y * .0009;
    float line = max(smoothstep(px + .9, px - .1, dz) * smoothstep(.5, .25, w), smoothstep(px + .9, px - .1, dx) * smoothstep(.6, .25, wx));
    float halo = max(exp(-dz * dz / (px * px * 22.)), exp(-dx * dx / (px * px * 22.))) * .16;
    c.rgb = mix(c.rgb, color, clamp(line * .9 + halo, 0., 1.) * smoothstep(0., .02, v));
  }
  if (fx == 7) {
    for (int k = 0; k < 3; k++) {
      float f = float(k), u = q.x; vec3 ink = k == 0 ? ink0 : k == 1 ? ink1 : ink2;
      float y = (k == 0 ? .5 : k == 1 ? .42 : .35) + .13 + (noise(vec2(u * .9 + f * 11. + t * .012, f + t * .018)) - .5) * .45;
      float ray = .35 + .65 * noise(vec2(u * 26. + f * 50. + t * .16, f * 3. + t * .11));
      float len = (.22 + .3 * noise(vec2(u * 2.2 + 9. - t * .03, f * 5.))) * (.7 + ray * .5);
      float a = .5 * ray * min(1., noise(vec2(u * .7 + f * 23. - t * .021, 8. + t * .015)) * 1.5);
      float d = (q.y - (y - len)) / (len + .03);
      float e = d < 0. || d > 1. ? 0. : d < .75 ? d : d < .93 ? mix(.75, 1., (d - .75) / .18) : 1. - (d - .93) / .07;
      vec3 g = mix(ink, vec3(1.), .25 * smoothstep(.75, .93, d)) * a * e;
      if (light > .5) c.rgb *= mix(vec3(1.), ink, a * e); else c.rgb = 1. - (1. - c.rgb) * (1. - g);
    }
  }
  if (fx == 8) {
    float f = morph(q * 2.742, t * .022) , v = (f - .14) / .74 * 24., w = fwidth(v);
    float n = floor(v + .5), d = abs(v - n) / w; bool major = mod(n, 4.) < .5;
    float half_ = res.y * (major ? .0013 : .0006);
    float line = smoothstep(half_ + .7, half_ - .7, d) * step(.5, n) * step(n, 23.5);
    c.rgb = mix(c.rgb, mix(color, ink0, pow(clamp(n / 24., 0., 1.), 1.5)), line * (major ? .75 : .34));
  }
  if (fx == 10) {
    vec2 o = (uv - at.xy) * vec2(asp, 1.); float cc = cos(.42), n = sin(.42);
    vec2 r = vec2(cc * o.x - n * o.y, (n * o.x + cc * o.y) / .2);
    float a = atan(r.y, r.x), m = length(r) / at.z;
    float g = noise(vec2(a * 9. - t * .25 / m, m * 60.));
    c.rgb *= .75 + .6 * g; c.rgb += color * c.a * smoothstep(.66, .85, g) * .3;
  }
  if (fx == 13) c.rgb *= 1. + (noise(q * .9 - t * .02) - .5) * .12;

  // Noirs profonds et atténuation : affines, donc exacts plan par plan. Puis un tramage d'un demi-niveau contre les bandes.
  c.rgb = max(vec3(0.), c.rgb - black * c.a) / (1. - black) + add.rgb;
  c.rgb = mix(c.rgb, vec3(light) * c.a, dim);
  float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  if (any(greaterThan(c.rgb, vec3(.0005)))) c.rgb += (n - .5) / 255.;
  frag = vec4(max(c.rgb, 0.), c.a);
}`;
