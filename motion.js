// One current of light, from the reader to the backups. The underlying
// landscape and every screenshot still work without this script.
(() => {
  const sky = document.querySelector('.flow canvas');
  const control = document.querySelector('.motion');
  const previews = document.querySelector('.previews');
  const still = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
  const ctx = sky.getContext('2d');
  if (!ctx || !window.IntersectionObserver || !window.ResizeObserver) return;

  // Bounds of the *filled* regions in source pixels. The screenshots have
  // their own percentages, so only move light inside those boundaries.
  const tracks = {
    mac: [[73, 813, 1045, 137], [257, 1131, 666, 14]],
    'ipad-copy': [[518, 1135, 817, 142]],
    'ipad-cart': [[173, 779, 1260, 27]],
    'iphone-copy': [[30, 1887, 708, 250]],
    'iphone-remote': [[108, 899, 612, 11]]
  };
  for (const [id, regions] of Object.entries(tracks)) {
    const image = document.querySelector('#' + id + ' img.shot');
    if (!image) continue;
    const frame = document.createElement('span');
    frame.className = 'shot transfer-shot';
    image.before(frame);
    image.classList.remove('shot');
    frame.append(image);
    const width = image.getAttribute('width');
    const height = image.getAttribute('height');
    for (const [x, y, w, h] of regions) {
      const sweep = document.createElement('span');
      sweep.className = h > 100 ? 'sweep row' : 'sweep';
      sweep.setAttribute('aria-hidden', 'true');
      Object.assign(sweep.style, {
        left: x / width * 100 + '%', top: y / height * 100 + '%',
        width: w / width * 100 + '%', height: h / height * 100 + '%'
      });
      frame.append(sweep);
    }
  }

  // Render soft light at low resolution. Only the individual sparks need
  // sharp edges. Each column is a reusable vertical slice of the aurora.
  const veil = document.createElement('canvas');
  veil.width = 640;
  veil.height = 256;
  const light = veil.getContext('2d');
  const beam = document.createElement('canvas');
  beam.width = 1;
  beam.height = 128;
  const strip = beam.getContext('2d');
  const fade = strip.createLinearGradient(0, 0, 0, beam.height);
  fade.addColorStop(0, 'transparent');
  fade.addColorStop(.56, '#fff3');
  fade.addColorStop(.82, '#fff9');
  fade.addColorStop(.87, '#fff');
  fade.addColorStop(.9, '#fff6');
  fade.addColorStop(1, 'transparent');
  strip.fillStyle = fade;
  strip.fillRect(0, 0, 1, beam.height);
  const colors = light.createLinearGradient(0, 0, veil.width, 0);
  colors.addColorStop(0, '#148bff');
  colors.addColorStop(.45, '#42e1ff');
  colors.addColorStop(.7, '#2bf9cf');
  colors.addColorStop(1, '#18ff99');

  const {sin, cos, PI} = Math;
  function crest(x, t) {
    return .53 + .29 * sin(PI * x) + .048 * sin(13 * x - .55 * t)
      + .021 * sin(24 * x - .7 * t);
  }
  const sparks = Array.from({length: 132}, (_, i) => ({
    start: (i * .618034) % 1, rate: .043 + .024 * (1 + sin(i * 37)),
    offset: .058 * sin(i * 123) + .04 * cos(i * 44),
    radius: .55 + (i % 7) * .12
  }));

  let scale = 1;
  function paint(t) {
    const {width, height} = sky;
    light.clearRect(0, 0, veil.width, veil.height);
    for (let col = 0; col < veil.width; col++) {
      const x = col / veil.width;
      const y = crest(x, t) * veil.height;
      const strength = .12 + .36 * cos(PI * x) ** 2;
      const folds = .75 + .14 * sin(42 * x - t) + .11 * cos(136 * x - 2 * t);
      const length = 137 + 40 * sin(17 * x - t);
      light.globalAlpha = strength * folds;
      light.drawImage(beam, col, y - length * .87, 1, length);
      light.globalAlpha = strength * .48;
      light.drawImage(beam, col, y - 48 + 16 * sin(x * 19 - t), 1, 64);
    }
    light.globalAlpha = 1;
    light.globalCompositeOperation = 'source-in';
    light.fillStyle = colors;
    light.fillRect(0, 0, veil.width, veil.height);
    light.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(veil, 0, 0, width, height);

    // Keep roughly the same spacing on a narrow phone as on a wide monitor.
    const count = Math.min(sparks.length, Math.round(width / scale / 9));
    for (let i = 0; i < count; i++) {
      const spark = sparks[i];
      const x = (spark.start + spark.rate * t) % 1;
      const y = crest(x, t) + spark.offset;
      const intensity = (.7 + .28 * sin(t * 2 + spark.start * 57)) * (.34 + .66 * cos(x * PI) ** 2);
      const size = spark.radius * scale;
      ctx.globalAlpha = intensity;
      ctx.fillStyle = '#deffff';
      ctx.beginPath();
      ctx.arc(x * width, y * height, size, 0, PI * 2);
      ctx.fill();
      if (spark.radius < 1) continue;
      ctx.lineWidth = size;
      ctx.strokeStyle = x < .5 ? '#7ddfff' : '#71ffd5';
      ctx.globalAlpha = intensity * .56;
      ctx.beginPath();
      ctx.moveTo(x * width, y * height);
      ctx.lineTo((x - .009) * width, (crest(x - .009, t) + spark.offset) * height);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  let paused = false, frame = 0, time = 0, last = 0;
  const visible = new Set();
  function tick(now) {
    if (now - last >= 1000 / 30 - 1 || !last) {
      if (last) time += Math.min(now - last, 100) / 1000;
      last = now;
      paint(time);
    }
    frame = requestAnimationFrame(tick);
  }
  function update() {
    const running = !still.matches && !paused && !document.hidden;
    control.hidden = sky.hidden = still.matches;
    previews.classList.toggle('running', running && visible.has(previews));
    if (running && visible.has(sky)) {
      if (!frame) frame = requestAnimationFrame(tick);
    } else {
      cancelAnimationFrame(frame);
      last = frame = 0;
    }
  }
  control.title = 'Pause motion';
  control.addEventListener('click', () => {
    paused = !paused;
    control.classList.toggle('paused', paused);
    control.title = paused ? 'Play motion' : 'Pause motion';
    control.setAttribute('aria-label', control.title);
    update();
  });
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target);
      else visible.delete(entry.target);
    }
    update();
  });
  observer.observe(sky);
  observer.observe(previews);
  new ResizeObserver(() => {
    if (sky.hidden || !sky.clientWidth) return;
    scale = Math.min(devicePixelRatio, 2, 1680 / sky.clientWidth);
    sky.width = sky.clientWidth * scale;
    sky.height = sky.clientHeight * scale;
    paint(time);
  }).observe(sky);
  document.addEventListener('visibilitychange', update);
  still.addEventListener('change', update);
  update();
})();
