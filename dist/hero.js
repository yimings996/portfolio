// Perspective point cloud. Rasterize the terrain only on resize, then light individual survey lines.
(() => {
  const canvas = document.querySelector("#terrain");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const base = document.createElement("canvas"),
    c = base.getContext("2d");
  const motion = document.querySelector("#motion-toggle");
  const media = matchMedia("(prefers-reduced-motion: reduce)");
  let paused = media.matches,
    visible = true,
    frame,
    last = 0,
    elapsed = 0,
    w,
    h,
    lines = [];
  const clamp = (t) => Math.max(0, Math.min(1, t));
  const mix = (a, b, t) => a + (b - a) * t;
  const bell = (x, s) => Math.exp((-x * x) / (s * s));
  const fade = (x) => x * x * (3 - 2 * x);
  function draw() {
    let seed = 931;
    function rand() {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    const values = Float32Array.from({ length: 65536 }, rand);
    function noise(x, y) {
      const i = Math.floor(x),
        j = Math.floor(y),
        a = fade(x - i),
        b = fade(y - j);
      const at = (x, y) => values[(x & 255) + ((y & 255) << 8)];
      return mix(mix(at(i, j), at(i + 1, j), a), mix(at(i, j + 1), at(i + 1, j + 1), a), b) - 0.5;
    }
    const box = canvas.getBoundingClientRect(),
      scale = Math.min(2, devicePixelRatio || 1);
    w = box.width;
    h = box.height;
    if (!w || !h) return;
    canvas.width = base.width = Math.round(w * scale);
    canvas.height = base.height = Math.round(h * scale);
    c.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    const glow = c.createRadialGradient(0.625 * w, 0.44 * h, 2, 0.625 * w, 0.44 * h, w * 0.53);
    glow.addColorStop(0, "rgba(63,101,228,.23)");
    glow.addColorStop(0.52, "rgba(41,65,167,.115)");
    glow.addColorStop(1, "rgba(18,27,72,0)");
    c.fillStyle = glow;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 460; i++) {
      const x = rand() * w,
        y = rand() * h * 0.82,
        s = rand() ** 4 * 1.15 + 0.35;
      c.fillStyle = "rgba(174,198,255," + (0.12 + rand() * 0.64) + ")";
      c.fillRect(x, y, s, s);
      if (i % 37 === 0) {
        c.fillRect(x - 2.5, y, 5.5, 0.65);
        c.fillRect(x, y - 2.5, 0.65, 5.5);
      }
    }
    // Foreshortened ridges with several scales of fractal displacement.
    function height(x, z) {
      const u = x + 0.035 * noise(x * 9, z * 5) + 0.013 * noise(x * 28, z * 10);
      const ridge = (cx, cz, sx, sz, k) =>
        k * Math.exp(-1.5 * Math.hypot((u - cx) / sx, (z - cz) / sz));
      const a = ridge(0.625, 0.41, 0.245, 0.41, 0.555),
        b = ridge(0.83, 0.56, 0.22, 0.34, 0.365),
        d = ridge(0.37, 0.63, 0.19, 0.32, 0.28);
      const range = Math.max(
        a,
        b,
        d,
        ridge(0.96, 0.27, 0.18, 0.28, 0.22),
        ridge(0.49, 0.3, 0.14, 0.23, 0.28),
        ridge(0.25, 0.84, 0.22, 0.26, 0.165),
      );
      const foothills =
        0.14 * bell(z - 0.53, 0.43) + 0.064 * Math.sin(x * 13 + z * 6) * bell(z - 0.73, 0.34);
      const n =
        0.135 * noise(x * 8 + 3, z * 5) +
        0.077 * noise(x * 17 - 4, z * 8) +
        0.035 * noise(x * 41, z * 19) +
        0.014 * noise(x * 102, z * 34) +
        0.006 * noise(x * 210, z * 103);
      return (range + foothills + n) * (0.68 + clamp(range * 2.6) * 0.44);
    }
    lines = [];
    const rows = 185,
      cols = Math.max(260, Math.round(w / 2.6)),
      skyline = new Float32Array(cols + 1).fill(h * 2);
    const colors = [
      "#334889",
      "#465eba",
      "#617ed9",
      "#819afb",
      "#9ab4ff",
      "#b3caff",
      "#dae5ff",
      "#f3f6ff",
    ];
    const origin = height(0.625, 0.41);
    for (let j = rows; j >= 0; j--) {
      let z = j / rows,
        prev = 0,
        path = new Path2D(),
        drawing = false;
      for (let i = 0; i <= cols; i++) {
        const x = i / cols,
          px = w * x,
          v = height(x, z);
        const py = (0.205 + origin + 0.55 * (z - 0.41) - v) * h;
        const slope = (v - prev) * cols;
        prev = v;
        if (py > h || py > skyline[i] + 0.8) {
          drawing = false;
          continue;
        }
        const crest = skyline[i] - py;
        skyline[i] = Math.min(skyline[i], py);
        const intensity = clamp(
          0.18 + 0.67 * v + 0.115 * slope + 0.22 * noise(x * 13, z * 8) + 0.05 * rand(),
        );
        const index = Math.min(7, Math.floor(intensity * 7.6));
        const size = (0.63 + 1.07 * intensity + 0.4 * rand()) * Math.min(1, w / 590 + 0.28);
        c.globalAlpha = (0.46 + 0.48 * intensity) * clamp(1.26 - z * 0.56);
        c.fillStyle = colors[index];
        c.fillRect(px - size * 0.5, py - size * 0.5, size, size);
        if (drawing) path.lineTo(px, py);
        else path.moveTo(px, py);
        drawing = true;
        if (crest > 3 && rand() < 0.27) {
          const dy = rand() ** 2 * h * 0.095;
          c.globalAlpha *= 0.63;
          c.fillRect(px + rand() * 4, py - dy, size * 0.73, size * 0.73);
        }
      }
      c.globalAlpha = j % 5 === 0 ? 0.3 : 0.14;
      c.strokeStyle = "#819eff";
      c.lineWidth = 0.62;
      c.stroke(path);
      lines.push(path);
    }
    c.globalAlpha = 1;
    render();
  }
  function render() {
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(base, 0, 0, w, h);
    if (paused) return;
    const front = (elapsed * 0.013) % (lines.length + 26);
    ctx.strokeStyle = "#dfeaff";
    for (let i = 0; i < 12; i++) {
      const line = lines[Math.floor(front) - i];
      if (!line) continue;
      ctx.globalAlpha = (1 - i / 12) * 0.36;
      ctx.lineWidth = i === 0 ? 1.2 : 0.65;
      ctx.stroke(line);
    }
    ctx.globalAlpha = 1;
  }
  function tick(t) {
    if (!last || t - last > 44) {
      elapsed += last ? Math.min(100, t - last) : 0;
      last = t;
      render();
    }
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    last = 0;
    motion.setAttribute("aria-label", paused ? "Play animation" : "Pause animation");
    motion.classList.toggle("paused", paused);
    if (!paused && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }
  motion.hidden = false;
  motion.onclick = () => {
    paused = !paused;
    sync();
  };
  media.onchange = (e) => {
    paused = e.matches;
    sync();
    render();
  };
  document.addEventListener("visibilitychange", sync);
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    sync();
  }).observe(canvas);
  new ResizeObserver(draw).observe(canvas);
  sync();
})();
