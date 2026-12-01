/* Fadenpendel: θ'' = −(g/L)·sin θ, numerisch mit RK4 gelöst */
(() => {
  const $ = id => document.getElementById(id);
  const cv = $('cv'), gr = $('graph');
  const ctx = cv.getContext('2d'), gtx = gr.getContext('2d');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fmt = (n, d = 1) => n.toFixed(d).replace('.', ',');
  const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

  const els = { len: $('len'), amp: $('amp'), planet: $('planet') };
  const WINDOW = 8;      // Sekunden im Diagramm
  const DT = 1 / 240;    // Rechenschritt

  let theta, omega, t, samples, lastUp, measured, running, lastFrame, acc;
  let sizeMain = { w: 0, h: 0 }, sizeGraph = { w: 0, h: 0 };

  const L = () => +els.len.value;
  const g = () => +els.planet.value;
  const T0 = () => 2 * Math.PI * Math.sqrt(L() / g());

  function labels() {
    $('lenOut').textContent = fmt(L()) + ' m';
    $('ampOut').textContent = els.amp.value + '°';
    $('rTheory').textContent = fmt(T0(), 2) + ' s';
  }

  function reset() {
    theta = (+els.amp.value * Math.PI) / 180;
    omega = 0; t = 0; acc = 0;
    samples = [{ t: 0, th: theta }];
    lastUp = null; measured = null;
    $('rMeasured').textContent = '–';
    labels();
    draw();
  }

  function deriv(th, om) { return [om, -(g() / L()) * Math.sin(th)]; }

  function stepRK4(h) {
    const [k1a, k1b] = deriv(theta, omega);
    const [k2a, k2b] = deriv(theta + 0.5 * h * k1a, omega + 0.5 * h * k1b);
    const [k3a, k3b] = deriv(theta + 0.5 * h * k2a, omega + 0.5 * h * k2b);
    const [k4a, k4b] = deriv(theta + h * k3a, omega + h * k3b);
    const prev = theta;
    theta += (h / 6) * (k1a + 2 * k2a + 2 * k3a + k4a);
    omega += (h / 6) * (k1b + 2 * k2b + 2 * k3b + k4b);
    t += h;
    // Nulldurchgang von unten nach oben (Vorzeichenwechsel − → +): eine volle Schwingung zwischen zwei gleichen Durchgängen
    if (prev < 0 && theta >= 0) {
      const frac = -prev / (theta - prev);
      const tc = t - h + frac * h;
      if (lastUp !== null) {
        measured = tc - lastUp;
        $('rMeasured').textContent = fmt(measured, 2) + ' s';
      }
      lastUp = tc;
    }
  }

  function resizeCanvas(c, ctxx, store) {
    const dpr = window.devicePixelRatio || 1;
    const r = c.getBoundingClientRect();
    store.w = r.width; store.h = r.height;
    c.width = Math.round(r.width * dpr);
    c.height = Math.round(r.height * dpr);
    ctxx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw() {
    drawPendulum();
    drawGraph();
  }

  function drawPendulum() {
    const { w, h } = sizeMain;
    const ink = css('--ink'), muted = css('--muted'), line = css('--line');
    const accent = css('--accent'), signal = css('--signal');
    ctx.clearRect(0, 0, w, h);

    const px = w / 2, py = 24;
    const maxLen = h - py - 40;
    const pxLen = Math.min(maxLen, (L() / 3) * maxLen + 0);  // 3 m entsprechen der vollen Höhe
    const scale = maxLen / 3;
    const len = L() * scale;

    // Ruhelage und Auslenkungsbereich
    ctx.strokeStyle = line;
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + len + 24); ctx.stroke();
    ctx.setLineDash([]);

    const amp = (+els.amp.value * Math.PI) / 180;
    ctx.strokeStyle = line;
    ctx.beginPath(); ctx.arc(px, py, len, Math.PI / 2 - amp, Math.PI / 2 + amp); ctx.stroke();

    // Aufhängung
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(px - 36, py); ctx.lineTo(px + 36, py); ctx.stroke();

    // Faden und Kugel
    const bx = px + len * Math.sin(theta), by = py + len * Math.cos(theta);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.75;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(bx, by); ctx.stroke();

    ctx.fillStyle = signal;
    ctx.beginPath(); ctx.arc(bx, by, 14, 0, Math.PI * 2); ctx.fill();

    // Winkel-Anzeige
    ctx.fillStyle = muted;
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('θ = ' + fmt((theta * 180) / Math.PI, 0) + '°', 14, h - 14);
    void accent; void pxLen;
  }

  function drawGraph() {
    const { w, h } = sizeGraph;
    const ink = css('--ink'), muted = css('--muted'), line = css('--line');
    const accent = css('--accent');
    gtx.clearRect(0, 0, w, h);

    const padL = 36, padR = 10, padT = 10, padB = 20;
    const amp = (+els.amp.value * Math.PI) / 180;
    const yMax = amp * 1.15;
    const t1 = Math.max(WINDOW, t), t0 = t1 - WINDOW;
    const X = tt => padL + ((tt - t0) / WINDOW) * (w - padL - padR);
    const Y = th => padT + (1 - (th + yMax) / (2 * yMax)) * (h - padT - padB);

    gtx.font = '11px system-ui, sans-serif';
    gtx.fillStyle = muted;
    gtx.strokeStyle = line;
    gtx.lineWidth = 1;
    gtx.textAlign = 'right';
    gtx.fillText('+' + els.amp.value + '°', padL - 6, Y(amp) + 4);
    gtx.fillText('−' + els.amp.value + '°', padL - 6, Y(-amp) + 4);
    gtx.beginPath(); gtx.moveTo(padL, Y(0)); gtx.lineTo(w - padR, Y(0)); gtx.stroke();
    gtx.textAlign = 'center';
    gtx.fillText('Zeit in s', w / 2, h - 4);

    gtx.strokeStyle = accent;
    gtx.lineWidth = 2;
    gtx.beginPath();
    let first = true;
    for (const s of samples) {
      if (s.t < t0) continue;
      first ? gtx.moveTo(X(s.t), Y(s.th)) : gtx.lineTo(X(s.t), Y(s.th));
      first = false;
    }
    gtx.stroke();
    void ink;
  }

  function frame(now) {
    if (!running) return;
    if (!lastFrame) lastFrame = now;
    acc += Math.min(0.1, (now - lastFrame) / 1000);
    lastFrame = now;
    let n = 0;
    while (acc >= DT) {
      stepRK4(DT);
      acc -= DT;
      if (++n % 4 === 0) samples.push({ t, th: theta });
    }
    // alte Messpunkte verwerfen
    const cut = t - WINDOW - 1;
    while (samples.length > 2 && samples[1].t < cut) samples.shift();
    draw();
    requestAnimationFrame(frame);
  }

  function setRunning(on) {
    running = on;
    $('toggle').textContent = on ? 'Pause' : 'Weiter';
    if (on) { lastFrame = 0; requestAnimationFrame(frame); }
  }

  function precompute() {
    // Bei reduzierter Bewegung: einmal vorberechnen, statisch zeigen
    for (let i = 0; i < Math.round(WINDOW / DT); i++) {
      stepRK4(DT);
      if (i % 4 === 0) samples.push({ t, th: theta });
    }
    draw();
  }

  function onParam() {
    reset();
    if (reduce) { setRunning(false); precompute(); }
  }

  $('toggle').addEventListener('click', () => setRunning(!running));
  $('reset').addEventListener('click', () => { reset(); if (reduce) precompute(); else if (!running) setRunning(true); });
  Object.values(els).forEach(el => el.addEventListener('input', onParam));

  new ResizeObserver(() => { resizeCanvas(cv, ctx, sizeMain); draw(); }).observe(cv);
  new ResizeObserver(() => { resizeCanvas(gr, gtx, sizeGraph); draw(); }).observe(gr);

  resizeCanvas(cv, ctx, sizeMain);
  resizeCanvas(gr, gtx, sizeGraph);
  reset();
  if (reduce) { running = false; $('toggle').textContent = 'Weiter'; precompute(); }
  else setRunning(true);
})();
