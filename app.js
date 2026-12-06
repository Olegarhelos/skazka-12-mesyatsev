(() => {
  "use strict";

  const STORAGE_KEY = "skazka12_2027_v1";

  const DEFAULT_STATE = {
    caught: [],       // IDs of caught hunt targets [0..4]
    zonesDone: [],    // [1..4]
    prediction: null, // string
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_STATE };
      const parsed = JSON.parse(raw);
      return {
        caught: Array.isArray(parsed.caught) ? parsed.caught : [],
        zonesDone: Array.isArray(parsed.zonesDone) ? parsed.zonesDone : [],
        prediction: typeof parsed.prediction === "string" ? parsed.prediction : null,
      };
    } catch {
      return { ...DEFAULT_STATE };
    }
  }

  let state = loadState();
  let soundEnabled = true;

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage errors in private mode
    }
    updateHud();
  }

  // ---------- Web Audio API Sound Effects (Zero external files) ----------
  let audioCtx = null;
  function getAudioCtx() {
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playChime(notes = [523.25, 659.25, 783.99, 1046.5], dur = 0.22) {
    if (!soundEnabled) return;
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      gain.gain.setValueAtTime(0.001, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.14, now + i * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + dur + 0.02);
    });
  }

  function playSpark(pitch = 320) {
    if (!soundEnabled) return;
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 1.8, now + 0.14);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  // ---------- Audio Narration (Optional MP3 -> Web Speech API fallback) ----------
  let activeAudio = null;
  function stopNarration() {
    if (activeAudio) {
      activeAudio.pause();
      activeAudio = null;
    }
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  function speakRussian(text, zoneNumber, btnEl) {
    stopNarration();
    if (!soundEnabled) return;

    const setSpeakingLabel = (speaking) => {
      if (!btnEl) return;
      btnEl.textContent = speaking ? "⏹️ Остановить озвучку" : "🔊 Озвучить главу";
    };

    const runTts = () => {
      if (!("speechSynthesis" in window)) {
        alert("Озвучка недоступна на этом устройстве, прочитайте текст сказки ниже.");
        return;
      }
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "ru-RU";
      utter.rate = 0.96;
      utter.pitch = 1.04;
      const voices = window.speechSynthesis.getVoices();
      const ruVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith("ru"));
      if (ruVoice) utter.voice = ruVoice;
      utter.onstart = () => setSpeakingLabel(true);
      utter.onend = () => setSpeakingLabel(false);
      utter.onerror = () => setSpeakingLabel(false);
      window.speechSynthesis.speak(utter);
    };

    // Check optional custom MP3 in ./media/zoneN.mp3
    if (zoneNumber) {
      const mp3Url = `./media/zone${zoneNumber}.mp3`;
      const audio = new Audio(mp3Url);
      activeAudio = audio;
      audio.onplaying = () => setSpeakingLabel(true);
      audio.onended = () => {
        activeAudio = null;
        setSpeakingLabel(false);
      };
      audio.onerror = () => {
        activeAudio = null;
        runTts();
      };
      audio.play().catch(() => {
        activeAudio = null;
        runTts();
      });
    } else {
      runTts();
    }
  }

  // ---------- Data: Hunt Targets, Zones & 2027 Predictions ----------
  const HUNT_TARGETS = [
    {
      id: 0,
      type: "snowdrop",
      name: "Подснежник Января",
      azOffset: 0,    // starts right in front!
      elOffset: 2,
      line: "Январь: «Гори, гори ясно, чтобы не погасло! Первый подснежник уже в твоей корзине.»",
    },
    {
      id: 1,
      type: "snowdrop",
      name: "Подснежник Февраля",
      azOffset: 68,
      elOffset: 8,
      line: "Февраль: «Замела метель тропинки, но тёплому сердцу и вьюга уступает дорогу!»",
    },
    {
      id: 2,
      type: "snowdrop",
      name: "Подснежник Марта",
      azOffset: 145,
      elOffset: -6,
      line: "Март: «Звенит капель, просыпается весна — бери подснежник на удачу в учёбе!»",
    },
    {
      id: 3,
      type: "snowdrop",
      name: "Подснежник Апреля",
      azOffset: -72,
      elOffset: 6,
      line: "Апрель: «Вот тебе целая полянка живых подснежников — пусть мечты сбудутся в 2027 году!»",
    },
    {
      id: 4,
      type: "sheep",
      name: "Огненная Овечка 2027",
      azOffset: -145,
      elOffset: -2,
      line: "Символ 2027 года: «Пусть наступающий год Красной Огненной Овечки принесёт добро, дружбу и блестящие победы!»",
    },
  ];

  const ZONES = {
    1: {
      badge: "Зона 1 · Часы 12 месяцев (у входа)",
      title: "🕰️ Глава 1. Полночь у Волшебных часов",
      story:
        "Стрелки больших часов замерли без пяти двенадцать. В морозном лесу среди сугробов зажглись огоньки: это двенадцать братьев-месяцев собрались у новогоднего костра. Чтобы открыть путь к весенним подснежникам, ответь на вопрос Хранителя Января.",
      riddle: "Сколько братьев-месяцев уступили друг другу место у костра ради подснежников?",
      choices: [
        { text: "Три зимних месяца", ok: false },
        { text: "Все двенадцать братьев-месяцев", ok: true },
        { text: "Только Январь и Декабрь", ok: false },
      ],
      petal: "❄️ Лепесток Января получен!",
      clue: "Подсказка дальше: подойдите к окну с зелёным «лесом» и найдите QR-код Зоны 2.",
    },
    2: {
      badge: "Зона 2 · Окно и Зимний лес",
      title: "🌲 Глава 2. Заснеженный лес на окне",
      story:
        "Вы вышли на лесную полянку. За деревьями притаились заяц и белка, на ветвях искрится иней, а на подоконнике светятся окошки сказочных домиков. Братец Февраль просит угадать, что именно искала в зимнем лесу главная героиня сказки.",
      riddle: "Какие первые весенние цветы нужно было принести в новогоднюю ночь?",
      choices: [
        { text: "Подснежники", ok: true },
        { text: "Ромашки", ok: false },
        { text: "Тюльпаны", ok: false },
      ],
      petal: "🌲 Лепесток Февраля получен!",
      clue: "Подсказка дальше: идите к экрану с костром у доски — там ждёт QR-код Зоны 3.",
    },
    3: {
      badge: "Зона 3 · Экран и Костёр у доски",
      title: "🔥 Глава 3. Костёр двенадцати месяцев",
      story:
        "Вот и жаркий костёр на поляне! Нажимайте на костёр ниже, чтобы раздуть волшебное пламя и вместе с братьями-месяцами призвать весну посреди зимы.",
      petal: "🔥 Лепесток Апреля получен!",
      clue: "Подсказка дальше: отправляйтесь к «Классному уголку» и ящику «Почта 12 месяцев» (Зона 4).",
    },
    4: {
      badge: "Зона 4 · Классный уголок и Почта 2027",
      title: "📮 Глава 4. Сундук предсказаний 2027",
      story:
        "Все лепестки и волшебное тепло костра собраны! Вы добрались до финала сказки. Откройте сундук братьев-месяцев и получите доброе предсказание на 2027 год — год Красной Огненной Козы (Овцы).",
      petal: "🌟 Звезда 2027 получена!",
    },
  };

  const PREDICTIONS_2027 = [
    "🌟 В 2027 году вас ждёт неожиданная радостная победа в деле, о котором вы давно мечтали!",
    "🌸 Как подснежник пробивается сквозь снег, так и любая ваша смелая идея легко найдёт поддержку друзей.",
    "🔥 Тепло костра 12 месяцев подарит вам море энергии, вдохновения и крепкого здоровья на весь год!",
    "🐐 Символ 2027 года — Огненная Овечка — принесёт в ваш дом уют, мир и яркие путешествия.",
    "📚 В новом учебном году сложные задачи будут решаться легко, словно по мановению волшебного посоха Января!",
    "🎁 Вас ждёт приятный сюрприз уже в начале зимы и много поводов для искренних улыбок.",
    "✨ Все двенадцать месяцев 2027 года сложатся в счастливый узор — загадывайте желание прямо сейчас!",
    "🎶 Новый 2027 год зазвучит для вас как добрая сказка: рядом будут верные друзья и благодарные ученики.",
    "🏆 Смело беритесь за творческие проекты — ваша команда в 2027 году заберёт самые высокие награды!",
    "❄️ Пусть каждый месяц года приносит свой подарок: от зимнего чуда до летнего солнца и осенних успехов.",
    "💎 Доброе слово, сказанное вами, вернётся сторицей — 2027 год станет годом большого тепла и дружбы.",
    "🚀 Впереди год открытий! Даже самая маленькая искорка сегодня превратится в большое сияние успеха.",
  ];

  // ---------- DOM Refs ----------
  const hudSnowdrops = document.getElementById("hudSnowdrops");
  const hudZones = document.getElementById("hudZones");
  const soundToggle = document.getElementById("soundToggle");
  const subHeader = document.getElementById("subHeader");

  const mainView = document.getElementById("mainView");
  const viewHome = document.getElementById("viewHome");
  const viewZone = document.getElementById("viewZone");
  const viewHunt = document.getElementById("viewHunt");

  const homePetals = document.getElementById("homePetals");
  const zoneCard = document.getElementById("zoneCard");
  const zoneTabs = document.getElementById("zoneTabs");

  // ---------- Background Snow Canvas ----------
  const bgSnow = document.getElementById("bgSnow");
  const bgCtx = bgSnow.getContext("2d");
  const snowFlakes = Array.from({ length: 55 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 1.2 + Math.random() * 2.5,
    v: 0.0007 + Math.random() * 0.0014,
    drift: (Math.random() - 0.5) * 0.0005,
  }));

  function resizeBgSnow() {
    bgSnow.width = window.innerWidth;
    bgSnow.height = window.innerHeight;
  }
  resizeBgSnow();
  window.addEventListener("resize", resizeBgSnow);

  function tickBgSnow() {
    if (!bgSnow.classList.contains("hidden")) {
      const w = bgSnow.width;
      const h = bgSnow.height;
      bgCtx.clearRect(0, 0, w, h);
      bgCtx.fillStyle = "rgba(230, 245, 255, 0.75)";
      for (const f of snowFlakes) {
        f.y += f.v;
        f.x += f.drift;
        if (f.y > 1.02) {
          f.y = -0.02;
          f.x = Math.random();
        }
        if (f.x < 0) f.x = 1;
        if (f.x > 1) f.x = 0;
        bgCtx.beginPath();
        bgCtx.arc(f.x * w, f.y * h, f.r, 0, Math.PI * 2);
        bgCtx.fill();
      }
    }
    requestAnimationFrame(tickBgSnow);
  }
  requestAnimationFrame(tickBgSnow);

  // ---------- HUD & Navigation ----------
  function updateHud() {
    hudSnowdrops.textContent = `🌸 ${state.caught.length}/5`;
    hudZones.textContent = `✨ ${state.zonesDone.length}/4`;

    const slots = [
      { z: 1, icon: "❄️", label: "Январь" },
      { z: 2, icon: "🌲", label: "Февраль" },
      { z: 3, icon: "🔥", label: "Апрель" },
      { z: 4, icon: "🌟", label: "2027" },
    ];
    homePetals.innerHTML = slots
      .map((s) => {
        const ok = state.zonesDone.includes(s.z);
        return `<div class="petal-slot ${ok ? "collected" : ""}">
          <div style="font-size:18px;">${ok ? s.icon : "▫️"}</div>
          <div>${s.label}</div>
        </div>`;
      })
      .join("");

    document.querySelectorAll(".zone-tab").forEach((btn) => {
      const z = Number(btn.dataset.zone);
      btn.classList.toggle("done", state.zonesDone.includes(z));
    });
  }

  soundToggle.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    soundToggle.textContent = soundEnabled ? "🔊" : "🔇";
    if (!soundEnabled) stopNarration();
  });

  function setUrlParam(params) {
    try {
      const url = new URL(window.location.href);
      url.search = "";
      Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
      window.history.replaceState({}, "", url.toString());
    } catch {
      // ignore on file://
    }
  }

  // ---------- View Routing ----------
  function showHome() {
    stopHuntCamera();
    stopCampfireLoop();
    stopNarration();
    viewHunt.classList.add("hidden");
    bgSnow.classList.remove("hidden");
    mainView.classList.remove("hidden");
    viewZone.classList.add("hidden");
    viewHome.classList.remove("hidden");
    subHeader.textContent = "Новогоднее чудо в классе";
    setUrlParam({});
    updateHud();
  }

  function showZone(zoneNum) {
    stopHuntCamera();
    stopCampfireLoop();
    stopNarration();
    const z = Math.min(4, Math.max(1, Number(zoneNum) || 1));
    viewHunt.classList.add("hidden");
    bgSnow.classList.remove("hidden");
    mainView.classList.remove("hidden");
    viewHome.classList.add("hidden");
    viewZone.classList.remove("hidden");
    subHeader.textContent = `Глава ${z} из 4`;
    setUrlParam({ zone: String(z) });

    document.querySelectorAll(".zone-tab").forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.zone) === z);
    });

    renderZoneContent(z);
    updateHud();
  }

  // ---------- Zone Rendering & Mini-Games ----------
  let campfireRaf = null;
  function stopCampfireLoop() {
    if (campfireRaf) {
      cancelAnimationFrame(campfireRaf);
      campfireRaf = null;
    }
  }

  function completeZone(z) {
    if (!state.zonesDone.includes(z)) {
      state.zonesDone.push(z);
      state.zonesDone.sort((a, b) => a - b);
      saveState();
    }
  }

  function renderZoneContent(z) {
    const data = ZONES[z];
    const alreadyDone = state.zonesDone.includes(z);

    let interactiveHtml = "";
    if (z === 1 || z === 2) {
      interactiveHtml = `
        <div style="margin-top:12px; font-weight:700; color:#fff;">❓ ${data.riddle}</div>
        <div class="choices" id="riddleChoices">
          ${data.choices
            .map(
              (c, idx) =>
                `<button class="choice-btn" data-ok="${c.ok ? "1" : "0"}" data-idx="${idx}" type="button">${c.text}</button>`
            )
            .join("")}
        </div>
        <div id="zoneReward" class="${alreadyDone ? "" : "hidden"}">
          <div class="prediction-box" style="border-color:#3dd68c; background:rgba(61,214,140,0.14);">
            <div style="font-weight:800; color:#3dd68c; margin-bottom:4px;">${data.petal}</div>
            <div style="font-size:14px;">${data.clue}</div>
          </div>
          <div class="btn-stack">
            <button class="btn btn-gold" id="nextZoneBtn" type="button">➡️ Перейти к Зоне ${z + 1}</button>
          </div>
        </div>
      `;
    } else if (z === 3) {
      interactiveHtml = `
        <div class="campfire-stage">
          <canvas id="fireCanvas"></canvas>
        </div>
        <div style="display:flex; justify-content:space-between; font-size:13px; color:#ffd166; font-weight:700;">
          <span>Сила костра 12 месяцев</span>
          <span id="firePct">${alreadyDone ? "100%" : "0%"}</span>
        </div>
        <div class="meter"><div class="meter-fill" id="fireFill" style="width:${alreadyDone ? "100%" : "0%"};"></div></div>
        <button class="btn btn-gold" id="stokeFireBtn" type="button" style="width:100%;">
          🔥 Раздуть костёр (нажимайте!)
        </button>

        <div id="customVideoWrap" class="media-box hidden">
          <video id="customGreetingVideo" controls playsinline preload="metadata">
            <source src="./media/greeting.mp4" type="video/mp4" />
          </video>
        </div>

        <div id="zoneReward" class="${alreadyDone ? "" : "hidden"}" style="margin-top:12px;">
          <div class="prediction-box" style="border-color:#3dd68c; background:rgba(61,214,140,0.14);">
            <div style="font-weight:800; color:#3dd68c; margin-bottom:4px;">${data.petal}</div>
            <div style="font-size:14px;">${data.clue}</div>
          </div>
          <div class="btn-stack">
            <button class="btn btn-gold" id="nextZoneBtn" type="button">➡️ Финал: Зона 4</button>
          </div>
        </div>
      `;
    } else if (z === 4) {
      const doneCount = state.zonesDone.length;
      const caughtCount = state.caught.length;
      interactiveHtml = `
        <div class="petals-row" id="zone4Petals"></div>
        <p style="font-size:14px; text-align:center;">
          В вашей корзине: <strong style="color:#ffd166;">🌸 ${caughtCount}/5 находок</strong> и
          <strong style="color:#3dd68c;">✨ ${doneCount}/4 глав</strong>.
        </p>
        <div class="campfire-stage" style="height:170px; background:radial-gradient(circle at 50% 60%, #1d2f5a 0%, #071324 85%);">
          <canvas id="fireworksCanvas"></canvas>
        </div>
        <button class="btn btn-gold" id="openChestBtn" type="button" style="width:100%;">
          🎁 ${state.prediction ? "Получить ещё одно предсказание 2027" : "Открыть сундук предсказаний 2027"}
        </button>
        <div id="predictionBox" class="prediction-box ${state.prediction ? "" : "hidden"}">
          ${state.prediction || ""}
        </div>
        <div class="btn-stack">
          <a class="btn btn-pine" href="./photozone.html">📸 Сделать фото в AR-фотозоне 2027</a>
        </div>
      `;
    }

    zoneCard.innerHTML = `
      <div class="badge">${data.badge}</div>
      <h2>${data.title}</h2>
      <p class="lead">${data.story}</p>
      <button class="btn btn-ghost btn-sm" id="narrateBtn" type="button">🔊 Озвучить главу</button>
      ${interactiveHtml}
    `;

    const narrateBtn = document.getElementById("narrateBtn");
    narrateBtn.addEventListener("click", () => {
      if ((activeAudio && !activeAudio.paused) || ("speechSynthesis" in window && window.speechSynthesis.speaking)) {
        stopNarration();
        narrateBtn.textContent = "🔊 Озвучить главу";
      } else {
        speakRussian(`${data.title}. ${data.story}`, z, narrateBtn);
      }
    });

    if (z === 1 || z === 2) {
      const rewardEl = document.getElementById("zoneReward");
      document.querySelectorAll("#riddleChoices .choice-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const isOk = btn.dataset.ok === "1";
          if (isOk) {
            btn.classList.add("correct");
            playChime([523.25, 659.25, 783.99, 1046.5]);
            completeZone(z);
            rewardEl.classList.remove("hidden");
          } else {
            btn.classList.add("wrong");
            playSpark(180);
          }
        });
      });
      const nextBtn = document.getElementById("nextZoneBtn");
      if (nextBtn) nextBtn.addEventListener("click", () => showZone(z + 1));
    }

    if (z === 3) {
      initCampfireMiniGame(alreadyDone);
      const nextBtn = document.getElementById("nextZoneBtn");
      if (nextBtn) nextBtn.addEventListener("click", () => showZone(4));
      // Show custom video automatically only if greeting.mp4 actually exists
      fetch("./media/greeting.mp4", { method: "HEAD" })
        .then((res) => {
          if (res.ok) document.getElementById("customVideoWrap")?.classList.remove("hidden");
        })
        .catch(() => {});
    }

    if (z === 4) {
      initZone4Finale();
    }
  }

  function initCampfireMiniGame(alreadyDone) {
    const canvas = document.getElementById("fireCanvas");
    const ctx = canvas.getContext("2d");
    const fill = document.getElementById("fireFill");
    const pct = document.getElementById("firePct");
    const stokeBtn = document.getElementById("stokeFireBtn");
    const rewardEl = document.getElementById("zoneReward");

    let power = alreadyDone ? 5 : 0;
    const sparks = [];

    function resize() {
      canvas.width = canvas.clientWidth || 320;
      canvas.height = canvas.clientHeight || 220;
    }
    resize();

    stokeBtn.addEventListener("click", () => {
      if (power < 5) power++;
      const p = Math.round((power / 5) * 100);
      fill.style.width = `${p}%`;
      pct.textContent = `${p}%`;
      playSpark(280 + power * 70);
      for (let i = 0; i < 14; i++) {
        sparks.push({
          x: canvas.width / 2 + (Math.random() - 0.5) * 40,
          y: canvas.height - 55,
          vx: (Math.random() - 0.5) * 2.4,
          vy: -1.8 - Math.random() * 2.8,
          life: 1,
        });
      }
      if (power >= 5) {
        completeZone(3);
        rewardEl.classList.remove("hidden");
        playChime([523.25, 659.25, 783.99, 1046.5]);
      }
    });

    function draw(t) {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Snow ground
      ctx.fillStyle = "#162d4c";
      ctx.beginPath();
      ctx.ellipse(w / 2, h - 18, w * 0.45, 22, 0, 0, Math.PI * 2);
      ctx.fill();

      // Logs
      ctx.save();
      ctx.translate(w / 2, h - 36);
      ctx.fillStyle = "#5c3419";
      ctx.rotate(-0.18);
      ctx.fillRect(-52, -7, 104, 14);
      ctx.rotate(0.36);
      ctx.fillRect(-52, -7, 104, 14);
      ctx.restore();

      // Dynamic flames
      const scale = 0.45 + power * 0.22;
      const wob = Math.sin(t * 0.008) * 6;
      const grad = ctx.createRadialGradient(w / 2, h - 55, 8, w / 2, h - 55, 110 * scale);
      grad.addColorStop(0, "rgba(255, 225, 110, 0.7)");
      grad.addColorStop(0.5, "rgba(255, 120, 20, 0.3)");
      grad.addColorStop(1, "rgba(255, 90, 0, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(w / 2, h - 65, 115 * scale, 0, Math.PI * 2);
      ctx.fill();

      const flameLayers = [
        { color: "#ff5a1f", h: 92 * scale, w: 38 * scale, off: wob },
        { color: "#ffa62b", h: 68 * scale, w: 26 * scale, off: -wob * 0.8 },
        { color: "#fff099", h: 42 * scale, w: 15 * scale, off: wob * 0.5 },
      ];
      for (const fl of flameLayers) {
        ctx.fillStyle = fl.color;
        ctx.beginPath();
        ctx.moveTo(w / 2 - fl.w, h - 36);
        ctx.quadraticCurveTo(w / 2 - fl.w * 0.9, h - 36 - fl.h * 0.6, w / 2 + fl.off, h - 36 - fl.h);
        ctx.quadraticCurveTo(w / 2 + fl.w * 0.9, h - 36 - fl.h * 0.6, w / 2 + fl.w, h - 36);
        ctx.closePath();
        ctx.fill();
      }

      // Sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.life -= 0.02;
        if (s.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        ctx.fillStyle = `rgba(255, 220, 120, ${s.life})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      campfireRaf = requestAnimationFrame(draw);
    }
    campfireRaf = requestAnimationFrame(draw);
  }

  function initZone4Finale() {
    const slotsWrap = document.getElementById("zone4Petals");
    if (slotsWrap) {
      slotsWrap.innerHTML = homePetals.innerHTML;
    }

    const canvas = document.getElementById("fireworksCanvas");
    const ctx = canvas.getContext("2d");
    canvas.width = canvas.clientWidth || 320;
    canvas.height = canvas.clientHeight || 170;
    const bursts = [];

    function spawnBurst() {
      const cx = 40 + Math.random() * (canvas.width - 80);
      const cy = 25 + Math.random() * (canvas.height - 80);
      const hue = Math.floor(Math.random() * 360);
      for (let i = 0; i < 24; i++) {
        const ang = (Math.PI * 2 * i) / 24;
        const spd = 1.2 + Math.random() * 2.2;
        bursts.push({ x: cx, y: cy, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, life: 1, hue });
      }
    }

    if (state.prediction) spawnBurst();

    function drawFw() {
      ctx.fillStyle = "rgba(7, 19, 36, 0.25)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      for (let i = bursts.length - 1; i >= 0; i--) {
        const p = bursts[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.03;
        p.life -= 0.018;
        if (p.life <= 0) {
          bursts.splice(i, 1);
          continue;
        }
        ctx.fillStyle = `hsla(${p.hue}, 95%, 68%, ${p.life})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      campfireRaf = requestAnimationFrame(drawFw);
    }
    campfireRaf = requestAnimationFrame(drawFw);

    const openBtn = document.getElementById("openChestBtn");
    const predBox = document.getElementById("predictionBox");
    openBtn.addEventListener("click", () => {
      const pick = PREDICTIONS_2027[Math.floor(Math.random() * PREDICTIONS_2027.length)];
      state.prediction = pick;
      completeZone(4);
      predBox.textContent = pick;
      predBox.classList.remove("hidden");
      openBtn.textContent = "🎁 Получить ещё одно предсказание 2027";
      spawnBurst();
      setTimeout(spawnBurst, 260);
      playChime([523.25, 659.25, 783.99, 1046.5, 1318.5]);
      if (slotsWrap) slotsWrap.innerHTML = homePetals.innerHTML;
    });
  }

  // ---------- Вариант 1: Pokémon GO Camera Hunt ----------
  const huntVideo = document.getElementById("huntVideo");
  const huntCanvas = document.getElementById("huntCanvas");
  const huntCtx = huntCanvas.getContext("2d");
  const radarCanvas = document.getElementById("radarCanvas");
  const radarCtx = radarCanvas.getContext("2d");
  const huntHint = document.getElementById("huntHint");
  const huntToast = document.getElementById("huntToast");
  const huntCompleteBanner = document.getElementById("huntCompleteBanner");
  const huntGyroBtn = document.getElementById("huntGyroBtn");

  let huntStream = null;
  let huntRaf = null;
  let hasCamera = false;
  let gyroActive = false;
  let baseAlpha = null;
  let viewYaw = 0;   // degrees (-180..180)
  let viewPitch = 0; // degrees (-45..45)
  let targetYaw = 0;
  let targetPitch = 0;
  const particles = [];

  function normDeg(d) {
    let a = ((d + 180) % 360 + 360) % 360 - 180;
    return a;
  }

  function handleOrientation(e) {
    if (typeof e.alpha !== "number") return;
    gyroActive = true;
    if (baseAlpha === null) {
      baseAlpha = e.alpha;
    }
    // Alpha increases counter-clockwise on most Android devices
    targetYaw = normDeg(baseAlpha - e.alpha);
    if (typeof e.beta === "number") {
      targetPitch = Math.max(-35, Math.min(35, (e.beta - 75) * 0.6));
    }
  }

  function enableGyro() {
    if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
      DeviceOrientationEvent.requestPermission()
        .then((res) => {
          if (res === "granted") {
            window.addEventListener("deviceorientation", handleOrientation);
            huntGyroBtn.textContent = "🧭 Гироскоп вкл.";
          }
        })
        .catch(() => {});
    } else if ("DeviceOrientationEvent" in window) {
      window.addEventListener("deviceorientation", handleOrientation);
      huntGyroBtn.textContent = "🧭 Гироскоп вкл.";
    }
  }
  huntGyroBtn.addEventListener("click", () => {
    baseAlpha = null;
    enableGyro();
  });

  // Touch drag fallback so it works even on devices without gyro or on PC
  let dragStart = null;
  huntCanvas.addEventListener("pointerdown", (e) => {
    dragStart = { x: e.clientX, y: e.clientY, yaw: viewYaw, pitch: viewPitch, moved: false };
  });
  huntCanvas.addEventListener("pointermove", (e) => {
    if (!dragStart) return;
    const dx = e.clientX - dragStart.x;
    const dy = e.clientY - dragStart.y;
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) dragStart.moved = true;
    if (dragStart.moved) {
      targetYaw = normDeg(dragStart.yaw - dx * 0.25);
      targetPitch = Math.max(-35, Math.min(35, dragStart.pitch + dy * 0.15));
      viewYaw = targetYaw;
      viewPitch = targetPitch;
      if (gyroActive) {
        // Re-anchor gyro gently
        baseAlpha = null;
      }
    }
  });
  huntCanvas.addEventListener("pointerup", (e) => {
    const wasMoved = dragStart && dragStart.moved;
    dragStart = null;
    if (!wasMoved) {
      checkHuntTap(e.clientX, e.clientY);
    }
  });

  function stopHuntCamera() {
    if (huntRaf) {
      cancelAnimationFrame(huntRaf);
      huntRaf = null;
    }
    if (huntStream) {
      huntStream.getTracks().forEach((tr) => tr.stop());
      huntStream = null;
    }
    window.removeEventListener("deviceorientation", handleOrientation);
    hasCamera = false;
  }

  function showHunt() {
    stopCampfireLoop();
    stopNarration();
    viewHome.classList.add("hidden");
    viewZone.classList.add("hidden");
    mainView.classList.add("hidden");
    bgSnow.classList.add("hidden");
    viewHunt.classList.remove("hidden");
    subHeader.textContent = "Охота за подснежниками (AR)";
    setUrlParam({ mode: "hunt" });
    updateHud();

    huntCompleteBanner.classList.toggle("hidden", state.caught.length < HUNT_TARGETS.length);
    huntToast.classList.add("hidden");

    resizeHuntCanvas();
    baseAlpha = null;
    enableGyro();

    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      navigator.mediaDevices
        .getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false })
        .then((stream) => {
          huntStream = stream;
          huntVideo.srcObject = stream;
          hasCamera = true;
        })
        .catch(() => {
          hasCamera = false;
          huntHint.textContent = "Камера недоступна — двигайте экран пальцем, чтобы найти 5 находок!";
        });
    } else {
      hasCamera = false;
      huntHint.textContent = "Двигайте экран пальцем по кругу, чтобы найти 5 волшебных находок!";
    }

    if (!huntRaf) huntRaf = requestAnimationFrame(renderHunt);
  }

  function resizeHuntCanvas() {
    huntCanvas.width = window.innerWidth;
    huntCanvas.height = window.innerHeight;
  }
  window.addEventListener("resize", () => {
    if (!viewHunt.classList.contains("hidden")) resizeHuntCanvas();
  });

  // Store last projected positions for tap hit-testing
  let projectedTargets = [];

  function drawSnowdropSprite(ctx, x, y, scale, t, pulse) {
    ctx.save();
    ctx.translate(x, y + Math.sin(t * 0.004) * 8);
    ctx.scale(scale, scale);

    // Aura glow
    const g = ctx.createRadialGradient(0, 0, 6, 0, 0, 58 + pulse * 8);
    g.addColorStop(0, "rgba(124, 224, 255, 0.85)");
    g.addColorStop(0.5, "rgba(124, 224, 255, 0.25)");
    g.addColorStop(1, "rgba(124, 224, 255, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.fill();

    // Stem
    ctx.strokeStyle = "#5ee69c";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 34);
    ctx.quadraticCurveTo(10, -4, -6, -20);
    ctx.stroke();

    // Leaf
    ctx.fillStyle = "#3dd68c";
    ctx.beginPath();
    ctx.ellipse(10, 20, 5, 18, 0.45, 0, Math.PI * 2);
    ctx.fill();

    // Drooping white petals
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(-6, -20);
    ctx.quadraticCurveTo(-24, -4, -14, 14);
    ctx.quadraticCurveTo(-4, 4, -6, -20);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-6, -20);
    ctx.quadraticCurveTo(14, -4, 4, 14);
    ctx.quadraticCurveTo(-4, 4, -6, -20);
    ctx.fill();

    ctx.fillStyle = "#aeeaff";
    ctx.beginPath();
    ctx.ellipse(-6, -2, 6, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawSheepSprite(ctx, x, y, scale, t, pulse) {
    ctx.save();
    ctx.translate(x, y + Math.sin(t * 0.004) * 7);
    ctx.scale(scale, scale);

    const g = ctx.createRadialGradient(0, 0, 8, 0, 0, 65 + pulse * 10);
    g.addColorStop(0, "rgba(255, 209, 102, 0.9)");
    g.addColorStop(0.55, "rgba(255, 130, 80, 0.3)");
    g.addColorStop(1, "rgba(255, 130, 80, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 70, 0, Math.PI * 2);
    ctx.fill();

    // Wool body
    ctx.fillStyle = "#fff9f0";
    for (const [bx, by, r] of [
      [-14, 6, 16],
      [14, 6, 16],
      [0, -4, 18],
      [0, 14, 16],
    ]) {
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Red 2027 scarf
    ctx.fillStyle = "#e63946";
    ctx.fillRect(-13, -10, 26, 8);
    // Head
    ctx.fillStyle = "#f2d3b3";
    ctx.beginPath();
    ctx.ellipse(0, -18, 12, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    // Golden horns
    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(-10, -28, 7, 0.4, Math.PI * 1.2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(10, -28, 7, -0.2, Math.PI * 0.8);
    ctx.stroke();
    // Eyes
    ctx.fillStyle = "#162033";
    ctx.beginPath();
    ctx.arc(-4.5, -19, 2.2, 0, Math.PI * 2);
    ctx.arc(4.5, -19, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function checkHuntTap(cx, cy) {
    for (const item of projectedTargets) {
      const dx = cx - item.x;
      const dy = cy - item.y;
      if (dx * dx + dy * dy <= item.hitR * item.hitR) {
        if (!state.caught.includes(item.target.id)) {
          state.caught.push(item.target.id);
          saveState();
        }
        playChime([587.33, 739.99, 880, 1174.66]);
        for (let i = 0; i < 24; i++) {
          const ang = (Math.PI * 2 * i) / 24;
          const spd = 2 + Math.random() * 4;
          particles.push({
            x: item.x,
            y: item.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            life: 1,
            gold: item.target.type === "sheep",
          });
        }
        huntToast.innerHTML = `<strong style="color:#ffd166;">${item.target.name}</strong><br>${item.target.line}`;
        huntToast.classList.remove("hidden");
        setTimeout(() => {
          huntToast.classList.add("hidden");
        }, 4200);

        if (state.caught.length >= HUNT_TARGETS.length) {
          huntCompleteBanner.classList.remove("hidden");
        }
        return;
      }
    }
  }

  function renderHunt(t) {
    // Smooth interpolation for gyro
    const diff = normDeg(targetYaw - viewYaw);
    viewYaw = normDeg(viewYaw + diff * 0.22);
    viewPitch += (targetPitch - viewPitch) * 0.22;

    const w = huntCanvas.width;
    const h = huntCanvas.height;
    huntCtx.clearRect(0, 0, w, h);

    // Fallback starry winter forest background if camera isn't active
    if (!hasCamera) {
      const bgGrad = huntCtx.createLinearGradient(0, 0, 0, h);
      bgGrad.addColorStop(0, "#07152b");
      bgGrad.addColorStop(0.65, "#112b4a");
      bgGrad.addColorStop(1, "#193a5e");
      huntCtx.fillStyle = bgGrad;
      huntCtx.fillRect(0, 0, w, h);

      // Panoramic stars + trees tied to viewYaw
      huntCtx.fillStyle = "rgba(255,255,255,0.7)";
      for (let i = 0; i < 40; i++) {
        const sx = ((i * 97 - viewYaw * 6) % (w + 100) + (w + 100)) % (w + 100) - 50;
        const sy = 50 + ((i * 53) % (h * 0.55));
        huntCtx.beginPath();
        huntCtx.arc(sx, sy, (i % 3) + 1, 0, Math.PI * 2);
        huntCtx.fill();
      }
      huntCtx.fillStyle = "#0a2238";
      for (let i = -2; i < 14; i++) {
        const tx = ((i * 110 - viewYaw * 7) % (w + 220) + (w + 220)) % (w + 220) - 110;
        huntCtx.beginPath();
        huntCtx.moveTo(tx, h);
        huntCtx.lineTo(tx + 45, h - 180 - (i % 3) * 35);
        huntCtx.lineTo(tx + 90, h);
        huntCtx.closePath();
        huntCtx.fill();
      }
    }

    // Subtle AR snow overlay
    huntCtx.fillStyle = "rgba(235, 248, 255, 0.55)";
    for (const f of snowFlakes) {
      f.y += f.v;
      if (f.y > 1.02) f.y = -0.02;
      huntCtx.beginPath();
      huntCtx.arc(f.x * w, f.y * h, f.r, 0, Math.PI * 2);
      huntCtx.fill();
    }

    // Project uncollected targets into 2D camera FOV (~65 deg horizontal)
    const fov = 66;
    const pulse = (Math.sin(t * 0.006) + 1) * 0.5;
    projectedTargets = [];
    let nearestTarget = null;
    let nearestAbsAngle = 999;

    for (const target of HUNT_TARGETS) {
      if (state.caught.includes(target.id)) continue;
      const relAz = normDeg(target.azOffset - viewYaw);
      const relEl = target.elOffset - viewPitch;
      if (Math.abs(relAz) < nearestAbsAngle) {
        nearestAbsAngle = Math.abs(relAz);
        nearestTarget = relAz;
      }

      if (Math.abs(relAz) <= fov * 0.68) {
        const px = w * 0.5 + (relAz / (fov * 0.5)) * (w * 0.48);
        const py = h * 0.48 - (relEl / 45) * (h * 0.36);
        const scale = Math.min(1.25, Math.max(0.85, w / 360));
        if (target.type === "sheep") {
          drawSheepSprite(huntCtx, px, py, scale, t, pulse);
        } else {
          drawSnowdropSprite(huntCtx, px, py, scale, t, pulse);
        }
        // Label pill below sprite
        huntCtx.font = "bold 12px sans-serif";
        huntCtx.textAlign = "center";
        huntCtx.fillStyle = "rgba(7, 19, 36, 0.78)";
        huntCtx.fillRect(px - 68, py + 44 * scale, 136, 22);
        huntCtx.fillStyle = "#ffd166";
        huntCtx.fillText(`Нажми: ${target.name}`, px, py + 59 * scale);

        projectedTargets.push({ target, x: px, y: py, hitR: 62 * scale });
      }
    }

    // Update guidance hint
    if (state.caught.length >= HUNT_TARGETS.length) {
      huntHint.textContent = "🎉 Все 5 находок собраны! Переходите к 4 зонам или AR-фотозоне.";
    } else if (nearestTarget !== null) {
      if (Math.abs(nearestTarget) <= 18) {
        huntHint.textContent = "✨ Нажмите прямо на светящийся объект впереди!";
      } else if (nearestTarget < 0) {
        huntHint.textContent = "⬅️ Повернитесь левее — рядом светится находка!";
      } else {
        huntHint.textContent = "➡️ Повернитесь правее — рядом светится находка!";
      }
    }

    // Burst particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.025;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      huntCtx.fillStyle = p.gold
        ? `rgba(255, 209, 102, ${p.life})`
        : `rgba(124, 224, 255, ${p.life})`;
      huntCtx.beginPath();
      huntCtx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      huntCtx.fill();
    }

    // Draw mini-radar
    radarCtx.clearRect(0, 0, 86, 86);
    radarCtx.strokeStyle = "rgba(124, 224, 255, 0.35)";
    radarCtx.lineWidth = 1;
    radarCtx.beginPath();
    radarCtx.arc(43, 43, 30, 0, Math.PI * 2);
    radarCtx.stroke();
    radarCtx.beginPath();
    radarCtx.arc(43, 43, 15, 0, Math.PI * 2);
    radarCtx.stroke();

    // FOV wedge pointing up
    radarCtx.fillStyle = "rgba(124, 224, 255, 0.16)";
    radarCtx.beginPath();
    radarCtx.moveTo(43, 43);
    radarCtx.arc(43, 43, 39, -Math.PI / 2 - 0.52, -Math.PI / 2 + 0.52);
    radarCtx.closePath();
    radarCtx.fill();

    // Uncaught dots on radar
    for (const target of HUNT_TARGETS) {
      if (state.caught.includes(target.id)) continue;
      const relRad = (normDeg(target.azOffset - viewYaw) * Math.PI) / 180 - Math.PI / 2;
      const dist = 28;
      const dx = 43 + Math.cos(relRad) * dist;
      const dy = 43 + Math.sin(relRad) * dist;
      radarCtx.fillStyle = target.type === "sheep" ? "#ffd166" : "#7ce0ff";
      radarCtx.beginPath();
      radarCtx.arc(dx, dy, 4.5, 0, Math.PI * 2);
      radarCtx.fill();
    }
    // Center dot
    radarCtx.fillStyle = "#fff";
    radarCtx.beginPath();
    radarCtx.arc(43, 43, 3, 0, Math.PI * 2);
    radarCtx.fill();

    huntRaf = requestAnimationFrame(renderHunt);
  }

  // ---------- Wire UI Buttons ----------
  document.getElementById("goHuntBtn").addEventListener("click", showHunt);
  document.getElementById("goZonesBtn").addEventListener("click", () => showZone(1));
  document.getElementById("resetBtn").addEventListener("click", () => {
    state = { caught: [], zonesDone: [], prediction: null };
    saveState();
    playSpark(420);
  });

  zoneTabs.addEventListener("click", (e) => {
    const btn = e.target.closest(".zone-tab");
    if (btn) showZone(Number(btn.dataset.zone));
  });

  document.getElementById("backHomeBtn").addEventListener("click", showHome);
  document.getElementById("openHuntFromZoneBtn").addEventListener("click", showHunt);
  document.getElementById("huntExitBtn").addEventListener("click", showHome);
  document.getElementById("huntToZonesBtn").addEventListener("click", () => showZone(1));
  document.getElementById("huntToZone1Btn").addEventListener("click", () => showZone(1));

  // ---------- Initial Route from URL ----------
  const params = new URLSearchParams(window.location.search);
  const mode = params.get("mode");
  const zone = params.get("zone");
  if (mode === "hunt") {
    showHunt();
  } else if (zone && ["1", "2", "3", "4"].includes(zone)) {
    showZone(Number(zone));
  } else {
    showHome();
  }
})();
