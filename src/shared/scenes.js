// Les scènes dessinées. Déterministes : même graine, même image.
import { mix, rgba } from './color.js';

export function rng(seed) {
  let a = (seed * 2654435761 + 1013904223) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Bruit de valeur 2D lissé, 4 octaves, renvoie environ 0..1. */
export function noise2(seed) {
  // Appelée des centaines de milliers de fois par image : pas de tableau temporaire ici.
  const salt = Math.imul(seed + 1, 1274126177);
  const mixed = (x, y) => {
    let v = x ^ y ^ salt;
    v = Math.imul(v ^ (v >>> 13), 1274126177);
    return ((v ^ (v >>> 16)) >>> 0) / 4294967296;
  };
  const one = (x, y) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = x - xi;
    const fy = y - yi;
    const u = fx * fx * (3 - 2 * fx);
    const v = fy * fy * (3 - 2 * fy);
    const [x0, x1] = [Math.imul(xi, 374761393), Math.imul(xi + 1, 374761393)];
    const [y0, y1] = [Math.imul(yi, 668265263), Math.imul(yi + 1, 668265263)];
    return (mixed(x0, y0) * (1 - u) + mixed(x1, y0) * u) * (1 - v) + (mixed(x0, y1) * (1 - u) + mixed(x1, y1) * u) * v;
  };
  return (x, y, oct = 4) => {
    let sum = 0;
    let total = 0;
    for (let i = 0, amp = 1, k = 1; i < oct; i++, amp /= 2, k *= 2) {
      sum += one(x * k, y * k) * amp;
      total += amp;
    }
    return sum / total;
  };
}

function sky(ctx, w, h, stops, to = h, from = 0) {
  const g = ctx.createLinearGradient(0, from, 0, to);
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  ctx.fillStyle = g;
  ctx.fillRect(0, from, w, h - from);
}

