(() => {
  "use strict";

  const MODEL_MAP = {
    tree: "./models/tree.glb",
    campfire: "./models/campfire.glb",
    snowdrops: "./models/snowdrops.glb",
    sheep2027: "./models/sheep2027.glb",
  };

  let activeHero = "tree";
  let facingMode = "environment"; // rear camera first, toggleable to 'user' selfie
  let showSnow = true;
  let showFrame = true;
  let heroScale = 1.05;
  let heroPos = { x: 0.5, y: 0.64 }; // normalized inside stage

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

  const scaleSlider = document.getElementById("scaleSlider");
  const flipCamBtn = document.getElementById("flipCamBtn");
  const toggleSnowBtn = document.getElementById("toggleSnowBtn");
  const toggleFrameBtn = document.getElementById("toggleFrameBtn");
  const snapBtn = document.getElementById("snapBtn");

  const photoModal = document.getElementById("photoModal");
  const capturedImg = document.getElementById("capturedImg");
  const downloadPhotoBtn = document.getElementById("downloadPhotoBtn");
  const sharePhotoBtn = document.getElementById("sharePhotoBtn");
  const closeModalBtn = document.getElementById("closeModalBtn");

  let camStream = null;
  let hasCamera = false;
  let lastBlob = null;

  const flakes = Array.from({ length: 48 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 1.5 + Math.random() * 2.8,
    v: 0.001 + Math.random() * 0.002,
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
    // Verify if model-viewer custom element registered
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
    if (mv && MODEL_MAP[activeHero]) {
      mv.setAttribute("src", MODEL_MAP[activeHero]);
    }
  });

  // ---------- Camera Start / Flip ----------
  async function startCamera() {
    if (camStream) {
      camStream.getTracks().forEach((t) => t.stop());
      camStream = null;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      hasCamera = false;
      return;
    }
    try {
      camStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facingMode } },
        audio: false,
      });
      pzVideo.srcObject = camStream;
      pzVideo.style.transform = facingMode === "user" ? "scaleX(-1)" : "none";
      hasCamera = true;
    } catch {
      hasCamera = false;
    }
  }

  flipCamBtn.addEventListener("click", () => {
    facingMode = facingMode === "environment" ? "user" : "environment";
    startCamera();
  });

  toggleSnowBtn.addEventListener("click", () => {
    showSnow = !showSnow;
    toggleSnowBtn.textContent = `❄️ Снег: ${showSnow ? "вкл" : "выкл"}`;
  });

  toggleFrameBtn.addEventListener("click", () => {
    showFrame = !showFrame;
    toggleFrameBtn.textContent = `🖼️ Рамка: ${showFrame ? "вкл" : "выкл"}`;
  });

  scaleSlider.addEventListener("input", () => {
    heroScale = Number(scaleSlider.value);
  });

  // ---------- Drag hero position ----------
  let dragging = false;
  pzCanvas.addEventListener("pointerdown", (e) => {
    dragging = true;
    moveHeroToPointer(e);
  });
  pzCanvas.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    moveHeroToPointer(e);
  });
  window.addEventListener("pointerup", () => {
    dragging = false;
  });

  function moveHeroToPointer(e) {
    const rect = pzCanvas.getBoundingClientRect();
    heroPos.x = Math.max(0.12, Math.min(0.88, (e.clientX - rect.left) / rect.width));
    heroPos.y = Math.max(0.18, Math.min(0.88, (e.clientY - rect.top) / rect.height));
  }

  // ---------- Canvas Hero Drawings (High detail for Photo Capture) ----------
  function drawTree(c, x, y, s, t) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);

    // Shadow
    c.fillStyle = "rgba(0,0,0,0.28)";
    c.beginPath();
    c.ellipse(0, 74, 54, 14, 0, 0, Math.PI * 2);
    c.fill();

    // Trunk
    c.fillStyle = "#5c3419";
    c.fillRect(-10, 42, 20, 30);

    // 3 green tiers
    const tiers = [
      { yTop: -22, yBot: 48, halfW: 60, col: "#145d36" },
      { yTop: -62, yBot: 14, halfW: 48, col: "#1b7846" },
      { yTop: -100, yBot: -28, halfW: 34, col: "#239458" },
    ];
    for (const tr of tiers) {
      c.fillStyle = tr.col;
      c.beginPath();
      c.moveTo(0, tr.yTop);
      c.lineTo(-tr.halfW, tr.yBot);
      c.quadraticCurveTo(0, tr.yBot + 10, tr.halfW, tr.yBot);
      c.closePath();
      c.fill();
    }

    // Garland lights pulsing
    const blink = (Math.sin(t * 0.005) + 1) * 0.5;
    const bulbs = [
      [-26, 30, "#ff4d6d"], [0, 36, "#ffd166"], [28, 28, "#7ce0ff"],
      [-18, -2, "#ffd166"], [16, 2, "#ff4d6d"], [0, -16, "#7ce0ff"],
      [-10, -44, "#7ce0ff"], [12, -40, "#ffd166"],
    ];
    for (const [bx, by, col] of bulbs) {
      c.fillStyle = col;
      c.shadowColor = col;
      c.shadowBlur = 6 + blink * 8;
      c.beginPath();
      c.arc(bx, by, 5.5, 0, Math.PI * 2);
      c.fill();
    }
    c.shadowBlur = 0;

    // Golden Star
    c.fillStyle = "#ffd166";
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? 15 : 6.5;
      const sx = Math.cos(ang) * r;
      const sy = -108 + Math.sin(ang) * r;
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
    c.scale(s, s);

    // Warm glow
    const g = c.createRadialGradient(0, 10, 10, 0, 10, 95);
    g.addColorStop(0, "rgba(255, 180, 60, 0.55)");
    g.addColorStop(1, "rgba(255, 120, 20, 0)");
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 10, 95, 0, Math.PI * 2);
    c.fill();

    // Stones
    c.fillStyle = "#8a99ad";
    for (let i = 0; i < 7; i++) {
      const sx = -46 + i * 15;
      const sy = 56 + (i % 2) * 5;
      c.beginPath();
      c.ellipse(sx, sy, 10, 6.5, 0, 0, Math.PI * 2);
      c.fill();
    }

    // Logs
    c.save();
    c.translate(0, 42);
    c.fillStyle = "#5c3419";
    c.rotate(-0.2);
    c.fillRect(-44, -7, 88, 13);
    c.rotate(0.4);
    c.fillRect(-44, -7, 88, 13);
    c.restore();

    const wob = Math.sin(t * 0.009) * 7;
    const layers = [
      { col: "#ff5a1f", h: 105, w: 38, off: wob },
      { col: "#ffa62b", h: 78, w: 26, off: -wob * 0.8 },
      { col: "#fff1a6", h: 48, w: 14, off: wob * 0.4 },
    ];
    for (const fl of layers) {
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
    c.scale(s, s);

    // Aura
    const g = c.createRadialGradient(0, -10, 6, 0, -10, 82);
    g.addColorStop(0, "rgba(124, 224, 255, 0.45)");
    g.addColorStop(1, "rgba(124, 224, 255, 0)");
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, -10, 82, 0, Math.PI * 2);
    c.fill();

    // 5 snowdrops
    const stems = [-28, -14, 0, 14, 28];
    stems.forEach((sx, i) => {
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

    // Snow cushion
    c.fillStyle = "#f0f9ff";
    c.beginPath();
    c.ellipse(0, 12, 46, 14, 0, 0, Math.PI * 2);
    c.fill();

    // Basket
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
    c.scale(s, s);

    // Shadow
    c.fillStyle = "rgba(0,0,0,0.28)";
    c.beginPath();
    c.ellipse(0, 62, 46, 12, 0, 0, Math.PI * 2);
    c.fill();

    // Legs
    c.fillStyle = "#e8c49e";
    c.fillRect(-26, 26, 11, 30);
    c.fillRect(-8, 28, 11, 28);
    c.fillRect(10, 28, 11, 28);
    c.fillRect(24, 26, 11, 30);

    // Wool body
    c.fillStyle = "#fff9f0";
    for (const [bx, by, r] of [
      [-24, 6, 24],
      [24, 6, 24],
      [0, -8, 28],
      [-10, 18, 23],
      [14, 18, 23],
    ]) {
      c.beginPath();
      c.arc(bx, by, r, 0, Math.PI * 2);
      c.fill();
    }

    // Red 2027 scarf
    c.fillStyle = "#e63946";
    c.fillRect(-22, -16, 44, 12);
    c.beginPath();
    c.moveTo(8, -6);
    c.lineTo(22, 22);
    c.lineTo(4, 22);
    c.closePath();
    c.fill();

    // Head
    c.fillStyle = "#f2d3b3";
    c.beginPath();
    c.ellipse(0, -34, 21, 22, 0, 0, Math.PI * 2);
    c.fill();

    // Wool cap
    c.fillStyle = "#fff9f0";
    c.beginPath();
    c.arc(-8, -50, 11, 0, Math.PI * 2);
    c.arc(4, -52, 12, 0, Math.PI * 2);
    c.arc(13, -48, 9, 0, Math.PI * 2);
    c.fill();

    // Golden horns
    c.strokeStyle = "#ffd166";
    c.lineWidth = 6;
    c.lineCap = "round";
    c.beginPath();
    c.arc(-18, -48, 11, 0.5, Math.PI * 1.25);
    c.stroke();
    c.beginPath();
    c.arc(18, -48, 11, -0.25, Math.PI * 0.7);
    c.stroke();

    // Eyes & smile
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

  function drawSceneOverlay(targetCtx, w, h, t, includeBackgroundIfNoCam) {
    if (includeBackgroundIfNoCam && !hasCamera) {
      const g = targetCtx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#0b1e38");
      g.addColorStop(1, "#183a62");
      targetCtx.fillStyle = g;
      targetCtx.fillRect(0, 0, w, h);
    }

    // Snow
    if (showSnow) {
      targetCtx.fillStyle = "rgba(240, 250, 255, 0.8)";
      for (const f of flakes) {
        targetCtx.beginPath();
        targetCtx.arc(f.x * w, f.y * h, f.r * (w / 360), 0, Math.PI * 2);
        targetCtx.fill();
      }
    }

    // Hero
    const hx = heroPos.x * w;
    const hy = heroPos.y * h;
    const hs = heroScale * (w / 340);
    if (activeHero === "tree") drawTree(targetCtx, hx, hy, hs, t);
    else if (activeHero === "campfire") drawCampfire(targetCtx, hx, hy, hs, t);
    else if (activeHero === "snowdrops") drawSnowdropsBasket(targetCtx, hx, hy, hs, t);
    else if (activeHero === "sheep2027") drawSheep2027(targetCtx, hx, hy, hs, t);

    // Festive Frame
    if (showFrame) {
      targetCtx.strokeStyle = "rgba(255, 209, 102, 0.85)";
      targetCtx.lineWidth = Math.max(4, w * 0.014);
      targetCtx.strokeRect(8, 8, w - 16, h - 16);

      const bannerH = Math.max(38, h * 0.085);
      targetCtx.fillStyle = "rgba(7, 19, 36, 0.72)";
      targetCtx.fillRect(8, h - bannerH - 8, w - 16, bannerH);

      targetCtx.fillStyle = "#ffd166";
      targetCtx.font = `bold ${Math.round(w * 0.044)}px sans-serif`;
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
    for (const f of flakes) {
      f.y += f.v;
      if (f.y > 1.02) {
        f.y = -0.02;
        f.x = Math.random();
      }
    }
    const w = pzCanvas.width;
    const h = pzCanvas.height;
    ctx.clearRect(0, 0, w, h);
    drawSceneOverlay(ctx, w, h, t, true);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // ---------- Snapshot Capture ----------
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
        if (navigator.canShare({ files: [file] })) {
          sharePhotoBtn.classList.remove("hidden");
        }
      }
      photoModal.classList.remove("hidden");
    }, "image/png");
  });

  sharePhotoBtn.addEventListener("click", async () => {
    if (!lastBlob) return;
    try {
      const file = new File([lastBlob], "skazka-12-mesyatsev-2027.png", { type: "image/png" });
      await navigator.share({
        title: "Сказка 12 месяцев · 2027",
        text: "Новогоднее AR-фото из класса!",
        files: [file],
      });
    } catch {
      // user cancelled share
    }
  });

  closeModalBtn.addEventListener("click", () => {
    photoModal.classList.add("hidden");
  });

  startCamera();
})();
