/* Schiefer Wurf ohne Luftwiderstand */
(() => {
  const $ = id => document.getElementById(id);
  const canvas = $('cv');
  const ctx = canvas.getContext('2d');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const els = {
    angle: $('angle'), speed: $('speed'), height: $('height'),
    planet: $('planet'), arrows: $('arrows')
  };
  const fmt = (n, d = 1) => n.toFixed(d).replace('.', ',');

  let done = [];        // abgeschlossene Würfe
  let flying = null;    // { p, c, start }
  let raf = 0;
  let size = { w: 0, h: 0 };

  const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

  function read() {
    return {
      a: (+els.angle.value * Math.PI) / 180,
      v: +els.speed.value,
      h: +els.height.value,
      g: +els.planet.value
    };
  }

  function calc(p) {
    const vx = p.v * Math.cos(p.a), vy = p.v * Math.sin(p.a);
    const T = (vy + Math.sqrt(vy * vy + 2 * p.g * p.h)) / p.g;
    const hMax = p.h + (vy > 0 ? (vy * vy) / (2 * p.g) : 0);
    return { vx, vy, T, R: vx * T, H: hMax };
  }

  const at = (p, c, t) => ({ x: c.vx * t, y: Math.max(0, p.h + c.vy * t - 0.5 * p.g * t * t) });

  function updateLabels() {
    $('angleOut').textContent = els.angle.value + '°';
    $('speedOut').textContent = fmt(+els.speed.value, +els.speed.value % 1 ? 1 : 0) + ' m/s';
    $('heightOut').textContent = fmt(+els.height.value, +els.height.value % 1 ? 1 : 0) + ' m';
  }

  function readout(c) {
    $('rRange').textContent = fmt(c.R) + ' m';
    $('rHeight').textContent = fmt(c.H) + ' m';
    $('rTime').textContent = fmt(c.T, 2) + ' s';
  }

  function niceStep(range) {
    const raw = range / 6;
    const pow = Math.pow(10, Math.floor(Math.log10(raw)));
    const f = raw / pow;
    return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * pow;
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

  function draw(now = performance.now()) {
    const { w, h } = size;
    const ink = css('--ink'), muted = css('--muted'), line = css('--line');
    const accent = css('--accent'), signal = css('--signal');
    ctx.clearRect(0, 0, w, h);

    const prev = read(), prevC = calc(prev);
    const all = [prevC, ...done.map(d => d.c)];
    if (flying) all.push(flying.c);
    const xMax = Math.max(5, ...all.map(c => c.R)) * 1.08;
    const yMax = Math.max(xMax * 0.42, ...all.map(c => c.H * 1.15));

    const padL = 46, padR = 18, padT = 18, padB = 34;
    const s = Math.min((w - padL - padR) / xMax, (h - padT - padB) / yMax);
    const X = x => padL + x * s;
    const Y = y => h - padB - y * s;
    const step = niceStep(Math.max(xMax, yMax));

    // Raster
    ctx.font = '12px system-ui, sans-serif';
    ctx.lineWidth = 1;
    ctx.strokeStyle = line;
    ctx.fillStyle = muted;
    ctx.textAlign = 'center';
    for (let x = 0; x <= xMax; x += step) {
      ctx.beginPath(); ctx.moveTo(X(x), Y(0)); ctx.lineTo(X(x), Y(yMax)); ctx.stroke();
      ctx.fillText(fmt(x, 0) + ' m', X(x), h - padB + 18);
    }
    ctx.textAlign = 'right';
    for (let y = step; y <= yMax; y += step) {
      ctx.beginPath(); ctx.moveTo(X(0), Y(y)); ctx.lineTo(X(xMax), Y(y)); ctx.stroke();
      ctx.fillText(fmt(y, 0) + ' m', padL - 8, Y(y) + 4);
    }
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(X(0), Y(0)); ctx.lineTo(X(xMax), Y(0)); ctx.stroke();

    const path = (p, c, tEnd) => {
      ctx.beginPath();
      const n = Math.max(2, Math.ceil(tEnd * 60));
      for (let i = 0; i <= n; i++) {
        const q = at(p, c, (tEnd * i) / n);
        i ? ctx.lineTo(X(q.x), Y(q.y)) : ctx.moveTo(X(q.x), Y(q.y));
      }
      ctx.stroke();
    };

    // Vorschau mit den aktuellen Reglern
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = muted;
    ctx.lineWidth = 1.5;
    path(prev, prevC, prevC.T);
    ctx.setLineDash([]);

    // frühere Würfe
    done.forEach(d => {
      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 2;
      path(d.p, d.c, d.c.T);
      ctx.globalAlpha = 1;
      const e = at(d.p, d.c, d.c.T);
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(X(e.x), Y(0), 3.5, 0, Math.PI * 2); ctx.fill();
    });

    // aktueller Wurf
    if (flying) {
      const t = Math.min(flying.c.T, (now - flying.start) / 1000);
      ctx.strokeStyle = signal;
      ctx.lineWidth = 3;
      path(flying.p, flying.c, t);
      const q = at(flying.p, flying.c, t);
      ctx.fillStyle = signal;
      ctx.beginPath(); ctx.arc(X(q.x), Y(q.y), 7, 0, Math.PI * 2); ctx.fill();

      if (els.arrows.checked) {
        const vx = flying.c.vx, vy = flying.c.vy - flying.p.g * t;
        const k = 2.2;                       // Pixel pro m/s
        const ex = X(q.x) + vx * k, ey = Y(q.y) - vy * k;
        ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(X(q.x), Y(q.y)); ctx.lineTo(ex, ey); ctx.stroke();
        const ang = Math.atan2(ey - Y(q.y), ex - X(q.x));
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - 9 * Math.cos(ang - 0.4), ey - 9 * Math.sin(ang - 0.4));
        ctx.lineTo(ex - 9 * Math.cos(ang + 0.4), ey - 9 * Math.sin(ang + 0.4));
        ctx.closePath(); ctx.fill();
      }
    }
  }

  function loop(now) {
    draw(now);
    if (flying && (now - flying.start) / 1000 >= flying.c.T) {
      done.push({ p: flying.p, c: flying.c });
      flying = null;
      draw(now);
      return;
    }
    raf = requestAnimationFrame(loop);
  }

  function start() {
    cancelAnimationFrame(raf);
    if (flying) { done.push({ p: flying.p, c: flying.c }); flying = null; }
    const p = read(), c = calc(p);
    readout(c);
    if (reduce) {
      done.push({ p, c });
      draw(performance.now());
      return;
    }
    flying = { p, c, start: performance.now() };
    raf = requestAnimationFrame(loop);
  }

  function onChange() {
    updateLabels();
    readout(calc(read()));
    if (!flying) draw(performance.now());
  }

  $('go').addEventListener('click', start);
  $('clear').addEventListener('click', () => {
    cancelAnimationFrame(raf);
    flying = null; done = [];
    draw(performance.now());
  });
  Object.values(els).forEach(el => el.addEventListener('input', onChange));

  new ResizeObserver(resize).observe(canvas);
  updateLabels();
  readout(calc(read()));
  resize();
})();