function glow(ctx, x, y, r, color, a = 0.5) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, a));
  g.addColorStop(0.4, rgba(color, a * 0.35));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function disc(ctx, x, y, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** Sans ctx : les étoiles seront animées ailleurs, mais le tirage au sort avance pareil et la suite du dessin ne bouge pas. */
function stars(ctx, w, h, rand, color, n) {
  for (let i = 0; i < n; i++) {
    const [x, y, r, a] = [rand() * w, rand() * h, (0.4 + rand() ** 4 * 1.6) * (Math.min(w, h) / 1100), 0.15 + rand() * 0.6];
    if (ctx) disc(ctx, x, y, r, rgba(color, a));
  }
}

/** Silhouette remplie sous une courbe y(x). */
function hill(ctx, w, h, y, fill) {
  const step = Math.max(2, w / 700);
  ctx.beginPath();
  ctx.moveTo(-5, h + 5);
  for (let x = -5; x <= w + step; x += step) ctx.lineTo(x, y(x));
  ctx.lineTo(w + 5, h + 5);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

/** Chaque scène appelle cut(effet, profondeur) entre ses plans. Pour une image fixe, cut ne fait
 * rien ; pour un fond animé (live.js), il détache le plan qui vient d'être dessiné. */
export const scenes = {
  terraces(ctx, w, h, p, rand, noise, light, cut) {
    const horizon = h * 0.36;
    const top = light ? mix(p.bg, p.blue, 0.25) : mix(p.bg, '#000000', 0.25);
    const low = mix(p.bg, p.main, light ? 0.35 : 0.55);
    sky(ctx, w, h, [top, mix(p.bg, p.second, 0.28), low], horizon * 1.15);
    cut('sky', 0);
    const sx = w * (0.3 + rand() * 0.4);
    glow(ctx, sx, horizon * 0.72, h * 0.6, p.main, 0.55);
    disc(ctx, sx, horizon * 0.72, h * 0.052, mix(p.main, '#ffffff', 0.45));
    cut('glow', 0.06);
    for (let i = 0; i < 3; i++) {
      hill(ctx, w, h, (x) => horizon * (0.72 + i * 0.12) + (0.5 - noise(x / h * (1.6 + i) + i * 20, i * 7)) * h * 0.2, mix(low, p.bg, 0.35 + i * 0.22));
    }
    cut('mist', 0.18, { color: low, y: 0.3 });
    // Les terrasses : chaque marche est une nappe d'eau qui renvoie le ciel, bordée d'une digue.
    const steps = 11;
    const lines = [];
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1);
      const base = horizon * 1.02 + (h * 1.02 - horizon) * t ** 1.45;
      const amp = h * (0.02 + 0.17 * t);
      const freq = 2 - t * 0.9;
      lines.push((x) => base + (noise((x / h) * freq + 3, i * 0.42, 2) - 0.5) * 2 * amp);
    }
    lines.forEach((y, i) => {
      const t = i / (steps - 1);
      const wet = noise(i * 1.7, 4, 1) > 0.3;
      const g = ctx.createLinearGradient(sx - w * 0.55, 0, sx + w * 0.55, 0);
      const field = mix(mix(p.bg, p.green, light ? 0.45 : 0.4), p.bg, t * 0.55);
      const far = wet ? mix(p.bg, p.blue, 0.28 - t * 0.12) : field;
      const lit = wet ? mix(p.main, p.bg, 0.12 + t * 0.5) : mix(field, p.main, 0.22 * (1 - t));
      g.addColorStop(0, far); g.addColorStop(0.5, lit); g.addColorStop(1, far);
      hill(ctx, w, h, y, g);
      // La digue : un trait sombre épais et son liseré éclairé.
      const wall = h * (0.004 + 0.024 * t);
      const step = Math.max(2, w / 700);
      for (const [dy, lw, col] of [[wall / 2, wall, mix(p.bg, light ? p.green : '#000000', light ? 0.6 : 0.35)], [0, Math.max(1, wall * 0.16), mix(p.green, p.main, 0.3)]]) {
        ctx.beginPath();
        for (let x = -5; x <= w + step; x += step) ctx.lineTo(x, y(x) + dy);
        ctx.lineWidth = lw;
        ctx.strokeStyle = col;
        ctx.stroke();
      }
      if (wet && t > 0.1) {
        // Jeunes pousses alignées dans l'eau.
        const next = lines[i + 1];
        const gap = h * (0.008 + 0.022 * t);
        ctx.strokeStyle = rgba(light ? mix(p.green, p.bg, 0.2) : mix(p.green, p.bg, 0.35), 0.75);
        ctx.lineWidth = Math.max(1, h * 0.0012 * (1 + t));
        ctx.beginPath();
        for (let row = 1; row < 4; row++) {
          for (let x = rand() * gap; x < w; x += gap) {
            const yy = y(x) + wall + row * gap * 0.75;
            if (noise(x / h * 2.4, i * 3.1, 2) < 0.44 || (next && yy + gap > next(x))) continue;
            const s = gap * 0.42;
            ctx.moveTo(x, yy); ctx.lineTo(x - s * 0.5, yy - s);
            ctx.moveTo(x, yy); ctx.lineTo(x + s * 0.4, yy - s * 1.1);
          }
        }
        ctx.stroke();
      }
      if (i === 3 || i === 7 || i === steps - 1) cut('water', 0.3 + t * 0.7, { color: p.main });
    });
  },

  ridges(ctx, w, h, p, rand, noise, light, cut) {
    const mist = mix(p.bg, p.main, light ? 0.18 : 0.42);
    sky(ctx, w, h, [mix(p.bg, light ? p.blue : '#000000', 0.2), mix(p.bg, p.second, 0.25), mist], h * 0.62);
    if (!light) stars(cut.live ? null : ctx, w, h * 0.4, rand, p.fg, 160);
    cut('sky', 0, { color: p.fg, y: 0.42, stars: !light });
    const [mx, my, mr] = [w * (0.2 + rand() * 0.6), h * 0.24, h * 0.075];
    glow(ctx, mx, my, h * 0.5, p.main, 0.35);
    disc(ctx, mx, my, mr, light ? '#ffffff' : mix(p.fg, p.main, 0.35));
    cut('glow', 0.05);
    const n = 7;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const y = (x) => h * (0.38 + t * 0.5) + (0.5 - noise((x / h) * (1.1 + t * 1.4) + i * 31, i * 9, 5)) * h * (0.42 - t * 0.14);
      const g = ctx.createLinearGradient(0, h * (0.25 + t * 0.45), 0, h * (0.62 + t * 0.5));
      const body = mix(mist, light ? mix(p.fg, p.green, 0.4) : mix(p.bg, '#000000', 0.35), 0.18 + t * 0.8);
      g.addColorStop(0, body);
      g.addColorStop(1, mix(body, mist, 0.55 * (1 - t)));
      hill(ctx, w, h, y, g);
      if (i >= n - 2) {
        // Une lisière de sapins sur les deux crêtes de devant.
        ctx.fillStyle = body;
        for (let x = 0; x < w; x += h * (0.008 + rand() * 0.012)) {
          const s = h * (0.02 + rand() * 0.035) * (i === n - 1 ? 1.5 : 1);
          const b = y(x) + s * 0.25;
          ctx.beginPath(); ctx.moveTo(x, b - s); ctx.lineTo(x + s * 0.2, b); ctx.lineTo(x - s * 0.2, b); ctx.fill();
        }
      }
      if (i !== 0 && i !== 2) cut(i === n - 1 ? 'plain' : 'mist', 0.12 + t * 0.88, { color: mist, y: 0.38 + t * 0.4 });
    }
  },

  city(ctx, w, h, p, rand, _noise, light, cut) {
    const haze = mix(p.bg, p.magenta, light ? 0.25 : 0.4);
    const ground = h * 0.8;
    sky(ctx, w, h, [mix(p.bg, light ? p.blue : '#000000', 0.3), p.bg, haze], ground);
    if (!light) stars(ctx, w, h * 0.45, rand, p.fg, 120);
    glow(ctx, w * (0.25 + rand() * 0.5), ground, h * 0.8, p.main, 0.4);
    const neons = [p.main, p.cyan, p.magenta, p.red, p.yellow];
    for (let layer = 0; layer < 4; layer++) {
      const t = layer / 3;
      const body = mix(haze, light ? mix(p.fg, p.blue, 0.4) : mix(p.bg, '#000000', 0.45), 0.25 + t * 0.72);
      for (let x = -h * 0.05; x < w;) {
        const bw = h * (0.045 + rand() * 0.075) * (0.75 + t * 0.5);
        const bh = h * (0.16 + rand() ** 1.6 * 0.42) * (1.12 - t * 0.38);
        const y = ground - bh;
        ctx.fillStyle = body;
        ctx.fillRect(x, y, bw, h - y);
        if (rand() < 0.3) ctx.fillRect(x + bw * 0.46, y - bh * 0.13, Math.max(1, h * 0.002), bh * 0.13);
        const cell = h * (0.0075 + t * 0.004);
        for (let wy = y + cell; wy < ground - cell; wy += cell * 1.9) {
          for (let wx = x + cell * 0.8; wx < x + bw - cell; wx += cell * 1.6) {
            if (rand() > 0.24 + t * 0.06) continue;
            ctx.fillStyle = rgba(rand() < 0.82 ? mix(p.yellow, p.fg, 0.35) : neons[Math.floor(rand() * 5)], 0.18 + t * 0.5 * rand() + 0.1);
            ctx.fillRect(wx, wy, cell * 0.8, cell);
          }
        }
        if (layer > 1 && rand() < 0.22) {
          // Enseigne verticale au néon.
          const c = neons[Math.floor(rand() * 5)];
          const [sx, sy, sw, sh] = [x + bw * 0.75, y + bh * 0.15, h * 0.012, h * (0.06 + rand() * 0.07)];
          glow(ctx, sx + sw / 2, sy + sh / 2, sh * 1.3, c, 0.4);
          ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, h * 0.002);
          ctx.strokeRect(sx, sy, sw, sh);
          ctx.fillStyle = mix(c, '#ffffff', 0.4);
          for (let q = sy + sw * 0.5; q < sy + sh - sw * 0.6; q += sw) ctx.fillRect(sx + sw * 0.28, q, sw * 0.45, sw * 0.5);
        }
        x += bw + (rand() < 0.3 ? h * 0.012 : 0);
      }
    }
    // Chaussée mouillée : on y retourne la ville.
    ctx.save();
    ctx.translate(0, ground * 2); ctx.scale(1, -1);
    ctx.globalAlpha = 0.5;
    ctx.drawImage(ctx.canvas, 0, ground - (h - ground), w, h - ground, 0, ground - (h - ground), w, h - ground);
    ctx.restore();
    const g = ctx.createLinearGradient(0, ground, 0, h);
    const wet = light ? p.bg : mix(p.bg, '#000000', 0.4);
    g.addColorStop(0, rgba(wet, 0.35)); g.addColorStop(1, rgba(wet, 0.92));
    ctx.fillStyle = g; ctx.fillRect(0, ground, w, h - ground);
    for (let i = 0; i < 130; i++) {
      ctx.fillStyle = rgba(neons[i % 5], 0.05 + rand() * 0.18);
      ctx.fillRect(rand() * w, ground + rand() ** 1.5 * (h - ground), h * (0.02 + rand() * 0.09), Math.max(1, h * 0.0016));
    }
    cut('city', 0.35, { color: light ? p.blue : mix(p.fg, p.cyan, 0.4), y: 0.8, light });
    if (cut.live) return;
    ctx.strokeStyle = rgba(p.fg, light ? 0.18 : 0.09);
    ctx.lineWidth = Math.max(1, h * 0.0009);
    ctx.beginPath();
    for (let i = 0; i < (w / h) * 260; i++) {
      const [x, y, l] = [rand() * w * 1.1, rand() * h, h * (0.015 + rand() * 0.045)];
      ctx.moveTo(x, y); ctx.lineTo(x - l * 0.18, y + l);
    }
    ctx.stroke();
  },

  sunset(ctx, w, h, p, rand, noise, light, cut) {
    const horizon = h * 0.6;
    sky(ctx, w, h, [mix(p.bg, light ? p.blue : '#000000', 0.35), p.bg, mix(p.bg, p.magenta, 0.55), mix(p.main, p.red, 0.4)], horizon);
    if (!light) stars(cut.live ? null : ctx, w, horizon * 0.7, rand, p.fg, 220);
    cut('sky', 0, { color: p.fg, y: 0.44, stars: !light });
    const [cx, r] = [w / 2, h * 0.27];
    const cy = horizon - r * 0.42;
    glow(ctx, cx, cy, r * 2.6, p.main, 0.5);
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx - r, cy - r, r * 2, r * 0.72);
    // Les fentes s'élargissent en descendant vers l'horizon.
    for (let i = 0; i < 8; i++) ctx.rect(cx - r, cy + r * (-0.265 + i * 0.105), r * 2, r * (0.09 - i * 0.009));
    ctx.clip();
    const g = ctx.createLinearGradient(0, cy - r, 0, cy + r);
    g.addColorStop(0, p.yellow); g.addColorStop(0.5, p.red); g.addColorStop(1, p.magenta);
    disc(ctx, cx, cy, r, g);
    ctx.restore();
    cut('glow', 0.08);
    for (const [k, amt] of [[0, 0.45], [1, 0.75]]) {
      hill(ctx, w, h, (x) => {
        const side = Math.abs(x - cx) / (w / 2);
        return horizon - Math.max(0, noise((x / h) * 3 + k * 40, k, 4) - 0.28) * h * 0.42 * Math.min(1, side * 1.5) * (1 - k * 0.35);
      }, mix(mix(p.bg, p.magenta, 0.4), mix(p.bg, '#000000', light ? 0.05 : 0.5), amt));
      cut('plain', 0.2 + k * 0.2);
    }
    sky(ctx, w, h, [mix(p.bg, p.magenta, 0.35), light ? p.bg : mix(p.bg, '#000000', 0.5)], h, horizon);
    cut('grid', 0.5, { color: p.cyan, y: 0.6 });
    if (!cut.live) for (const [lw, a] of [[h * 0.008, 0.16], [h * 0.0018, 0.95]]) {
      ctx.strokeStyle = rgba(p.cyan, a); ctx.lineWidth = Math.max(1, lw);
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const yy = horizon + (h - horizon) * (i / 15) ** 2.3;
        ctx.moveTo(0, yy); ctx.lineTo(w, yy);
      }
      const spread = h * 0.16;
      for (let i = -40; i <= 40; i++) { ctx.moveTo(cx + i * spread * 0.32, horizon); ctx.lineTo(cx + i * spread * 2.6, h); }
      ctx.stroke();
    }
    glow(ctx, cx, horizon, h * 0.5, p.red, 0.28);
    cut('glow', 0.1);
  },

  aurora(ctx, w, h, p, rand, noise, light, cut) {
    sky(ctx, w, h, [mix(p.bg, light ? p.blue : '#000000', 0.35), p.bg, mix(p.bg, p.blue, 0.3)]);
    if (!light) stars(cut.live ? null : ctx, w, h * 0.75, rand, p.fg, 420);
    cut('aurora', 0.1, { color: p.fg, y: 0.75, stars: !light, light, inks: [p.green, p.main, p.magenta] });
    if (!cut.live) {
      ctx.save();
      ctx.globalCompositeOperation = light ? 'multiply' : 'screen';
      const step = Math.max(2, h / 420);
      [[p.green, 0.5, 0], [p.main, 0.42, 1], [p.magenta, 0.35, 2]].forEach(([c, base, k]) => {
        for (let x = 0; x < w; x += step) {
          const u = x / h;
          const y = h * (base + 0.13 + (noise(u * 0.9 + k * 11, k, 2) - 0.5) * 0.45);
          const ray = 0.35 + 0.65 * noise(u * 26 + k * 50, k * 3, 2);
          const len = h * (0.22 + 0.3 * noise(u * 2.2 + 9, k * 5, 2)) * (0.7 + ray * 0.5);
          const a = 0.5 * ray * Math.min(1, noise(u * 0.7 + k * 23, 8, 2) * 1.5);
          const g = ctx.createLinearGradient(0, y - len, 0, y + h * 0.03);
          g.addColorStop(0, rgba(c, 0)); g.addColorStop(0.75, rgba(c, a * 0.75)); g.addColorStop(0.93, rgba(mix(c, '#ffffff', 0.25), a)); g.addColorStop(1, rgba(c, 0));
          ctx.fillStyle = g;
          ctx.fillRect(x, y - len, step + 0.6, len + h * 0.03);
        }
      });
      ctx.restore();
    }
    for (let i = 0; i < 3; i++) {
      hill(ctx, w, h, (x) => h * (0.77 + i * 0.075) + (0.5 - noise((x / h) * (1.5 + i * 0.6) + i * 17, i + 3, 5)) * h * 0.2, mix(mix(p.bg, p.blue, 0.25), light ? p.dim : mix(p.bg, '#000000', 0.55), 0.3 + i * 0.34));
      cut('plain', 0.3 + i * 0.35);
    }
  },

  contours(ctx, w, h, p, rand, noise, light, cut) {
    ctx.fillStyle = light ? p.bg : mix(p.bg, '#000000', 0.12);
    ctx.fillRect(0, 0, w, h);
    cut('contours', 0.5, { color: p.dim, inks: [p.main, p.main, p.main], light });
    if (!cut.live) {
      const cell = h / 170;
      const [cols, rows] = [Math.ceil(w / cell) + 1, Math.ceil(h / cell) + 1];
      const f = new Float32Array(cols * rows);
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) f[y * cols + x] = noise(x / 62, y / 62, 3);
      const levels = 24;
      for (let l = 1; l < levels; l++) {
        const v = 0.14 + (l / levels) * 0.74;
        const major = l % 4 === 0;
        ctx.beginPath();
        for (let y = 0; y < rows - 1; y++) {
          for (let x = 0; x < cols - 1; x++) {
            const i = y * cols + x;
            const [a, b, c, d] = [f[i], f[i + 1], f[i + cols + 1], f[i + cols]];
            // La ligne ne traverse pas cette case : le cas de loin le plus fréquent.
            const above = a > v;
            if (above === b > v && above === c > v && above === d > v) continue;
            const pts = [];
            if (a > v !== b > v) pts.push([x + (v - a) / (b - a), y]);
            if (b > v !== c > v) pts.push([x + 1, y + (v - b) / (c - b)]);
            if (c > v !== d > v) pts.push([x + (v - d) / (c - d), y + 1]);
            if (d > v !== a > v) pts.push([x, y + (v - a) / (d - a)]);
            for (let q = 0; q + 1 < pts.length; q += 2) {
              ctx.moveTo(pts[q][0] * cell, pts[q][1] * cell);
              ctx.lineTo(pts[q + 1][0] * cell, pts[q + 1][1] * cell);
            }
          }
        }
        const t = l / levels;
        ctx.lineCap = 'round';
        ctx.lineWidth = h * (major ? 0.0026 : 0.0012);
        ctx.strokeStyle = rgba(mix(p.dim, p.main, t ** 1.5), (major ? 0.75 : 0.34) * (light ? 0.9 : 1));
        ctx.stroke();
      }
    }
    // Quelques sommets relevés au triangle, comme sur une carte.
    for (let i = 0; i < 9; i++) {
      const [x, y, s] = [rand() * w, rand() * h, h * 0.008];
      ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s, y + s * 0.8); ctx.lineTo(x - s, y + s * 0.8); ctx.closePath();
      ctx.fillStyle = i % 3 ? p.main : p.second; ctx.fill();
    }
    cut('plain', 1);
  },

  waves(ctx, w, h, p, rand, noise, light, cut) {
    const low = mix(p.bg, p.second, light ? 0.3 : 0.35);
    sky(ctx, w, h, [mix(p.bg, light ? '#ffffff' : '#000000', 0.2), low]);
    cut('sky', 0);
    const sx = w * (0.55 + rand() * 0.3);
    glow(ctx, sx, h * 0.34, h * 0.7, p.main, 0.35);
    disc(ctx, sx, h * 0.34, h * 0.16, mix(p.main, p.bg, 0.08));
    cut('glow', 0.08);
    // Écailles seigaiha, de plus en plus grandes vers le bas.
    const r = h * 0.115;
    let row = 0;
    for (let y = h * 0.52; y < h + r * 1.5; y += r * 0.42, row++) {
      const t = Math.min(1, (y - h * 0.52) / (h * 0.5));
      for (let x = (row % 2 ? 0 : -r); x < w + r * 2; x += r * 2) {
        const yy = y + (noise(x / h * 1.3, 2, 2) - 0.5) * h * 0.16;
        const tone = noise(x / h * 2 + 5, row * 0.3, 2);
        const c = tone > 0.62 ? p.main : tone > 0.5 ? p.second : p.blue;
        for (let k = 0; k < 5; k++) {
          const body = mix(p.bg, c, k % 2 ? (light ? 0.12 : 0.1) : (light ? 0.5 : 0.62) - t * 0.25);
          disc(ctx, x, yy, r * (1 - k * 0.2), body);
        }
      }
      if (row % 3 === 2 || y + r * 0.42 >= h + r * 1.5) cut('swell', 0.25 + t * 0.75, { phase: row });
    }
  },

  orbits(ctx, w, h, p, rand, _noise, light, cut) {
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, w, h);
    stars(cut.live ? null : ctx, w, h, rand, p.fg, Math.round((w / h) * 260));
    cut('sky', 0.05, { color: p.fg, y: 1.1, stars: true });
    const [cx, cy, r] = [w * (w > h ? 0.68 : 0.5), h * 0.5, Math.min(w, h) * 0.24];
    const tilt = -0.42;
    glow(ctx, cx, cy, r * 2.6, p.main, light ? 0.25 : 0.22);
    const ring = (front) => {
      ctx.save();
      ctx.translate(cx, cy); ctx.rotate(tilt);
      for (let i = 0; i < 46; i++) {
        const rr = r * (1.35 + i * 0.026);
        if (i > 25 && i < 30) continue;
        ctx.beginPath();
        ctx.ellipse(0, 0, rr, rr * 0.2, 0, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2);
        ctx.lineWidth = r * 0.013;
        ctx.strokeStyle = rgba(i < 26 ? mix(p.main, p.fg, rand() * 0.5) : p.second, 0.2 + rand() * 0.6);
        ctx.stroke();
      }
      ctx.restore();
    };
    ring(false);
    cut('ring', 0.4, { color: p.fg, at: [cx / w, cy / h, r / h] });
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
    ctx.translate(cx, cy); ctx.rotate(tilt);
    for (let y = -r; y < r;) {
      const b = r * (0.03 + rand() * 0.13);
      ctx.fillStyle = mix(mix(p.surface, p.main, rand() * 0.75), p.fg, rand() * 0.18);
      ctx.fillRect(-r * 1.1, y, r * 2.2, b + 1);
      y += b;
    }
    ctx.restore();
    const g = ctx.createRadialGradient(cx - r * 0.5, cy - r * 0.55, r * 0.2, cx - r * 0.2, cy - r * 0.2, r * 1.35);
    g.addColorStop(0, rgba('#ffffff', 0.14)); g.addColorStop(0.45, rgba('#000000', 0.12)); g.addColorStop(1, rgba('#000000', 0.88));
    disc(ctx, cx, cy, r, g);
    cut('planet', 0.4, { at: [cx / w, cy / h, r / h] });
    ring(true);
    cut('ring', 0.4, { color: p.fg, at: [cx / w, cy / h, r / h] });
    disc(ctx, cx - r * 2.3, cy - r * 0.9, r * 0.09, mix(p.second, p.fg, 0.4));
    disc(ctx, cx + r * 1.2, cy - r * 1.45, r * 0.05, p.dim);
    cut('plain', 0.9);
  },

  flow(ctx, w, h, p, rand, noise, light, cut) {
    ctx.fillStyle = light ? p.bg : mix(p.bg, '#000000', 0.2);
    ctx.fillRect(0, 0, w, h);
    const inks = [p.main, p.red, p.yellow, p.green, p.blue, p.second];
    ctx.lineCap = 'round';
    const n = Math.round((w / h) * 900);
    for (let i = 0; i < n; i++) {
      let [x, y] = [rand() * w * 1.1 - w * 0.05, rand() * h * 1.1 - h * 0.05];
      const zone = noise(x / h * 1.1 + 40, y / h * 1.1, 2);
      const c = inks[Math.min(5, Math.floor(Math.max(0, zone - 0.2) * 1.65 * 6))];
      ctx.beginPath(); ctx.moveTo(x, y);
      const len = 30 + rand() * 90;
      for (let s = 0; s < len; s++) {
        const a = noise(x / h * 1.25, y / h * 1.25, 2) * Math.PI * 4.2;
        x += Math.cos(a) * h * 0.005; y += Math.sin(a) * h * 0.005;
        ctx.lineTo(x, y);
      }
      ctx.lineWidth = h * (0.001 + rand() ** 3 * 0.0085);
      ctx.strokeStyle = rgba(mix(c, p.bg, rand() * 0.5), 0.85);
      ctx.stroke();
    }
    cut('flow', 0.6);
  },
};
