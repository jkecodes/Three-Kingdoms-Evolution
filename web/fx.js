/* 音效 (WebAudio 即時合成,不需音檔) + 出牌動畫。由 index.html 的 addLogs 呼叫 SGS_FX.onLine。 */
(function () {
  const touchOnly = /iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent) || (/Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  let ctx = null, muted = false, vol = 0.5, lowPower = touchOnly;
  let tts = false, fs = 1;
  try {
    muted = localStorage.getItem("sgs_snd") === "off";
    const v = parseFloat(localStorage.getItem("sgs_vol")); if (v >= 0 && v <= 1) vol = v;
    tts = localStorage.getItem("sgs_tts") === "on";
    const f = parseFloat(localStorage.getItem("sgs_fs")); if (f >= 0.8 && f <= 1.5) fs = f;
    const lp = localStorage.getItem("sgs_lowpower");
    if (lp === "on") lowPower = true;
    else if (lp === "off") lowPower = false;
  } catch (e) { }
  const store = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };
  document.documentElement.style.setProperty("--fs", fs);
  document.documentElement.classList.toggle("lowpower", lowPower);
  let _bus = null, _rev = null, NB = null;   // 共用的 3 秒白噪音 + Master Bus + 合成殘響
  function ac() {
    if (muted) return null;
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); _bus = _rev = NB = null; } catch (e) { return null; } }
    if (ctx.state === "suspended") ctx.resume().catch(() => { });
    return ctx;
  }
  function bus(c) {
    if (_bus && _bus._c === c) return _bus.n;
    let head = c.destination;
    try {
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -14; comp.knee.value = 16; comp.ratio.value = 6;
      comp.attack.value = 0.003; comp.release.value = 0.14;
      const sh = c.createBiquadFilter();
      sh.type = "highshelf"; sh.frequency.value = 6800; sh.gain.value = -2.5;
      comp.connect(sh).connect(c.destination);
      head = comp;
    } catch (e) { head = c.destination; }
    _bus = { _c: c, n: head };
    return head;
  }
  function revBus(c) {
    if (_rev && _rev._c === c) return _rev.n;
    let send = null;
    try {
      if (!c.createConvolver) return null;
      const len = Math.floor(c.sampleRate * 0.55), ir = c.createBuffer(2, len, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        for (let i = 0; i < len; i++) {
          const x = i / len;
          d[i] = (Math.random() * 2 - 1) * Math.pow(1 - x, 2.8) * (1 - Math.exp(-i / 180));
        }
      }
      const cv = c.createConvolver(); cv.buffer = ir;
      const g = c.createGain(); g.gain.value = 0.18;
      cv.connect(g).connect(bus(c));
      send = cv;
    } catch (e) { send = null; }
    _rev = { _c: c, n: send };
    return send;
  }
  function route(c, node, opt, t) {
    const out = bus(c);
    let head = node;
    if (opt && opt.pan && c.createStereoPanner) {
      const p = c.createStereoPanner();
      p.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, opt.pan)), t);
      head.connect(p); head = p;
    }
    head.connect(out);
    if (opt && opt.rev > 0) {
      const rv = revBus(c);
      if (rv) { const rg = c.createGain(); rg.gain.setValueAtTime(Math.min(1, opt.rev), t); head.connect(rg).connect(rv); }
    }
  }
  function noiseBuf(c) {
    if (NB && NB.sampleRate === c.sampleRate) return NB;
    const n = Math.floor(c.sampleRate * 3); NB = c.createBuffer(1, n, c.sampleRate); const d = NB.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return NB;
  }
  function tone(f0, dur, type, v, f1, delay, opt) {
    const c = ac(); if (!c) return;
    dur = Math.max(0.02, dur || 0.1);
    const t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain();
    const tp = type || "sine", fStart = Math.max(20, f0 || 220), pk = Math.max(0.0002, (v || 0.3) * vol);
    const atk = Math.min((opt && opt.atk) || 0.006, dur * 0.4);
    o.type = tp; o.frequency.setValueAtTime(fStart, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(pk, t + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let head = o;
    if (tp === "sawtooth" || tp === "square" || (opt && opt.lpf)) {
      const fl = c.createBiquadFilter(); fl.type = "lowpass";
      const cut = (opt && opt.lpf) || Math.min(Math.max(fStart, f1 || fStart) * 4.5, 4200);
      fl.frequency.setValueAtTime(Math.max(60, cut), t);
      if (opt && opt.lpf1) fl.frequency.exponentialRampToValueAtTime(Math.max(60, opt.lpf1), t + dur);
      fl.Q.value = (opt && opt.q) || 0.9;
      head.connect(fl); head = fl;
    }
    head.connect(g);
    route(c, g, opt, t);
    o.start(t); o.stop(t + dur + 0.025);
  }
  function noise(dur, v, f0, f1, delay, q, opt) {
    const c = ac(); if (!c) return;
    dur = Math.max(0.015, Math.min(dur || 0.1, 2.8));
    const t = c.currentTime + (delay || 0), s = c.createBufferSource();
    s.buffer = noiseBuf(c);
    const fl = c.createBiquadFilter();
    fl.type = (opt && opt.type) || "bandpass";
    fl.Q.value = q || 1.2;
    fl.frequency.setValueAtTime(Math.max(30, f0 || 1000), t);
    if (f1) fl.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = c.createGain(), pk = Math.max(0.0002, (v || 0.3) * vol);
    const atk = Math.min((opt && opt.atk) || 0.005, dur * 0.42);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(pk, t + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl).connect(g);
    route(c, g, opt, t);
    s.start(t, Math.random() * Math.max(0.05, 2.9 - dur), dur);
  }
  function whoosh(dur, v, f0, f1, delay, q, opt) {
    const d = Math.max(0.04, dur || 0.2), lv = v || 0.35, o = Object.assign({ atk: Math.min(d * 0.36, 0.06), rev: 0.25 }, opt || {});
    noise(d, lv, f0 || 450, f1 || 2600, delay || 0, q || 1.4, o);
    tone(Math.max(90, (f0 || 450) * 0.26), d * 0.78, "sine", lv * 0.26, Math.max(55, (f1 || 2600) * 0.16), delay || 0, { atk: Math.min(d * 0.32, 0.045) });
  }
  function chime(freqs, dur, v, step, rev) {
    const d = dur || 0.3, lv = v || 0.2, st = step == null ? 0.08 : step, rv = rev == null ? 0.42 : rev;
    (freqs || []).forEach((f, i) => {
      if (!f) return;
      const dl = i * st, pan = freqs.length > 1 ? (i % 2 ? 0.14 : -0.14) : 0;
      tone(f, d, "sine", lv, 0, dl, { atk: 0.005, rev: rv, pan });
      tone(f * 2, d * 0.52, "triangle", lv * 0.22, 0, dl, { atk: 0.004, rev: rv * 0.6, lpf: Math.min(f * 5, 5200), pan });
      if (f < 1400) tone(f * 3, d * 0.24, "sine", lv * 0.08, 0, dl, { atk: 0.003, rev: rv * 0.5 });
    });
  }
  function strike(f0, f1, dur, v, delay, rev) {
    const d = dur || 0.18, lv = v || 0.4, dl = delay || 0, rv = rev == null ? 0.28 : rev;
    tone(f0 || 160, d, "sine", lv, f1 || 46, dl, { atk: 0.002, rev: rv });
    tone((f0 || 160) * 1.65, d * 0.55, "triangle", lv * 0.42, (f1 || 46) * 1.15, dl, { atk: 0.002, lpf: Math.min((f0 || 160) * 6, 3200), rev: rv * 0.6 });
    noise(Math.min(0.08, d * 0.45), lv * 0.45, Math.min((f0 || 160) * 6, 3400), Math.max(180, (f0 || 160) * 2), dl, 1.1, { atk: 0.002, rev: rv * 0.7 });
  }
  /* ----- 音檔 (audio/manifest.json): 有檔案的音效 / 背景音樂用檔案,沒有的音效維持程式合成 ----- */
  const AB = "/assets/sgs_sim/web/audio/";
  let MAN = null, manP = null; const BUF = {}, BP = {};
  const loadMan = () => manP || (manP = fetch(AB + "manifest.json?t=" + Date.now()).then(r => r.ok ? r.json() : null).catch(() => null).then(m => { MAN = m && typeof m === "object" ? m : { sfx: {}, bgm: {} }; return MAN; }));
  const fileUrl = f => AB + f + "?v=" + ((MAN && MAN.v) || 1);
  function loadBuf(f) {
    if (BP[f]) return BP[f];
    const c = ac(); if (!c) return Promise.resolve(null);
    return BP[f] = fetch(fileUrl(f)).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(ab => new Promise((ok, no) => c.decodeAudioData(ab, ok, no))).then(b => (BUF[f] = b)).catch(() => null);
  }
  function playFile(k) {   // 有音檔而且已經解碼好就播 (回傳 true);還沒準備好先回 false,這次用合成音頂著
    const list = MAN && MAN.sfx && MAN.sfx[k]; if (!list || !list.length) return false;
    const f = list[Math.floor(Math.random() * list.length)], b = BUF[f];
    if (!b) { loadBuf(f); return false; }
    const c = ac(); if (!c) return false;
    const s = c.createBufferSource(), g = c.createGain();
    s.buffer = b; g.gain.value = Math.min(1.0, vol * (((MAN.gain || {})[f]) || 1));
    s.connect(g).connect(bus(c)); s.start();
    return true;
  }
  const preloadSfx = () => loadMan().then(m => { Object.values(m.sfx || {}).forEach(l => (l || []).forEach(f => loadBuf(f))); });

  let bgmOn = true, bgmVol = 0.35, bgmWant = "", bgmCur = null, bgmGesture = false;
  try { bgmOn = localStorage.getItem("sgs_bgm") !== "off"; const v = parseFloat(localStorage.getItem("sgs_bgmvol")); if (v >= 0 && v <= 1) bgmVol = v; } catch (e) { }
  const fade = (el, to, ms, done) => {   // 音量漸變 (淡入 / 淡出)
    if (el._ft) clearInterval(el._ft);
    const from = el.volume, steps = Math.max(1, Math.round(ms / 50)); let i = 0;
    el._ft = setInterval(() => { i++; el.volume = Math.max(0, Math.min(1, from + (to - from) * i / steps)); if (i >= steps) { clearInterval(el._ft); el._ft = null; if (done) done(); } }, 50);
  };
  function bgmApply() {   // 依「想要的狀態」把正在播的音樂換過去 (沒有 / 關掉 / 還沒互動過就先不播)
    if (!bgmGesture) return;
    const want = bgmOn && !document.hidden ? bgmWant : "";
    loadMan().then(m => {
      const list = want && m.bgm && m.bgm[want];
      if (!list || !list.length) {
        if (bgmCur) {
          const o = bgmCur; bgmCur = null;
          fade(o.el, 0, 800, () => {
            o.el.pause();
            if (!bgmOn) try { o.el.removeAttribute("src"); o.el.load(); } catch (e) { }
          });
        }
        return;
      }
      if (bgmCur && list.includes(bgmCur.f) && bgmCur.state === want) { fade(bgmCur.el, bgmVol, 300); return; }   // 同一類別已經在播: 只調音量
      if (bgmCur) {
        const o = bgmCur; bgmCur = null;
        fade(o.el, 0, 800, () => {
          o.el.pause();
          if (!bgmOn) try { o.el.removeAttribute("src"); o.el.load(); } catch (e) { }
        });
      }
      const f = list[Math.floor(Math.random() * list.length)];
      const el = new Audio(fileUrl(f)); el.loop = true; el.volume = 0; el.preload = "auto";
      bgmCur = { el, f, state: want };
      el.play().then(() => fade(el, bgmVol, 1500)).catch(() => { if (bgmCur && bgmCur.el === el) bgmCur = null; });
    });
  }
  document.addEventListener("visibilitychange", () => {
    try { bgmApply(); } catch (e) { }
    if (document.hidden && ctx && ctx.state === "running") ctx.suspend().catch(() => { });
  });   // 切到背景就停音樂與 AudioContext (省電),回來再接著放

  const SFX = {
    card() { whoosh(0.055, 0.36, 1900, 1100, 0, 1.5, { rev: 0.12 }); tone(310, 0.065, "triangle", 0.14, 175, 0, { atk: 0.003 }); },
    slash() { whoosh(0.22, 0.52, 480, 3600, 0, 1.6, { rev: 0.32 }); tone(980, 0.14, "triangle", 0.18, 1760, 0.02, { rev: 0.35, pan: 0.15 }); tone(1620, 0.11, "sine", 0.12, 2400, 0.035, { rev: 0.35 }); tone(175, 0.13, "sine", 0.26, 75, 0.04, { atk: 0.003 }); },
    dodge() { whoosh(0.15, 0.32, 850, 2900, 0, 1.8, { rev: 0.22 }); tone(440, 0.12, "sine", 0.14, 880, 0.01, { rev: 0.2 }); },
    hit() { strike(155, 44, 0.19, 0.5, 0, 0.28); noise(0.09, 0.38, 620, 160, 0, 0.9, { type: "lowpass", rev: 0.2 }); },
    fire() { whoosh(0.42, 0.45, 320, 1800, 0, 0.85, { rev: 0.38 }); tone(135, 0.32, "sawtooth", 0.14, 62, 0.02, { lpf: 520, lpf1: 180, rev: 0.3 });[0.06, 0.15, 0.24].forEach((d, i) => noise(0.04, 0.2, 2800 + i * 700, 1400, d, 2.2, { rev: 0.25, pan: (i - 1) * 0.2 })); },
    thunder() { strike(125, 38, 0.34, 0.46, 0, 0.5); noise(0.08, 0.55, 4200, 1200, 0, 0.9, { rev: 0.45 }); noise(0.46, 0.36, 950, 140, 0.05, 0.7, { type: "lowpass", rev: 0.55 }); tone(84, 0.44, "sawtooth", 0.16, 38, 0.02, { lpf: 340, lpf1: 110, rev: 0.45 }); },
    heal() { chime([523.25, 659.25, 783.99, 1046.5], 0.34, 0.2, 0.075, 0.48); },
    equip() { strike(420, 220, 0.08, 0.24, 0, 0.2); chime([880, 1318.5], 0.18, 0.18, 0.055, 0.3); },
    trick() { chime([587.3, 880], 0.26, 0.16, 0.065, 0.42); whoosh(0.24, 0.22, 700, 2600, 0, 1.6, { rev: 0.3 }); },
    duel() { strike(130, 55, 0.18, 0.42, 0, 0.3); tone(940, 0.18, "triangle", 0.22, 780, 0.01, { rev: 0.45, pan: -0.25 }); tone(1420, 0.2, "sine", 0.16, 1260, 0.015, { rev: 0.45, pan: -0.25 }); tone(1120, 0.2, "triangle", 0.22, 920, 0.14, { rev: 0.48, pan: 0.25 }); tone(1680, 0.22, "sine", 0.15, 1480, 0.145, { rev: 0.48, pan: 0.25 }); whoosh(0.12, 0.32, 1600, 4200, 0.11, 1.8, { rev: 0.3 }); },
    ping() { chime([987.77, 1318.51], 0.24, 0.2, 0.085, 0.38); },   // 輪到你操作
    turn() { chime([659.25, 880], 0.26, 0.18, 0.09, 0.38); },
    death() { strike(105, 40, 0.45, 0.45, 0, 0.6); tone(293.66, 0.72, "triangle", 0.22, 110, 0.02, { lpf: 900, rev: 0.6 }); tone(196, 0.78, "sine", 0.24, 73.4, 0.06, { rev: 0.6 }); },
    judgeR() { [0, 0.055, 0.11].forEach(d => noise(0.026, 0.24, 2800, 1800, d, 1.5)); chime([987.77, 1318.51], 0.28, 0.2, 0.06, 0.42); },   // 判定翻牌: 嘰嘰嘰 + 叮 (紅色: 亮)
    judgeB() { [0, 0.055, 0.11].forEach(d => noise(0.026, 0.24, 2800, 1800, d, 1.5)); tone(246.94, 0.28, "triangle", 0.24, 220, 0.18, { lpf: 950, rev: 0.35 }); tone(185, 0.34, "sine", 0.22, 155, 0.24, { rev: 0.35 }); },   // 黑色: 低沉
    draw() { whoosh(0.085, 0.32, 1200, 3100, 0, 1.4, { rev: 0.12 }); tone(540, 0.07, "triangle", 0.13, 780, 0, { atk: 0.004 }); },   // 抽牌: 唰地滑進手裡
    discard() { whoosh(0.1, 0.38, 2200, 520, 0, 1.1, { rev: 0.15 }); strike(240, 110, 0.1, 0.24, 0, 0.15); },   // 棄牌: 啪地丟掉
    flip() { whoosh(0.09, 0.34, 1700, 700, 0, 1.3, { rev: 0.2 }); tone(480, 0.08, "triangle", 0.17, 250, 0); tone(310, 0.11, "sine", 0.16, 520, 0.08, { rev: 0.2 }); },   // 武將牌翻面
    disguise() { whoosh(0.28, 0.26, 650, 3000, 0, 1.3, { rev: 0.4 }); chime([392, 523.25, 783.99], 0.2, 0.15, 0.065, 0.45); },   // 偽裝: 變身
    rankup() { chime([523.25, 659.25, 783.99, 1046.5, 1318.51], 0.34, 0.22, 0.095, 0.55); whoosh(0.32, 0.14, 3800, 7600, 0.45, 2.2, { rev: 0.45 }); },   // 升段: 上行琶音 + 閃光
    rankdown() { [523.25, 440, 349.23, 261.63].forEach((f, i) => tone(f, 0.34, "triangle", 0.18, f * 0.97, i * 0.15, { lpf: 1200, rev: 0.4 })); tone(110, 0.65, "sine", 0.24, 58, 0.48, { rev: 0.45 }); },   // 降段: 下行低沉
    pickOpen() { chime([392, 523.25, 659.25], 0.32, 0.16, 0.09, 0.48); },   // 出現選武將: 三個輕柔上行音 + 一點閃光
    pickChoose() { strike(196, 128, 0.14, 0.32, 0, 0.25); chime([523.25, 783.99], 0.26, 0.18, 0.065, 0.38); },   // 選定武將: 蓋印 + 清脆確認
    gameStart() { strike(105, 48, 0.42, 0.48, 0, 0.45); strike(105, 48, 0.42, 0.44, 0.3, 0.45); chime([392, 523.25, 659.25, 783.99], 0.52, 0.16, 0.065, 0.55); },   // 開局: 兩聲戰鼓 + 和弦
    arena() { strike(116, 65, 0.36, 0.38, 0, 0.4); chime([329.63, 440, 554.37, 880], 0.4, 0.17, 0.11, 0.48); },   // 進入段位大廳: 低鼓 + 三個上行號角音
    win() { chime([523.25, 659.25, 783.99, 1046.5], 0.4, 0.22, 0.12, 0.55); },
  };
  function sfx(k) { if (muted) return; if (playFile(k)) return; if (SFX[k]) SFX[k](); }

  /* ----- 動畫 ----- */
  function layer() {   // 特效層: 和牌桌 / 箭頭一樣跟著「拖曳牌桌」的位移一起動 (飛牌、爆點都放在這一層)
    const w = document.getElementById("tablewrap"); if (!w) return null;
    let L = document.getElementById("fxlayer");
    if (!L) { L = document.createElement("div"); L.id = "fxlayer"; w.append(L); }
    return L;
  }
  function center() { const w = layer(); return w ? [w.clientWidth / 2, w.clientHeight / 2] : null; }
  function cardOf(str) {   // 從「使用 / 打出 / 裝備 … 牌名」找出牌圖
    if (typeof S === "undefined" || !S.cat || !S.catRe) return null;
    S.catRe.lastIndex = 0; let m;
    while ((m = S.catRe.exec(str))) {
      const c = m[3] ? catCard(m[1], m[2], m[3]) : m[4] ? catCard("", "", m[4]) : m[5] ? catCard("", "", m[5]) : null;
      if (c && c.img) return c;
    }
    return null;
  }
  function fly(A, B, c) {
    if (typeof S !== "undefined" && S.snap && S.snap.over) return;
    const w = layer(); if (!w || !A || !B || !c) return;
    const e = document.createElement("div"); e.className = "fxcard";
    const im = document.createElement("img"); im.src = c.img; e.append(im); w.append(e);
    const T = p => `translate(${p[0]}px,${p[1]}px) translate(-50%,-50%)`;
    const an = e.animate([
      { transform: T(A) + " scale(.5)", opacity: 0 },
      { transform: T(A) + " scale(.9)", opacity: 1, offset: .15 },
      { transform: T(B) + " scale(1)", opacity: 1, offset: .75 },
      { transform: T(B) + " scale(1.15)", opacity: 0 },
    ], { duration: 950, easing: "ease-out" });
    an.onfinish = () => e.remove();
  }
  function burst(P, cls, txt) {
    if (typeof S !== "undefined" && S.snap && S.snap.over) return;
    const w = layer(); if (!w || !P) return;
    const e = document.createElement("div"); e.className = "fxburst " + cls; e.style.left = P[0] + "px"; e.style.top = P[1] + "px"; if (txt) e.textContent = txt;
    w.append(e); setTimeout(() => e.remove(), 900);
  }
  const pos = i => {   // 玩家框中心 (用特效層自己的框當原點: 牌桌正在平移 / 還在動畫時也不會差一截)
    const el = document.querySelector(`#table .pl[data-idx="${i}"]`), L = layer();
    if (!el || !L) return null;
    const a = el.getBoundingClientRect(), b = L.getBoundingClientRect();
    const z = parseFloat(getComputedStyle(document.documentElement).zoom) || 1; return [(a.left - b.left + a.width / 2) / z, (a.top - b.top + a.height / 2) / z];
  };

  let budget = { snd: 0, fly: 0 }, lastFly = { key: "", t: 0 };
  let hintD = null;   // 引擎先送一行隱藏的「出牌者|目標|種類」,緊接著的 [Chain] 使用 行就知道牌要飛向誰
  let skipD = null;   // 已經照提示飛過了: 之後同一張牌的「對 P#」/「放入」行不要再飛第二次
  let textHeal = null;   // 文字行先播了回血特效 (曹洪: 先寫連鎖文字,再回血): 緊接著的隱藏回血行跳過
  let healSeen = null;   // 引擎的隱藏回血行已經播過特效: 緊接著的「回 N 點體力」文字行不要再播一次
  function hint(s0, quiet) {
    const jm = s0.match(/^JUDGE\|(-?\d+)\|(\S*)/);
    if (jm) { if (!quiet && budget.snd++ < 6) sfx(jm[2] === "紅" ? "judgeR" : "judgeB"); return; }
    const dm = s0.match(/^\x01DRAW\|(\d+)\|(\d+)/);
    if (dm) { if (!quiet && budget.snd++ < 6) sfx("draw"); return; }
    const hm = s0.match(/^HEAL\|(\d+)\|?(\d*)/);
    if (hm) { if (!quiet) { if (textHeal && textHeal.i === +hm[1] && Date.now() - textHeal.t < 1500) { textHeal = null; return; } healSeen = +hm[1]; if (!(window.SGS_ANIM && SGS_ANIM.event(+hm[1], "heal", +hm[2] || 1))) { burst(pos(+hm[1]), "heal", "+"); if (budget.snd++ < 6) sfx("heal"); } } return; }
    const m = s0.match(/^\x01FX\|(\d+)\|(-?\d+)\|(\w*)/);
    hintD = !quiet && m ? { who: +m[1], tgt: +m[2], kind: m[3] } : null;
  }
  function speak(s) {   // 朗讀: 去掉連鎖符號與身分括號,太多排隊時丟掉舊的
    if (!tts || !window.speechSynthesis) return;
    const txt = s.replace(/\[Chain \d+\]/g, "").replace(/\([^)]*\)/g, "").replace(/[↳\-=*|]+/g, " ").replace(/\s+/g, " ").trim();
    if (!txt) return;
    try {
      const ss = window.speechSynthesis;
      if (ss.pending) ss.cancel();
      const u = new SpeechSynthesisUtterance(txt); u.lang = (window.SGS_I18N && SGS_I18N.lang === "en") ? "en-US" : (window.SGS_I18N && SGS_I18N.lang === "ja") ? "ja-JP" : "zh-TW"; u.rate = 1.15;
      ss.speak(u);
    } catch (e) { }
  }
  function onLine(s0, quiet) {
    if (!quiet && s0.charCodeAt(0) !== 1) speak(s0);
    const hd = hintD, sk = skipD; hintD = null; if (skipD && --skipD.ttl < 0) skipD = null;   // 重複行可能隔幾行才出現 (例如中間夾著響應紀錄),所以多留幾行
    if (quiet) return;
    const chain = /^\s*\[Chain \d+\]/.test(s0);
    const s = s0.replace(/\[Chain \d+\]\s*/, "").trim();
    const cm = chain && s.match(/^(P(\d+)\([^)]*\)) (?:對 P\d+\([^)]*\) )?(?:使用|打出) (\S+)$/);   // 有目標的連鎖行是「P0 對 P1 使用 黑漁」,下一行才寫全名「使用 坐收漁利」: 兩行都要認得,不然同一張牌會飛兩次、響兩次
    if (cm && hd && hd.who === +cm[2]) {
      if (hd.kind === "eq") return handle(s, hd);   // 裝備牌: 等「裝備」那一行在自己身上播
      skipD = { who: cm[1], card: cm[3].replace(/^(紅|黑)/, ""), ttl: 4 };
      return handle(s, hd);
    }
    if (sk && s.startsWith(sk.who) && s.includes(sk.card) && /(?:使用|打出|放入)/.test(s)) { skipD = null; return; }   // 同一張牌的第二行: 動畫與音效都已播過,不重播
    handle(s);
  }
  function handle(s, hd, noFly) {
    const playSfx = k => { if (budget.snd++ < 5) sfx(k); };
    const doFly = (a, b, c) => {
      if (noFly || !c) return;
      const key = (a && a.join()) + "|" + c.name, now = Date.now();   // 同一個人的同一張牌 1.5 秒內只飛一次 (同一次出牌的兩行紀錄不重播)
      if (lastFly.key === key && now - lastFly.t < 1500) return;
      if (budget.fly++ < 4) { lastFly = { key, t: now }; fly(a, b, c); }
    };
    let m;
    if (/^---/.test(s)) return playSfx("turn");
    if (/^===.*勝利/.test(s)) return (window.SGS_ANIM && SGS_ANIM.anyIn()) ? undefined : playSfx("win");   // 牌桌上有人用動畫特效: 勝負音效交給動畫
    if (/\*\*\*.*陣亡/.test(s)) {
      m = s.match(/P(\d+)/); if (m && window.SGS_ANIM && SGS_ANIM.event(+m[1], "die")) return;   // 這個座位有「動畫特效」: 播動畫自己的死亡特效和音效
      if (m) burst(pos(+m[1]), "die", "☠"); return playSfx("death");
    }
    if ((m = s.match(/P(\d+)\([^)]*\) 受到 (\d+) 點(\S*?)傷害/))) {
      if (window.SGS_ANIM && SGS_ANIM.event(+m[1], "hurt", +m[2])) return;   // 這個座位有「動畫特效」: 用動畫自己的扣血特效和音效
      burst(pos(+m[1]), "hit");
      return playSfx(/火/.test(m[3]) ? "fire" : /雷/.test(m[3]) ? "thunder" : "hit");
    }
    if ((m = s.match(/P(\d+)\([^)]*\)[^\n]*回 (\d+) 點體力/))) { if (healSeen === +m[1]) { healSeen = null; return; } textHeal = { i: +m[1], t: Date.now() }; if (window.SGS_ANIM && SGS_ANIM.event(+m[1], "heal", +m[2])) return; burst(pos(+m[1]), "heal", "+"); return playSfx("heal"); }
    if (/武將牌翻(?:面|成)/.test(s) && !/不會翻面|不能被降雷翻回/.test(s)) return playSfx("flip");
    if (/偽裝成/.test(s)) return playSfx("disguise");
    if (/棄置|棄掉|棄\s*[\d兩]|丟掉|棄牌|棄光/.test(s) && !/放棄|不依體力棄牌/.test(s)) return playSfx("discard");   // 棄牌 / 被棄置
    if (/有人使用|使用(?:基本|錦囊|裝備)牌?[,,]|[,,]判定 /.test(s)) return;   // 技能說明行 (司馬昭「有人使用錦囊,判定 黑降」): 後面的牌是判定牌,不是這個人出的牌,不要飛
    const who = (s.match(/^P(\d+)\(/) || [])[1];
    const tgt = (s.match(/對 P(\d+)\(/) || s.match(/放入 P(\d+)\(/) || [])[1];
    if (!who || !/使用|打出|裝備|放入|發動/.test(s) || /使用〈/.test(s)) return;
    if (/在 P\d+\([^)]*\) 的回合使用(?: ⚡|\s)/.test(s)) return;   // 「別人回合中使用 ⚡牌」的宣告行: 沒有對象,會讓牌先飛到中間;真正的飛牌 / 音效等下面帶目標的那一行播 (不然同一張牌飛兩次)
    const c = cardOf(s.slice(s.search(/使用|打出|裝備|放入|發動/)));
    if (c && S.cat && S.cat[c.name] && S.cat[c.name].eq && !/裝備/.test(s)) return;   // 裝備牌的「使用」不飛; 等「裝備」那行在自己身上播
    const tIdx = hd && hd.tgt >= 0 ? hd.tgt : tgt != null ? +tgt : -1;
    const atkFx = () => tIdx >= 0 && tIdx !== +who && window.SGS_ANIM && SGS_ANIM.attack(+who, tIdx);   // 出手的人有動畫特效: 播攻擊特效並取代出牌音效
    const A = pos(+who), B = hd ? (hd.kind === "self" ? pos(+who) : hd.tgt >= 0 ? pos(hd.tgt) : center()) : tgt ? pos(+tgt) : center();
    if (/(?:使用|打出) ?(?:紅|黑)?閃(?!電)/.test(s)) { doFly(A, center(), c); return playSfx("dodge"); }
    if (/(?:使用|打出) ?(?:紅|黑)?(?:火|冰|雷)?殺/.test(s)) { doFly(A, B, c); if (atkFx()) return; return playSfx("slash"); }
    if (/裝備/.test(s)) { doFly(A, A, c); return playSfx("equip"); }
    if (/(?:使用|打出) ?(?:紅|黑)?決/.test(s)) { doFly(A, B, c); if (atkFx()) return; return playSfx("duel"); }
    if (/(?:使用|打出) ?(?:紅|黑)?桃/.test(s)) { doFly(A, B || center(), c); return playSfx("card"); }
    if (/(?:使用|打出) ?(?:紅|黑)?火攻/.test(s)) { doFly(A, B, c); if (atkFx()) return; return playSfx("trick"); }
    doFly(A, B, c);
    return playSfx(/放入/.test(s) || /(?:使用|打出) ?(?:紅|黑)?(?:順|過|南|萬|無|桃園|五|借|火攻|飢|突|樂|兵|草|閃電|毒|調|占|轉|反)/.test(s) ? "trick" : "card");
  }
  window.SGS_FX = {
    onLine, hint, sfx, tone, noise, whoosh, chime, strike, begin() { budget = { snd: 0, fly: 0 }; healSeen = null; textHeal = null; },
    get muted() { return muted; },
    get vol() { return vol; }, setVol(v) { vol = v; store("sgs_vol", v); },
    bgm(state) { bgmWant = state || ""; bgmApply(); },   // "lobby" 大廳 / 選武將;"battle" 對戰中;"" 停止
    get bgmOn() { return bgmOn; }, get bgmVol() { return bgmVol; },
    setBgmOn(v) { bgmOn = !!v; store("sgs_bgm", bgmOn ? "on" : "off"); bgmApply(); },
    setBgmVol(v) { bgmVol = v; store("sgs_bgmvol", v); if (bgmCur) bgmCur.el.volume = v; },
    credits() { return loadMan().then(m => m.credits || []); },
    get tts() { return tts; }, setTts(on) { tts = !!on; store("sgs_tts", on ? "on" : "off"); if (!on && window.speechSynthesis) window.speechSynthesis.cancel(); },
    get fs() { return fs; }, setFs(v) { fs = v; store("sgs_fs", v); document.documentElement.style.setProperty("--fs", v); },
    get lowPower() { return lowPower; }, setLowPower(v) { lowPower = !!v; store("sgs_lowpower", lowPower ? "on" : "off"); document.documentElement.classList.toggle("lowpower", lowPower); document.dispatchEvent(new CustomEvent("sgs-lowpower", { detail: lowPower })); },
    setMuted(m) { muted = !!m; store("sgs_snd", muted ? "off" : "on"); if (muted && ctx && ctx.state === "running") ctx.suspend().catch(() => { }); if (!muted) sfx("card"); },
    toggle() { muted = !muted; try { localStorage.setItem("sgs_snd", muted ? "off" : "on"); } catch (e) { } if (muted && ctx && ctx.state === "running") ctx.suspend().catch(() => { }); if (!muted) sfx("card"); return !muted; },
  };

  const css = document.createElement("style");
  css.textContent = `#fxlayer{position:absolute;inset:0;pointer-events:none;z-index:9;transform:translate(var(--px,0px),var(--py,0px))}
.fxcard{position:absolute;left:0;top:0;width:64px;z-index:9;pointer-events:none;will-change:transform}
.fxcard img{width:64px;display:block;border-radius:5px;box-shadow:0 6px 18px rgba(0,0,0,.65),0 0 14px rgba(63,210,255,.55)}
.fxburst{position:absolute;width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:50%;z-index:9;pointer-events:none;animation:fxb .85s ease-out forwards;display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:900}
.fxburst.hit{border:4px solid #ff5d73;box-shadow:0 0 18px #ff5d73}.fxburst.heal{border:4px solid #46e0a0;box-shadow:0 0 18px #46e0a0;color:#46e0a0}.fxburst.die{border:4px solid #bbb;box-shadow:0 0 22px #fff}
@keyframes fxb{0%{transform:scale(.3);opacity:1}100%{transform:scale(6);opacity:0}}
#bSnd{padding:5px 9px!important}
#log,#thl,#chl,#cl,#bar,#members,.dlg{zoom:var(--fs,1)}
.setrow{display:flex;align-items:center;gap:12px;margin:12px 0}.setrow .sl{width:96px;font-weight:700}.setrow input[type=range]{flex:1}.setrow .sv{width:46px;text-align:right;color:var(--dim)}`;
  document.head.append(css);
  window.addEventListener("DOMContentLoaded", () => {
    const top = document.getElementById("top"), side = document.getElementById("bSide");
    if (!top) return;
    const b = document.createElement("button"); b.id = "bSnd"; b.title = "設定"; b.textContent = "⚙";
    b.onclick = () => {
      if (document.getElementById("setdlg")) return;
      const el = (tag, props, ...kids) => { const e = document.createElement(tag); Object.assign(e, props || {}); kids.forEach(k => e.append(k)); return e; };
      const close = () => { const m = document.getElementById("setdlg"); if (m) m.remove(); };
      const row = (label, ctl, val) => el("div", { className: "setrow" }, el("span", { className: "sl", textContent: label }), ctl, val || "");
      const cb = (checked, on) => { const i = el("input", { type: "checkbox", checked }); i.onchange = () => on(i.checked); return i; };
      const vv = el("span", { className: "sv", textContent: Math.round(vol * 100) + "%" });
      const vs = el("input", { type: "range", min: 0, max: 100, value: Math.round(vol * 100) }); vs.oninput = () => { SGS_FX.setVol(vs.value / 100); vv.textContent = vs.value + "%"; };
      vs.onchange = () => sfx("card");
      const bgvv = el("span", { className: "sv", textContent: Math.round(bgmVol * 100) + "%" });
      const bgv = el("input", { type: "range", min: 0, max: 100, value: Math.round(bgmVol * 100) }); bgv.oninput = () => { SGS_FX.setBgmVol(bgv.value / 100); bgvv.textContent = bgv.value + "%"; };
      const creditRow = () => {   // 音樂與音效的授權標示 (來源寫在 audio/manifest.json 的 credits)
        const b2 = el("button", {
          type: "button", textContent: "查看", onclick: () => SGS_FX.credits().then(L => {
            const box = el("div", { className: "meta", style: "margin-top:6px;line-height:1.6" });
            (L.length ? L : [{ role: "", name: "沒有使用外部音檔", url: "" }]).forEach(c => box.append(el("div", {}, (c.role ? c.role + ": " : "") + c.name + (c.note ? " (" + c.note + ")" : "") + " ", c.url ? el("a", { href: c.url, target: "_blank", rel: "noopener noreferrer", textContent: c.url }) : "")));
            const old = document.getElementById("credbox"); if (old) old.remove(); box.id = "credbox"; row2.after(box);
          })
        });
        const row2 = row("音樂與音效來源", b2); return row2;
      };
      const fv = el("span", { className: "sv", textContent: Math.round(fs * 100) + "%" });
      const fsl = el("input", { type: "range", min: 80, max: 150, step: 5, value: Math.round(fs * 100) }); fsl.oninput = () => { SGS_FX.setFs(fsl.value / 100); fv.textContent = fsl.value + "%"; };
      const ttsRow = window.speechSynthesis ? row("朗讀", cb(tts, v => SGS_FX.setTts(v)), el("span", { className: "meta", textContent: "唸出對局紀錄" })) : row("朗讀", el("span", { className: "meta", textContent: "這個瀏覽器不支援朗讀" }));
      const discordRow = () => {   // 桌面版才有: 在 Discord 顯示目前在大廳 / 對戰 (Rich Presence) 的開關
        const d = window.sgsDesktop; if (!d || !d.presenceGet) return "";
        const i = el("input", { type: "checkbox" }), meta = el("span", { className: "meta", textContent: "在 Discord 顯示目前在大廳 / 對戰" });
        i.disabled = true; i.onchange = () => d.presenceSet(i.checked);
        d.presenceGet().then(r => { i.checked = !!r.on; i.disabled = false; if (!r.available) meta.textContent = "尚未設定 Discord 應用程式,開了也不會顯示"; }).catch(() => { });
        return row("Discord 狀態", i, meta);
      };
      const aboutRow = () => {   // 版本列: 版本號 / GitHub / 更新日誌 排同一行;更新日誌按鈕開視窗,視窗裡有選版本的下拉選單
        const v = el("span", { className: "meta", textContent: "…", style: "display:flex;align-items:center;gap:6px;flex:1;min-width:0" });   // flex:1 + 按鈕靠右: 跟下一列 (登出 / 刪除帳號) 的右邊對齊
        const box = el("div", { className: "setrow" }, el("span", { className: "sl", textContent: "版本" }), v);
        const renderAbout = a => {
          v.textContent = "v" + (a.version || "?") + (a.beta ? " (beta)" : "") + " ";
          const gh = el("button", { textContent: "GitHub", title: a.repo, style: "margin:0 0 0 auto;padding:4px 8px;font-size:13px" });
          gh.onclick = () => window.open(a.repo, "_blank", "noopener");
          const mdBox = md => {   // 更新日誌 (Markdown): 只處理 # / ## 標題與 - 清單,全部用 textContent,不吃 HTML;上方選單選要看哪個版本
            const wrap = el("div", {}), body = el("div", { style: "line-height:1.55" });   // 不自己捲動: 外面的視窗已經會捲,內層再捲就會有兩條捲軸
            if (!md) { body.textContent = "(沒有更新日誌)"; wrap.append(body); return wrap; }
            const lines = md.split(/\r?\n/), secs = [];   // secs: [{name: "v1.10.0", lines: [...]}]
            lines.forEach(raw => { const m = /^##\s+(.*)$/.exec(raw.trimEnd()); if (m) secs.push({ name: m[1].trim(), lines: [raw] }); else if (secs.length) secs[secs.length - 1].lines.push(raw); });
            const draw = ls => {
              body.textContent = ""; let ul = null;
              ls.forEach(raw => {
                const ln = raw.trimEnd(), h = /^(#{1,3})\s+(.*)$/.exec(ln), li = /^\s*[-*]\s+(.*)$/.exec(ln);
                if (li) { if (!ul) { ul = el("ul", { style: "margin:4px 0 10px;padding-left:20px" }); body.append(ul); } ul.append(el("li", { textContent: li[1], style: "margin:2px 0" })); return; }
                ul = null;
                if (h) body.append(el("div", { textContent: h[2], style: "font-weight:800;margin:" + (h[1].length === 1 ? "0 0 8px;font-size:1.2em" : "12px 0 2px;font-size:1.05em;color:var(--gold,#e8c872)") }));
                else if (ln.trim()) body.append(el("div", { textContent: ln, style: "margin:2px 0" }));
              });
              body.scrollTop = 0;
            };
            if (secs.length < 2) { draw(lines); wrap.append(body); return wrap; }
            const sel = el("select", { style: "margin:0 0 8px;max-width:100%" }, ...secs.map((x, k) => el("option", { value: String(k), textContent: x.name })));
            const cur = secs.findIndex(x => x.name === "v" + a.version); sel.value = String(cur < 0 ? 0 : cur);   // 預設顯示目前版本
            sel.onchange = () => draw(secs[+sel.value].lines);
            draw(secs[+sel.value].lines);
            wrap.append(sel, body);
            return wrap;
          };
          const lg = el("button", { textContent: "更新日誌", style: "margin:0;padding:4px 8px;font-size:13px" });
          lg.onclick = () => {
            const d2 = el("div", { className: "dlg", style: "max-width:560px" },
              el("div", { className: "dh" }, el("div", {}, el("h3", { textContent: "更新日誌" })), el("button", { className: "x", textContent: "✕", onclick: () => m2.remove() })),
              el("div", { className: "dbody" }, mdBox(a.changelog)));
            const m2 = el("div", { className: "modal", style: "z-index:7700" }, d2); m2.onclick = e => { if (e.target === m2) m2.remove(); };   // z-index 比設定視窗 (7600) 高,才會蓋在它前面
            document.body.append(m2);
          };
          v.append(gh, lg);
        };
        if (window.SGS_ABOUT) renderAbout(window.SGS_ABOUT);
        else (window.SGS_ABOUT_P || fetch("/api/about").then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }))
          .then(a => { window.SGS_ABOUT = a; renderAbout(a); })
          .catch(() => { v.textContent = "無法取得"; });
        return box;
      };
      const acctRow = () => {   // UID / 登出 / 刪除帳號: 跟設定裡其他按鈕同樣大小,只有字是紅色
        let uid = ""; try { uid = (S.prof && S.prof.uuid) || ""; if (!S.user) return ""; } catch (e) { return ""; }
        const red = "color:#ff5d5d;margin:0;padding:4px 10px;font-size:13px;white-space:nowrap";
        const lo = el("button", { textContent: "登出", style: red });
        lo.onclick = () => { try { logout(); } catch (e) { location.reload(); } };
        const del = el("button", { textContent: "刪除帳號", style: red });
        del.onclick = async () => {
          if (!confirm("刪除帳號是永久的:帳號、戰績、遊戲幣、外觀和好友都會消失,沒辦法復原。\n確定要刪除嗎?")) return;
          const pw = prompt("請輸入密碼確認刪除:");
          if (pw == null || pw === "") return;
          let r = null; try { r = await (await fetch("/api/delete_account", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tok: TOK, pw }) })).json(); } catch (e) { }
          if (r && r.ok) { alert("帳號已刪除"); try { logout(); } catch (e) { location.reload(); } } else alert((r && r.error) || "刪除失敗");
        };
        const gbox = el("div", { className: "setrow", style: "flex-wrap:wrap;gap:8px;align-items:center" });   // Google 綁定 / 解除 (伺服器沒開 Google 登入就不會有內容)
        try { fillGoogleLine(gbox, { beforeDialog: () => { const d = document.getElementById("setdlg"); if (d) d.remove(); } }); } catch (e) { }
        const uidRow = el("div", { className: "setrow", style: "flex-wrap:nowrap;gap:8px" }, el("span", { className: "sl", textContent: "UID", style: "width:auto" }), el("span", { className: "meta", textContent: String(uid || "—"), style: "flex:1;min-width:0;white-space:nowrap" }), lo, del);   // 登出和刪除帳號固定同一行 (手機也一樣)
        return el("div", {}, gbox, uidRow);
      };
      const spTop = document.getElementById("speed");   // 平板寬度不夠時上方那條會藏起來,所以設定裡也放一份 (同一個值)
      const spv = el("span", { className: "sv", textContent: spTop ? (+spTop.value).toFixed(2) + "s" : "" });
      const spd = el("input", { type: "range", min: 0, max: 1.5, step: 0.05, value: spTop ? spTop.value : 0.35, disabled: !spTop || spTop.disabled, title: spTop && spTop.disabled ? "只有房主可以操作" : "" });
      spd.oninput = () => { spv.textContent = (+spd.value).toFixed(2) + "s"; if (spTop) { spTop.value = spd.value; spTop.dispatchEvent(new Event("input")); } };
      let cm = "me"; try { cm = localStorage.getItem("sgs_chain") === "all" ? "all" : "me"; } catch (e) { }
      const cs = el("select", {}, el("option", { value: "me", textContent: "只有影響到我才問" }), el("option", { value: "all", textContent: "每個動作都問" }));
      cs.value = cm; cs.onchange = () => { try { localStorage.setItem("sgs_chain", cs.value); } catch (e) { } };
      const dlg = el("div", { className: "dlg", style: "max-width:420px" },
        el("div", { className: "dh" }, el("div", {}, el("h3", { textContent: "⚙ 設定" })), el("button", { className: "x", textContent: "✕", onclick: close })),
        el("div", { className: "dbody" },
          row("音效", cb(!muted, v => SGS_FX.setMuted(!v)), el("span", { className: "meta", textContent: "開 / 關" })),
          row("音量", vs, vv),
          row("背景音樂", cb(bgmOn, v => SGS_FX.setBgmOn(v)), el("span", { className: "meta", textContent: "開 / 關" })),
          row("音樂音量", bgv, bgvv), creditRow(), row("字體大小", fsl, fv), row("每步延遲", spd, spv), row("省電模式", cb(lowPower, v => SGS_FX.setLowPower(v)), el("span", { className: "meta", textContent: "減少特效與耗電 (推薦平板/手機)" })), window.SGS_LANGSEL ? row("語言", window.SGS_LANGSEL()) : "", ttsRow, discordRow(), row("⚡連鎖詢問", cs), aboutRow(), acctRow()));
      const m = el("div", { className: "modal", id: "setdlg", style: "z-index:7600" }, dlg);
      m.onclick = e => { if (e.target === m) close(); };
      document.body.append(m);
    };
    top.insertBefore(b, side || null);
    if (!/Electron/i.test(navigator.userAgent) && !touchOnly) {   // 網頁版: 引導下載桌面版 (在桌面版裡不顯示)
      const d = document.createElement("button"); d.id = "bDl"; d.textContent = "⬇ 下載桌面版"; d.title = "到 GitHub 下載 Windows / Mac 本地版";
      d.onclick = () => window.open("https://github.com/jkecodes/Three-Kingdoms-Evolution/releases/latest", "_blank", "noopener");
      top.insertBefore(d, b);
    }
  });
  ["pointerdown", "keydown"].forEach(ev => window.addEventListener(ev, () => {
    if (!muted && !ctx) { ac(); preloadSfx(); }
    if (!bgmGesture) { bgmGesture = true; bgmApply(); }
  }, { passive: true }));
})();
