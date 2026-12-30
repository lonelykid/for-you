/* ────────────────────────────────────────────────────────────────
   Зимняя долина. Рисуется кодом, без картинок: небо, горы, лес,
   дом со светом в окне и две цепочки следов, которые ведут к двери.
   Одна и та же долина живёт на первом экране, в шаре и в финале.
   ──────────────────────────────────────────────────────────────── */

window.Valley = (() => {
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  /* Предсказуемый «случай»: пейзаж всегда выглядит одинаково */
  function random(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function gradient(ctx, x0, y0, x1, y1, stops) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    stops.forEach(([p, c]) => g.addColorStop(p, c));
    return g;
  }

  function glow(ctx, x, y, r, stops, squash = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, squash);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    stops.forEach(([p, c]) => g.addColorStop(p, c));
    ctx.fillStyle = g;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  }

  /* Размеры и опорные точки сцены */
  function measure(w, h, o = {}) {
    const s = o.scale || clamp(Math.min(w / 390, h / 800), 0.8, 1.45);
    const houseW = 104 * s;
    const hx = w * (o.houseX || 0.5);
    const base = h * (o.ground || 0.8);
    const near = (x) =>
      base + 34 * s * (1 - Math.exp(-(((x - hx) / (150 * s)) ** 2))) +
      7 * s * Math.sin(x / (62 * s) + 1.2);
    const houseX = hx - houseW * 0.44;
    const houseY = near(hx) + 9 * s;
    return {
      w, h, s, hx, base, near, houseW, houseX, houseY,
      window: { x: houseX + houseW * 0.21, y: houseY - houseW * 0.17 },
      chimney: { x: houseX + houseW * 0.7, y: houseY - houseW * 0.74 },
    };
  }

  /* ── Небо ─────────────────────────────────────────── */
  function sky(ctx, m, o) {
    const { w, h, s } = m;
    const rnd = random(11);
    const horizon = m.base / h;
    ctx.fillStyle = gradient(ctx, 0, 0, 0, h, [
      [0, "#04060e"],
      [horizon * 0.42, "#0a1130"],
      [horizon * 0.72, "#1c2150"],
      [horizon * 0.88, "#472147"],
      [horizon, "#6d2c45"],
      [1, "#1a1230"],
    ]);
    ctx.fillRect(0, 0, w, h);

    /* мягкая полоса Млечного Пути */
    ctx.save();
    ctx.translate(w * 0.62, h * 0.24);
    ctx.rotate(-0.62);
    for (let i = 0; i < 16; i++) {
      glow(ctx, (rnd() - 0.5) * Math.max(w, h) * 0.95, (rnd() - 0.5) * 50 * s, (60 + rnd() * 90) * s,
        [[0, "rgba(132,142,214,.07)"], [1, "rgba(132,142,214,0)"]], 0.55);
    }
    ctx.restore();

    const count = Math.round(clamp((w * h) / 1500, 60, 620));
    for (let i = 0; i < count; i++) {
      const y = rnd() ** 1.35 * h * horizon * 0.92;
      const big = rnd() > 0.93;
      ctx.globalAlpha = (0.25 + rnd() * 0.7) * (1 - (y / (h * horizon)) * 0.6);
      ctx.fillStyle = rnd() > 0.8 ? "#ffe7c4" : "#dfe6ff";
      ctx.beginPath();
      ctx.arc(rnd() * w, y, (big ? 1.25 : 0.4 + rnd() * 0.5) * (0.8 + s * 0.2), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (o.moon !== false) {
      const x = w * (o.moonX || 0.2), y = h * (o.moonY || 0.115), r = 23 * s;
      glow(ctx, x, y, r * 9, [[0, "rgba(190,204,255,.34)"], [0.22, "rgba(150,168,240,.13)"], [1, "rgba(120,140,220,0)"]]);
      const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
      g.addColorStop(0, "#fffdf4");
      g.addColorStop(0.7, "#ece7dc");
      g.addColorStop(1, "#c3c5d8");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      ctx.fillStyle = "rgba(140,146,182,.2)";
      [[-0.3, 0.1, 0.24], [0.22, -0.32, 0.17], [0.34, 0.3, 0.2], [-0.05, 0.52, 0.12], [-0.42, -0.36, 0.1]].forEach(([dx, dy, k]) => {
        ctx.beginPath(); ctx.arc(x + dx * r, y + dy * r, k * r, 0, TAU); ctx.fill();
      });
    }
  }

  /* ── Горы ─────────────────────────────────────────── */
  function ridge(rnd, w, y, amp, rough) {
    let pts = [[0, y + (rnd() - 0.5) * amp], [w * 0.5, y - amp * (0.3 + rnd() * 0.4)], [w, y + (rnd() - 0.5) * amp]];
    let a = amp;
    while (w / (pts.length - 1) > 5) {
      const next = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
        next.push(pts[i], [(x0 + x1) / 2, (y0 + y1) / 2 + (rnd() - 0.5) * a]);
      }
      next.push(pts[pts.length - 1]);
      pts = next;
      a *= rough;
    }
    return pts;
  }

  function mountains(ctx, m) {
    const { w, h, s } = m;
    const draw = (seed, y, amp, top, bottom, snow) => {
      const rnd = random(seed);
      const pts = ridge(rnd, w, y, amp, 0.52);
      ctx.beginPath();
      ctx.moveTo(0, h);
      pts.forEach(([x, py]) => ctx.lineTo(x, py));
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = gradient(ctx, 0, y - amp, 0, y + amp * 1.5, [[0, top], [1, bottom]]);
      ctx.fill();
      /* освещённые луной снежные склоны */
      ctx.save();
      ctx.clip();
      ctx.lineCap = "round";
      for (let i = 1; i < pts.length - 1; i++) {
        const lit = pts[i][1] < pts[i - 1][1];        // луна слева
        if (rnd() > (lit ? 0.9 : 0.34)) continue;
        const height = clamp((y + amp * 0.35 - pts[i][1]) / amp, 0.12, 1.2);
        const len = (6 + rnd() * 26) * s * height, side = lit ? -1 : 1;
        ctx.globalAlpha = (lit ? 1 : 0.45) * (0.35 + rnd() * 0.65);
        ctx.lineWidth = (1 + rnd() * 2.6) * s;
        ctx.strokeStyle = gradient(ctx, 0, pts[i][1], 0, pts[i][1] + len, [[0, snow], [1, "rgba(180,192,240,0)"]]);
        ctx.beginPath();
        ctx.moveTo(pts[i][0], pts[i][1]);
        ctx.quadraticCurveTo(pts[i][0] + side * len * 0.1, pts[i][1] + len * 0.5, pts[i][0] + side * len * (0.2 + rnd() * 0.5), pts[i][1] + len);
        ctx.stroke();
      }
      ctx.restore();
    };
    draw(5, m.base - 128 * s, 92 * s, "#39396f", "#5a2c52", "rgba(205,214,255,.36)");
    draw(23, m.base - 74 * s, 62 * s, "#262a5a", "#3b2349", "rgba(180,192,245,.24)");
  }

  /* ── Ель ──────────────────────────────────────────── */
  function fir(ctx, rnd, x, y, size, look) {
    const tiers = Math.max(5, Math.round(size / 13));
    const half = size * (look.slim || 0.27);
    ctx.fillStyle = look.trunk;
    ctx.fillRect(x - size * 0.018, y - size * 0.1, size * 0.036, size * 0.12);
    for (let i = 0; i < tiers; i++) {
      const t = i / tiers;
      const top = y - size * lerp(0.44, 1, t);
      const bot = y - size * lerp(0.05, 0.86, t);
      const r = half * (1 - t) ** 0.86 + size * 0.022;
      const teeth = clamp(Math.round(r / 3.4), 3, 13);
      const edge = [];
      for (let k = 0; k <= teeth * 2; k++) {
        const u = k / (teeth * 2) * 2 - 1;
        const droop = (1 - Math.abs(u)) * -size * 0.022;
        edge.push([x + u * r * (0.94 + rnd() * 0.12), bot + droop + (k % 2 ? -size * 0.022 : size * 0.008) * (0.6 + rnd() * 0.7)]);
      }
      ctx.fillStyle = gradient(ctx, 0, top, 0, bot, [[0, look.dark], [1, look.body]]);
      ctx.beginPath();
      ctx.moveTo(x, top);
      edge.forEach(([ex, ey]) => ctx.lineTo(ex, ey));
      ctx.closePath();
      ctx.fill();
      if (!look.snow) continue;
      /* снег лежит на кончиках лап, гуще со стороны луны */
      ctx.fillStyle = look.snow;
      for (let k = 0; k < edge.length; k++) {
        const left = edge[k][0] < x;
        if (rnd() > (left ? 0.86 : 0.5)) continue;
        const px = lerp(x, edge[k][0], 0.86), py = lerp(top, edge[k][1], 0.88);
        ctx.globalAlpha = (left ? 0.85 : 0.45) * (0.5 + rnd() * 0.5);
        ctx.beginPath();
        ctx.ellipse(px, py, size * 0.026 * (0.7 + rnd() * 0.8), size * 0.0105, left ? -0.5 : 0.5, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  /* ── Дальний лес и деревня ─────────────────────────── */
  function forest(ctx, m, o) {
    const { w, h, s } = m;
    const rnd = random(77);
    const line = (x) => m.base - 22 * s + 12 * s * Math.sin(x / (120 * s) + 0.6) + 6 * s * Math.sin(x / (41 * s));

    const look = { body: "#20264f", dark: "#171b3c", trunk: "#171b3c", snow: "rgba(150,164,220,.5)", slim: 0.2 };
    for (let x = -6; x < w + 8; x += (4 + rnd() * 7) * s) {
      const near = Math.abs(x - m.hx) < 74 * s;
      fir(ctx, rnd, x, line(x) + 4 * s, (near ? 15 + rnd() * 12 : 24 + rnd() * 30) * s, look);
    }
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w + 6; x += 6) ctx.lineTo(x, line(x));
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = gradient(ctx, 0, m.base - 38 * s, 0, m.base + 50 * s, [[0, "#6f78b4"], [0.35, "#444b8a"], [1, "#262a5c"]]);
    ctx.fill();

    /* в финале в долине загораются все окна */
    const n = Math.max(5, Math.round(w / (64 * s)));
    for (let i = 0; i < n; i++) {
      const x = (i + 0.3 + rnd() * 0.5) * (w / n), k = (7 + rnd() * 4) * s, y = line(x) + (5 + rnd() * 9) * s;
      if (Math.abs(x - m.hx) < 66 * s) continue;
      ctx.fillStyle = "#1d1c3d";
      ctx.fillRect(x - k, y - k, k * 2, k);
      ctx.fillStyle = "#c3cbee";
      ctx.beginPath(); ctx.moveTo(x - k * 1.25, y - k * 0.9); ctx.lineTo(x, y - k * 2); ctx.lineTo(x + k * 1.25, y - k * 0.9); ctx.closePath(); ctx.fill();
      if (o.village) {
        glow(ctx, x, y - k * 0.5, k * 5, [[0, "rgba(255,196,112,.62)"], [0.3, "rgba(255,170,90,.2)"], [1, "rgba(255,160,80,0)"]]);
        ctx.fillStyle = "#ffdb9a";
        ctx.fillRect(x - k * 0.55, y - k * 0.68, k * 0.38, k * 0.42);
        ctx.fillRect(x + k * 0.18, y - k * 0.68, k * 0.38, k * 0.42);
      }
    }
    /* туман у подножия */
    ctx.fillStyle = gradient(ctx, 0, m.base - 30 * s, 0, m.base + 30 * s, [[0, "rgba(150,140,200,0)"], [0.6, "rgba(150,140,200,.2)"], [1, "rgba(150,140,200,0)"]]);
    ctx.fillRect(0, m.base - 30 * s, w, 60 * s);
  }

  /* ── Дом ──────────────────────────────────────────── */
  function house(ctx, m) {
    const W = m.houseW, x = m.houseX, y = m.houseY;
    const f = W * 0.42, H = W * 0.33, R = W * 0.33;
    const poly = (pts, fill) => {
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i ? ctx.lineTo(x + px, y - py) : ctx.moveTo(x + px, y - py)));
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    };
    const pane = (px, py, pw, ph, bars = true) => {
      const cx = x + px + pw / 2, cy = y - py - ph / 2;
      glow(ctx, cx, cy, pw * 2.7, [[0, "rgba(255,190,104,.55)"], [0.4, "rgba(255,160,80,.16)"], [1, "rgba(255,150,70,0)"]]);
      ctx.fillStyle = "#1c1019";
      ctx.fillRect(x + px - W * 0.012, y - py - ph - W * 0.012, pw + W * 0.024, ph + W * 0.024);
      ctx.fillStyle = gradient(ctx, 0, y - py - ph, 0, y - py, [[0, "#ffe9b8"], [1, "#ffb45c"]]);
      ctx.fillRect(x + px, y - py - ph, pw, ph);
      if (bars) {
        ctx.fillStyle = "#4a2620";
        ctx.fillRect(cx - W * 0.005, y - py - ph, W * 0.01, ph);
        ctx.fillRect(x + px, cy - W * 0.012, pw, W * 0.01);
      }
      ctx.fillStyle = "#e4e8fb";
      ctx.beginPath(); ctx.ellipse(cx, y - py + W * 0.012, pw * 0.66, W * 0.014, 0, 0, TAU); ctx.fill();
    };

    /* труба */
    poly([[W * 0.65, H + R * 0.5], [W * 0.75, H + R * 0.5], [W * 0.75, H + R * 1.17], [W * 0.65, H + R * 1.17]], "#3a1f2b");
    poly([[W * 0.635, H + R * 1.14], [W * 0.765, H + R * 1.14], [W * 0.75, H + R * 1.26], [W * 0.65, H + R * 1.26]], "#e2e7fb");
    /* стены */
    poly([[f, 0], [W, 0], [W, H], [f, H]], gradient(ctx, x + f, 0, x + W, 0, [[0, "#38202a"], [1, "#24151f"]]));
    poly([[0, 0], [f, 0], [f, H], [f / 2, H + R], [0, H]], gradient(ctx, 0, y - H - R, 0, y, [[0, "#3b222d"], [1, "#54303a"]]));
    ctx.strokeStyle = "rgba(20,8,14,.42)";
    ctx.lineWidth = Math.max(0.5, W * 0.006);
    for (let k = 1; k < 7; k++) {
      ctx.beginPath(); ctx.moveTo(x, y - (H * k) / 7); ctx.lineTo(x + W, y - (H * k) / 7); ctx.stroke();
    }
    /* крыша под снегом */
    poly([[f / 2, H + R], [W * 0.93, H + R], [W * 1.05, H - W * 0.035], [f + W * 0.035, H - W * 0.035]],
      gradient(ctx, 0, y - H - R, 0, y - H, [[0, "#eef1ff"], [0.6, "#b9c2e6"], [1, "#98a3d2"]]));
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.lineWidth = W * 0.052;
    ctx.strokeStyle = "#f3f5ff";
    ctx.beginPath();
    ctx.moveTo(x - W * 0.045, y - H + W * 0.05);
    ctx.lineTo(x + f / 2, y - H - R - W * 0.006);
    ctx.lineTo(x + f + W * 0.035, y - H + W * 0.035);
    ctx.stroke();

    pane(f / 2 - W * 0.085, H * 0.3, W * 0.17, H * 0.5);
    pane(f / 2 - W * 0.038, H + R * 0.24, W * 0.076, W * 0.076, false);
    pane(W * 0.79, H * 0.34, W * 0.12, H * 0.4);
    /* дверь с венком */
    ctx.fillStyle = "#6b2233";
    ctx.fillRect(x + W * 0.53, y - H * 0.74, W * 0.14, H * 0.74);
    ctx.strokeStyle = "#1c1019"; ctx.lineWidth = W * 0.012;
    ctx.strokeRect(x + W * 0.53, y - H * 0.74, W * 0.14, H * 0.74);
    ctx.strokeStyle = "#3f7a5c"; ctx.lineWidth = W * 0.017;
    ctx.beginPath(); ctx.arc(x + W * 0.6, y - H * 0.5, W * 0.03, 0, TAU); ctx.stroke();
    ctx.fillStyle = "#ffd58c";
    ctx.beginPath(); ctx.arc(x + W * 0.6, y - H * 0.4, W * 0.009, 0, TAU); ctx.fill();
  }

  /* ── Холм с домом, ёлкой и двумя цепочками следов ───── */
  function hill(ctx, m, o) {
    const { w, h, s } = m;
    const rnd = random(301);
    const shape = () => {
      ctx.beginPath();
      ctx.moveTo(0, h + 2);
      for (let x = 0; x <= w + 6; x += 5) ctx.lineTo(x, m.near(x));
      ctx.lineTo(w + 6, h + 2);
      ctx.closePath();
    };
    /* деревья за домом */
    const far = { body: "#1b2c4a", dark: "#111a33", trunk: "#150f1c", snow: "rgba(214,222,255,.85)" };
    [[-98, 84], [-72, 62], [86, 74], [116, 96], [-134, 70], [150, 66]].forEach(([dx, size]) => {
      const x = m.hx + dx * s;
      fir(ctx, rnd, x, m.near(x) + 5 * s, size * s, far);
    });
    for (let x = m.hx + 190 * s; x < w + 30; x += (34 + rnd() * 30) * s) fir(ctx, rnd, x, m.near(x) + 5 * s, (58 + rnd() * 52) * s, far);
    for (let x = m.hx - 172 * s; x > -30; x -= (34 + rnd() * 30) * s) fir(ctx, rnd, x, m.near(x) + 5 * s, (58 + rnd() * 52) * s, far);

    shape();
    ctx.fillStyle = gradient(ctx, 0, m.base - 4 * s, 0, h, [[0, "#c9d1f3"], [0.16, "#919cd0"], [0.5, "#4f5996"], [1, "#1c2049"]]);
    ctx.fill();
    ctx.save();
    ctx.clip();
    /* складки сугробов */
    for (let i = 0; i < 9; i++) {
      const y = lerp(m.base + 20 * s, h, i / 9 + rnd() * 0.08), x = rnd() * w;
      glow(ctx, x, y, (90 + rnd() * 120) * s, [[0, i % 2 ? "rgba(214,222,255,.17)" : "rgba(24,26,70,.24)"], [1, "rgba(0,0,0,0)"]], 0.2);
    }
    /* тёплый свет из окон на снегу */
    ctx.globalCompositeOperation = "screen";
    glow(ctx, m.window.x, m.houseY + 9 * s, 92 * s, [[0, "rgba(255,166,82,.74)"], [0.45, "rgba(240,128,70,.24)"], [1, "rgba(220,100,60,0)"]], 0.34);
    glow(ctx, m.houseX + m.houseW * 0.85, m.houseY + 7 * s, 52 * s, [[0, "rgba(255,166,82,.5)"], [1, "rgba(220,100,60,0)"]], 0.3);
    ctx.globalCompositeOperation = "source-over";

    /* следы: двое шли рядом */
    if (o.steps !== false) {
      const doorX = m.houseX + m.houseW * 0.6;
      const count = Math.round(clamp((h - m.houseY) / (7.4 * s), 8, 26));
      for (let i = 0; i < count; i++) {
        const t = i / count, z = t ** 1.55;
        const y = lerp(m.houseY + 5 * s, h + 6, z), k = lerp(0.3, 1.35, z) * s;
        const cx = lerp(doorX, w * 0.5, z) + Math.sin(t * 4.4) * 30 * s * (0.25 + z);
        [-1, 1].forEach((who) => {
          const side = (i + (who > 0 ? 1 : 0)) % 2 ? 1 : -1;
          const fx = cx + (who * 11 + side * 3.6) * k * 1.25, size = who > 0 ? 0.82 : 1;
          ctx.fillStyle = "rgba(38,42,96,.55)";
          ctx.beginPath(); ctx.ellipse(fx, y, 2.5 * k * size, 4.1 * k * size, who * 0.08, 0, TAU); ctx.fill();
          ctx.fillStyle = "rgba(225,231,255,.4)";
          ctx.beginPath(); ctx.ellipse(fx - 0.7 * k, y + 3.4 * k * size, 2.3 * k * size, 0.9 * k, 0, 0, TAU); ctx.fill();
        });
      }
    }
    ctx.restore();

    house(ctx, m);

    /* наряженная ёлка у дома */
    const tx = m.houseX - 15 * s, ty = m.near(tx) + 11 * s, size = 56 * s;
    glow(ctx, tx, ty - size * 0.42, size * 0.95, [[0, "rgba(255,196,120,.32)"], [1, "rgba(255,180,100,0)"]]);
    fir(ctx, rnd, tx, ty, size, { body: "#1f4a45", dark: "#12302f", trunk: "#2a1720", snow: "rgba(226,232,255,.6)", slim: 0.31 });
    const lamps = ["#ffd98f", "#ff8f83", "#fff2cf", "#ffc062"];
    for (let i = 0; i < 24; i++) {
      const t = 0.1 + (i / 24) * 0.78, lx = tx + Math.sin(i * 2.3) * size * 0.27 * (1 - t), ly = ty - size * t - 1.5 * s;
      glow(ctx, lx, ly, 5 * s, [[0, "rgba(255,206,130,.8)"], [1, "rgba(255,190,110,0)"]]);
      ctx.fillStyle = lamps[i % 4];
      ctx.beginPath(); ctx.arc(lx, ly, 1.15 * s, 0, TAU); ctx.fill();
    }
    glow(ctx, tx, ty - size * 1.02, 13 * s, [[0, "rgba(255,240,196,1)"], [0.25, "rgba(255,214,130,.6)"], [1, "rgba(255,200,110,0)"]]);
  }

  /* ── Передний план: тёмные ели по краям ─────────────── */
  function front(ctx, m) {
    const { w, h, s } = m;
    const rnd = random(909);
    const look = { body: "#141c38", dark: "#090d1e", trunk: "#090711", snow: "rgba(168,180,228,.62)", slim: 0.3 };
    const wide = w > h;
    const trees = wide
      ? [[-0.01, 1.05, 330], [0.075, 1.1, 250], [0.16, 1.12, 170], [1.01, 1.05, 350], [0.925, 1.1, 240], [0.85, 1.13, 165]]
      : [[-0.03, 1.02, 300], [0.12, 1.07, 172], [1.04, 1.02, 330], [0.89, 1.07, 190]];
    trees.sort((a, b) => a[1] - b[1]).forEach(([fx, fy, size]) => fir(ctx, rnd, w * fx, h * fy, size * s, look));
    ctx.fillStyle = gradient(ctx, 0, h - 54 * s, 0, h, [[0, "rgba(6,8,20,0)"], [1, "rgba(6,8,20,.72)"]]);
    ctx.fillRect(0, h - 54 * s, w, 54 * s);
  }

  /* ── Еловая гирлянда, на которой висят шары ─────────── */
  function garland(ctx, w, h, sag) {
    const rnd = random(42);
    const at = (x) => h * 0.3 + sag * Math.sin((x / w) * Math.PI);
    const greens = ["#0f2a2b", "#17403b", "#21564c", "#2f6d5c"];
    for (let layer = 0; layer < 4; layer++) {
      ctx.strokeStyle = greens[layer];
      ctx.lineWidth = 1.3 - layer * 0.14;
      ctx.beginPath();
      for (let x = -10; x < w + 10; x += 1.5) {
        const len = (15 - layer * 2) * (0.6 + rnd() * 0.6), a = (rnd() - 0.5) * 2.7 + (rnd() > 0.5 ? 0.1 : Math.PI);
        const y = at(x) + (rnd() - 0.5) * 7;
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len * 0.86);
      }
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(232,237,255,.6)";
    for (let i = 0; i < w / 4; i++) {
      const x = rnd() * w;
      ctx.beginPath(); ctx.arc(x, at(x) - 5 + (rnd() - 0.5) * 9, 0.5 + rnd() * 1.1, 0, TAU); ctx.fill();
    }
    return at;
  }

  /* Подготовить холст под плотность экрана */
  function prepare(canvas, w, h, sharper = 1) {
    const dpr = Math.min(window.devicePixelRatio || 1, w * h > 700000 ? 1.5 : 2) * sharper;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  const layers = { sky, mountains, forest, hill, front };

  function paintAll(ctx, w, h, o = {}) {
    const m = measure(w, h, o);
    sky(ctx, m, o);
    mountains(ctx, m);
    forest(ctx, m, o);
    hill(ctx, m, o);
    if (o.front !== false) front(ctx, m);
    return m;
  }

  return { measure, layers, paintAll, garland, prepare, random };
})();
