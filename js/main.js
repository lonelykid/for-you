/* ────────────────────────────────────────────────────────────────
   Сценарий открытки: тексты, переходы, музыка и все сюрпризы.
   Тексты меняются в config.js, сюда заглядывать не обязательно.
   ──────────────────────────────────────────────────────────────── */

(() => {
  const G = window.GIFT, V = window.Valley, P = window.Particles;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const centre = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

  /* ═══ Тексты ═══ */
  const HEART = '<svg class="heart" viewBox="-20 -20 40 40" aria-hidden="true"><path d="M0 16C-25-1-15-20 0-8 15-20 25-1 0 16z"/></svg>';
  const escape = (s) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));

  /* Имя, неразрывные пробелы после коротких слов, живые сердечки */
  function tidy(s) {
    let t = escape(String(s)).replaceAll("{ИМЯ}", escape(G.myName));
    for (let i = 0; i < 2; i++) t = t.replace(/(^|[\s«(\u00a0])([А-Яа-яЁё]{1,2}) (?=\S)/g, "$1$2\u00a0");
    return t.replace(/ (—)/g, "\u00a0$1");
  }
  /* сердечко не отрывается от последнего слова */
  const rich = (s) => tidy(s).replace(/([^\s]*)\s?(?:❤️|❤|♥)/g, `<span class="nb">$1\u00a0${HEART}</span>`);
  const words = (s) => tidy(s).split(" ").map((w, i) => `<span class="w" style="--i:${i}">${w}</span>`).join(" ");
  const read = (path) => path.split(".").reduce((o, k) => o?.[k], G) ?? "";

  $$("[data-text]").forEach((el) => { el.innerHTML = rich(read(el.dataset.text)); });
  $$("[data-paragraphs]").forEach((el) => {
    el.innerHTML = read(el.dataset.paragraphs).map((p) => `<p class="spoken">${words(p)}</p>`).join("");
  });

  /* Лёгкое зерно, чтобы тёмные градиенты не шли полосами */
  {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const ctx = c.getContext("2d"), d = ctx.createImageData(128, 128);
    for (let i = 0; i < d.data.length; i += 4) {
      d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.random() * 255;
      d.data[i + 3] = 13;
    }
    ctx.putImageData(d, 0, 0);
    document.documentElement.style.setProperty("--grain", `url(${c.toDataURL()})`);
  }

  /* ═══ Музыка ═══ */
  const song = $("#song"), musicBtn = $("#music");
  let mutedByHer = false, fading = 0;
  const SPARE = "music/melody.m4a";
  song.src = G.music || SPARE;

  function fadeTo(target, ms, done) {
    cancelAnimationFrame(fading);
    const from = song.volume, t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, Math.max(0, (now - t0) / ms));
      song.volume = from + (target - from) * k;
      k < 1 ? (fading = requestAnimationFrame(step)) : done?.();
    };
    fading = requestAnimationFrame(step);
  }
  function playMusic() {
    song.volume = 0;
    const p = song.play();
    fadeTo(G.musicVolume ?? 0.7, 2600);
    p?.catch(() => {});
  }
  function showMusic() {
    const on = !song.paused;
    musicBtn.setAttribute("aria-pressed", on);
    musicBtn.setAttribute("aria-label", on ? "Выключить музыку" : "Включить музыку");
  }
  ["play", "playing", "pause", "ended"].forEach((e) => song.addEventListener(e, showMusic));
  /* Файл песни не нашёлся: играет встроенная мелодия */
  song.addEventListener("error", () => {
    if (song.src.endsWith(SPARE)) { musicBtn.hidden = true; return; }
    song.src = SPARE;
    if (opening && !mutedByHer) playMusic();
  });
  musicBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (song.paused) { mutedByHer = false; playMusic(); }
    else { mutedByHer = true; cancelAnimationFrame(fading); song.pause(); }
  });
  /* Свернула браузер: музыка замолкает, вернулась: играет дальше */
  let resume = false;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { resume = !song.paused; song.pause(); }
    else if (resume && !mutedByHer) playMusic();
  });

  /* ═══ Первый экран ═══ */
  const intro = $("#intro"), flood = $("#flood"), layers = $$("#valley canvas");
  let sceneW = 0, sceneH = 0;

  function paintIntro() {
    const w = intro.clientWidth, h = intro.clientHeight;
    if (!w || (w === sceneW && Math.abs(h - sceneH) < 130)) return;
    sceneW = w; sceneH = h;
    const o = { ground: w > h ? 0.79 : 0.785, moonX: w > h ? 0.15 : 0.19, moonY: w > h ? 0.16 : 0.105 };
    const m = V.measure(w, h, o);
    /* холм с домом чётче остальных: камера подлетит к нему вплотную */
    layers.forEach((c) => V.layers[c.dataset.layer](V.prepare(c, w, h, c.dataset.layer === "hill" ? 1.7 : 1), m, o));
    const root = document.documentElement.style;
    root.setProperty("--wx", `${m.window.x}px`);
    root.setProperty("--wy", `${m.window.y}px`);
    root.setProperty("--cx", `${m.chimney.x}px`);
    root.setProperty("--cy", `${m.chimney.y}px`);
  }
  paintIntro();
  window.addEventListener("resize", () => !intro.hidden && paintIntro());

  /* Показать текст, когда загрузились шрифты (но не ждать вечно) */
  Promise.race([document.fonts?.ready ?? Promise.resolve(), wait(2200)]).then(() => {
    document.body.classList.add("ready");
  });

  /* На компьютере долина чуть двигается за курсором */
  if (matchMedia("(hover: hover) and (pointer: fine)").matches && !P.calm) {
    const depth = [2, 5, 9, 15, 34];
    window.addEventListener("pointermove", (e) => {
      if (intro.hidden || opening) return;
      const dx = e.clientX / innerWidth - 0.5;
      layers.forEach((c, i) => { c.style.transform = `translate3d(${-dx * depth[i]}px,0,0) scale(${1 + depth[i] / 900})`; });
    });
  }

  /* Камера влетает в светящееся окно, а за ним сам подарок */
  let opening = false;
  $("#open").addEventListener("click", async (e) => {
    if (opening) return;
    opening = true;
    e.stopPropagation();
    if (!mutedByHer && song.paused) playMusic();
    const [x, y] = centre(e.currentTarget);
    P.hearts(x, y, 14, 1.25);
    P.dust(x, y, 26, 1.5);
    const gift = $("#gift");
    gift.style.visibility = "hidden";
    gift.hidden = false;
    buildGift();

    if (P.calm) {
      flood.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, fill: "forwards" });
      await wait(520);
    } else {
      const T = 3000, ease = "cubic-bezier(.62,.02,.7,.36)";
      $(".intro-text").animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-34px) scale(1.04)" }], { duration: 900, fill: "forwards", easing: "ease-in" });
      $("#smoke").animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, fill: "forwards" });
      [1.22, 1.75, 3, 12, 6].forEach((k, i) => {
        const to = { transform: `scale(${k})` };
        if (i === 4) to.opacity = 0;
        layers[i].animate([{ transform: layers[i].style.transform || "scale(1)", opacity: 1 }, to], { duration: i === 4 ? T * 0.72 : T, fill: "forwards", easing: ease });
      });
      flood.animate([{ opacity: 0 }, { opacity: 0, offset: 0.42 }, { opacity: 1 }], { duration: T - 150, fill: "forwards", easing: "ease-in" });
      await wait(T);
    }

    intro.hidden = true;
    intro.remove();
    document.body.classList.remove("is-intro");
    gift.style.visibility = "";
    window.scrollTo(0, 0);
    startWatching();
    setTimeout(() => $(".greeting-title").classList.add("settled"), 2400);
    $("#greeting").focus({ preventScroll: true });
    flood.animate([{ opacity: 1 }, { opacity: 0 }], { duration: P.calm ? 500 : 1700, fill: "forwards", easing: "ease-out" });
  });

  /* ═══ Появление при прокрутке ═══ */
  function startWatching() {
    const seen = new IntersectionObserver((list) => list.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add("in");
      seen.unobserve(e.target);
    }), { threshold: 0.18, rootMargin: "0px 0px -8% 0px" });
    $$(".reveal, .greeting-title, .prose:not([data-manual]) .spoken").forEach((el) => seen.observe(el));

    const tints = { night: $(".tint-night"), wine: $(".tint-wine"), deep: $(".tint-deep") };
    const mood = new IntersectionObserver((list) => list.forEach((e) => {
      if (!e.isIntersecting) return;
      Object.entries(tints).forEach(([k, el]) => el.classList.toggle("on", k === e.target.dataset.tint));
    }), { rootMargin: "-50% 0px -49% 0px" });
    $$(".screen").forEach((s) => mood.observe(s));
  }

  /* Что-то рисуется в кадре только пока оно видно */
  function whileVisible(el, draw) {
    new IntersectionObserver(([e]) => { e.isIntersecting ? P.extra.add(draw) : P.extra.delete(draw); }).observe(el);
  }

  /* Пересобрать при смене ширины экрана (поворот телефона) */
  function onWidth(fn) {
    let w = innerWidth;
    fn();
    window.addEventListener("resize", () => { if (innerWidth !== w) { w = innerWidth; fn(); } });
  }

  let built = false;
  function buildGift() {
    if (built) return;
    built = true;
    buildBokeh(); buildBalls(); buildBoxes(); buildLetter(); buildClock(); buildGlobe(); buildFinal();
  }

  /* ═══ Поздравление: огоньки не в фокусе ═══ */
  function buildBokeh() {
    const rnd = V.random(8), tones = ["255,190,110", "255,120,120", "255,214,160", "190,170,255"];
    $("#bokeh").innerHTML = Array.from({ length: 15 }, (_, i) => {
      const size = 34 + rnd() * 120, c = tones[i % 4], edge = rnd() > 0.5;
      const x = edge ? (rnd() > 0.5 ? rnd() * 20 - 8 : 84 + rnd() * 22) : rnd() * 100;
      return `<i style="left:${x}%;top:${rnd() * 100}%;width:${size}px;height:${size}px;margin:${-size / 2}px;--a:${(0.1 + rnd() * 0.22).toFixed(2)};--d:${(5 + rnd() * 6).toFixed(1)}s;--dl:-${(rnd() * 8).toFixed(1)}s;--mx:${(rnd() - 0.5) * 50}px;--my:${(rnd() - 0.5) * 60}px;background:radial-gradient(closest-side,rgba(${c},.55),rgba(${c},.62) 82%,rgba(${c},0))"></i>`;
    }).join("");
  }

  /* ═══ Пять шаров ═══ */
  function buildBalls() {
    const looks = [
      { hi: "#ffc9cf", mid: "#c4405c", base: "#7e1c36", low: "#38091a", glow: "rgba(255,110,130,.62)" },
      { hi: "#fff6dc", mid: "#e8bd74", base: "#b07f3a", low: "#573611", glow: "rgba(255,200,110,.66)" },
      { hi: "#d3dcff", mid: "#4659b4", base: "#222f78", low: "#0c1236", glow: "rgba(126,150,255,.62)" },
      { hi: "#ffffff", mid: "#cfd6ea", base: "#8d97b8", low: "#3b4262", glow: "rgba(222,230,255,.56)" },
      { hi: "#ffdcc8", mid: "#c9765e", base: "#8a3d3a", low: "#3c1319", glow: "rgba(255,160,120,.62)" },
    ];
    const bands = [
      '<path d="M0 40Q30 52 60 40M0 47Q30 59 60 47" stroke="#f3d59c" fill="none" stroke-width="1.6"/>',
      '<g fill="#7a1c34">' + [8, 22, 38, 52].map((x, i) => `<path d="M${x} ${30 + (i % 3) * 3}l3.400 6-3.400 6-3.400-6z"/>`).join("") + "</g>",
      '<g stroke="#e6ecff" stroke-width="1.3" stroke-linecap="round">' + [0, 60, 120].map((a) => `<path d="M30 20V44" transform="rotate(${a} 30 32)"/>`).join("") + "</g>",
      '<path d="M0 26Q30 38 60 26V36Q30 48 0 36z" fill="#7a1c34" opacity=".8"/>',
      '<path d="M30 45C17 36 22 25 30 31 38 25 43 36 30 45z" fill="#ffe2b4"/>',
    ];
    const xs = [11, 30.5, 50, 69.5, 89], lens = [118, 176, 142, 196, 126], sizes = [54, 58, 62, 56, 54];
    const wrap = $("#balls"), branch = $("#branch"), out = $("#reason");
    const items = G.reasons.items, opened = new Set();

    items.slice(0, 5).forEach((item, i) => {
      const b = document.createElement("button"), c = looks[i];
      b.type = "button";
      b.className = "ball";
      b.setAttribute("aria-label", `Ёлочный шар ${i + 1} из ${items.length}`);
      b.style.cssText = `--x:${xs[i]}%;--len:${lens[i]}px;--size:${sizes[i]}px;--d:${3 + i * 0.37}s;--dl:-${i * 1.3}s;--hi:${c.hi};--mid:${c.mid};--base:${c.base};--low:${c.low};--glow:${c.glow}`;
      b.innerHTML = `<span class="ball-in"><span class="band"><svg viewBox="0 0 60 60">${bands[i]}</svg></span><span class="gleam"></span></span>`;
      b.addEventListener("click", () => {
        $$(".ball", wrap).forEach((x) => x.classList.toggle("now", x === b));
        b.classList.add("lit");
        if (!P.calm) $(".ball-in", b).animate([{ transform: "rotate(0)" }, { transform: "translateX(5px) rotate(9deg)" }, { transform: "translateX(-4px) rotate(-7deg)" }, { transform: "translateX(2px) rotate(3deg)" }, { transform: "none" }], { duration: 1300, easing: "ease-out" });
        const [x, y] = centre($(".ball-in", b));
        P.hearts(x, y, 5, 0.85);
        P.dust(x, y, 16);
        show(item);
        opened.add(i);
        if (opened.size === Math.min(5, items.length) && !branch.classList.contains("all-lit")) finale();
      });
      wrap.append(b);
    });

    function show(item) {
      const old = [...out.children], card = document.createElement("div");
      card.className = "reason-card enter";
      card.innerHTML = `<h3>${rich(item.title)}</h3><p>${rich(item.text)}</p>`;
      old.forEach((el) => { el.classList.add("reason-card", "leave"); setTimeout(() => el.remove(), 480); });
      out.append(card);
      setTimeout(() => card.classList.remove("enter"), old.length ? 260 : 30);
    }

    async function finale() {
      await wait(1900);
      branch.classList.add("all-lit");
      $("#reasonsAll").hidden = false;
      $$(".lamp", branch).forEach((l, i) => i % 3 === 0 && setTimeout(() => P.dust(...centre(l), 5, 0.6), i * 70));
    }

    onWidth(() => {
      const w = innerWidth, c = $("canvas", branch), sag = w > 760 ? 26 : 16;
      const at = V.garland(V.prepare(c, w, 110), w, 110, sag);
      $$(".ball", wrap).forEach((b, i) => b.style.setProperty("--from", `${at((xs[i] / 100) * w)}px`));
      $$(".lamp", branch).forEach((l) => l.remove());
      const n = Math.round(Math.min(26, w / 30));
      for (let i = 0; i < n; i++) {
        const l = document.createElement("i"), x = ((i + 0.5) / n) * w;
        l.className = "lamp";
        l.style.cssText = `left:${x}px;top:${at(x) + (i % 2 ? 7 : -5)}px;--dl:${(i * 0.07).toFixed(2)}s`;
        branch.append(l);
      }
    });
  }

  /* ═══ Три подарка ═══ */
  function buildBoxes() {
    const tones = [
      { a: "#8c2541", b: "#56122a", r: "#e9c48c", r2: "#b98a48" },
      { a: "#33428c", b: "#19235a", r: "#dfe5fa", r2: "#98a3cc" },
      { a: "#d9b173", b: "#96692f", r: "#8c2541", r2: "#5a142b" },
    ];
    const art = (c, i) => `
      <svg viewBox="0 0 126 128" aria-hidden="true">
        <defs>
          <linearGradient id="bx${i}" x1="0" x2="1" y2=".25"><stop stop-color="${c.a}"/><stop offset="1" stop-color="${c.b}"/></linearGradient>
          <linearGradient id="rb${i}" x1="0" x2="1"><stop stop-color="${c.r2}"/><stop offset=".45" stop-color="${c.r}"/><stop offset="1" stop-color="${c.r2}"/></linearGradient>
          <radialGradient id="bm${i}" cx=".5" cy="1" r=".95"><stop stop-color="#fff0c8"/><stop offset=".35" stop-color="#ffc872" stop-opacity=".6"/><stop offset="1" stop-color="#ffb35c" stop-opacity="0"/></radialGradient>
        </defs>
        <ellipse cx="63" cy="122" rx="56" ry="6" fill="#02030a" opacity=".5"/>
        <path class="beam" d="M20 60L-6-34H132L106 60z" fill="url(#bm${i})"/>
        <rect x="14" y="56" width="98" height="65" rx="4" fill="url(#bx${i})"/>
        <rect x="14" y="56" width="98" height="13" fill="#02030a" opacity=".26"/>
        <rect x="54" y="56" width="18" height="65" fill="url(#rb${i})"/>
        <g class="lid">
          <rect x="8" y="37" width="110" height="23" rx="4" fill="url(#bx${i})"/>
          <rect x="8" y="37" width="110" height="3" rx="1.500" fill="#fff" opacity=".22"/>
          <rect x="54" y="37" width="18" height="23" fill="url(#rb${i})"/>
          <path d="M62 36C50 10 21 8 23 24 24 35 46 37 62 36z" fill="none" stroke="${c.r}" stroke-width="6.500" stroke-linejoin="round"/>
          <path d="M64 36C76 10 105 8 103 24 102 35 80 37 64 36z" fill="none" stroke="${c.r}" stroke-width="6.500" stroke-linejoin="round"/>
          <rect x="54" y="26" width="18" height="13" rx="5" fill="${c.r}"/>
          <rect x="54" y="26" width="18" height="13" rx="5" fill="${c.r2}" opacity=".35"/>
        </g>
      </svg>`;
    G.surprises.items.forEach((item, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "box reveal";
      b.setAttribute("aria-expanded", "false");
      b.style.setProperty("--dl", `${i * 1.4}s`);
      b.innerHTML = `<span class="box-art">${art(tones[i % 3], i)}</span>
        <span><span class="box-label">${rich(item.label)}</span><span class="fold"><span class="fold-in"><span class="box-text">${rich(item.text)}</span></span></span></span>`;
      b.addEventListener("click", () => {
        const [x, y] = centre($(".box-art", b));
        P.hearts(x, y - 14, b.classList.contains("opened") ? 5 : 11, 1.1);
        P.dust(x, y - 14, 20, 1.1);
        b.classList.add("opened");
        b.setAttribute("aria-expanded", "true");
      });
      $("#boxes").append(b);
    });
  }

  /* ═══ Письмо ═══ */
  function buildLetter() {
    const paper = $("#paper"), mail = $("#mail"), seal = $("#seal");
    paper.innerHTML = G.letter.text.map((p) => `<p>${rich(p)}</p>`).join("") + `<p class="sign">${rich(G.letter.sign)}</p>`;
    paper.inert = true;
    seal.addEventListener("click", async () => {
      if (mail.classList.contains("opened")) return;
      const [x, y] = centre(seal);
      P.dust(x, y, 30, 1.2);
      mail.classList.add("opened");
      seal.setAttribute("aria-expanded", "true");
      paper.inert = false;
      await wait(950);
      P.hearts(x, y - 50, 16, 1.25);
      const top = mail.getBoundingClientRect().top + scrollY - Math.min(96, innerHeight * 0.13);
      window.scrollTo({ top, behavior: P.calm ? "auto" : "smooth" });
      await wait(1600);
      paper.focus({ preventScroll: true });
    });
  }

  /* ═══ Часы бьют полночь ═══ */
  function buildClock() {
    const clock = $("#clock"), romans = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
    const spot = (i, r) => { const a = (i / 12) * Math.PI * 2; return [Math.sin(a) * r, -Math.cos(a) * r]; };
    let marks = "";
    romans.forEach((n, i) => {
      const [x, y] = spot(i, 81), [x1, y1] = spot(i, 97), [x2, y2] = spot(i, 104);
      marks += `<text class="num" x="${x}" y="${y}">${n}</text><line class="ray" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="1.600" stroke-linecap="round"/>`;
    });
    clock.innerHTML = `<svg viewBox="-125 -125 250 250">
      <defs>
        <radialGradient id="aura"><stop offset=".3" stop-color="#ffbe78" stop-opacity=".5"/><stop offset=".62" stop-color="#ff9a6a" stop-opacity=".17"/><stop offset="1" stop-color="#ff8a60" stop-opacity="0"/></radialGradient>
        <radialGradient id="face"><stop stop-color="#1d1236"/><stop offset="1" stop-color="#0c0a20"/></radialGradient>
        <linearGradient id="rim" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fbe8c0"/><stop offset=".45" stop-color="#b98a48"/><stop offset=".7" stop-color="#f4d8a2"/><stop offset="1" stop-color="#8c6530"/></linearGradient>
      </defs>
      <circle class="aura" r="185" fill="url(#aura)"/>
      <circle r="113" fill="url(#face)" stroke="url(#rim)" stroke-width="4"/>
      <circle r="66" fill="none" stroke="#e9c48c" stroke-opacity=".2" stroke-width=".7"/>
      ${marks}
      <g class="hand" id="hourHand" style="transform:rotate(-2.5deg)"><path d="M-2.800 10L-1.800-42 0-54 1.800-42 2.800 10z" fill="#f4dcae"/></g>
      <g class="hand" id="minuteHand" style="transform:rotate(-30deg)"><path d="M-2.200 14L-1.200-74 0-90 1.200-74 2.200 14z" fill="#f4dcae"/></g>
      <circle r="5" fill="#f4dcae"/><circle r="2" fill="#5a142b"/>
    </svg>`;
    const nums = $$(".num", clock), rays = $$(".ray", clock), btn = $("#midnight");
    btn.addEventListener("click", async () => {
      if (btn.disabled) return;
      btn.disabled = true;
      btn.classList.add("gone");
      $("#hourHand").style.transform = $("#minuteHand").style.transform = "rotate(0deg)";
      await wait(P.calm ? 300 : 3000);
      for (let k = 1; k <= 12; k++) {
        const i = k % 12;
        nums[i].classList.add("on");
        rays[i].classList.add("on");
        P.dust(...centre(rays[i]), 5, 0.65);
        if (k === 9) clock.classList.add("struck");
        await wait(230);
      }
      const [x, y] = centre(clock);
      P.hearts(x, y, 18, 1.35);
      P.firework(x - 80, y - 90, 0.1);
      P.firework(x + 90, y - 120, 0.5);
      P.firework(x, y - 170, 0.9);
      const box = $("#wishFold");
      box.classList.add("open-fold");
      let delay = 500;
      $$(".spoken", box).forEach((p) => { setTimeout(() => p.classList.add("in"), delay); delay += p.children.length * 52 + 500; });
      await wait(700);
      const r = box.getBoundingClientRect(), hidden = r.top + $("#wishText").offsetHeight + 40 - innerHeight;
      if (hidden > 0) window.scrollBy({ top: Math.min(hidden, r.top - 200), behavior: P.calm ? "auto" : "smooth" });
    });
  }

  /* ═══ Снежный шар ═══ */
  function buildGlobe() {
    const btn = $("#globe"), canvas = $("#globeCanvas"), hint = $("#globeHint"), S = 320;
    const ctx = V.prepare(canvas, S, S), back = document.createElement("canvas");
    V.paintAll(V.prepare(back, S, S), S, S, { scale: 0.92, ground: 0.66, moonX: 0.7, moonY: 0.19, front: false, village: true });
    const rand = (a, b) => a + Math.random() * (b - a), R = S / 2 - 6;
    const bits = Array.from({ length: 150 }, (_, i) => ({ x: rand(30, S - 30), y: rand(20, S - 30), vx: 0, vy: 0, size: rand(2.6, 7), p: rand(0, 6.28), always: i < 34, heart: i % 15 === 7 }));
    let shakes = 0, energy = 0;

    whileVisible(btn, (t, dt) => {
      ctx.globalAlpha = 1;
      ctx.drawImage(back, 0, 0, S, S);
      energy *= Math.exp(-0.75 * dt);
      for (const b of bits) {
        const swirl = energy * 150;
        b.vx += (Math.sin(t * 2.1 + b.p * 3 + b.y * 0.02) * swirl - b.vx * 1.5) * dt;
        b.vy += (Math.cos(t * 1.7 + b.p * 5 + b.x * 0.02) * swirl + 26 + b.size * 2.4 - b.vy * 1.5) * dt;
        b.x += b.vx * dt; b.y += b.vy * dt;
        const dx = b.x - S / 2, dy = b.y - S / 2, d = Math.hypot(dx, dy);
        if (d > R) {
          b.x = S / 2 + (dx / d) * R; b.y = S / 2 + (dy / d) * R;
          if (b.always && energy < 0.3 && dy > 0) { b.y = rand(4, 30); b.x = rand(S * 0.3, S * 0.7); b.vx = b.vy = 0; }
          else { b.vx *= 0.4; b.vy *= 0.4; }
        }
        const s = b.heart ? b.size * 1.5 + 4 : b.size;
        ctx.globalAlpha = 0.92;
        ctx.drawImage(b.heart ? P.art.hearts[b.size > 5 ? 0 : 1] : P.art.snow, b.x - s / 2, b.y - s / 2, s, s);
      }
    });

    btn.addEventListener("click", () => {
      shakes++;
      energy = 3.4;
      bits.forEach((b) => { b.vx += rand(-260, 260); b.vy += rand(-420, -60); });
      if (!P.calm) btn.animate([{ transform: "none" }, { transform: "translateX(-11px) rotate(-5deg)" }, { transform: "translateX(11px) rotate(5deg)" }, { transform: "translateX(-7px) rotate(-3deg)" }, { transform: "translateX(5px) rotate(2deg)" }, { transform: "none" }], { duration: 760, easing: "ease-in-out" });
      const [x, y] = centre($(".glass", btn));
      P.dust(x, y - 60, 12, 1.4);
      if (shakes === 2) {
        hint.style.opacity = 0;
        setTimeout(() => { hint.innerHTML = rich(G.globe.secret); hint.style.color = "var(--gold-pale)"; hint.style.opacity = ""; }, 650);
        P.hearts(x, y, 8, 1.1);
      }
    });
  }

  /* ═══ Финал ═══ */
  function buildFinal() {
    const section = $("#final"), valley = $("#finalValley"), btn = $("#bigheart"), canvas = $("canvas", btn);
    onWidth(() => {
      const w = section.clientWidth, h = section.clientHeight;
      if (!w) return;
      V.paintAll(V.prepare(valley, w, h), w, h, { ground: w > h ? 0.84 : 0.85, moon: false, village: true });
    });

    /* Сердце собирается из снежинок */
    const S = 360, SH = S * 0.92, pad = 60, ctx = V.prepare(canvas, S, SH);
    const n = P.calm ? 260 : 560, rand = (a, b) => a + Math.random() * (b - a);
    const outline = (a) => [16 * Math.sin(a) ** 3, 1.4 - (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))];
    /* равномерно по длине контура, чтобы точки не сбивались в уголках */
    const track = Array.from({ length: 721 }, (_, i) => outline((i / 720) * Math.PI * 2)), dist = [0];
    for (let i = 1; i < track.length; i++) dist.push(dist[i - 1] + Math.hypot(track[i][0] - track[i - 1][0], track[i][1] - track[i - 1][1]));
    const along = (u) => track[Math.min(720, dist.findIndex((d) => d >= u * dist[720]))];
    const dots = Array.from({ length: n }, (_, i) => {
      const inner = i % 5 > 2, [hx, hy] = along(inner ? Math.random() : (i / n) % 1), k = inner ? 0.18 + Math.sqrt(Math.random()) * 0.8 : 1 + rand(-0.05, 0.05);
      const from = rand(0, 6.28), far = rand(150, 330);
      return { x: hx * k * 8.4, y: hy * k * 8.4, sx: Math.cos(from) * far, sy: Math.sin(from) * far - 60, size: inner ? rand(4, 9) : rand(8, 16), d: rand(0, 1.5), p: rand(0, 6.28), a: inner ? rand(0.18, 0.5) : rand(0.65, 1), rose: Math.random() < 0.5 };
    });
    let born = 0, push = 0, party = false;
    const pulse = (t) => { const b = (t % 1.9) / 1.9; return Math.exp(-((b - 0.12) ** 2) / 0.003) + 0.6 * Math.exp(-((b - 0.3) ** 2) / 0.004); };

    whileVisible(btn, (t, dt) => {
      const r = btn.getBoundingClientRect();
      if (!born) { if (r.top + r.height * 0.45 > innerHeight) return; born = t; }
      const age = P.calm ? 9 : t - born;
      push *= Math.exp(-3 * dt);
      const beat = 1 + (age > 3 ? pulse(t) * 0.035 : 0) + push * 0.12;
      ctx.clearRect(0, 0, S, SH);
      const halo = Math.min(1, Math.max(0, (age - 1.6) / 2)) * (0.75 + pulse(t) * 0.25);
      if (halo) {
        const g = ctx.createRadialGradient(S / 2, SH / 2, 0, S / 2, SH / 2, S / 2);
        g.addColorStop(0, `rgba(232,86,104,${0.32 * halo})`); g.addColorStop(0.5, `rgba(206,72,92,${0.12 * halo})`); g.addColorStop(1, "rgba(180,60,80,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, S, SH);
      }
      ctx.globalCompositeOperation = "lighter";
      for (const p of dots) {
        const k = Math.min(1, Math.max(0, (age - p.d) / 2.1)), e = 1 - (1 - k) ** 4;
        const x = p.sx + (p.x - p.sx) * e, y = p.sy + (p.y - p.sy) * e;
        ctx.globalAlpha = p.a * Math.min(1, k * 3) * (0.66 + 0.34 * Math.sin(t * 2 + p.p));
        ctx.drawImage(k < 0.8 ? P.art.snow : p.rose ? P.art.rose : P.art.gold, S / 2 + x * beat - p.size / 2, SH / 2 + y * beat - p.size / 2, p.size, p.size);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      if (age > 3 && !party) {
        party = true;
        const w = innerWidth, h = innerHeight;
        [[0.2, 0.2], [0.82, 0.16], [0.5, 0.1], [0.12, 0.34], [0.9, 0.36]].forEach(([fx, fy], i) => P.firework(w * fx, h * fy, i * 0.65));
      }
    });

    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      push = 1;
      P.hearts(...centre(btn), 22, 1.6);
    });
    /* Касание неба в финале запускает салют */
    section.addEventListener("click", (e) => { e.stopPropagation(); P.firework(e.clientX, e.clientY); });
  }

  /* ═══ Сердечко там, где она коснулась экрана ═══ */
  document.addEventListener("click", (e) => {
    if (e.target.closest("button")) return;
    P.hearts(e.clientX, e.clientY, 4, 0.8);
    P.dust(e.clientX, e.clientY, 7, 0.7);
  });
})();
