(() => {
  "use strict";

  const STORAGE_KEY = "skazka12_2027_v2";

  const DEFAULT_STATE = {
    caught: [],       // [0..4]
    zonesDone: [],    // [1..4]
    prediction: null, // string
    storyMode: true,  // true = unlock progressively by chapter; false = all open for quick test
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
        storyMode: typeof parsed.storyMode === "boolean" ? parsed.storyMode : true,
      };
    } catch {
      return { ...DEFAULT_STATE };
    }
  }

  let state = loadState();
  let soundEnabled = true;
  let musicEnabled = false;

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage errors
    }
    updateHud();
  }

  // ---------- Web Audio API: Effects & Gentle Music-Box Waltz ----------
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

  function playChime(notes = [523.25, 659.25, 783.99, 1046.5], dur = 0.24) {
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
      gain.gain.exponentialRampToValueAtTime(0.13, now + i * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + dur + 0.02);
    });
  }

  function playSpark(pitch = 340) {
    if (!soundEnabled) return;
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 1.65, now + 0.12);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  // Gentle music-box waltz loop (quiet celesta notes)
  const WALTZ_NOTES = [
    659.25, 783.99, 987.77, 1046.5, 987.77, 783.99,
    587.33, 783.99, 880.0, 987.77, 880.0, 783.99,
    523.25, 659.25, 783.99, 880.0, 783.99, 659.25,
    587.33, 659.25, 783.99, 659.25, 523.25, 0,
  ];
  let musicTimer = null;
  let musicStep = 0;
  let narrationPausedMusic = false;

  function playMusicBoxNote(freq) {
    if (!musicEnabled || narrationPausedMusic || !freq) return;
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    overtone.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    overtone.frequency.setValueAtTime(freq * 2, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.032, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.52);
    osc.connect(gain);
    overtone.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    overtone.start(now);
    osc.stop(now + 0.55);
    overtone.stop(now + 0.55);
  }

  function startMusic() {
    if (musicTimer) return;
    musicEnabled = true;
    document.getElementById("musicToggle").textContent = "🎶";
    musicTimer = setInterval(() => {
      playMusicBoxNote(WALTZ_NOTES[musicStep % WALTZ_NOTES.length]);
      musicStep++;
    }, 480);
  }

  function stopMusic() {
    musicEnabled = false;
    document.getElementById("musicToggle").textContent = "🎵";
    if (musicTimer) {
      clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  // ---------- Narration (Optional MP3 -> Web Speech API fallback) ----------
  let activeAudio = null;
  function stopNarration() {
    narrationPausedMusic = false;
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
    narrationPausedMusic = true;

    const setSpeakingLabel = (speaking) => {
      if (!speaking) narrationPausedMusic = false;
      if (!btnEl) return;
      btnEl.textContent = speaking ? "⏹️ Остановить озвучку" : "🔊 Озвучить главу";
    };

    const runTts = () => {
      if (!("speechSynthesis" in window)) {
        setSpeakingLabel(false);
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

    if (zoneNumber) {
      const audio = new Audio(`./media/zone${zoneNumber}.mp3`);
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

  // ---------- Data ----------
  const HUNT_TARGETS = [
    {
      id: 0,
      type: "snowdrop",
      mechanic: "frost",
      name: "Подснежник Января",
      unlockZone: 0,
      azOffset: 0,
      elOffset: 2,
      challengeTitle: "❄️ Протрите ледяной иней",
      challengeDesc: "Проведите пальцем по замёрзшему стеклу, чтобы освободить Подснежник Января!",
      line: "Январь: «Гори, гори ясно, чтобы не погасло! Первый подснежник уже в твоей корзине.»",
    },
    {
      id: 1,
      type: "snowdrop",
      mechanic: "blizzard",
      name: "Подснежник Февраля",
      unlockZone: 1,
      azOffset: 72,
      elOffset: 8,
      challengeTitle: "🌬️ Поймайте в затишье метели",
      challengeDesc: "Дождитесь, пока кольцо вокруг цветка станет ЗЕЛЁНЫМ, и нажмите 2 раза!",
      line: "Февраль: «Замела метель тропинки, но тёплому сердцу и вьюга уступает дорогу!»",
    },
    {
      id: 2,
      type: "snowdrop",
      mechanic: "ice",
      name: "Подснежник Марта",
      unlockZone: 2,
      azOffset: 148,
      elOffset: -5,
      challengeTitle: "☀️ Растопите ледяной кристалл",
      challengeDesc: "Коснитесь всех 3 золотых капелек солнца вокруг льдинки, чтобы вырос цветок!",
      line: "Март: «Звенит капель, просыпается весна — бери подснежник на удачу!»",
    },
    {
      id: 3,
      type: "snowdrop",
      mechanic: "bloom",
      name: "Подснежник Апреля",
      unlockZone: 3,
      azOffset: -74,
      elOffset: 6,
      challengeTitle: "🌸 Согрейте бутон ладонью",
      challengeDesc: "Нажмите и УДЕРЖИВАЙТЕ палец на бутоне 1.5 секунды, пока он полностью не раскроется!",
      line: "Апрель: «Вот тебе живой подснежник — пусть все мечты сбудутся в 2027 году!»",
    },
    {
      id: 4,
      type: "sheep",
      mechanic: "hop",
      name: "Огненная Овечка 2027",
      unlockZone: 4,
      azOffset: -145,
      elOffset: -2,
      challengeTitle: "🐑 Поймайте Огненную Овечку!",
      challengeDesc: "Овечка играет в догонялки! Успейте коснуться её 2 раза, чтобы подружиться.",
      line: "Символ 2027 года: «Пусть наступающий год принесёт добро, уют, дружбу и яркие победы!»",
    },
  ];

  const ZONES = {
    1: {
      badge: "Глава 1 · Часы 12 месяцев (у входа)",
      title: "🕰️ Переведите стрелки на полночь!",
      story:
        "До Нового 2027 года осталось 10 минут. Поверните большую минутную стрелку по часовой стрелке до 12:00 — тогда зажжётся северное сияние и появится Старец Январь!",
      hint: "Крутите красную минутную стрелку пальцем по кругу до 12:00",
      petal: "❄️ Лепесток Января получен! Открыт Подснежник Февраля в камере.",
      clue: "Следующая точка: окно с зимним лесом (Глава 2) или камера AR.",
    },
    2: {
      badge: "Глава 2 · Окно и Зимний лес",
      title: "🌲 Разгребите сугроб в зимнем лесу",
      story:
        "Наклоняйте телефон (лес оживает в 3D-параллаксе!) и проведите пальцем по сугробу внизу поляны, чтобы отыскать под снегом живой подснежник.",
      hint: "Сотрите сугроб пальцем внизу поляны (наклоняйте телефон для объёма!)",
      petal: "🌲 Лепесток Февраля получен! Открыт Подснежник Марта в камере.",
      clue: "Следующая точка: экран с костром у доски (Глава 3).",
    },
    3: {
      badge: "Глава 3 · Экран и Костёр у доски",
      title: "🔥 Раздуйте костёр двенадцати месяцев",
      story:
        "Вокруг заснеженной поляны стоят двенадцать братьев-месяцев. Нажимайте на костёр, чтобы пламя разгорелось, осветило всех братьев и растопило снег вокруг!",
      hint: "Нажмите на костёр 6 раз — и все 12 братьев-месяцев оживут у огня!",
      petal: "🔥 Лепесток Апреля получен! Открыт Подснежник Апреля в камере.",
      clue: "Следующая точка: финал у «Классного уголка» (Глава 4).",
    },
    4: {
      badge: "Глава 4 · Почта 12 месяцев и Финал 2027",
      title: "📮 Откройте живой сундук 2027 года",
      story:
        "В сундуке прячется символ 2027 года — Красная Огненная Овечка! Потяните крышку сундука вверх или нажмите на неё, чтобы получить волшебный свиток предсказаний.",
      hint: "Потяните крышку вверх или нажмите на сундук!",
      petal: "🌟 Звезда 2027 получена!",
    },
  };

  const PREDICTIONS_2027 = [
    "🌟 В 2027 году вас ждёт неожиданная радостная победа в деле, о котором вы давно мечтали!",
    "🌸 Как подснежник пробивается сквозь снег, так и любая ваша смелая идея легко найдёт поддержку друзей.",
    "🔥 Тепло костра 12 месяцев подарит вам море энергии, вдохновения и крепкого здоровья на весь год!",
    "🐑 Символ 2027 года — Огненная Овечка — принесёт в ваш дом уют, мир и яркие путешествия.",
    "📚 В новом учебном году сложные задачи будут решаться легко, словно по мановению посоха Января!",
    "🎁 Вас ждёт приятный сюрприз уже в начале зимы и много поводов для искренних улыбок.",
    "✨ Все двенадцать месяцев 2027 года сложатся в счастливый узор — загадывайте желание прямо сейчас!",
    "🎶 Новый 2027 год зазвучит как добрая сказка: рядом будут верные друзья и благодарные ученики.",
    "🏆 Смело беритесь за творческие проекты — ваша команда в 2027 году заберёт самые высокие награды!",
    "❄️ Пусть каждый месяц года приносит свой подарок: от зимнего чуда до осенних успехов.",
    "💎 Доброе слово, сказанное вами, вернётся сторицей — 2027 год станет годом большого тепла и дружбы.",
    "🚀 Впереди год открытий! Даже самая маленькая искорка сегодня превратится в большое сияние успеха.",
  ];

  // ---------- DOM Refs ----------
  const hudSnowdrops = document.getElementById("hudSnowdrops");
  const hudZones = document.getElementById("hudZones");
  const soundToggle = document.getElementById("soundToggle");
  const musicToggle = document.getElementById("musicToggle");
  const subHeader = document.getElementById("subHeader");

  const mainView = document.getElementById("mainView");
  const viewHome = document.getElementById("viewHome");
  const viewZone = document.getElementById("viewZone");
  const viewHunt = document.getElementById("viewHunt");

  const homePetals = document.getElementById("homePetals");
  const zoneCard = document.getElementById("zoneCard");
  const zoneTabs = document.getElementById("zoneTabs");

  // ---------- Background Snow ----------
  const bgSnow = document.getElementById("bgSnow");
  const bgCtx = bgSnow.getContext("2d");
  const snowFlakes = Array.from({ length: 58 }, () => ({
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
      bgCtx.fillStyle = "rgba(235, 246, 255, 0.72)";
      for (const f of snowFlakes) {
        f.y += f.v;
        f.x += f.drift;
        if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); }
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

  // ---------- HUD & Header Toggles ----------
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

  musicToggle.addEventListener("click", () => {
    if (musicEnabled) stopMusic();
    else {
      getAudioCtx();
      startMusic();
    }
  });

  function setUrlParam(params) {
    try {
      const url = new URL(window.location.href);
      url.search = "";
      Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
      window.history.replaceState({}, "", url.toString());
    } catch {
      // ignore
    }
  }

  // ---------- Scene Loop Cleanup ----------
  let activeSceneRaf = null;
  let activeSceneCleanup = null;
  function stopActiveScene() {
    if (activeSceneRaf) {
      cancelAnimationFrame(activeSceneRaf);
      activeSceneRaf = null;
    }
    if (activeSceneCleanup) {
      activeSceneCleanup();
      activeSceneCleanup = null;
    }
  }

  function completeZone(z) {
    if (!state.zonesDone.includes(z)) {
      state.zonesDone.push(z);
      state.zonesDone.sort((a, b) => a - b);
      saveState();
    }
  }

  // ---------- Views ----------
  function showHome() {
    stopHuntCamera();
    stopActiveScene();
    stopNarration();
    viewHunt.classList.add("hidden");
    bgSnow.classList.remove("hidden");
    mainView.classList.remove("hidden");
    viewZone.classList.add("hidden");
    viewHome.classList.remove("hidden");
    subHeader.textContent = "Живая книга чудес";
    setUrlParam({});
    updateHud();
  }

  function showZone(zoneNum) {
    stopHuntCamera();
    stopActiveScene();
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

  function renderZoneContent(z) {
    const data = ZONES[z];
    const done = state.zonesDone.includes(z);

    let extraHtml = "";
    if (z === 1 || z === 2) {
      extraHtml = `
        <div class="scene-stage" id="sceneStage">
          <canvas id="sceneCanvas"></canvas>
          <div class="scene-overlay-hint" id="sceneHint">${data.hint}</div>
        </div>
        <div class="meter"><div class="meter-fill" id="sceneFill" style="width:${done ? "100%" : "0%"};"></div></div>
        <div id="zoneReward" class="${done ? "" : "hidden"}">
          <div class="prediction-box" style="border-color:#3dd68c; background:rgba(61,214,140,0.15);">
            <div style="font-weight:800; color:#3dd68c; margin-bottom:4px;">${data.petal}</div>
            <div style="font-size:14px;">${data.clue}</div>
          </div>
          <div class="btn-stack">
            <button class="btn btn-primary" id="huntThisBtn" type="button">🌸 Поймать подснежник в камере</button>
            <button class="btn btn-gold" id="nextZoneBtn" type="button">➡️ Перейти к Главе ${z + 1}</button>
          </div>
        </div>
      `;
    } else if (z === 3) {
      extraHtml = `
        <div class="scene-stage" id="sceneStage">
          <canvas id="sceneCanvas"></canvas>
          <div class="scene-overlay-hint" id="sceneHint">${data.hint}</div>
        </div>
        <div style="display:flex; justify-content:space-between; font-size:12px; color:#ffd166; font-weight:700;">
          <span>Сила костра 12 месяцев</span>
          <span id="firePct">${done ? "100%" : "0%"}</span>
        </div>
        <div class="meter"><div class="meter-fill" id="sceneFill" style="width:${done ? "100%" : "0%"};"></div></div>
        <button class="btn btn-gold" id="stokeFireBtn" type="button" style="width:100%;">🔥 Раздуть костёр!</button>

        <div id="customVideoWrap" class="media-box hidden">
          <video controls playsinline preload="metadata">
            <source src="./media/greeting.mp4" type="video/mp4" />
          </video>
        </div>

        <div id="zoneReward" class="${done ? "" : "hidden"}" style="margin-top:10px;">
          <div class="prediction-box" style="border-color:#3dd68c; background:rgba(61,214,140,0.15);">
            <div style="font-weight:800; color:#3dd68c; margin-bottom:4px;">${data.petal}</div>
            <div style="font-size:14px;">${data.clue}</div>
          </div>
          <div class="btn-stack">
            <button class="btn btn-primary" id="huntThisBtn" type="button">🌸 Поймать Подснежник Апреля в камере</button>
            <button class="btn btn-gold" id="nextZoneBtn" type="button">➡️ Финал: Глава 4</button>
          </div>
        </div>
      `;
    } else if (z === 4) {
      extraHtml = `
        <div class="scene-stage" id="sceneStage">
          <canvas id="sceneCanvas"></canvas>
          <div class="scene-overlay-hint" id="sceneHint">${data.hint}</div>
        </div>
        <div class="petals-row" id="zone4Petals"></div>
        <button class="btn btn-gold" id="openChestBtn" type="button" style="width:100%;">
          🎁 ${state.prediction ? "Получить новое предсказание 2027" : "Открыть сундук предсказаний 2027"}
        </button>
        <div id="predictionBox" class="prediction-box ${state.prediction ? "" : "hidden"}">
          ${state.prediction || ""}
        </div>
        <div class="btn-stack">
          <a class="btn btn-pine" href="./photozone.html">📸 Сделать фото в AR-фотозоне 2027</a>
          <a class="btn btn-magic" href="./ar-wall.html">🪄 Оживить картинки на стене</a>
        </div>
      `;
    }

    zoneCard.innerHTML = `
      <div class="badge">${data.badge}</div>
      <h2>${data.title}</h2>
      <p class="lead">${data.story}</p>
      <button class="btn btn-ghost btn-sm" id="narrateBtn" type="button">🔊 Озвучить главу</button>
      ${extraHtml}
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

    if (z === 1) initZone1ClockScene(done);
    else if (z === 2) initZone2ForestScene(done);
    else if (z === 3) initZone3CampfireScene(done);
    else if (z === 4) initZone4ChestScene(done);

    const nextBtn = document.getElementById("nextZoneBtn");
    if (nextBtn) nextBtn.addEventListener("click", () => showZone(z + 1));

    const huntThisBtn = document.getElementById("huntThisBtn");
    if (huntThisBtn) huntThisBtn.addEventListener("click", showHunt);
  }

  // ---------- SCENE 1: Interactive Clock (Drag minute hand 11:50 -> 12:00) ----------
  function initZone1ClockScene(alreadyDone) {
    const canvas = document.getElementById("sceneCanvas");
    const ctx = canvas.getContext("2d");
    const fill = document.getElementById("sceneFill");
    const hint = document.getElementById("sceneHint");
    const reward = document.getElementById("zoneReward");

    const resize = () => {
      canvas.width = canvas.clientWidth || 340;
      canvas.height = canvas.clientHeight || 290;
    };
    resize();

    // minuteProgress: 0.0 = 11:50 (50 min), 1.0 = 12:00 (60 min)
    let progress = alreadyDone ? 1.0 : 0.0;
    let dragging = false;
    let lastTick = 0;

    function updateProgressFromPointer(e) {
      if (progress >= 1.0) return;
      const rect = canvas.getBoundingClientRect();
      const cx = rect.width * 0.5;
      const cy = rect.height * 0.52;
      const dx = e.clientX - rect.left - cx;
      const dy = e.clientY - rect.top - cy;
      // Angle from 12 o'clock (-PI/2), clockwise in [0, 2*PI)
      let ang = Math.atan2(dy, dx) + Math.PI / 2;
      if (ang < 0) ang += Math.PI * 2;
      // 11:50 corresponds to 5/6 of full circle = 300 deg (5.236 rad)
      // 12:00 is 360 deg (or 0..0.4 rad just past 12)
      let newProg = progress;
      if (ang >= 4.7) {
        newProg = Math.max(0, Math.min(1, (ang - (Math.PI * 5) / 3) / (Math.PI / 3)));
      } else if (ang <= 0.6 && progress > 0.55) {
        newProg = 1.0;
      }
      if (newProg > progress) {
        progress = newProg;
        fill.style.width = `${Math.round(progress * 100)}%`;
        const tickStep = Math.floor(progress * 10);
        if (tickStep > lastTick) {
          lastTick = tickStep;
          playSpark(420 + tickStep * 35);
        }
        if (progress >= 0.96) {
          progress = 1.0;
          fill.style.width = "100%";
          hint.textContent = "✨ Бьют куранты! Полночь наступила — Январь открыл дверь в сказку!";
          completeZone(1);
          reward.classList.remove("hidden");
          playChime([523.25, 659.25, 783.99, 1046.5, 1318.5]);
        }
      }
    }

    const onDown = (e) => { dragging = true; updateProgressFromPointer(e); };
    const onMove = (e) => { if (dragging) updateProgressFromPointer(e); };
    const onUp = () => { dragging = false; };
    canvas.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);

    const localFlakes = Array.from({ length: 30 }, () => ({
      x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2, v: 0.002 + Math.random() * 0.003,
    }));

    function draw(t) {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Night sky + Northern Lights when midnight reached
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, progress >= 1 ? "#0b2847" : "#071326");
      bg.addColorStop(1, "#122a4d");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      if (progress > 0.5) {
        const alpha = (progress - 0.5) * 0.9;
        const aurora = ctx.createLinearGradient(0, 0, w, h * 0.5);
        aurora.addColorStop(0, `rgba(61, 214, 140, ${alpha * 0.35})`);
        aurora.addColorStop(0.5, `rgba(124, 224, 255, ${alpha * 0.45})`);
        aurora.addColorStop(1, `rgba(180, 120, 255, ${alpha * 0.25})`);
        ctx.fillStyle = aurora;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(w, 0);
        ctx.lineTo(w, h * 0.55 + Math.sin(t * 0.002) * 18);
        ctx.quadraticCurveTo(w * 0.5, h * 0.3 + Math.cos(t * 0.002) * 20, 0, h * 0.5);
        ctx.closePath();
        ctx.fill();
      }

      // Snow
      ctx.fillStyle = "rgba(255,255,255,0.65)";
      for (const f of localFlakes) {
        f.y += f.v;
        if (f.y > 1) { f.y = 0; f.x = Math.random(); }
        ctx.beginPath();
        ctx.arc(f.x * w, f.y * h, f.r, 0, Math.PI * 2);
        ctx.fill();
      }

      const cx = w * 0.5;
      const cy = h * 0.50;
      const R = Math.min(w, h) * 0.37;

      // Swinging pendulum below clock
      const swing = Math.sin(t * 0.004) * 0.22;
      ctx.save();
      ctx.translate(cx, cy + R * 0.5);
      ctx.rotate(swing);
      ctx.strokeStyle = "#ffd166";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, R * 0.85);
      ctx.stroke();
      ctx.fillStyle = "#ffd166";
      ctx.beginPath();
      ctx.arc(0, R * 0.85, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Clock dial
      ctx.fillStyle = "#f7f9ff";
      ctx.strokeStyle = "#ffd166";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Month markers
      ctx.fillStyle = "#102744";
      ctx.font = "bold 12px Georgia, serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let i = 1; i <= 12; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 6;
        ctx.fillText(String(i), cx + Math.cos(a) * (R * 0.78), cy + Math.sin(a) * (R * 0.78));
      }

      // Target arc glow (10..12)
      if (progress < 1) {
        ctx.strokeStyle = "rgba(255, 107, 107, 0.35)";
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(cx, cy, R * 0.62, -Math.PI / 2 - Math.PI / 3, -Math.PI / 2);
        ctx.stroke();
      }

      // Hour hand (approaches 12)
      const hrAng = -Math.PI / 2 - (1 - progress) * (Math.PI / 36);
      ctx.strokeStyle = "#102744";
      ctx.lineWidth = 7;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(hrAng) * (R * 0.48), cy + Math.sin(hrAng) * (R * 0.48));
      ctx.stroke();

      // Minute hand (draggable from 10 to 12)
      const minAng = -Math.PI / 2 - (1 - progress) * (Math.PI / 3);
      const tipX = cx + Math.cos(minAng) * (R * 0.72);
      const tipY = cy + Math.sin(minAng) * (R * 0.72);
      ctx.strokeStyle = "#e63946";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();

      // Glowing grab handle on minute hand tip
      if (progress < 1) {
        const pulse = 9 + Math.sin(t * 0.008) * 3;
        ctx.fillStyle = "rgba(230, 57, 70, 0.35)";
        ctx.beginPath();
        ctx.arc(tipX, tipY, pulse + 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffd166";
        ctx.beginPath();
        ctx.arc(tipX, tipY, 7, 0, Math.PI * 2);
        ctx.fill();
      }

      // Center pin
      ctx.fillStyle = "#ffd166";
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fill();

      // Digital midnight time readout
      ctx.fillStyle = progress >= 1 ? "#3dd68c" : "#ffd166";
      ctx.font = "bold 14px sans-serif";
      const mins = Math.min(60, 50 + Math.round(progress * 10));
      ctx.fillText(mins >= 60 ? "00:00 · ПОЛНОЧЬ!" : `23:${mins}`, cx, 22);

      activeSceneRaf = requestAnimationFrame(draw);
    }

    activeSceneCleanup = () => {
      canvas.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    activeSceneRaf = requestAnimationFrame(draw);
  }

  // ---------- SCENE 2: Parallax Winter Forest + Rub Snowdrift ----------
  function initZone2ForestScene(alreadyDone) {
    const canvas = document.getElementById("sceneCanvas");
    const ctx = canvas.getContext("2d");
    const fill = document.getElementById("sceneFill");
    const hint = document.getElementById("sceneHint");
    const reward = document.getElementById("zoneReward");

    const resize = () => {
      canvas.width = canvas.clientWidth || 340;
      canvas.height = canvas.clientHeight || 290;
    };
    resize();

    // Offscreen mask for snowdrift that user erases
    const COLS = 18;
    const ROWS = 6;
    const cleared = new Uint8Array(COLS * ROWS);
    if (alreadyDone) cleared.fill(1);
    let totalCleared = alreadyDone ? COLS * ROWS : 0;
    let tiltX = 0;
    let tiltY = 0;
    const dust = [];

    const onOrient = (e) => {
      if (typeof e.gamma === "number") tiltX = Math.max(-20, Math.min(20, e.gamma));
      if (typeof e.beta === "number") tiltY = Math.max(-12, Math.min(12, e.beta - 45));
    };
    window.addEventListener("deviceorientation", onOrient);

    let rubbing = false;
    function rubAt(e) {
      if (totalCleared / cleared.length >= 0.68 && state.zonesDone.includes(2)) return;
      const rect = canvas.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      // Snowdrift occupies bottom 45% (ny in 0.52..0.96)
      if (ny < 0.45) return;
      const gy = Math.floor(((ny - 0.48) / 0.48) * ROWS);
      const gx = Math.floor(nx * COLS);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const cx = gx + dx;
          const cy = gy + dy;
          if (cx >= 0 && cx < COLS && cy >= 0 && cy < ROWS) {
            const idx = cy * COLS + cx;
            if (!cleared[idx]) {
              cleared[idx] = 1;
              totalCleared++;
            }
          }
        }
      }
      for (let i = 0; i < 4; i++) {
        dust.push({
          x: nx * canvas.width,
          y: ny * canvas.height,
          vx: (Math.random() - 0.5) * 3,
          vy: -1 - Math.random() * 2,
          life: 1,
        });
      }
      const ratio = Math.min(1, totalCleared / (cleared.length * 0.68));
      fill.style.width = `${Math.round(ratio * 100)}%`;
      if (ratio >= 1 && !state.zonesDone.includes(2)) {
        completeZone(2);
        reward.classList.remove("hidden");
        hint.textContent = "🌸 Ура! Вы нашли живые подснежники под сугробом!";
        playChime([523.25, 659.25, 783.99, 1046.5]);
      }
    }

    const onDown = (e) => { rubbing = true; rubAt(e); playSpark(520); };
    const onMove = (e) => { if (rubbing) rubAt(e); };
    const onUp = () => { rubbing = false; };
    canvas.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);

    function draw(t) {
      const w = canvas.width;
      const h = canvas.height;
      const px = tiltX * 0.9 + Math.sin(t * 0.0012) * 5;
      const py = tiltY * 0.4;

      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#092138");
      bg.addColorStop(1, "#163d5c");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Moon (back parallax)
      ctx.fillStyle = "#fff1b8";
      ctx.beginPath();
      ctx.arc(w * 0.22 - px * 0.3, h * 0.22 - py * 0.3, 22, 0, Math.PI * 2);
      ctx.fill();

      // Distant pines (mid parallax)
      ctx.fillStyle = "#103b3e";
      for (let i = -1; i < 8; i++) {
        const tx = i * (w / 6) + px * 0.5;
        ctx.beginPath();
        ctx.moveTo(tx, h * 0.66);
        ctx.lineTo(tx + 28, h * 0.28);
        ctx.lineTo(tx + 56, h * 0.66);
        ctx.closePath();
        ctx.fill();
      }

      // Cozy glowing cottage
      const hx = w * 0.72 + px * 0.9;
      ctx.fillStyle = "#6b4226";
      ctx.fillRect(hx - 28, h * 0.44, 56, 42);
      ctx.fillStyle = "#eef6ff";
      ctx.beginPath();
      ctx.moveTo(hx - 35, h * 0.46);
      ctx.lineTo(hx, h * 0.30);
      ctx.lineTo(hx + 35, h * 0.46);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ffd166";
      ctx.fillRect(hx - 10, h * 0.52, 20, 18);

      // Hidden snowdrops under the snowdrift (center-bottom)
      const bloomScale = state.zonesDone.includes(2) ? 1.15 : 0.85;
      ctx.save();
      ctx.translate(w * 0.5 + px * 1.1, h * 0.72);
      ctx.scale(bloomScale, bloomScale);
      for (const ox of [-22, 0, 22]) {
        ctx.strokeStyle = "#3dd68c";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(ox * 0.5, 34);
        ctx.quadraticCurveTo(ox * 1.2, 4, ox, -18);
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.ellipse(ox - 4, -8, 5, 10, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(ox + 4, -8, 5, 10, -0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#7ce0ff";
        ctx.beginPath();
        ctx.arc(ox, -6, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Uncleared snowdrift cells covering bottom half
      const cellW = w / COLS;
      const cellH = (h * 0.48) / ROWS;
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (!cleared[r * COLS + c]) {
            ctx.fillStyle = r === 0 ? "#d9eeff" : "#edf7ff";
            ctx.beginPath();
            ctx.arc(c * cellW + cellW * 0.5, h * 0.50 + r * cellH + cellH * 0.5, cellW * 0.82, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Flying snow dust
      for (let i = dust.length - 1; i >= 0; i--) {
        const d = dust[i];
        d.x += d.vx;
        d.y += d.vy;
        d.life -= 0.04;
        if (d.life <= 0) { dust.splice(i, 1); continue; }
        ctx.fillStyle = `rgba(255,255,255,${d.life})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      activeSceneRaf = requestAnimationFrame(draw);
    }

    activeSceneCleanup = () => {
      window.removeEventListener("deviceorientation", onOrient);
      canvas.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    activeSceneRaf = requestAnimationFrame(draw);
  }

  // ---------- SCENE 3: Campfire & 12 Brothers-Months ----------
  function initZone3CampfireScene(alreadyDone) {
    const canvas = document.getElementById("sceneCanvas");
    const ctx = canvas.getContext("2d");
    const fill = document.getElementById("sceneFill");
    const pct = document.getElementById("firePct");
    const stokeBtn = document.getElementById("stokeFireBtn");
    const reward = document.getElementById("zoneReward");
    const hint = document.getElementById("sceneHint");

    const resize = () => {
      canvas.width = canvas.clientWidth || 340;
      canvas.height = canvas.clientHeight || 290;
    };
    resize();

    let power = alreadyDone ? 6 : 0;
    const sparks = [];

    function boostFire() {
      if (power < 6) power++;
      const p = Math.round((power / 6) * 100);
      fill.style.width = `${p}%`;
      pct.textContent = `${p}%`;
      playSpark(280 + power * 60);
      for (let i = 0; i < 16; i++) {
        sparks.push({
          x: canvas.width / 2 + (Math.random() - 0.5) * 44,
          y: canvas.height * 0.65,
          vx: (Math.random() - 0.5) * 2.5,
          vy: -1.8 - Math.random() * 2.8,
          life: 1,
        });
      }
      if (power >= 6) {
        completeZone(3);
        reward.classList.remove("hidden");
        hint.textContent = "🔥 Костёр горит! Все 12 братьев-месяцев собрались у огня!";
        playChime([523.25, 659.25, 783.99, 1046.5]);
      }
    }

    stokeBtn.addEventListener("click", boostFire);
    canvas.addEventListener("pointerdown", boostFire);

    // Optional greeting video check
    fetch("./media/greeting.mp4", { method: "HEAD" })
      .then((res) => { if (res.ok) document.getElementById("customVideoWrap")?.classList.remove("hidden"); })
      .catch(() => {});

    function draw(t) {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.62;
      const ratio = power / 6;

      // Ground transitions from snow to thawed spring moss around fire!
      ctx.fillStyle = "#102847";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = ratio >= 0.8 ? "#215c44" : "#183659";
      ctx.beginPath();
      ctx.ellipse(cx, cy + 20, w * 0.46, 56, 0, 0, Math.PI * 2);
      ctx.fill();

      // 12 Brothers-Months silhouetted in a semicircle around the fire
      for (let i = 0; i < 12; i++) {
        const ang = Math.PI + (i / 11) * Math.PI; // upper arc behind fire
        const bx = cx + Math.cos(ang) * (w * 0.37);
        const by = cy - 12 + Math.sin(ang) * 48;
        const lit = i < Math.round(ratio * 12);
        ctx.fillStyle = lit ? (i < 3 ? "#5ec2ff" : i < 6 ? "#5ce08a" : i < 9 ? "#ffd166" : "#ff8e53") : "rgba(18, 35, 60, 0.9)";
        // Cloak
        ctx.beginPath();
        ctx.moveTo(bx, by - 16);
        ctx.lineTo(bx - 11, by + 18);
        ctx.lineTo(bx + 11, by + 18);
        ctx.closePath();
        ctx.fill();
        // Head
        ctx.beginPath();
        ctx.arc(bx, by - 22, 6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Warm radial glow
      const scale = 0.4 + ratio * 0.95;
      const grad = ctx.createRadialGradient(cx, cy - 10, 6, cx, cy - 10, 140 * scale);
      grad.addColorStop(0, "rgba(255, 225, 110, 0.78)");
      grad.addColorStop(0.5, "rgba(255, 120, 20, 0.32)");
      grad.addColorStop(1, "rgba(255, 90, 0, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy - 10, 145 * scale, 0, Math.PI * 2);
      ctx.fill();

      // Logs
      ctx.save();
      ctx.translate(cx, cy + 16);
      ctx.fillStyle = "#5c3419";
      ctx.rotate(-0.18);
      ctx.fillRect(-46, -6, 92, 12);
      ctx.rotate(0.36);
      ctx.fillRect(-46, -6, 92, 12);
      ctx.restore();

      // Animated multi-layer flame
      const wob = Math.sin(t * 0.009) * 6;
      for (const fl of [
        { col: "#ff5a1f", hh: 88 * scale, ww: 34 * scale, off: wob },
        { col: "#ffa62b", hh: 64 * scale, ww: 23 * scale, off: -wob * 0.8 },
        { col: "#fff099", hh: 38 * scale, ww: 13 * scale, off: wob * 0.4 },
      ]) {
        ctx.fillStyle = fl.col;
        ctx.beginPath();
        ctx.moveTo(cx - fl.ww, cy + 14);
        ctx.quadraticCurveTo(cx - fl.ww * 0.9, cy + 14 - fl.hh * 0.6, cx + fl.off, cy + 14 - fl.hh);
        ctx.quadraticCurveTo(cx + fl.ww * 0.9, cy + 14 - fl.hh * 0.6, cx + fl.ww, cy + 14);
        ctx.closePath();
        ctx.fill();
      }

      // Sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx; s.y += s.vy; s.life -= 0.022;
        if (s.life <= 0) { sparks.splice(i, 1); continue; }
        ctx.fillStyle = `rgba(255, 224, 130, ${s.life})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      activeSceneRaf = requestAnimationFrame(draw);
    }

    activeSceneCleanup = () => {
      canvas.removeEventListener("pointerdown", boostFire);
    };
    activeSceneRaf = requestAnimationFrame(draw);
  }

  // ---------- SCENE 4: Living Treasure Chest & Sheep 2027 ----------
  function initZone4ChestScene(alreadyDone) {
    const slotsWrap = document.getElementById("zone4Petals");
    if (slotsWrap) slotsWrap.innerHTML = homePetals.innerHTML;

    const canvas = document.getElementById("sceneCanvas");
    const ctx = canvas.getContext("2d");
    const openBtn = document.getElementById("openChestBtn");
    const predBox = document.getElementById("predictionBox");
    const hint = document.getElementById("sceneHint");

    const resize = () => {
      canvas.width = canvas.clientWidth || 340;
      canvas.height = canvas.clientHeight || 290;
    };
    resize();

    let lidOpen = alreadyDone || Boolean(state.prediction) ? 1.0 : 0.0;
    let opening = false;
    const bursts = [];

    function spawnFirework() {
      const cx = 40 + Math.random() * (canvas.width - 80);
      const cy = 28 + Math.random() * (canvas.height * 0.55);
      const hue = Math.floor(Math.random() * 360);
      for (let i = 0; i < 24; i++) {
        const a = (Math.PI * 2 * i) / 24;
        const spd = 1.4 + Math.random() * 2.4;
        bursts.push({ x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, life: 1, hue });
      }
    }

    function triggerOpenChest() {
      opening = true;
      const pick = PREDICTIONS_2027[Math.floor(Math.random() * PREDICTIONS_2027.length)];
      state.prediction = pick;
      completeZone(4);
      predBox.textContent = pick;
      predBox.classList.remove("hidden");
      openBtn.textContent = "🎁 Получить ещё одно предсказание 2027";
      hint.textContent = "🐑 С Новым 2027 годом! Огненная Овечка принесла вам предсказание!";
      spawnFirework();
      setTimeout(spawnFirework, 260);
      playChime([523.25, 659.25, 783.99, 1046.5, 1318.5]);
      if (slotsWrap) slotsWrap.innerHTML = homePetals.innerHTML;
    }

    if (lidOpen >= 1) spawnFirework();
    openBtn.addEventListener("click", triggerOpenChest);
    canvas.addEventListener("pointerdown", triggerOpenChest);

    function draw(t) {
      const w = canvas.width;
      const h = canvas.height;
      if (opening && lidOpen < 1) lidOpen = Math.min(1, lidOpen + 0.05);

      ctx.fillStyle = "#081427";
      ctx.fillRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.72;

      // Golden beam when open
      if (lidOpen > 0.1) {
        const g = ctx.createLinearGradient(cx, cy, cx, 20);
        g.addColorStop(0, `rgba(255, 209, 102, ${0.55 * lidOpen})`);
        g.addColorStop(1, "rgba(255, 209, 102, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(cx - 46, cy - 20);
        ctx.lineTo(cx - 110, 0);
        ctx.lineTo(cx + 110, 0);
        ctx.lineTo(cx + 46, cy - 20);
        ctx.closePath();
        ctx.fill();
      }

      // Cute Sheep hopping out as lid opens!
      const sheepY = cy - 22 - lidOpen * 58 + Math.sin(t * 0.005) * 4;
      drawSheepSprite(ctx, cx, sheepY, 0.92, t, 0.5);

      // Chest base
      ctx.fillStyle = "#6e3b1c";
      ctx.strokeStyle = "#ffd166";
      ctx.lineWidth = 4;
      ctx.fillRect(cx - 64, cy - 18, 128, 66);
      ctx.strokeRect(cx - 64, cy - 18, 128, 66);

      // Chest lid (lifts up & tilts as lidOpen goes 0->1)
      ctx.save();
      ctx.translate(cx - 64, cy - 18);
      ctx.rotate(-lidOpen * 0.65);
      ctx.fillStyle = "#8a4a22";
      ctx.fillRect(0, -34, 128, 34);
      ctx.strokeRect(0, -34, 128, 34);
      ctx.restore();

      // Golden lock plate
      ctx.fillStyle = "#ffd166";
      ctx.fillRect(cx - 11, cy - 24, 22, 24);

      // Fireworks
      for (let i = bursts.length - 1; i >= 0; i--) {
        const p = bursts[i];
        p.x += p.vx; p.y += p.vy; p.vy += 0.03; p.life -= 0.018;
        if (p.life <= 0) { bursts.splice(i, 1); continue; }
        ctx.fillStyle = `hsla(${p.hue}, 95%, 68%, ${p.life})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      activeSceneRaf = requestAnimationFrame(draw);
    }

    activeSceneCleanup = () => {
      canvas.removeEventListener("pointerdown", triggerOpenChest);
    };
    activeSceneRaf = requestAnimationFrame(draw);
  }

  // ---------- Вариант 1: Story-linked + Multi-mechanic Camera Hunt ----------
  const huntVideo = document.getElementById("huntVideo");
  const huntCanvas = document.getElementById("huntCanvas");
  const huntCtx = huntCanvas.getContext("2d");
  const radarCanvas = document.getElementById("radarCanvas");
  const radarCtx = radarCanvas.getContext("2d");
  const huntHint = document.getElementById("huntHint");
  const huntToast = document.getElementById("huntToast");
  const huntCompleteBanner = document.getElementById("huntCompleteBanner");
  const huntGyroBtn = document.getElementById("huntGyroBtn");
  const huntModeToggleBtn = document.getElementById("huntModeToggleBtn");
  const huntCamRetryBtn = document.getElementById("huntCamRetryBtn");

  const catchModal = document.getElementById("catchModal");
  const catchBadge = document.getElementById("catchBadge");
  const catchTitle = document.getElementById("catchTitle");
  const catchDesc = document.getElementById("catchDesc");
  const catchCanvas = document.getElementById("catchCanvas");
  const catchFill = document.getElementById("catchFill");
  const catchCancelBtn = document.getElementById("catchCancelBtn");

  let huntStream = null;
  let huntRaf = null;
  let hasCamera = false;
  let gyroActive = false;
  let baseAlpha = null;
  let viewYaw = 0;
  let viewPitch = 0;
  let targetYaw = 0;
  let targetPitch = 0;
  const particles = [];
  let projectedTargets = [];
  let challengeRaf = null;
  let challengeCleanup = null;

  function isTargetUnlocked(target) {
    if (!state.storyMode) return true;
    if (target.id === 0) return true;
    if (target.id >= 1 && target.id <= 3) return state.zonesDone.includes(target.id);
    if (target.id === 4) {
      return [0, 1, 2, 3].every((id) => state.caught.includes(id)) || state.zonesDone.includes(4);
    }
    return true;
  }

  function updateHuntModeBtn() {
    huntModeToggleBtn.textContent = state.storyMode ? "📖 По сюжету" : "🔓 Все сразу";
  }

  huntModeToggleBtn.addEventListener("click", () => {
    state.storyMode = !state.storyMode;
    saveState();
    updateHuntModeBtn();
    showHuntToast(
      state.storyMode
        ? "Включён режим <strong>По сюжету</strong>: подснежники открываются по мере прохождения глав."
        : "Включён режим <strong>Все сразу (тест)</strong>: все 5 находок доступны прямо сейчас!"
    );
  });

  function showHuntToast(html) {
    huntToast.innerHTML = html;
    huntToast.classList.remove("hidden");
    clearTimeout(showHuntToast._t);
    showHuntToast._t = setTimeout(() => huntToast.classList.add("hidden"), 4300);
  }

  function normDeg(d) {
    return ((d + 180) % 360 + 360) % 360 - 180;
  }

  function handleOrientation(e) {
    if (typeof e.alpha !== "number") return;
    gyroActive = true;
    if (baseAlpha === null) baseAlpha = e.alpha;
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
            huntGyroBtn.textContent = "🧭 Вкл";
          }
        })
        .catch(() => {});
    } else if ("DeviceOrientationEvent" in window) {
      window.addEventListener("deviceorientation", handleOrientation);
      huntGyroBtn.textContent = "🧭 Вкл";
    }
  }
  huntGyroBtn.addEventListener("click", () => {
    baseAlpha = null;
    enableGyro();
  });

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
      if (gyroActive) baseAlpha = null;
    }
  });
  huntCanvas.addEventListener("pointerup", (e) => {
    const wasMoved = dragStart && dragStart.moved;
    dragStart = null;
    if (!wasMoved) checkHuntTap(e.clientX, e.clientY);
  });

  function explainCameraErrorShort(err) {
    const name = err && err.name ? err.name : "Error";
    if (!window.isSecureContext) return "Нужен HTTPS-адрес сайта.";
    if (name === "NoMediaDevices" || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return "Мини-браузер/сканер блокирует камеру. Нажмите ⋮ → «Открыть в Chrome»!";
    }
    if (name === "NotAllowedError" || name === "PermissionDeniedError") {
      return "Запрещён доступ к камере. Разрешите его у замка в адресной строке и нажмите «📷 Вкл. камеру».";
    }
    if (name === "NotReadableError" || name === "TrackStartError") {
      return "Камера занята другим приложением. Закройте сканер и нажмите «📷 Вкл. камеру».";
    }
    return `Камера недоступна (${name}) — двигайте экран пальцем или нажмите «📷 Вкл. камеру».`;
  }

  async function openHuntCameraStream() {
    if (huntStream) {
      huntStream.getTracks().forEach((tr) => tr.stop());
      huntStream = null;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const e = new Error("mediaDevices unavailable");
      e.name = "NoMediaDevices";
      throw e;
    }
    const candidates = [
      { video: { facingMode: { ideal: "environment" } }, audio: false },
      { video: { facingMode: "environment" }, audio: false },
      { video: true, audio: false },
    ];
    let lastErr = null;
    for (const c of candidates) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia(c);
        huntVideo.muted = true;
        huntVideo.playsInline = true;
        huntVideo.srcObject = stream;
        await huntVideo.play().catch(() => {});
        return stream;
      } catch (err) {
        lastErr = err;
        if (err && (err.name === "NotAllowedError" || err.name === "PermissionDeniedError" || err.name === "NotReadableError")) {
          throw err;
        }
      }
    }
    throw lastErr || new Error("Camera unavailable");
  }

  function startHuntCamera() {
    huntCamRetryBtn.classList.add("hidden");
    openHuntCameraStream()
      .then((stream) => {
        huntStream = stream;
        hasCamera = true;
        huntCamRetryBtn.classList.add("hidden");
      })
      .catch((err) => {
        hasCamera = false;
        huntCamRetryBtn.classList.remove("hidden");
        showHuntToast(`📷 ${explainCameraErrorShort(err)}`);
      });
  }

  huntCamRetryBtn.addEventListener("click", startHuntCamera);
  window.addEventListener("pagehide", stopHuntCamera);

  function stopHuntCamera() {
    closeCatchChallenge();
    if (huntRaf) { cancelAnimationFrame(huntRaf); huntRaf = null; }
    if (huntStream) {
      huntStream.getTracks().forEach((tr) => tr.stop());
      huntStream = null;
    }
    huntVideo.srcObject = null;
    window.removeEventListener("deviceorientation", handleOrientation);
    hasCamera = false;
  }

  function showHunt() {
    stopActiveScene();
    stopNarration();
    viewHome.classList.add("hidden");
    viewZone.classList.add("hidden");
    mainView.classList.add("hidden");
    bgSnow.classList.add("hidden");
    viewHunt.classList.remove("hidden");
    subHeader.textContent = "Охота за подснежниками";
    setUrlParam({ mode: "hunt" });
    updateHud();
    updateHuntModeBtn();

    huntCompleteBanner.classList.toggle("hidden", state.caught.length < HUNT_TARGETS.length);
    huntToast.classList.add("hidden");

    resizeHuntCanvas();
    baseAlpha = null;
    enableGyro();
    startHuntCamera();

    if (!huntRaf) huntRaf = requestAnimationFrame(renderHunt);
  }

  function resizeHuntCanvas() {
    huntCanvas.width = window.innerWidth;
    huntCanvas.height = window.innerHeight;
  }
  window.addEventListener("resize", () => {
    if (!viewHunt.classList.contains("hidden")) resizeHuntCanvas();
  });

  function drawSnowdropSprite(ctx, x, y, scale, t, pulse, locked) {
    ctx.save();
    ctx.translate(x, y + (locked ? 0 : Math.sin(t * 0.004) * 8));
    ctx.scale(scale, scale);
    ctx.globalAlpha = locked ? 0.45 : 1.0;

    const g = ctx.createRadialGradient(0, 0, 6, 0, 0, 58 + pulse * 8);
    g.addColorStop(0, locked ? "rgba(180,195,215,0.4)" : "rgba(124, 224, 255, 0.85)");
    g.addColorStop(0.55, locked ? "rgba(150,170,195,0.12)" : "rgba(124, 224, 255, 0.25)");
    g.addColorStop(1, "rgba(124, 224, 255, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#5ee69c";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 34);
    ctx.quadraticCurveTo(10, -4, -6, -20);
    ctx.stroke();

    ctx.fillStyle = "#3dd68c";
    ctx.beginPath();
    ctx.ellipse(10, 20, 5, 18, 0.45, 0, Math.PI * 2);
    ctx.fill();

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

  function drawSheepSprite(ctx, x, y, scale, t, pulse, locked = false) {
    ctx.save();
    ctx.translate(x, y + (locked ? 0 : Math.sin(t * 0.004) * 7));
    ctx.scale(scale, scale);
    ctx.globalAlpha = locked ? 0.45 : 1.0;

    const g = ctx.createRadialGradient(0, 0, 8, 0, 0, 65 + pulse * 10);
    g.addColorStop(0, "rgba(255, 209, 102, 0.9)");
    g.addColorStop(0.55, "rgba(255, 130, 80, 0.3)");
    g.addColorStop(1, "rgba(255, 130, 80, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 70, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fff9f0";
    for (const [bx, by, r] of [[-14, 6, 16], [14, 6, 16], [0, -4, 18], [0, 14, 16]]) {
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#e63946";
    ctx.fillRect(-13, -10, 26, 8);
    ctx.fillStyle = "#f2d3b3";
    ctx.beginPath();
    ctx.ellipse(0, -18, 12, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(-10, -28, 7, 0.4, Math.PI * 1.2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(10, -28, 7, -0.2, Math.PI * 0.8);
    ctx.stroke();
    ctx.fillStyle = "#162033";
    ctx.beginPath();
    ctx.arc(-4.5, -19, 2.2, 0, Math.PI * 2);
    ctx.arc(4.5, -19, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function finalizeCatch(target, screenX, screenY) {
    if (!state.caught.includes(target.id)) {
      state.caught.push(target.id);
      saveState();
    }
    playChime([587.33, 739.99, 880, 1174.66]);
    for (let i = 0; i < 26; i++) {
      const ang = (Math.PI * 2 * i) / 26;
      const spd = 2.2 + Math.random() * 4.2;
      particles.push({
        x: screenX || huntCanvas.width / 2,
        y: screenY || huntCanvas.height / 2,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 1,
        gold: target.type === "sheep",
      });
    }
    showHuntToast(`<strong style="color:#ffd166;">${target.name}</strong><br>${target.line}`);
    if (state.caught.length >= HUNT_TARGETS.length) {
      huntCompleteBanner.classList.remove("hidden");
    }
  }

  function closeCatchChallenge() {
    if (challengeRaf) { cancelAnimationFrame(challengeRaf); challengeRaf = null; }
    if (challengeCleanup) { challengeCleanup(); challengeCleanup = null; }
    catchModal.classList.add("hidden");
  }
  catchCancelBtn.addEventListener("click", closeCatchChallenge);

  function openCatchChallenge(target, screenX, screenY) {
    closeCatchChallenge();
    catchBadge.textContent = `🌸 ${target.name}`;
    catchTitle.textContent = target.challengeTitle;
    catchDesc.textContent = target.challengeDesc;
    catchFill.style.width = "0%";
    catchModal.classList.remove("hidden");

    const c = catchCanvas;
    const ctx = c.getContext("2d");
    const w = c.width;
    const h = c.height;

    function win() {
      closeCatchChallenge();
      finalizeCatch(target, screenX, screenY);
    }

    if (target.mechanic === "frost") {
      // Rub off frost grid
      const cols = 12, rows = 8;
      const grid = new Uint8Array(cols * rows);
      let cleared = 0;
      let rubbing = false;
      const rub = (e) => {
        const rect = c.getBoundingClientRect();
        const gx = Math.floor(((e.clientX - rect.left) / rect.width) * cols);
        const gy = Math.floor(((e.clientY - rect.top) / rect.height) * rows);
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const x = gx + dx, y = gy + dy;
            if (x >= 0 && x < cols && y >= 0 && y < rows && !grid[y * cols + x]) {
              grid[y * cols + x] = 1;
              cleared++;
            }
          }
        }
        const pct = Math.min(1, cleared / (cols * rows * 0.62));
        catchFill.style.width = `${Math.round(pct * 100)}%`;
        if (pct >= 1) win();
      };
      const onD = (e) => { rubbing = true; rub(e); playSpark(500); };
      const onM = (e) => { if (rubbing) rub(e); };
      const onU = () => { rubbing = false; };
      c.addEventListener("pointerdown", onD);
      window.addEventListener("pointermove", onM);
      window.addEventListener("pointerup", onU);
      challengeCleanup = () => {
        c.removeEventListener("pointerdown", onD);
        window.removeEventListener("pointermove", onM);
        window.removeEventListener("pointerup", onU);
      };
      const loop = (t) => {
        ctx.clearRect(0, 0, w, h);
        drawSnowdropSprite(ctx, w / 2, h / 2, 1.35, t, 0.5, false);
        const cw = w / cols, ch = h / rows;
        for (let r = 0; r < rows; r++) {
          for (let col = 0; col < cols; col++) {
            if (!grid[r * cols + col]) {
              ctx.fillStyle = "rgba(210, 238, 255, 0.88)";
              ctx.fillRect(col * cw, r * ch, cw + 1, ch + 1);
            }
          }
        }
        challengeRaf = requestAnimationFrame(loop);
      };
      challengeRaf = requestAnimationFrame(loop);
    } else if (target.mechanic === "blizzard") {
      // Tap when ring is green (calm moment in blizzard)
      let hits = 0;
      const onD = (e) => {
        const calm = Math.sin(performance.now() * 0.0032) > 0.25;
        if (calm) {
          hits++;
          playSpark(460 + hits * 140);
          catchFill.style.width = `${hits * 50}%`;
          if (hits >= 2) win();
        } else {
          playSpark(180);
        }
      };
      c.addEventListener("pointerdown", onD);
      challengeCleanup = () => c.removeEventListener("pointerdown", onD);
      const loop = (t) => {
        ctx.clearRect(0, 0, w, h);
        const calm = Math.sin(t * 0.0032) > 0.25;
        const shake = calm ? 0 : Math.sin(t * 0.05) * 14;
        drawSnowdropSprite(ctx, w / 2 + shake, h / 2, 1.25, t, 0.5, false);
        ctx.strokeStyle = calm ? "#3dd68c" : "#ff6b6b";
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, 68, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = calm ? "#3dd68c" : "#ffd166";
        ctx.font = "bold 14px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(calm ? "ЗАТИШЬЕ — ЖМИ СЕЙЧАС!" : "Метель бушует... жди зелёный круг", w / 2, 26);
        challengeRaf = requestAnimationFrame(loop);
      };
      challengeRaf = requestAnimationFrame(loop);
    } else if (target.mechanic === "ice") {
      // Tap 3 orbiting sun drops
      const drops = [
        { ang: 0, hit: false },
        { ang: (Math.PI * 2) / 3, hit: false },
        { ang: (Math.PI * 4) / 3, hit: false },
      ];
      const onD = (e) => {
        const rect = c.getBoundingClientRect();
        const px = ((e.clientX - rect.left) / rect.width) * w;
        const py = ((e.clientY - rect.top) / rect.height) * h;
        const now = performance.now();
        for (const d of drops) {
          if (d.hit) continue;
          const a = d.ang + now * 0.0022;
          const dx = w / 2 + Math.cos(a) * 82;
          const dy = h / 2 + Math.sin(a) * 62;
          if ((px - dx) ** 2 + (py - dy) ** 2 <= 32 ** 2) {
            d.hit = true;
            playSpark(580);
            const done = drops.filter((x) => x.hit).length;
            catchFill.style.width = `${Math.round((done / 3) * 100)}%`;
            if (done >= 3) win();
            break;
          }
        }
      };
      c.addEventListener("pointerdown", onD);
      challengeCleanup = () => c.removeEventListener("pointerdown", onD);
      const loop = (t) => {
        ctx.clearRect(0, 0, w, h);
        drawSnowdropSprite(ctx, w / 2, h / 2, 1.25, t, 0.5, false);
        const rem = drops.filter((d) => !d.hit).length;
        ctx.fillStyle = `rgba(140, 220, 255, ${rem * 0.2})`;
        ctx.strokeStyle = "#7ce0ff";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, 54, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        for (const d of drops) {
          if (d.hit) continue;
          const a = d.ang + t * 0.0022;
          const dx = w / 2 + Math.cos(a) * 82;
          const dy = h / 2 + Math.sin(a) * 62;
          ctx.fillStyle = "#ffd166";
          ctx.beginPath();
          ctx.arc(dx, dy, 18, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#1c1203";
          ctx.font = "bold 16px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("☀️", dx, dy + 1);
        }
        challengeRaf = requestAnimationFrame(loop);
      };
      challengeRaf = requestAnimationFrame(loop);
    } else if (target.mechanic === "bloom") {
      // Press and hold 1.5s to bloom
      let holding = false;
      let holdProg = 0;
      const onD = () => { holding = true; playSpark(420); };
      const onU = () => { holding = false; };
      c.addEventListener("pointerdown", onD);
      window.addEventListener("pointerup", onU);
      challengeCleanup = () => {
        c.removeEventListener("pointerdown", onD);
        window.removeEventListener("pointerup", onU);
      };
      let lastT = performance.now();
      const loop = (t) => {
        const dt = Math.min(0.05, (t - lastT) / 1000);
        lastT = t;
        holdProg = holding ? Math.min(1, holdProg + dt / 1.45) : Math.max(0, holdProg - dt * 0.8);
        catchFill.style.width = `${Math.round(holdProg * 100)}%`;
        if (holdProg >= 1) { win(); return; }

        ctx.clearRect(0, 0, w, h);
        drawSnowdropSprite(ctx, w / 2, h / 2, 0.7 + holdProg * 0.8, t, holdProg, false);
        ctx.strokeStyle = "rgba(255,255,255,0.18)";
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, 74, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = "#ffd166";
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, 74, -Math.PI / 2, -Math.PI / 2 + holdProg * Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = "#ffd166";
        ctx.font = "bold 13px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(holding ? "Согреваем бутон..." : "Зажмите и удерживайте палец в центре", w / 2, 24);
        challengeRaf = requestAnimationFrame(loop);
      };
      challengeRaf = requestAnimationFrame(loop);
    } else {
      // Sheep hop: tap twice as she hops around
      let hits = 0;
      let sx = w * 0.5, sy = h * 0.5;
      let nextHop = 0;
      const onD = (e) => {
        const rect = c.getBoundingClientRect();
        const px = ((e.clientX - rect.left) / rect.width) * w;
        const py = ((e.clientY - rect.top) / rect.height) * h;
        if ((px - sx) ** 2 + (py - sy) ** 2 <= 62 ** 2) {
          hits++;
          playSpark(540 + hits * 140);
          catchFill.style.width = `${hits * 50}%`;
          nextHop = 0; // hop immediately!
          if (hits >= 2) win();
        }
      };
      c.addEventListener("pointerdown", onD);
      challengeCleanup = () => c.removeEventListener("pointerdown", onD);
      const loop = (t) => {
        if (t > nextHop) {
          sx = 70 + Math.random() * (w - 140);
          sy = 70 + Math.random() * (h - 140);
          nextHop = t + 1150;
        }
        ctx.clearRect(0, 0, w, h);
        drawSheepSprite(ctx, sx, sy, 1.05, t, 0.5, false);
        ctx.fillStyle = "#ffd166";
        ctx.font = "bold 13px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`Поймано: ${hits}/2 · Нажмите на овечку!`, w / 2, 24);
        challengeRaf = requestAnimationFrame(loop);
      };
      challengeRaf = requestAnimationFrame(loop);
    }
  }

  function checkHuntTap(cx, cy) {
    for (const item of projectedTargets) {
      const dx = cx - item.x;
      const dy = cy - item.y;
      if (dx * dx + dy * dy <= item.hitR * item.hitR) {
        if (!item.unlocked) {
          playSpark(200);
          showHuntToast(`🔒 <strong>${item.target.name}</strong> спит под снегом!<br>Пройдите <strong>Главу ${item.target.unlockZone}</strong> или нажмите «🔓 Все сразу» внизу.`);
          return;
        }
        openCatchChallenge(item.target, item.x, item.y);
        return;
      }
    }
  }

  function renderHunt(t) {
    const diff = normDeg(targetYaw - viewYaw);
    viewYaw = normDeg(viewYaw + diff * 0.22);
    viewPitch += (targetPitch - viewPitch) * 0.22;

    const w = huntCanvas.width;
    const h = huntCanvas.height;
    huntCtx.clearRect(0, 0, w, h);

    if (!hasCamera) {
      const bgGrad = huntCtx.createLinearGradient(0, 0, 0, h);
      bgGrad.addColorStop(0, "#07152b");
      bgGrad.addColorStop(0.65, "#112b4a");
      bgGrad.addColorStop(1, "#193a5e");
      huntCtx.fillStyle = bgGrad;
      huntCtx.fillRect(0, 0, w, h);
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

    huntCtx.fillStyle = "rgba(235, 248, 255, 0.55)";
    for (const f of snowFlakes) {
      f.y += f.v;
      if (f.y > 1.02) f.y = -0.02;
      huntCtx.beginPath();
      huntCtx.arc(f.x * w, f.y * h, f.r, 0, Math.PI * 2);
      huntCtx.fill();
    }

    const fov = 66;
    const pulse = (Math.sin(t * 0.006) + 1) * 0.5;
    projectedTargets = [];
    let nearestAz = null;
    let nearestAbs = 999;

    for (const target of HUNT_TARGETS) {
      if (state.caught.includes(target.id)) continue;
      const unlocked = isTargetUnlocked(target);
      const relAz = normDeg(target.azOffset - viewYaw);
      const relEl = target.elOffset - viewPitch;
      if (unlocked && Math.abs(relAz) < nearestAbs) {
        nearestAbs = Math.abs(relAz);
        nearestAz = relAz;
      }

      if (Math.abs(relAz) <= fov * 0.68) {
        const px = w * 0.5 + (relAz / (fov * 0.5)) * (w * 0.48);
        const py = h * 0.48 - (relEl / 45) * (h * 0.36);
        const scale = Math.min(1.25, Math.max(0.85, w / 360));
        if (target.type === "sheep") drawSheepSprite(huntCtx, px, py, scale, t, pulse, !unlocked);
        else drawSnowdropSprite(huntCtx, px, py, scale, t, pulse, !unlocked);

        huntCtx.font = "bold 12px sans-serif";
        huntCtx.textAlign = "center";
        huntCtx.fillStyle = "rgba(6, 15, 31, 0.82)";
        huntCtx.fillRect(px - 76, py + 44 * scale, 152, 22);
        huntCtx.fillStyle = unlocked ? "#ffd166" : "#a9bdd6";
        huntCtx.fillText(unlocked ? `Нажми: ${target.name}` : `🔒 Глава ${target.unlockZone}`, px, py + 59 * scale);

        projectedTargets.push({ target, unlocked, x: px, y: py, hitR: 64 * scale });
      }
    }

    if (state.caught.length >= HUNT_TARGETS.length) {
      huntHint.textContent = "🎉 Все 5 находок собраны! Зайдите в Главу 4 или AR-фотозону.";
    } else if (nearestAz !== null) {
      if (Math.abs(nearestAz) <= 18) huntHint.textContent = "✨ Нажмите на светящийся объект, чтобы пройти испытание!";
      else if (nearestAz < 0) huntHint.textContent = "⬅️ Повернитесь левее — там ждёт подснежник!";
      else huntHint.textContent = "➡️ Повернитесь правее — там ждёт подснежник!";
    } else {
      huntHint.textContent = "🔒 Откройте следующую Главу или нажмите «🔓 Все сразу» внизу.";
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx; p.y += p.vy; p.life -= 0.025;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      huntCtx.fillStyle = p.gold ? `rgba(255,209,102,${p.life})` : `rgba(124,224,255,${p.life})`;
      huntCtx.beginPath();
      huntCtx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      huntCtx.fill();
    }

    // Mini-radar
    radarCtx.clearRect(0, 0, 86, 86);
    radarCtx.strokeStyle = "rgba(255, 209, 102, 0.35)";
    radarCtx.lineWidth = 1;
    radarCtx.beginPath();
    radarCtx.arc(43, 43, 30, 0, Math.PI * 2);
    radarCtx.stroke();
    radarCtx.beginPath();
    radarCtx.arc(43, 43, 15, 0, Math.PI * 2);
    radarCtx.stroke();

    radarCtx.fillStyle = "rgba(124, 224, 255, 0.16)";
    radarCtx.beginPath();
    radarCtx.moveTo(43, 43);
    radarCtx.arc(43, 43, 39, -Math.PI / 2 - 0.52, -Math.PI / 2 + 0.52);
    radarCtx.closePath();
    radarCtx.fill();

    for (const target of HUNT_TARGETS) {
      if (state.caught.includes(target.id)) continue;
      const unlocked = isTargetUnlocked(target);
      const relRad = (normDeg(target.azOffset - viewYaw) * Math.PI) / 180 - Math.PI / 2;
      const dx = 43 + Math.cos(relRad) * 28;
      const dy = 43 + Math.sin(relRad) * 28;
      radarCtx.fillStyle = !unlocked ? "rgba(160,180,205,0.45)" : target.type === "sheep" ? "#ffd166" : "#7ce0ff";
      radarCtx.beginPath();
      radarCtx.arc(dx, dy, unlocked ? 4.5 : 3, 0, Math.PI * 2);
      radarCtx.fill();
    }
    radarCtx.fillStyle = "#fff";
    radarCtx.beginPath();
    radarCtx.arc(43, 43, 3, 0, Math.PI * 2);
    radarCtx.fill();

    huntRaf = requestAnimationFrame(renderHunt);
  }

  // ---------- Wire Buttons ----------
  document.getElementById("goHuntBtn").addEventListener("click", showHunt);
  document.getElementById("goZonesBtn").addEventListener("click", () => showZone(1));
  document.getElementById("resetBtn").addEventListener("click", () => {
    state = { caught: [], zonesDone: [], prediction: null, storyMode: true };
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
  document.getElementById("huntToZone4Btn").addEventListener("click", () => showZone(4));

  // ---------- Initial Route ----------
  const params = new URLSearchParams(window.location.search);
  const mode = params.get("mode");
  const zone = params.get("zone");
  if (mode === "hunt") showHunt();
  else if (zone && ["1", "2", "3", "4"].includes(zone)) showZone(Number(zone));
  else showHome();
})();
