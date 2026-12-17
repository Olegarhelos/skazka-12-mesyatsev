'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const stage = $('stage'), camera = $('camera'), film = $('film'), art = $('art'), guide = $('guide');
  const intro = guide.textContent;
  const buffer = document.createElement('canvas'), ctx = buffer.getContext('2d', { willReadFrequently: true });
  let session = 0, stream = null, worker = null, ready = false, busy = false, timeout = 0, raf = 0;
  let lastQuad = null, lastSeen = 0, lastScan = 0, started = 0, sound = false, request = 0;
  const mode = () => stage.dataset.mode;

  function setMode(next, text) {
    stage.dataset.mode = next;
    $('home').hidden = next !== 'home';
    stage.hidden = next === 'home';
    $('status').textContent = text;
    $('again').hidden = next !== 'movie';
  }

  function stopCamera() {
    session++;
    request++;
    cancelAnimationFrame(raf);
    clearTimeout(timeout);
    if (worker) worker.terminate();
    if (stream) stream.getTracks().forEach(t => t.stop());
    stream = null;
    camera.srcObject = null;
    worker = null;
    ready = busy = false;
    lastQuad = null;
    lastSeen = lastScan = 0;
  }

  function mute(yes) {
    sound = !yes;
    film.muted = yes;
    $('sound').setAttribute('aria-label', yes ? 'Включить звук' : 'Выключить звук');
    $('sound').setAttribute('aria-pressed', String(!yes));
    $('sound').querySelector('use').setAttribute('href', yes ? '#mute' : '#note');
    $('sound').querySelector('span').textContent = yes ? 'Без звука' : 'Со звуком';
  }

  function home(msg = intro) {
    stopCamera();
    film.pause();
    mute(true);
    film.style.transform = '';
    if (film.readyState) film.currentTime = 0;
    $('resume').hidden = true;
    guide.textContent = msg;
    setMode('home', '');
  }

  function play() {
    const id = session;
    $('resume').hidden = true;
    film.play().catch(e => {
      if (session === id && ['locked', 'movie'].includes(mode()) && e.name !== 'AbortError') {
        if (film.error) home('Видео не загрузилось. Проверь подключение к интернету и попробуй снова.');
        else $('resume').hidden = false;
      }
    });
  }

  function movie() {
    stopCamera();
    setMode('movie', 'Зимняя козочка');
    film.muted = !sound;
    play();
  }

  function send(type, w, h, id) {
    const rgba = ctx.getImageData(0, 0, w, h).data.buffer;
    worker.postMessage({ type, width: w, height: h, buffer: rgba, id }, [rgba]);
  }

  // Perspective transformation from the portrait 540x960 movie's four corners to the paper.
  function place(points) {
    const w = stage.clientWidth, h = stage.clientHeight;
    const [[x, y], [a, b], [c, d], [e, f]] = points.map(([u, v]) => [u * w, v * h]);
    const dx = a - c, dy = b - d, ex = e - c, ey = f - d, px = x - a + c - e, py = y - b + d - f;
    const det = dx * ey - ex * dy;
    if (Math.abs(det) < 1) return;
    const g = (px * ey - ex * py) / det, k = (dx * py - px * dy) / det;
    const m = [
      (a - x + g * a) / 540, (b - y + g * b) / 540, 0, g / 540,
      (e - x + k * e) / 960, (f - y + k * f) / 960, 0, k / 960,
      0, 0, 1, 0, x, y, 0, 1
    ];
    film.style.transform = 'matrix3d(' + m.join(',') + ')';
  }

  function lost() {
    if (mode() !== 'locked') return;
    film.pause();
    film.muted = true;
    lastQuad = null;
    $('resume').hidden = true;
    setMode('search', 'Ищем рисунок козочки');
    $('hint').textContent = 'Снова наведи камеру на рисунок';
  }

  function locate(quad) {
    const now = performance.now();
    if (!quad) {
      if (now - lastSeen > 280) lost();
      if (mode() === 'search' && now - started > 6000 && !lastSeen)
        $('hint').textContent = 'Подойди ближе и держи телефон ровно. Избегай бликов на бумаге.';
      return;
    }
    if (lastQuad) {
      const distance = Math.max(...quad.map(([x, y], i) => Math.hypot(x - lastQuad[i][0], y - lastQuad[i][1])));
      const alpha = Math.min(1, 0.36 + distance * 35);
      quad = quad.map((p, i) => p.map((v, j) => alpha * v + (1 - alpha) * lastQuad[i][j]));
    }
    place(quad);
    lastQuad = quad;
    if (mode() === 'search') {
      if (film.readyState && now - lastSeen > 1800) film.currentTime = 0;
      setMode('locked', film.readyState >= 2 ? 'Рисунок ожил' : 'Загружаем чудо…');
      film.muted = !sound;
      play();
    }
    lastSeen = now;
  }

  function tick(now) {
    raf = requestAnimationFrame(tick);
    if (now - lastSeen > 480) lost();
    if (busy || !ready || camera.readyState < 2 || now - lastScan < (lastQuad ? 32 : 75)) return;
    const sw = stage.clientWidth, sh = stage.clientHeight, vw = camera.videoWidth, vh = camera.videoHeight;
    if (!vw || !vh || !sw || !sh) return;
    const zoom = Math.max(sw / vw, sh / vh), cw = sw / zoom, ch = sh / zoom;
    const scale = Math.min(768 / Math.max(sw, sh), Math.max(448 / sw, 640 / Math.max(sw, sh)));
    const w = Math.round(sw * scale / 4) * 4, h = Math.round(sh * scale / 4) * 4;
    if (buffer.width !== w || buffer.height !== h) {
      buffer.width = w;
      buffer.height = h;
    }
    ctx.drawImage(camera, (vw - cw) / 2, (vh - ch) / 2, cw, ch, 0, 0, w, h);
    lastScan = now;
    busy = true;
    send('frame', w, h, ++request);
  }

  async function openRearCamera() {
    const opts = [
      { audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } },
      { audio: false, video: { facingMode: { ideal: 'environment' } } },
      { audio: false, video: true }
    ];
    let lastErr;
    for (const c of opts) {
      try {
        return await navigator.mediaDevices.getUserMedia(c);
      } catch (e) {
        lastErr = e;
        if (e && (e.name === 'NotAllowedError' || e.name === 'PermissionDeniedError' || e.name === 'NotReadableError')) throw e;
      }
    }
    throw lastErr;
  }

  async function launch() {
    if (!navigator.mediaDevices?.getUserMedia || !window.Worker) {
      home('Для камеры открой страницу в Safari или Chrome. Ещё можно посмотреть ролик без камеры.');
      return;
    }
    stopCamera();
    const id = session;
    setMode('search', 'Включаем камеру…');
    $('hint').textContent = 'Разреши доступ к камере';
    mute(true);
    film.play().then(() => { if (session === id && mode() === 'search') { film.pause(); film.currentTime = 0; } }).catch(() => {});
    timeout = setTimeout(() => { if (session === id) home('Камера не отвечает. Попробуй открыть страницу в Safari или Chrome.'); }, 25000);
    try {
      const source = await openRearCamera();
      if (session !== id) { source.getTracks().forEach(t => t.stop()); return; }
      stream = source;
      stream.getVideoTracks()[0].onended = () => { if (session === id) home('Камера отключилась. Включи её ещё раз.'); };
      camera.muted = true;
      camera.srcObject = stream;
      await Promise.all([camera.play(), art.decode()]);
      if (session !== id) return;
      worker = new Worker('tracker.js');
      worker.onerror = e => {
        console.error('Tracker', e.message, e.filename, e.lineno);
        if (session === id) home('Распознавание не запустилось. Обнови страницу или смотри ролик без камеры.');
      };
      worker.onmessage = ({ data }) => {
        if (session !== id) return;
        if (data.ready) {
          ready = true;
          clearTimeout(timeout);
          started = performance.now();
          $('status').textContent = 'Ищем рисунок козочки';
          $('hint').textContent = 'Помести весь рисунок в рамку';
          raf = requestAnimationFrame(tick);
          return;
        }
        busy = false;
        if (data.id === request) locate(data.quad);
      };
      buffer.width = 540;
      buffer.height = 960;
      ctx.drawImage(art, 0, 0, 540, 960);
      send('init', 540, 960, 0);
    } catch (e) {
      if (session === id) {
        home(e && e.name === 'NotAllowedError'
          ? 'Разреши камеру в настройках сайта или посмотри сказку без камеры.'
          : 'Не удалось включить камеру. Открой ссылку в Safari или Chrome либо смотри без камеры.');
      }
    }
  }

  $('start').onclick = launch;
  $('watch').onclick = $('large').onclick = movie;
  $('again').onclick = () => { film.currentTime = 0; play(); };
  $('resume').onclick = play;
  $('back').onclick = () => home();
  $('sound').onclick = () => { mute(sound); play(); };
  film.onplaying = () => { if (mode() === 'locked') $('status').textContent = 'Рисунок ожил'; };
  film.onwaiting = () => { if (mode() === 'locked') $('status').textContent = 'Загружаем чудо…'; };
  film.onerror = () => { if (!stage.hidden) home('Видео не загрузилось. Проверь подключение к интернету и обнови страницу.'); };
  window.addEventListener('resize', () => { if (mode() === 'locked' || mode() === 'search') { request++; lost(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden && !stage.hidden) home(); });
  window.addEventListener('pagehide', () => home());
  document.addEventListener('keydown', e => { if (e.key === 'Escape') home(); });
  home();
})();
