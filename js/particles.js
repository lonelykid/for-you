/* ────────────────────────────────────────────────────────────────
   Снег, сердечки и золотые искры.
   Два холста: снег идёт за текстом, вспышки рисуются поверх него.
   Всё живёт в одном цикле анимации и засыпает, когда вкладка скрыта.
   ──────────────────────────────────────────────────────────────── */

window.Particles = (() => {
  const TAU = Math.PI * 2;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const rand = (a, b) => a + Math.random() * (b - a);

  /* Заготовки: рисуем один раз, потом только копируем */
  function sprite(size, draw) {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const ctx = c.getContext("2d");
    ctx.translate(size / 2, size / 2);
    draw(ctx, size / 2);
    return c;
  }

  function dot(color, core = 0.12) {
    return sprite(64, (ctx, r) => {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, `rgba(${color},1)`);
      g.addColorStop(core, `rgba(${color},.85)`);
      g.addColorStop(0.45, `rgba(${color},.22)`);
      g.addColorStop(1, `rgba(${color},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(-r, -r, r * 2, r * 2);
    });
  }

  function heartPath(ctx, r) {
    ctx.beginPath();
    ctx.moveTo(0, r * 0.82);
    ctx.bezierCurveTo(-r * 1.25, -r * 0.02, -r * 0.78, -r * 0.98, 0, -r * 0.38);
    ctx.bezierCurveTo(r * 0.78, -r * 0.98, r * 1.25, -r * 0.02, 0, r * 0.82);
    ctx.closePath();
  }

  function heart(from, to) {
    return sprite(72, (ctx, r) => {
      const g = ctx.createLinearGradient(0, -r * 0.7, 0, r * 0.7);
      g.addColorStop(0, from);
      g.addColorStop(1, to);
      ctx.shadowColor = to;
      ctx.shadowBlur = 10;
      ctx.fillStyle = g;
      heartPath(ctx, r * 0.74);
      ctx.fill();
    });
  }

  const crystal = sprite(64, (ctx, r) => {
    ctx.strokeStyle = "rgba(236,241,255,.95)";
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(0, -r * 0.88);
      [[0.4, 0.24], [0.64, 0.17]].forEach(([p, l]) => {
        ctx.moveTo(-r * l, -r * (p + l)); ctx.lineTo(0, -r * p); ctx.lineTo(r * l, -r * (p + l));
      });
      ctx.stroke();
      ctx.rotate(TAU / 6);
    }
  });

  const art = {
    snow: dot("238,242,255", 0.3),
    gold: dot("255,206,128"),
    rose: dot("255,132,140"),
    crystal,
    hearts: [heart("#ffb3b0", "#d8475f"), heart("#ffe3b0", "#e2a552"), heart("#f58a96", "#8f1f3c")],
  };

  const snowCanvas = document.getElementById("snow");
  const fxCanvas = document.getElementById("fx");
  const snowCtx = snowCanvas.getContext("2d");
  const fxCtx = fxCanvas.getContext("2d");
  let W = 0, H = 0, density = 1, flakes = [], sparks = [], wind = 0, fxDirty = false;

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    if (w === W && Math.abs(h - H) < 130) return; // панель Safari прячется: не дёргаемся
    W = w; H = Math.max(h, window.screen && w < 700 ? Math.min(window.screen.height, h + 130) : h);
    const dpr = density = Math.min(window.devicePixelRatio || 1, w > 900 ? 1.25 : 2);
    [[snowCanvas, snowCtx], [fxCanvas, fxCtx]].forEach(([c, ctx]) => {
      c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
      c.style.width = W + "px"; c.style.height = H + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    });
    const n = calm ? 26 : Math.round(Math.min(150, Math.max(64, (W * H) / 5200)));
    flakes = Array.from({ length: n }, (_, i) => makeFlake(i / n, true));
  }

  function makeFlake(depth, anywhere) {
    const z = depth ** 1.7;                         // 0 — далеко, 1 — близко
    const roll = Math.random();
    const kind = z > 0.3 && roll < 0.09 ? "heart" : z > 0.25 && roll < 0.36 ? "crystal" : "snow";
    return {
      depth, kind,
      x: rand(-20, W + 20), y: anywhere ? rand(-20, H) : -20,
      size: kind === "snow" ? 2.4 + z * 8 : 7 + z * 7,
      speed: 14 + z * 44, sway: rand(6, 22) * (0.4 + z), phase: rand(0, TAU), rate: rand(0.3, 0.9),
      spin: rand(-0.6, 0.6), alpha: 0.3 + z * 0.5,
    };
  }

  function drawSnow(t, dt) {
    snowCtx.clearRect(0, 0, W, H);
    wind = Math.sin(t * 0.13) * 9 + Math.sin(t * 0.37) * 5;
    for (const f of flakes) {
      f.y += f.speed * dt;
      f.x += wind * (0.3 + f.depth) * dt;
      if (f.y > H + 20) Object.assign(f, makeFlake(f.depth, false));
      if (f.x > W + 24) f.x = -22; else if (f.x < -24) f.x = W + 22;
      const x = f.x + Math.sin(t * f.rate + f.phase) * f.sway;
      snowCtx.globalAlpha = f.kind === "heart" ? f.alpha * 0.85 : f.alpha;
      if (f.kind === "snow") {
        snowCtx.drawImage(art.snow, x - f.size / 2, f.y - f.size / 2, f.size, f.size);
      } else {
        const a = f.kind === "crystal" ? t * f.spin + f.phase : Math.sin(t * f.rate + f.phase) * 0.35;
        const c = Math.cos(a), s = Math.sin(a), k = density;
        snowCtx.save();
        snowCtx.setTransform(c * k, s * k, -s * k, c * k, x * k, f.y * k);
        snowCtx.drawImage(f.kind === "crystal" ? art.crystal : art.hearts[f.depth > 0.75 ? 0 : 2], -f.size / 2, -f.size / 2, f.size, f.size);
        snowCtx.restore();
      }
    }
    snowCtx.globalAlpha = 1;
  }

  function drawFx(dt) {
    if (!sparks.length) {
      if (fxDirty) { fxCtx.clearRect(0, 0, W, H); fxDirty = false; }
      return;
    }
    fxDirty = true;
    fxCtx.clearRect(0, 0, W, H);
    for (const p of sparks) {
      p.life += dt;
      if (p.life < 0) continue;
      const k = p.life / p.span;
      if (k >= 1) continue;
      const drag = Math.exp(-p.drag * dt);
      p.vx *= drag; p.vy = p.vy * drag + p.gravity * dt;
      p.x += (p.vx + Math.sin(p.life * 3 + p.phase) * p.sway) * dt; p.y += p.vy * dt;
      const grow = Math.min(1, p.life * 7), size = p.size * grow * (p.heart ? 1 : 1 - k * 0.6);
      fxCtx.globalAlpha = k < 0.5 ? 1 : 1 - (k - 0.5) * 2;
      fxCtx.globalCompositeOperation = p.heart ? "source-over" : "lighter";
      fxCtx.drawImage(p.img, p.x - size / 2, p.y - size / 2, size, size);
    }
    fxCtx.globalAlpha = 1;
    fxCtx.globalCompositeOperation = "source-over";
    sparks = sparks.filter((p) => p.life < p.span);
  }

  const room = (n) => Math.max(0, Math.min(n, 520 - sparks.length));

  /* Стайка сердечек взлетает из точки */
  function hearts(x, y, n = 6, power = 1) {
    for (let i = 0; i < room(calm ? 2 : n); i++) {
      const a = -Math.PI / 2 + rand(-0.95, 0.95), v = rand(70, 200) * power;
      sparks.push({ heart: true, img: art.hearts[i % 3], x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: rand(11, 26) * Math.min(1.25, power),
        gravity: -26, drag: 1.5, sway: rand(8, 26), phase: rand(0, TAU), life: -i * 0.022, span: rand(1.5, 2.7) });
    }
  }

  /* Щепотка золотых искр */
  function dust(x, y, n = 14, power = 1) {
    for (let i = 0; i < room(calm ? 4 : n); i++) {
      const a = rand(0, TAU), v = rand(20, 150) * power;
      sparks.push({ img: Math.random() > 0.25 ? art.gold : art.rose, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: rand(4, 12),
        gravity: 34, drag: 2.2, sway: 0, phase: 0, life: 0, span: rand(0.7, 1.5) });
    }
  }

  /* Тихий золотой салют */
  function firework(x, y, delay = 0) {
    const n = room(calm ? 12 : 64), tint = Math.random() > 0.35 ? art.gold : art.rose, v = rand(120, 185);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU * 2, ring = (i < n / 2 ? 1 : 0.56) * rand(0.86, 1.08);
      sparks.push({ img: i % 5 ? tint : art.snow, x, y, vx: Math.cos(a) * v * ring, vy: Math.sin(a) * v * ring, size: rand(5, 11),
        gravity: 42, drag: 1.55, sway: 0, phase: 0, life: -delay, span: rand(1.3, 2.2) });
    }
  }

  /* Дополнительные рисовальщики (шар, большое сердце) подключаются сюда */
  const extra = new Set();
  let last = 0, running = false;

  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    drawSnow(now / 1000, dt);
    drawFx(dt);
    extra.forEach((fn) => fn(now / 1000, dt));
    requestAnimationFrame(frame);
  }
  function start() {
    if (running || document.hidden) return;
    running = true; last = performance.now();
    requestAnimationFrame(frame);
  }

  resize();
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", () => { document.hidden ? (running = false) : start(); });
  start();

  return { hearts, dust, firework, art, extra, calm, heartPath };
})();
