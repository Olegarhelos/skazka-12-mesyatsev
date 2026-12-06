(() => {
  "use strict";

  const MODEL_MAP = {
    tree: "./models/tree.glb",
    campfire: "./models/campfire.glb",
    snowdrops: "./models/snowdrops.glb",
    sheep2027: "./models/sheep2027.glb",
    crown: "./models/snowdrops.glb",
  };

  const EFFECTS = [
    { id: "snow", label: "❄️ Эффект: Снег" },
    { id: "sparks", label: "✨ Эффект: Искры" },
    { id: "aurora", label: "🌌 Эффект: Сияние" },
  ];

  const FRAMES = [
    { id: "gold", label: "🖼️ Рамка: Золотая" },
    { id: "frost", label: "🖼️ Рамка: Морозная" },
    { id: "none", label: "🖼️ Рамка: Нет" },
  ];

  let activeHero = "tree";
  let facingMode = "environment";
  let effectIdx = 0;
  let frameIdx = 0;
  let heroScale = 1.05;
  let heroAngle = 0;
  let heroPos = { x: 0.5, y: 0.62 };

  const tabCamBtn = document.getElementById("tabCamBtn");
  const tab3dBtn = document.getElementById("tab3dBtn");
  const panelCam = document.getElementById("panelCam");
  const panel3d = document.getElementById("panel3d");
  const mv = document.getElementById("mv");
  const mvFallbackNotice = document.getElementById("mvFallbackNotice");

  const pzStage = document.getElementById("pzStage");
  const pzVideo = document.getElementById("pzVideo");
  const pzCanvas = document.getElementById("pzCanvas");
  const ctx = pzCanvas.getContext("2d");
  const pzCamStatus = document.getElementById("pzCamStatus");
  const pzCamMsg = document.getElementById("pzCamMsg");
  const pzCamRetryBtn = document.getElementById("pzCamRetryBtn");

  const scaleSlider = document.getElementById("scaleSlider");
  const resetTransformBtn = document.getElementById("resetTransformBtn");
  const flipCamBtn = document.getElementById("flipCamBtn");
  const cycleEffectBtn = document.getElementById("cycleEffectBtn");
  const cycleFrameBtn = document.getElementById("cycleFrameBtn");
  const snapBtn = document.getElementById("snapBtn");

  const photoModal = document.getElementById("photoModal");
  const capturedImg = document.getElementById("capturedImg");
  const downloadPhotoBtn = document.getElementById("downloadPhotoBtn");
  const sharePhotoBtn = document.getElementById("sharePhotoBtn");
  const closeModalBtn = document.getElementById("closeModalBtn");

  let camStream = null;
  let hasCamera = false;
  let lastBlob = null;

  const flakes = Array.from({ length: 52 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 1.5 + Math.random() * 2.8,
    v: 0.001 + Math.random() * 0.0022,
    hue: 35 + Math.random() * 25,
  }));

  // ---------- Tabs ----------
  tabCamBtn.addEventListener("click", () => {
    tabCamBtn.classList.add("active");
    tab3dBtn.classList.remove("active");
    panelCam.classList.remove("hidden");
    panel3d.classList.add("hidden");
  });

  tab3dBtn.addEventListener("click", () => {
    tab3dBtn.classList.add("active");
    tabCamBtn.classList.remove("active");
    panel3d.classList.remove("hidden");
    panelCam.classList.add("hidden");
    if (!customElements.get("model-viewer")) {
      mvFallbackNotice.classList.remove("hidden");
    }
  });

  // ---------- Hero Picker ----------
  document.getElementById("heroPicker").addEventListener("click", (e) => {
    const chip = e.target.closest(".hero-chip");
    if (!chip) return;
    activeHero = chip.dataset.hero;
    document.querySelectorAll(".hero-chip").forEach((c) => c.classList.toggle("active", c === chip));
    if (activeHero === "crown") {
      heroPos = { x: 0.5, y: 0.28 };
      heroScale = 1.0;
      scaleSlider.value = "1.0";
    } else {
      heroPos = { x: 0.5, y: 0.62 };
    }
    if (mv && MODEL_MAP[activeHero]) {
      mv.setAttribute("src", MODEL_MAP[activeHero]);
    }
  });

  // ---------- Camera Start / Flip ----------
  function stopCamera() {
    if (camStream) {
      camStream.getTracks().forEach((t) => t.stop());
      camStream = null;
    }
    pzVideo.srcObject = null;
    hasCamera = false;
  }

  function explainCameraErr(err) {
    const name = err && err.name ? err.name : "Error";
    if (!window.isSecureContext) return "Нужен HTTPS-адрес сайта.";
    if (name === "NoMediaDevices" || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return "Встроенный браузер блокирует камеру: нажмите ⋮ → «Открыть в Chrome»!";
    }
    if (name === "NotAllowedError" || name === "PermissionDeniedError") {
      return `Доступ к камере запрещён (${name}). Разрешите камеру у замка и нажмите «Вкл. камеру».`;
    }
    if (name === "NotReadableError" || name === "TrackStartError") {
      return `Камера занята другим приложением (${name}). Закройте сканер и нажмите «Вкл. камеру».`;
    }
    return `Не удалось включить камеру (${name}). Откройте в Chrome и нажмите «Вкл. камеру».`;
  }

  async function startCamera() {
    stopCamera();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const e = new Error("mediaDevices unavailable");
      e.name = "NoMediaDevices";
      pzCamMsg.textContent = explainCameraErr(e);
      pzCamStatus.classList.remove("hidden");
      return;
    }
    const candidates = [
      { video: { facingMode: { ideal: facingMode } }, audio: false },
      { video: { facingMode: facingMode }, audio: false },
      { video: true, audio: false },
    ];
    let lastErr = null;
    for (const c of candidates) {
      try {
        camStream = await navigator.mediaDevices.getUserMedia(c);
        pzVideo.muted = true;
        pzVideo.playsInline = true;
        pzVideo.srcObject = camStream;
        pzVideo.style.transform = facingMode === "user" ? "scaleX(-1)" : "none";
        await pzVideo.play().catch(() => {});
        hasCamera = true;
        pzCamStatus.classList.add("hidden");
        return;
      } catch (err) {
        lastErr = err;
        if (err && (err.name === "NotAllowedError" || err.name === "PermissionDeniedError" || err.name === "NotReadableError")) {
          break;
        }
      }
    }
    hasCamera = false;
    pzCamMsg.textContent = explainCameraErr(lastErr);
    pzCamStatus.classList.remove("hidden");
  }

  pzCamRetryBtn.addEventListener("click", startCamera);
  window.addEventListener("pagehide", stopCamera);

  flipCamBtn.addEventListener("click", () => {
    facingMode = facingMode === "environment" ? "user" : "environment";
    startCamera();
  });

  cycleEffectBtn.addEventListener("click", () => {
    effectIdx = (effectIdx + 1) % EFFECTS.length;
    cycleEffectBtn.textContent = EFFECTS[effectIdx].label;
  });

  cycleFrameBtn.addEventListener("click", () => {
    frameIdx = (frameIdx + 1) % FRAMES.length;
    cycleFrameBtn.textContent = FRAMES[frameIdx].label;
  });

  scaleSlider.addEventListener("input", () => {
    heroScale = Number(scaleSlider.value);
  });

  resetTransformBtn.addEventListener("click", () => {
    heroScale = 1.05;
    heroAngle = 0;
    heroPos = activeHero === "crown" ? { x: 0.5, y: 0.28 } : { x: 0.5, y: 0.62 };
    scaleSlider.value = "1.05";
  });

  // ---------- Multi-touch (1-finger drag + 2-finger pinch & rotate) ----------
  const activePointers = new Map();
  let pinchStartDist = 0;
  let pinchStartAngle = 0;
  let pinchInitScale = 1.05;
  let pinchInitAngle = 0;

  pzCanvas.addEventListener("pointerdown", (e) => {
    pzCanvas.setPointerCapture(e.pointerId);
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointers.size === 1) {
      moveHeroToPointer(e);
    } else if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStartAngle = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
      pinchInitScale = heroScale;
      pinchInitAngle = heroAngle;
    }
  });

  pzCanvas.addEventListener("pointermove", (e) => {
    if (!activePointers.has(e.pointerId)) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointers.size === 1) {
      moveHeroToPointer(e);
    } else if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const ang = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
      if (pinchStartDist > 10) {
        heroScale = Math.max(0.45, Math.min(2.2, pinchInitScale * (dist / pinchStartDist)));
        scaleSlider.value = heroScale.toFixed(2);
      }
      heroAngle = pinchInitAngle + (ang - pinchStartAngle);
    }
  });

  const removePointer = (e) => activePointers.delete(e.pointerId);
  pzCanvas.addEventListener("pointerup", removePointer);
  pzCanvas.addEventListener("pointercancel", removePointer);

  function moveHeroToPointer(e) {
    const rect = pzCanvas.getBoundingClientRect();
    heroPos.x = Math.max(0.1, Math.min(0.9, (e.clientX - rect.left) / rect.width));
    heroPos.y = Math.max(0.12, Math.min(0.9, (e.clientY - rect.top) / rect.height));
  }

  // ---------- Rich Painterly Heroes ----------
  function drawTree(c, x, y, s, t) {
    c.save();
    c.translate(x, y);
    c.rotate(heroAngle);
    c.scale(s, s);

    c.fillStyle = "rgba(0,0,0,0.28)";
    c.beginPath();
    c.ellipse(0, 76, 56, 15, 0, 0, Math.PI * 2);
    c.fill();

    // Gifts
    c.fillStyle = "#e63946";
    c.fillRect(-46, 52, 22, 22);
    c.fillStyle = "#ffd166";
    c.fillRect(-37, 52, 4, 22);
    c.fillStyle = "#43b5ff";
    c.fillRect(24, 54, 20, 20);
    c.fillStyle = "#ffd166";
    c.fillRect(32, 54, 4, 20);

    c.fillStyle = "#5c3419";
    c.fillRect(-10, 42, 20, 32);

    const tiers = [
      { yTop: -22, yBot: 48, halfW: 64, c1: "#1c7c48", c2: "#0f4729" },
      { yTop: -64, yBot: 14, halfW: 50, c1: "#239658", c2: "#135933" },
      { yTop: -104, yBot: -28, halfW: 36, c1: "#2cb068", c2: "#196d40" },
    ];
    for (const tr of tiers) {
      const grad = c.createLinearGradient(-tr.halfW, tr.yTop, tr.halfW, tr.yBot);
      grad.addColorStop(0, tr.c1);
      grad.addColorStop(1, tr.c2);
      c.fillStyle = grad;
      c.beginPath();
      c.moveTo(0, tr.yTop);
      c.lineTo(-tr.halfW, tr.yBot);
      c.quadraticCurveTo(0, tr.yBot + 10, tr.halfW, tr.yBot);
      c.closePath();
      c.fill();
    }

    const blink = (Math.sin(t * 0.005) + 1) * 0.5;
    const bulbs = [
      [-28, 30, "#ff4d6d"], [0, 38, "#ffd166"], [28, 28, "#7ce0ff"],
      [-18, -2, "#ffd166"], [16, 2, "#ff4d6d"], [0, -16, "#7ce0ff"],
      [-10, -44, "#7ce0ff"], [12, -40, "#ffd166"],
    ];
    for (const [bx, by, col] of bulbs) {
      c.fillStyle = col;
      c.shadowColor = col;
      c.shadowBlur = 7 + blink * 9;
      c.beginPath();
      c.arc(bx, by, 5.8, 0, Math.PI * 2);
      c.fill();
    }
    c.shadowBlur = 0;

    c.fillStyle = "#ffd166";
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? 16 : 7;
      const sx = Math.cos(ang) * r;
      const sy = -112 + Math.sin(ang) * r;
      if (i === 0) c.moveTo(sx, sy);
      else c.lineTo(sx, sy);
    }
    c.closePath();
    c.fill();
    c.restore();
  }

  function drawCampfire(c, x, y, s, t) {
    c.save();
    c.translate(x, y);
    c.rotate(heroAngle);
    c.scale(s, s);

    const g = c.createRadialGradient(0, 10, 10, 0, 10, 105);
    g.addColorStop(0, "rgba(255, 190, 70, 0.62)");
    g.addColorStop(1, "rgba(255, 120, 20, 0)");
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 10, 105, 0, Math.PI * 2);
    c.fill();

    c.fillStyle = "#8a99ad";
    for (let i = 0; i < 8; i++) {
      const sx = -48 + i * 14;
      const sy = 56 + (i % 2) * 5;
      c.beginPath();
      c.ellipse(sx, sy, 10, 6.5, 0, 0, Math.PI * 2);
      c.fill();
    }

    c.save();
    c.translate(0, 42);
    c.fillStyle = "#5c3419";
    c.rotate(-0.2);
    c.fillRect(-46, -7, 92, 13);
    c.rotate(0.4);
    c.fillRect(-46, -7, 92, 13);
    c.restore();

    const wob = Math.sin(t * 0.009) * 7;
    for (const fl of [
      { col: "#ff5a1f", h: 112, w: 40, off: wob },
      { col: "#ffa62b", h: 82, w: 28, off: -wob * 0.8 },
      { col: "#fff1a6", h: 50, w: 15, off: wob * 0.4 },
    ]) {
      c.fillStyle = fl.col;
      c.beginPath();
      c.moveTo(-fl.w, 42);
      c.quadraticCurveTo(-fl.w * 0.9, 42 - fl.h * 0.6, fl.off, 42 - fl.h);
      c.quadraticCurveTo(fl.w * 0.9, 42 - fl.h * 0.6, fl.w, 42);
      c.closePath();
      c.fill();
    }
    c.restore();
  }

  function drawSnowdropsBasket(c, x, y, s, t) {
    c.save();
    c.translate(x, y + Math.sin(t * 0.003) * 3);
    c.rotate(heroAngle);
    c.scale(s, s);

    const g = c.createRadialGradient(0, -10, 6, 0, -10, 88);
    g.addColorStop(0, "rgba(124, 224, 255, 0.52)");
    g.addColorStop(1, "rgba(124, 224, 255, 0)");
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, -10, 88, 0, Math.PI * 2);
    c.fill();

    // Basket handle
    c.strokeStyle = "#7a4c26";
    c.lineWidth = 7;
    c.beginPath();
    c.arc(0, 10, 44, Math.PI, 0);
    c.stroke();

    [-28, -14, 0, 14, 28].forEach((sx, i) => {
      const topY = -58 + Math.abs(i - 2) * 8;
      c.strokeStyle = "#3dd68c";
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(sx * 0.6, 12);
      c.quadraticCurveTo(sx * 1.1, -24, sx, topY);
      c.stroke();

      c.fillStyle = "#ffffff";
      c.beginPath();
      c.ellipse(sx - 5, topY + 12, 6, 12, 0.35, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.ellipse(sx + 5, topY + 12, 6, 12, -0.35, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#9be7ff";
      c.beginPath();
      c.arc(sx, topY + 14, 4.5, 0, Math.PI * 2);
      c.fill();
    });

    c.fillStyle = "#f0f9ff";
    c.beginPath();
    c.ellipse(0, 12, 46, 14, 0, 0, Math.PI * 2);
    c.fill();

    c.fillStyle = "#9c6638";
    c.beginPath();
    c.moveTo(-48, 12);
    c.lineTo(-34, 58);
    c.lineTo(34, 58);
    c.lineTo(48, 12);
    c.closePath();
    c.fill();
    c.fillStyle = "#7a4c26";
    c.fillRect(-50, 8, 100, 10);
    c.restore();
  }

  function drawSheep2027(c, x, y, s, t) {
    c.save();
    c.translate(x, y + Math.sin(t * 0.0035) * 4);
    c.rotate(heroAngle);
    c.scale(s, s);

    c.fillStyle = "rgba(0,0,0,0.28)";
    c.beginPath();
    c.ellipse(0, 62, 46, 12, 0, 0, Math.PI * 2);
    c.fill();

    c.fillStyle = "#e8c49e";
    c.fillRect(-26, 26, 11, 30);
    c.fillRect(-8, 28, 11, 28);
    c.fillRect(10, 28, 11, 28);
    c.fillRect(24, 26, 11, 30);

    c.fillStyle = "#fff9f0";
    for (const [bx, by, r] of [[-24, 6, 24], [24, 6, 24], [0, -8, 28], [-10, 18, 23], [14, 18, 23]]) {
      c.beginPath();
      c.arc(bx, by, r, 0, Math.PI * 2);
      c.fill();
    }

    c.fillStyle = "#e63946";
    c.fillRect(-22, -16, 44, 12);
    c.beginPath();
    c.moveTo(8, -6);
    c.lineTo(22, 22);
    c.lineTo(4, 22);
    c.closePath();
    c.fill();

    c.fillStyle = "#f2d3b3";
    c.beginPath();
    c.ellipse(0, -34, 21, 22, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "rgba(245, 130, 140, 0.55)";
    c.beginPath();
    c.arc(-13, -29, 4.5, 0, Math.PI * 2);
    c.arc(13, -29, 4.5, 0, Math.PI * 2);
    c.fill();

    c.fillStyle = "#fff9f0";
    c.beginPath();
    c.arc(-8, -50, 11, 0, Math.PI * 2);
    c.arc(4, -52, 12, 0, Math.PI * 2);
    c.arc(13, -48, 9, 0, Math.PI * 2);
    c.fill();

    c.strokeStyle = "#ffd166";
    c.lineWidth = 6;
    c.lineCap = "round";
    c.beginPath();
    c.arc(-18, -48, 11, 0.5, Math.PI * 1.25);
    c.stroke();
    c.beginPath();
    c.arc(18, -48, 11, -0.25, Math.PI * 0.7);
    c.stroke();

    c.fillStyle = "#162033";
    c.beginPath();
    c.arc(-7, -34, 3.5, 0, Math.PI * 2);
    c.arc(7, -34, 3.5, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#9c6644";
    c.lineWidth = 2.2;
    c.beginPath();
    c.arc(0, -27, 6, 0.2, Math.PI - 0.2);
    c.stroke();
    c.restore();
  }

  function drawSnowCrown(c, x, y, s, t) {
    c.save();
    c.translate(x, y);
    c.rotate(heroAngle);
    c.scale(s, s);

    // Glowing ice-and-gold diadem for selfies!
    c.strokeStyle = "#ffd166";
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(-64, 16);
    c.lineTo(-46, -22);
    c.lineTo(-22, 0);
    c.lineTo(0, -42);
    c.lineTo(22, 0);
    c.lineTo(46, -22);
    c.lineTo(64, 16);
    c.quadraticCurveTo(0, 28, -64, 16);
    c.closePath();
    const grad = c.createLinearGradient(-60, -40, 60, 25);
    grad.addColorStop(0, "rgba(124, 224, 255, 0.85)");
    grad.addColorStop(0.5, "rgba(255, 224, 130, 0.92)");
    grad.addColorStop(1, "rgba(124, 224, 255, 0.85)");
    c.fillStyle = grad;
    c.fill();
    c.stroke();

    const pulse = 1 + Math.sin(t * 0.005) * 0.15;
    for (const [gx, gy, r] of [[0, -42, 7], [-46, -22, 5], [46, -22, 5]]) {
      c.fillStyle = "#ffffff";
      c.shadowColor = "#7ce0ff";
      c.shadowBlur = 12;
      c.beginPath();
      c.arc(gx, gy, r * pulse, 0, Math.PI * 2);
      c.fill();
    }
    c.shadowBlur = 0;
    c.restore();
  }

  function drawSceneOverlay(targetCtx, w, h, t, includeBackgroundIfNoCam) {
    if (includeBackgroundIfNoCam && !hasCamera) {
      const g = targetCtx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#0b1e38");
      g.addColorStop(1, "#183a62");
      targetCtx.fillStyle = g;
      targetCtx.fillRect(0, 0, w, h);
    }

    const eff = EFFECTS[effectIdx].id;
    if (eff === "aurora") {
      const aur = targetCtx.createLinearGradient(0, 0, w, h * 0.45);
      aur.addColorStop(0, "rgba(61, 214, 140, 0.25)");
      aur.addColorStop(0.5, "rgba(124, 224, 255, 0.30)");
      aur.addColorStop(1, "rgba(170, 110, 255, 0.22)");
      targetCtx.fillStyle = aur;
      targetCtx.fillRect(0, 0, w, h * 0.45);
    }

    for (const f of flakes) {
      targetCtx.fillStyle = eff === "sparks" ? `hsla(${f.hue}, 95%, 68%, 0.85)` : "rgba(240, 250, 255, 0.82)";
      targetCtx.beginPath();
      targetCtx.arc(f.x * w, f.y * h, f.r * (w / 360), 0, Math.PI * 2);
      targetCtx.fill();
    }

    const hx = heroPos.x * w;
    const hy = heroPos.y * h;
    const hs = heroScale * (w / 340);
    if (activeHero === "tree") drawTree(targetCtx, hx, hy, hs, t);
    else if (activeHero === "campfire") drawCampfire(targetCtx, hx, hy, hs, t);
    else if (activeHero === "snowdrops") drawSnowdropsBasket(targetCtx, hx, hy, hs, t);
    else if (activeHero === "sheep2027") drawSheep2027(targetCtx, hx, hy, hs, t);
    else if (activeHero === "crown") drawSnowCrown(targetCtx, hx, hy, hs, t);

    const fr = FRAMES[frameIdx].id;
    if (fr !== "none") {
      targetCtx.strokeStyle = fr === "gold" ? "rgba(255, 209, 102, 0.88)" : "rgba(155, 228, 255, 0.88)";
      targetCtx.lineWidth = Math.max(4, w * 0.014);
      targetCtx.strokeRect(8, 8, w - 16, h - 16);

      const bannerH = Math.max(38, h * 0.085);
      targetCtx.fillStyle = "rgba(7, 19, 36, 0.76)";
      targetCtx.fillRect(8, h - bannerH - 8, w - 16, bannerH);

      targetCtx.fillStyle = fr === "gold" ? "#ffd166" : "#b8efff";
      targetCtx.font = `bold ${Math.round(w * 0.043)}px Georgia, serif`;
      targetCtx.textAlign = "center";
      targetCtx.textBaseline = "middle";
      targetCtx.fillText("❄️ Сказка 12 месяцев · 2027 ❄️", w / 2, h - bannerH / 2 - 8);
    }
  }

  function resizeStage() {
    pzCanvas.width = pzStage.clientWidth || 340;
    pzCanvas.height = pzStage.clientHeight || 450;
  }
  resizeStage();
  window.addEventListener("resize", resizeStage);

  let latestTime = 0;
  function loop(t) {
    latestTime = t;
    const sparksMode = EFFECTS[effectIdx].id === "sparks";
    for (const f of flakes) {
      f.y += sparksMode ? -f.v : f.v;
      if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); }
      if (f.y < -0.02) { f.y = 1.02; f.x = Math.random(); }
    }
    const w = pzCanvas.width;
    const h = pzCanvas.height;
    ctx.clearRect(0, 0, w, h);
    drawSceneOverlay(ctx, w, h, t, true);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  snapBtn.addEventListener("click", () => {
    const out = document.createElement("canvas");
    const w = hasCamera && pzVideo.videoWidth ? pzVideo.videoWidth : 720;
    const h = hasCamera && pzVideo.videoHeight ? pzVideo.videoHeight : 960;
    out.width = w;
    out.height = h;
    const octx = out.getContext("2d");

    if (hasCamera && pzVideo.readyState >= 2) {
      if (facingMode === "user") {
        octx.save();
        octx.translate(w, 0);
        octx.scale(-1, 1);
        octx.drawImage(pzVideo, 0, 0, w, h);
        octx.restore();
      } else {
        octx.drawImage(pzVideo, 0, 0, w, h);
      }
    }
    drawSceneOverlay(octx, w, h, latestTime, true);

    out.toBlob((blob) => {
      if (!blob) return;
      lastBlob = blob;
      const url = URL.createObjectURL(blob);
      capturedImg.src = url;
      downloadPhotoBtn.href = url;
      if (navigator.share && navigator.canShare) {
        const file = new File([blob], "skazka-12-mesyatsev-2027.png", { type: "image/png" });
        if (navigator.canShare({ files: [file] })) sharePhotoBtn.classList.remove("hidden");
      }
      photoModal.classList.remove("hidden");
    }, "image/png");
  });

  sharePhotoBtn.addEventListener("click", async () => {
    if (!lastBlob) return;
    try {
      const file = new File([lastBlob], "skazka-12-mesyatsev-2027.png", { type: "image/png" });
      await navigator.share({ title: "Сказка 12 месяцев · 2027", text: "Новогоднее AR-фото из класса!", files: [file] });
    } catch {}
  });

  closeModalBtn.addEventListener("click", () => photoModal.classList.add("hidden"));
  startCamera();
})();
