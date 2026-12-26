/* A small, dependency-free particle sculpture. */
(() => {
  'use strict';

  const canvas = document.getElementById('hero-canvas');
  const wrapper = canvas?.closest('.hero-visual');
  const toggle = document.getElementById('motion-toggle');
  if (!canvas || !wrapper) return;

  let ctx;
  try { ctx = canvas.getContext('2d', { alpha: true }); } catch { return; }
  if (!ctx) return;

  const TAU = Math.PI * 2;
  const slices = 144;
  const sides = 12;
  const particles = [];
  const edges = [];
  const normalize = v => {
    const length = Math.hypot(...v) || 1;
    return v.map(n => n / length);
  };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  // A trefoil centerline and a smoothly varying circular tube.
  for (let i = 0; i < slices; i++) {
    const t = i / slices * TAU;
    const radial = 1.9 + .67 * Math.cos(3 * t);
    const dr = -2.01 * Math.sin(3 * t);
    const center = [radial * Math.cos(2 * t), radial * Math.sin(2 * t), .82 * Math.sin(3 * t)];
    const tangent = normalize([dr * Math.cos(2 * t) - 2 * radial * Math.sin(2 * t), dr * Math.sin(2 * t) + 2 * radial * Math.cos(2 * t), 2.46 * Math.cos(3 * t)]);
    const normal = normalize(cross(tangent, [0, 0, 1]));
    const binormal = cross(tangent, normal);
    for (let j = 0; j < sides; j++) {
      const v = j / sides * TAU;
      const thickness = .27;
      const point = center.map((c, axis) => c + thickness * (Math.cos(v) * normal[axis] + Math.sin(v) * binormal[axis]));
      const tint = (Math.sin(t * 2 + v * .4) + 1) / 2;
      particles.push({ point, tint, bright: (i * 13 + j * 7) % 37 === 0 });
      edges.push([i * sides + j, ((i + 1) % slices) * sides + j, false]);
      if (i % 12 === 0) edges.push([i * sides + j, i * sides + (j + 1) % sides, true]);
    }
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let paused = reducedMotion.matches;
  let onScreen = true;
  let width = 0;
  let height = 0;
  let phase = 0;
  let lastTime = 0;
  let frame = 0;
  let pointerX = 0;
  let pointerY = 0;
  let tiltX = 0;
  let tiltY = 0;

  function syncButton() {
    wrapper.classList.toggle('is-paused', paused);
    if (!toggle) return;
    toggle.setAttribute('aria-pressed', String(paused));
    toggle.setAttribute('aria-label', paused ? 'Play animation' : 'Pause animation');
    toggle.title = paused ? 'Play animation' : 'Pause animation';
    toggle.classList.toggle('is-paused', paused);
  }

  function paint() {
    if (!width || !height) return;
    ctx.clearRect(0, 0, width, height);
    const ax = .88 + Math.sin(phase * .7) * .2 + tiltX;
    const ay = .34 + phase + tiltY;
    const az = -.23 + Math.sin(phase * .45) * .12;
    const sx = Math.sin(ax), cx = Math.cos(ax);
    const sy = Math.sin(ay), cy = Math.cos(ay);
    const sz = Math.sin(az), cz = Math.cos(az);
    const scale = Math.min(width, height) * .145;
    const projected = particles.map(({ point: p, tint, bright }) => {
      const y1 = p[1] * cx - p[2] * sx;
      const z1 = p[1] * sx + p[2] * cx;
      const x2 = p[0] * cy + z1 * sy;
      const z2 = -p[0] * sy + z1 * cy;
      const x3 = x2 * cz - y1 * sz;
      const y3 = x2 * sz + y1 * cz;
      const perspective = 8.5 / (8.5 + z2);
      const depth = Math.max(0, Math.min(1, (3.1 - z2) / 6.2));
      const color = [Math.round(145 + tint * 77), Math.round(173 + tint * 15), 255];
      return { x: width / 2 + x3 * scale * perspective, y: height / 2 + y3 * scale * perspective, z: z2, depth, color, bright };
    });

    const glow = ctx.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, Math.min(width, height) * .42);
    glow.addColorStop(0, 'rgba(92,104,220,.07)');
    glow.addColorStop(1, 'rgba(92,104,220,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    const sortedEdges = edges.slice().sort((a, b) => (projected[b[0]].z + projected[b[1]].z) - (projected[a[0]].z + projected[a[1]].z));
    ctx.lineWidth = .8;
    for (const [a, b, ring] of sortedEdges) {
      const start = projected[a], end = projected[b];
      const alpha = (ring ? .10 : .14) + (start.depth + end.depth) / 2 * (ring ? .16 : .28);
      ctx.strokeStyle = `rgba(${start.color.join(',')},${alpha})`;
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(end.x, end.y);
      ctx.stroke();
    }

    projected.sort((a, b) => b.z - a.z);
    for (const p of projected) {
      const radius = .5 + p.depth * .78 + (p.bright ? .55 : 0);
      if (p.bright && p.depth > .5) {
        ctx.fillStyle = `rgba(${p.color.join(',')},.09)`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius * 4, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = `rgba(${p.color.join(',')},${.4 + p.depth * .58})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, TAU);
      ctx.fill();
    }
    wrapper.classList.add('is-ready');
    syncButton();
  }

  function canAnimate() { return !paused && onScreen && !document.hidden; }
  function stop() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    lastTime = 0;
  }
  function tick(now) {
    frame = 0;
    if (!canAnimate()) { lastTime = 0; return; }
    // Cap drawing at 30fps; motion timing stays independent of frame rate.
    if (!lastTime || now - lastTime >= 1000 / 30) {
      const delta = lastTime ? Math.min(70, now - lastTime) : 0;
      lastTime = now;
      phase += delta * .00016;
      tiltX += (pointerX - tiltX) * .055;
      tiltY += (pointerY - tiltY) * .055;
      paint();
    }
    frame = requestAnimationFrame(tick);
  }
  function schedule() {
    if (canAnimate() && !frame) frame = requestAnimationFrame(tick);
    else if (!canAnimate()) stop();
  }
  function resize() {
    const box = wrapper.getBoundingClientRect();
    width = Math.round(box.width);
    height = Math.round(box.height);
    if (!width || !height) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    paint();
    schedule();
  }

  toggle?.addEventListener('click', () => {
    paused = !paused;
    syncButton();
    schedule();
  });
  wrapper.addEventListener('pointermove', event => {
    if (paused || event.pointerType === 'touch') return;
    const box = wrapper.getBoundingClientRect();
    pointerX = ((event.clientY - box.top) / box.height - .5) * .22;
    pointerY = ((event.clientX - box.left) / box.width - .5) * .3;
  });
  wrapper.addEventListener('pointerleave', () => { pointerX = 0; pointerY = 0; });
  document.addEventListener('visibilitychange', schedule);
  window.addEventListener('pagehide', stop);
  window.addEventListener('pageshow', schedule);
  reducedMotion.addEventListener('change', event => {
    paused = event.matches;
    syncButton();
    schedule();
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      onScreen = entries[0].isIntersecting;
      schedule();
    }, { threshold: .05 }).observe(wrapper);
  }
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(wrapper);
  else window.addEventListener('resize', resize, { passive: true });
  syncButton();
  resize();
})();
