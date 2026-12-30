// Hero background: a slowly turning 24-spoke wheel of particles (Ashoka Chakra–inspired)
// with drifting tricolour dust that reacts to the pointer. Static frame under reduced motion.
(() => {
  const canvas = document.getElementById('chakra');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COLORS = ['255,153,51', '245,245,240', '31,163,74'];
  const SPOKES = 24;

  let w, h, dpr, radius, wheel = [], dust = [], angle = 0, raf = 0;
  const pointer = { x: -9999, y: -9999 };

  function build() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    radius = Math.min(w, h) * 0.36;

    wheel = [];
    // rim, inner rim and spokes as point sets in polar coordinates
    for (let i = 0; i < 180; i++) wheel.push({ a: (i / 180) * Math.PI * 2, r: 1, s: 1.3 });
    for (let i = 0; i < 90; i++) wheel.push({ a: (i / 90) * Math.PI * 2, r: 0.16, s: 1.1 });
    for (let k = 0; k < SPOKES; k++) {
      const a = (k / SPOKES) * Math.PI * 2;
      for (let j = 3; j < 16; j++) wheel.push({ a, r: j / 16, s: 0.9 });
    }

    const count = Math.round(Math.min(160, (w * h) / 9000));
    dust = Array.from({ length: count }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.25, vy: (Math.random() - 0.5) * 0.25,
      r: Math.random() * 1.6 + 0.4,
      c: COLORS[(Math.random() * 3) | 0],
      o: Math.random() * 0.5 + 0.15,
    }));
  }

  function frame() {
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2;

    // wheel
    for (const p of wheel) {
      const a = p.a + angle;
      let x = cx + Math.cos(a) * p.r * radius;
      let y = cy + Math.sin(a) * p.r * radius;
      const dx = x - pointer.x, dy = y - pointer.y, d2 = dx * dx + dy * dy;
      if (d2 < 12000) { const f = (12000 - d2) / 12000 * 14; const d = Math.sqrt(d2) || 1; x += dx / d * f; y += dy / d * f; }
      ctx.fillStyle = `rgba(255,153,51,${0.22 + 0.25 * p.r})`;
      ctx.beginPath(); ctx.arc(x, y, p.s, 0, Math.PI * 2); ctx.fill();
    }

    // dust
    for (const p of dust) {
      p.x += p.vx; p.y += p.vy;
      if (p.x < -10) p.x = w + 10; if (p.x > w + 10) p.x = -10;
      if (p.y < -10) p.y = h + 10; if (p.y > h + 10) p.y = -10;
      ctx.fillStyle = `rgba(${p.c},${p.o})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }

    // soft glow at hub
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * 1.2);
    g.addColorStop(0, 'rgba(61,90,254,0.10)'); g.addColorStop(1, 'rgba(61,90,254,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

    angle += 0.0012;
    if (!reduce && visible) raf = requestAnimationFrame(frame);
  }

  let visible = true;
  build(); frame();

  // Rebuild on resize, but only restart the loop if the hero is on screen
  // (mobile URL-bar resizes fire while scrolled away).
  addEventListener('resize', () => {
    cancelAnimationFrame(raf);
    build();
    if (visible) frame();
  });
  canvas.parentElement.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect(); pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top;
  });
  canvas.parentElement.addEventListener('pointerleave', () => { pointer.x = pointer.y = -9999; });

  // Pause when hero is off-screen to save battery.
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    cancelAnimationFrame(raf);
    if (visible) frame(); // loops itself unless reduced motion (then one static frame)
  }).observe(canvas);
})();
