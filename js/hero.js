/* Startseite: fünf Wurfparabeln in Echtzeit (v = 20 m/s, g = 9,81 m/s²) */
(() => {
  const canvas = document.getElementById('hero');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const V = 20, G = 9.81;
  const angles = [15, 30, 45, 60, 75];
  const flights = angles.map(deg => {
    const a = deg * Math.PI / 180;
    const vx = V * Math.cos(a), vy = V * Math.sin(a);
    return { deg, vx, vy, T: 2 * vy / G };
  });
  const maxT = Math.max(...flights.map(f => f.T));
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let elapsed = reduce ? maxT : 0;
  let last = 0;
  let size = { w: 0, h: 0 };

  function css(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const r = canvas.getBoundingClientRect();
    size = { w: r.width, h: r.height };
    canvas.width = Math.round(r.width * dpr);
    canvas.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  function draw() {
    const { w, h } = size;
    const ink = css('--ink'), muted = css('--muted'), line = css('--line');
    const accent = css('--accent'), signal = css('--signal');
    ctx.clearRect(0, 0, w, h);

    const padL = 36, padR = 16, padT = 16, padB = 30;
    const xMax = 44, yMax = 22;
    const s = Math.min((w - padL - padR) / xMax, (h - padT - padB) / yMax);
    const X = x => padL + x * s;
    const Y = y => h - padB - y * s;

    // Raster und Achsenbeschriftung
    ctx.font = '12px system-ui, sans-serif';
    ctx.lineWidth = 1;
    ctx.fillStyle = muted;
    ctx.strokeStyle = line;
    ctx.textAlign = 'center';
    for (let x = 0; x <= 40; x += 10) {
      ctx.beginPath(); ctx.moveTo(X(x), Y(0)); ctx.lineTo(X(x), Y(yMax)); ctx.stroke();
      ctx.fillText(x + ' m', X(x), h - padB + 18);
    }
    ctx.textAlign = 'right';
    for (let y = 0; y <= 20; y += 10) {
      ctx.beginPath(); ctx.moveTo(X(0), Y(y)); ctx.lineTo(X(xMax), Y(y)); ctx.stroke();
      if (y > 0) ctx.fillText(y + ' m', padL - 6, Y(y) + 4);
    }
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(X(0), Y(0)); ctx.lineTo(X(xMax), Y(0)); ctx.stroke();

    // Parabeln
    flights.forEach(f => {
      const t = Math.min(elapsed, f.T);
      const best = f.deg === 45;
      ctx.strokeStyle = best ? signal : accent;
      ctx.globalAlpha = best ? 1 : 0.55;
      ctx.lineWidth = best ? 2.75 : 1.75;
      ctx.beginPath();
      const steps = Math.max(2, Math.ceil(t * 60));
      for (let i = 0; i <= steps; i++) {
        const ti = (t * i) / steps;
        const x = f.vx * ti, y = f.vy * ti - 0.5 * G * ti * ti;
        i ? ctx.lineTo(X(x), Y(Math.max(0, y))) : ctx.moveTo(X(x), Y(0));
      }
      ctx.stroke();
      ctx.globalAlpha = 1;

      const x = f.vx * t, y = Math.max(0, f.vy * t - 0.5 * G * t * t);
      ctx.fillStyle = best ? signal : accent;
      ctx.beginPath(); ctx.arc(X(x), Y(y), best ? 5 : 3.5, 0, Math.PI * 2); ctx.fill();
    });

    // Beschriftung der weitesten Parabel erst am Ende
    if (elapsed >= maxT) {
      const f = flights.find(f => f.deg === 45);
      const range = f.vx * f.T;
      ctx.fillStyle = ink;
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const apex = (f.vy * f.vy) / (2 * G);
      ctx.fillText('45°: ' + range.toFixed(1).replace('.', ',') + ' m', X(range / 2), Y(apex) - 12);
    }
  }

  function frame(now) {
    if (!last) last = now;
    elapsed = Math.min(maxT, elapsed + (now - last) / 1000);
    last = now;
    draw();
    if (elapsed < maxT) requestAnimationFrame(frame);
  }

  new ResizeObserver(resize).observe(canvas);
  resize();
  if (!reduce) {
    // Start erst, wenn die Abbildung sichtbar ist
    const io = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting) { io.disconnect(); requestAnimationFrame(frame); }
    });
    io.observe(canvas);
  }
})();
