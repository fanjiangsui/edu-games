/* 話匣子 · 深度對話 (deep conversation mode)
   Hand-written logic. Content comes from deep-data.js (built by build_deep.js).
   Relies on globals from index.html: s (state), BYID, saveFavs, renderFavs. */
(() => {
  'use strict';
  const D = window.TB_DEEP;
  const root = document.getElementById('deep');
  if (!D || !root) return;

  const M = D.misc;
  const LV = M.levels;                       // index = level number 0..4
  const CARD = Object.fromEntries(D.cards.map(c => [c.id, c]));
  const MAXP = 8;
  const $ = q => root.querySelector(q);
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const vibrate = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };
  const stars = n => (n ? '★'.repeat(n) : '○');

  /* ---------- settings (remembered on this device) ---------- */
  const SET_KEY = 'talkbox:deep:settings', GAME_KEY = 'talkbox:deep:game', TAB_KEY = 'talkbox:tab';
  const DEF = { scene: 'p', maxLevel: 4, progress: 'auto', rounds: 1, props: true, think: 30, lang: 'both', names: '', count: 4 };
  const ALLOWED = { scene: ['f', 'p'], maxLevel: [2, 3, 4], progress: ['auto', 'manual'], rounds: [1, 2, 3], think: [0, 20, 30, 60], lang: ['both', 'zh', 'en'], count: [2, 3, 4, 5, 6, 7, 8] };
  const set = { ...DEF };
  try {
    const v = JSON.parse(localStorage.getItem(SET_KEY) || '{}');
    for (const k of Object.keys(DEF)) {
      if (!(k in v)) continue;
      if (ALLOWED[k] ? ALLOWED[k].includes(v[k]) : typeof v[k] === typeof DEF[k]) set[k] = v[k];
    }
    set.names = String(set.names).slice(0, 120);
  } catch (e) {}
  const saveSet = () => { try { localStorage.setItem(SET_KEY, JSON.stringify(set)); } catch (e) {} };

  /* ---------- game state ---------- */
  let g = null;            // the game in progress, or null
  let phase = 'opening';   // game phase: opening | play | closing
  let screen = 'setup';    // what is on screen: setup | opening | play | closing
  let helper = null;       // small panel under the card (timer, follow-up, note, vote...)
  const timers = { think: null, vote: null };
  const queues = { follow: [], resp: [] };

  const saveGame = () => {
    try { if (g) localStorage.setItem(GAME_KEY, JSON.stringify({ phase, g })); else localStorage.removeItem(GAME_KEY); } catch (e) {}
  };
  const loadGame = () => {
    try {
      const v = JSON.parse(localStorage.getItem(GAME_KEY) || 'null');
      if (v && v.g && Array.isArray(v.g.players) && v.g.players.length >= 2 && v.g.players.length <= MAXP && v.g.cfg
        && ['opening', 'play', 'closing'].includes(v.phase)) return v;
    } catch (e) {}
    return null;
  };

  /* ---------- skeleton ---------- */
  root.innerHTML = `
  <div id="d-setup">
    <h2 class="d-title">深度對話</h2>
    <p class="d-lead">從輕鬆聊到走心，一層一層慢慢往內走。適合 2 到 8 人。</p>
    <div class="panel">
      <div class="row"><span>對象</span><div><div class="chips" id="ds-scene"></div><p class="d-sub" id="ds-scene-tip"></p></div></div>
      <div class="row"><span>玩家</span><div><input class="d-input" id="ds-names" type="text" maxlength="120" autocomplete="off" placeholder="輸入名字，用逗號分開（可留空）" aria-label="玩家名字"><p class="d-sub">名字只會存在這支手機裡。</p></div></div>
      <div class="row"><span>人數</span><div><div class="chips" id="ds-count"></div><p class="d-sub">有填名字時，以名字為準。</p></div></div>
      <div class="row"><span>進程</span><div><div class="chips" id="ds-progress"></div><p class="d-sub" id="ds-progress-tip"></p></div></div>
      <div class="row"><span>走到</span><div><div class="chips" id="ds-max"></div><p class="d-sub" id="ds-max-tip"></p></div></div>
      <div class="row"><span>輪數</span><div><div class="chips" id="ds-rounds"></div><p class="d-sub">每一層，每個人回答幾題。</p></div></div>
      <div class="row"><span>思考</span><div><div class="chips" id="ds-think"></div><p class="d-sub">回答前，先安靜想幾秒。</p></div></div>
      <div class="row"><span>顯示</span><div class="chips" id="ds-lang"></div></div>
      <label class="check"><input type="checkbox" id="ds-props"> 穿插道具卡（跳過、指定、反轉、同場加映）</label>
    </div>
    <div class="d-actions">
      <button class="draw" id="ds-start" type="button">開始遊戲</button>
      <button class="tool hidden" id="ds-resume" type="button"></button>
    </div>
    <p class="d-error" id="ds-error" role="alert"></p>
  </div>

  <div id="d-opening" class="hidden">
    <div class="d-open">
      <h2 id="do-title"></h2>
      <p class="lead" id="do-hint"></p>
      <div id="do-paras"></div>
      <ul class="d-rules" id="do-rules"></ul>
      <p class="d-safety" id="do-safety"></p>
    </div>
    <div class="d-actions">
      <button class="draw" id="do-start" type="button">開始，先暖暖身</button>
      <button class="tool" id="do-back" type="button">回到設定</button>
    </div>
  </div>

  <div id="d-play" class="hidden">
    <div class="steps" id="dp-steps" role="group" aria-label="層級"></div>
    <div class="turn" aria-live="polite">
      <div><div class="who" id="dp-who"></div><div class="meta" id="dp-sub"></div></div>
      <div class="right meta" id="dp-meta"></div>
    </div>
    <div class="stage">
      <div class="card deep" id="dp-card">
        <div class="stripe"><div class="badge" id="dp-badge"></div></div>
        <div class="body">
          <p class="zh big" id="dp-zh"></p>
          <p class="en small" id="dp-en"></p>
          <p class="d-note hidden" id="dp-note"></p>
          <div class="d-inline" id="dp-inline"></div>
        </div>
        <div class="tools" id="dp-tools">
          <button class="tool" id="dp-fav" type="button" aria-pressed="false">♡ 收藏</button>
          <button class="tool" id="dp-say" type="button">🔊 聽英文</button>
          <button class="tool" id="dp-note-btn" type="button">💡 記下來</button>
        </div>
      </div>
    </div>
    <div class="btn-row" id="dp-actions">
      <button class="tool" id="dp-swap" type="button">換一題</button>
      <button class="tool" id="dp-proxy" type="button">請人代答</button>
      <button class="tool" id="dp-think" type="button">想一想</button>
      <button class="tool" id="dp-follow" type="button">追問</button>
      <button class="tool" id="dp-resp" type="button">回應</button>
    </div>
    <div class="helper" id="dp-helper"></div>
    <div class="d-actions"><button class="draw" id="dp-next" type="button"></button></div>
    <div class="btn-row">
      <button class="tool" id="dp-end" type="button">結束遊戲</button>
      <button class="tool" id="dp-setup" type="button">回到設定</button>
    </div>
    <div class="row" style="margin-top:14px"><span>顯示</span><div class="chips" id="dp-lang"></div></div>
    <div class="sr-only" id="dp-live" aria-live="polite"></div>
  </div>

  <div id="d-closing" class="hidden">
    <div class="d-open">
      <h2 id="dc-title"></h2>
      <div id="dc-text"></div>
      <p class="lead" id="dc-lead"></p>
      <ul class="d-list" id="dc-prompts"></ul>
      <h3 class="d-sect">今天記下的想法</h3>
      <ul class="d-list" id="dc-notes"></ul>
      <h3 class="d-sect">收藏的題目</h3>
      <ul class="d-list" id="dc-favs"></ul>
      <p class="d-safety" id="dc-safety"></p>
    </div>
    <div class="d-actions">
      <button class="draw" id="dc-copy" type="button">複製今天的記錄</button>
      <button class="tool" id="dc-again" type="button">再玩一次</button>
      <button class="tool" id="dc-clear" type="button">清除記下的想法</button>
    </div>
    <p class="d-sub" id="dc-msg" role="status"></p>
  </div>`;

  /* ---------- small helpers ---------- */
  function sync(el, key) { el.querySelectorAll('.chip').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.val) === String(set[key]))); }
  function chips(el, opts, key, onChange) {
    el.textContent = '';
    opts.forEach(([val, label]) => {
      const b = mk('button', 'chip', label); b.type = 'button'; b.dataset.val = val;
      b.addEventListener('click', () => { set[key] = typeof DEF[key] === 'number' ? +val : val; saveSet(); sync(el, key); onChange && onChange(); });
      el.appendChild(b);
    });
    sync(el, key);
  }
  function syncLang() { sync($('#ds-lang'), 'lang'); sync($('#dp-lang'), 'lang'); }
  // Fill a container with the Chinese and/or English line, following the display setting.
  function bi(parent, zh, en, zhCls, enCls) {
    if (set.lang !== 'en') parent.appendChild(mk('p', zhCls, zh));
    if (set.lang !== 'zh') parent.appendChild(mk('p', enCls, en));
  }
  const announce = msg => { const l = $('#dp-live'); l.textContent = ''; setTimeout(() => { l.textContent = msg; }, 30); };
  const name = i => g.players[i];
  const nplayers = () => g.players.length;
  const step = (i, d) => (i + d + nplayers()) % nplayers();

  /* ---------- pools and progression ---------- */
  const pool = lv => D.cards.filter(c => c.level === lv && c.scenes.includes(g.cfg.scene));
  const levels = () => { const out = []; for (let lv = 0; lv <= g.cfg.maxLevel; lv++) if (pool(lv).length) out.push(lv); return out; };
  const quota = lv => {
    const n = pool(lv).length;
    return lv === 0 ? Math.min(2, n) : Math.min(Math.max(2, nplayers() * g.cfg.rounds), n);
  };
  function pickCard(lv) {
    const all = pool(lv);
    let left = all.filter(c => !g.used.includes(c.id));
    if (!left.length) { const ids = new Set(all.map(c => c.id)); g.used = g.used.filter(id => !ids.has(id)); left = all; }
    const c = left[Math.floor(Math.random() * left.length)];
    g.used.push(c.id);
    return c;
  }
  function drawQuestion() { g.view = 'card'; g.cardId = pickCard(g.level).id; }
  function drawNext() {
    g.answerer = null;
    // A prop can appear once a few cards have passed since the last one. With few players a level is short, so the gap shrinks to fit.
    if (g.cfg.props && g.level >= 1 && g.sinceProp >= Math.min(3, Math.max(1, quota(g.level) - 1)) && Math.random() < 0.3) {
      g.view = 'prop'; g.propId = M.props[Math.floor(Math.random() * M.props.length)].id; g.sinceProp = 0;
      return;
    }
    drawQuestion();
  }
  function completeCard() {
    const c = CARD[g.cardId];
    g.done++; g.sinceProp++;
    if (!c || c.kind !== 'ice') g.cur = step(g.cur, g.dir);
    g.answerer = null; g.pick = false; g.everyone = false;
    if (g.cfg.progress === 'auto' && g.done >= quota(g.level)) {
      const nxt = levels().find(l => l > g.level);
      if (nxt !== undefined) { g.view = 'levelup'; g.nextLevel = nxt; } else { g.view = 'final'; }
      return;
    }
    drawNext();
  }
  function jump(lv) { g.level = lv; g.done = 0; g.sinceProp = 0; g.answerer = null; g.pick = false; g.everyone = false; drawQuestion(); }
  function resolveProp() {
    const id = g.propId; g.propId = null;
    if (id === 'skip') g.cur = step(g.cur, g.dir);
    else if (id === 'reverse') g.dir = -g.dir;
    else if (id === 'pick') g.pick = true;
    else if (id === 'all') g.everyone = true;
    drawQuestion();
  }
  function sanitize() {
    const cf = g.cfg;
    if (!ALLOWED.scene.includes(cf.scene)) cf.scene = 'p';
    if (!ALLOWED.maxLevel.includes(cf.maxLevel)) cf.maxLevel = 4;
    if (!ALLOWED.progress.includes(cf.progress)) cf.progress = 'auto';
    if (!ALLOWED.rounds.includes(cf.rounds)) cf.rounds = 1;
    if (!ALLOWED.think.includes(cf.think)) cf.think = 30;
    cf.props = cf.props !== false;
    g.players = g.players.map(p => String(p).slice(0, 12));
    const n = nplayers();
    g.cur = ((g.cur % n) + n) % n; g.dir = g.dir === -1 ? -1 : 1;
    g.used = Array.isArray(g.used) ? g.used.filter(id => CARD[id]) : [];
    g.favs = Array.isArray(g.favs) ? g.favs.filter(id => CARD[id]) : [];
    g.notes = Array.isArray(g.notes) ? g.notes.filter(x => x && typeof x.text === 'string').slice(0, 100) : [];
    g.closing = Array.isArray(g.closing) ? g.closing.filter(i => D.closing[i]) : [];
    if (!(g.level >= 0 && g.level <= 4) || !pool(g.level).length) g.level = 0;
    if (!(g.answerer >= 0 && g.answerer < n)) g.answerer = null;
    if (g.view === 'prop' && !M.props.some(p => p.id === g.propId)) drawQuestion();
    if (g.view === 'levelup' && !(g.nextLevel >= 0 && g.nextLevel <= 4 && pool(g.nextLevel).length)) drawQuestion();
    if (g.view === 'card' && !CARD[g.cardId]) drawQuestion();
    if (!['card', 'prop', 'levelup', 'final'].includes(g.view)) drawQuestion();
  }

  /* ---------- timers and helper panel ---------- */
  function stopTimers() { clearInterval(timers.think); clearInterval(timers.vote); timers.think = timers.vote = null; }
  function setHelper(h) { stopTimers(); helper = h; renderHelper(); }
  function act(fn) { stopTimers(); helper = null; fn(); saveGame(); renderPlay(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  function nextTip(kind) {
    if (!queues[kind].length) queues[kind] = shuf(kind === 'follow' ? D.followups : D.responses);
    return queues[kind].pop();
  }

  function startThink() {
    const total = g.cfg.think * 1000, t0 = Date.now();
    const h = { type: 'think' };
    setHelper(h);
    h.num.textContent = g.cfg.think;
    timers.think = setInterval(() => {
      const left = Math.max(0, total - (Date.now() - t0));
      h.num.textContent = Math.ceil(left / 1000);
      h.bar.style.transform = 'scaleX(' + (left / total) + ')';
      if (left <= 0) { stopTimers(); setHelper({ type: 'thinkDone' }); vibrate(200); announce('時間到，請開始說'); }
    }, 250);
  }
  function startVote() {
    const h = { type: 'vote' };
    setHelper(h);
    let n = 3; h.num.textContent = n;
    timers.vote = setInterval(() => {
      n--;
      if (n > 0) { h.num.textContent = n; return; }
      stopTimers(); h.num.textContent = '👍  👎  亮！'; h.num.classList.add('small'); vibrate(120); announce('亮牌');
    }, 900);
  }
  function renderHelper() {
    const box = $('#dp-helper'); box.textContent = '';
    if (!helper || g.view !== 'card') { helper = null; return; }
    const h = helper;
    if (h.type === 'think') {
      box.appendChild(mk('p', 'h-label', '安靜想一想，不用急著說'));
      h.num = mk('div', 'big-num', ''); box.appendChild(h.num);
      const bar = mk('div', 'bar'); h.bar = mk('i'); bar.appendChild(h.bar); box.appendChild(bar);
      const row = mk('div', 'btn-row'); const skip = mk('button', 'tool', '不用等了，開始說'); skip.type = 'button';
      skip.addEventListener('click', () => { stopTimers(); helper = null; renderHelper(); });
      row.appendChild(skip); box.appendChild(row);
    } else if (h.type === 'thinkDone') {
      box.appendChild(mk('p', 'h-label', '時間到'));
      box.appendChild(mk('p', 'h-zh', '想好了就可以開始說。'));
      const row = mk('div', 'btn-row'); const again = mk('button', 'tool', '再想一次'); again.type = 'button';
      again.addEventListener('click', startThink); row.appendChild(again); box.appendChild(row);
    } else if (h.type === 'tip') {
      box.appendChild(mk('p', 'h-label', h.kind === 'follow' ? '追問：聽的人可以問' : '回應：聽完可以說'));
      bi(box, h.tip.zh, h.tip.en, 'h-zh', 'h-en');
      const row = mk('div', 'btn-row'); const more = mk('button', 'tool', '換一個'); more.type = 'button';
      more.addEventListener('click', () => setHelper({ type: 'tip', kind: h.kind, tip: nextTip(h.kind) }));
      row.appendChild(more); box.appendChild(row);
    } else if (h.type === 'vote') {
      box.appendChild(mk('p', 'h-label', '一起亮牌'));
      h.num = mk('div', 'big-num', ''); box.appendChild(h.num);
      const row = mk('div', 'btn-row'); const again = mk('button', 'tool', '再亮一次'); again.type = 'button';
      again.addEventListener('click', startVote); row.appendChild(again); box.appendChild(row);
    } else if (h.type === 'proxy') {
      box.appendChild(mk('p', 'h-label', '請誰代答？'));
      const picks = mk('div', 'picks'); const from = g.answerer !== null ? g.answerer : g.cur;
      g.players.forEach((p, i) => {
        if (i === from) return;
        const b = mk('button', 'chip', p); b.type = 'button';
        b.addEventListener('click', () => act(() => { g.answerer = i; g.how = 'proxy'; g.pick = false; }));
        picks.appendChild(b);
      });
      box.appendChild(picks);
    } else if (h.type === 'note') {
      box.appendChild(mk('p', 'h-label', '記下這一刻冒出來的想法（只存在這支手機）'));
      const ta = mk('textarea', 'd-input'); ta.maxLength = 200; ta.setAttribute('aria-label', '想法'); box.appendChild(ta);
      ta.value = h.text || ''; ta.addEventListener('input', () => { h.text = ta.value; });
      const row = mk('div', 'btn-row');
      const save = mk('button', 'tool primary', '記下來'); save.type = 'button';
      const cancel = mk('button', 'tool', '取消'); cancel.type = 'button';
      save.addEventListener('click', () => {
        const text = ta.value.trim();
        if (!text) { ta.focus(); return; }
        g.notes.push({ text, cardId: g.cardId, level: g.level }); saveGame();
        helper = null; renderPlay(); announce('已記下');
      });
      cancel.addEventListener('click', () => { helper = null; renderHelper(); });
      row.append(save, cancel); box.appendChild(row);
      setTimeout(() => ta.focus(), 0);
    }
  }

  /* ---------- setup screen ---------- */
  function tips() {
    $('#ds-scene-tip').textContent = set.scene === 'f' ? '孩子也能參與的題目，避開太沉重的話題。' : '朋友、伴侶或成人家人，題目會更直接。';
    $('#ds-progress-tip').textContent = set.progress === 'auto' ? '每一層聊完，會提示進入下一層。' : '不會自動前進，隨時點上方的層級切換。';
    $('#ds-max-tip').textContent = set.scene === 'f'
      ? (set.maxLevel === 4 ? '★★★★ 的親子題比較適合青少年，年紀小的孩子可以停在 ★★★。' : '親子建議停在 ★★★ 以內，家長可以隨時停在較淺的層。')
      : '想停在哪一層都可以，中途也能提早結束。';
  }
  function resumeButton() {
    const saved = loadGame(); const b = $('#ds-resume');
    if (!saved) { b.classList.add('hidden'); return; }
    b.classList.remove('hidden');
    b.textContent = '繼續上一場（' + saved.g.players.length + ' 位玩家）';
  }
  function setupInit() {
    chips($('#ds-scene'), [['f', '親子'], ['p', '朋友與成人']], 'scene', () => { set.maxLevel = set.scene === 'f' ? 3 : 4; saveSet(); sync($('#ds-max'), 'maxLevel'); tips(); });
    chips($('#ds-count'), [2, 3, 4, 5, 6, 7, 8].map(n => [n, n + ' 位']), 'count');
    chips($('#ds-progress'), [['auto', '循序漸進'], ['manual', '自己選層']], 'progress', tips);
    chips($('#ds-max'), [[2, '★★ 價值觀'], [3, '★★★ 情感'], [4, '★★★★ 身份']], 'maxLevel', tips);
    chips($('#ds-rounds'), [[1, '1 輪'], [2, '2 輪'], [3, '3 輪']], 'rounds');
    chips($('#ds-think'), [[0, '不用'], [20, '20 秒'], [30, '30 秒'], [60, '60 秒']], 'think');
    chips($('#ds-lang'), [['both', '中英'], ['zh', '中文'], ['en', 'English']], 'lang', syncLang);
    $('#ds-names').value = set.names;
    $('#ds-names').addEventListener('input', e => { set.names = e.target.value.slice(0, 120); saveSet(); $('#ds-error').textContent = ''; });
    $('#ds-props').checked = set.props;
    $('#ds-props').addEventListener('change', e => { set.props = e.target.checked; saveSet(); });
    $('#ds-start').addEventListener('click', startGame);
    $('#ds-resume').addEventListener('click', () => {
      const saved = loadGame(); if (!saved) { resumeButton(); return; }
      g = saved.g; phase = saved.phase; sanitize(); screen = phase; saveGame(); render(); window.scrollTo({ top: 0 });
    });
    tips(); resumeButton();
  }
  function parsePlayers() {
    const raw = (set.names || '').split(/[,，、;；\s]+/).map(x => x.trim()).filter(Boolean);
    if (!raw.length) return { players: Array.from({ length: set.count }, (_, i) => '玩家 ' + (i + 1)) };
    if (raw.length < 2) return { error: '至少要 2 位玩家。再加一個名字，或清空名字改用人數。' };
    if (raw.length > MAXP) return { error: '最多 8 位玩家。' };
    const seen = {};
    return { players: raw.map(n => { n = n.slice(0, 12); seen[n] = (seen[n] || 0) + 1; return seen[n] > 1 ? n + seen[n] : n; }) };
  }
  function startGame() {
    const r = parsePlayers();
    if (r.error) { $('#ds-error').textContent = r.error; return; }
    $('#ds-error').textContent = '';
    g = {
      cfg: { scene: set.scene, maxLevel: set.maxLevel, progress: set.progress, rounds: set.rounds, props: set.props, think: set.think },
      players: r.players, cur: 0, dir: 1, level: 0, done: 0, view: 'card', cardId: null, propId: null, nextLevel: null,
      answerer: null, pick: false, everyone: false, sinceProp: 0, used: [], notes: [], favs: [], closing: []
    };
    phase = 'opening'; screen = 'opening'; saveGame(); render(); window.scrollTo({ top: 0 });
  }

  /* ---------- opening screen ---------- */
  function renderOpening() {
    const o = M.opening;
    $('#do-title').textContent = set.lang === 'en' ? o.title.en : o.title.zh;
    $('#do-hint').textContent = set.lang === 'en' ? o.hint.en : o.hint.zh;
    const paras = $('#do-paras'); paras.textContent = '';
    o.paragraphs.forEach(p => bi(paras, p.zh, p.en, 'zh-p', 'en-p'));
    const rules = $('#do-rules'); rules.textContent = '';
    o.rules.forEach(r => { const li = mk('li'); bi(li, r.zh, r.en, 'zh-p', 'en-p'); rules.appendChild(li); });
    $('#do-safety').textContent = set.lang === 'en' ? o.safety.en : set.lang === 'zh' ? o.safety.zh : o.safety.zh + '\n' + o.safety.en;
  }

  /* ---------- play screen ---------- */
  function renderPlay() {
    if (!g) return;
    const c = g.view === 'card' ? CARD[g.cardId] : null;
    const n = nplayers();

    // level steps
    const stepsEl = $('#dp-steps'); stepsEl.textContent = '';
    levels().forEach(lv => {
      const b = mk('button', 'step' + (lv === g.level ? ' on' : lv < g.level ? ' done' : '')); b.type = 'button';
      b.setAttribute('aria-current', lv === g.level ? 'step' : 'false');
      b.appendChild(mk('b', '', stars(lv))); b.appendChild(document.createTextNode(LV[lv].short.zh));
      b.addEventListener('click', () => { if (lv !== g.level) act(() => jump(lv)); });
      stepsEl.appendChild(b);
    });

    // whose turn
    const who = $('#dp-who'), sub = $('#dp-sub'), meta = $('#dp-meta');
    const isIce = c && c.kind === 'ice';
    if (g.view === 'prop') { who.textContent = name(g.cur) + ' 抽到道具卡'; sub.textContent = ''; }
    else if (g.view === 'levelup') { who.textContent = '準備進入下一層'; sub.textContent = '這一層大家都聊過了'; }
    else if (g.view === 'final') { who.textContent = '最後一層聊完了'; sub.textContent = ''; }
    else if (isIce) { who.textContent = '大家一起'; sub.textContent = '破冰活動，不分順序'; }
    else if (g.everyone) { who.textContent = '大家一起回答'; sub.textContent = '從 ' + name(g.cur) + ' 開始'; }
    else if (g.answerer !== null && g.answerer !== g.cur) { who.textContent = '輪到 ' + name(g.answerer); sub.textContent = g.how === 'pick' ? name(g.cur) + ' 指定 ' + name(g.answerer) + ' 回答' : name(g.cur) + ' 請 ' + name(g.answerer) + ' 代答'; }
    else if (g.pick) { who.textContent = name(g.cur) + ' 抽到指定卡'; sub.textContent = '請先指定誰來回答'; }
    else { who.textContent = '輪到 ' + name(g.cur); sub.textContent = '下一位：' + name(step(g.cur, g.dir)); }
    const q = quota(g.level);
    meta.textContent = '';
    meta.appendChild(mk('div', '', g.dir === 1 ? '順時針 ↻' : '逆時針 ↺'));
    if (g.view === 'card') meta.appendChild(mk('div', '', g.cfg.progress === 'auto' ? '第 ' + Math.min(g.done + 1, q) + ' / ' + q + ' 題' : '已聊 ' + g.done + ' 題'));

    // card face
    $('#dp-card').classList.toggle('prop', g.view === 'prop');
    const badge = $('#dp-badge'); badge.textContent = '';
    const pill = (t, cls) => badge.appendChild(mk('span', 'pill ' + (cls || ''), t));
    let zh = '', en = '', noteZh = '', noteEn = '';
    if (g.view === 'card' && c) {
      pill(c.level ? stars(c.level) + ' ' + LV[c.level].name.zh : '破冰');
      if (c.kind === 'vote') { pill('觀點碰撞', 'butter'); noteZh = M.vote_hint.zh; noteEn = M.vote_hint.en; }
      else if (c.kind === 'ice') pill('活動', 'butter');
      zh = c.zh; en = c.en;
      if (g.everyone) { noteZh = '同場加映：每個人都回答，從 ' + name(g.cur) + ' 開始。'; noteEn = 'Everyone answers this one, starting with ' + name(g.cur) + '.'; }
    } else if (g.view === 'prop') {
      const p = M.props.find(x => x.id === g.propId);
      pill('道具卡', 'butter'); zh = p.name.zh + '：' + p.desc.zh; en = p.name.en + ': ' + p.desc.en;
    } else if (g.view === 'levelup') {
      const L = LV[g.nextLevel];
      pill('下一層', 'butter'); zh = stars(g.nextLevel) + ' ' + L.name.zh; en = L.name.en; noteZh = L.intro.zh; noteEn = L.intro.en;
    } else {
      pill('收尾', 'butter'); zh = '已經走到最後一層'; en = 'You have reached the last layer.';
      noteZh = '可以再聊一輪，或在這裡收尾。'; noteEn = 'You can talk for another round, or close here.';
    }
    const zhEl = $('#dp-zh'), enEl = $('#dp-en');
    const showZh = set.lang !== 'en', showEn = set.lang !== 'zh', enBig = set.lang === 'en';
    zhEl.textContent = zh; enEl.textContent = en;
    zhEl.className = 'zh ' + (enBig ? 'small' : 'big') + (showZh ? '' : ' hidden');
    enEl.className = 'en ' + (enBig ? 'big' : 'small') + (showEn ? '' : ' hidden');
    const noteEl = $('#dp-note');
    const noteText = set.lang === 'en' ? noteEn : set.lang === 'zh' ? noteZh : (noteZh && noteEn ? noteZh + '\n' + noteEn : noteZh);
    noteEl.textContent = noteText; noteEl.classList.toggle('hidden', !noteText);

    // inline controls inside the card
    const inline = $('#dp-inline'); inline.textContent = '';
    if (g.view === 'card' && g.pick && g.answerer === null) {
      inline.appendChild(mk('p', 'h-label', name(g.cur) + '，請指定一位回答（也可以選自己）'));
      const picks = mk('div', 'picks');
      g.players.forEach((p, i) => {
        const b = mk('button', 'chip', p); b.type = 'button';
        b.addEventListener('click', () => act(() => { g.answerer = i; g.how = 'pick'; g.pick = false; }));
        picks.appendChild(b);
      });
      inline.appendChild(picks);
    }
    if (c && c.kind === 'vote') {
      const b = mk('button', 'tool primary', '3-2-1 一起亮牌'); b.type = 'button';
      b.addEventListener('click', startVote); inline.appendChild(b);
    }
    if (g.view === 'levelup' || g.view === 'final') {
      const b = mk('button', 'tool', '這一層再聊一輪'); b.type = 'button';
      b.addEventListener('click', () => act(() => { g.done = 0; g.sinceProp = 0; drawQuestion(); }));
      inline.appendChild(b);
    }

    // tools and actions
    const isCard = g.view === 'card' && c;
    $('#dp-tools').classList.toggle('hidden', !isCard);
    $('#dp-actions').classList.toggle('hidden', !isCard);
    if (isCard) {
      const on = s.favs.includes(c.id);
      const fav = $('#dp-fav'); fav.setAttribute('aria-pressed', String(on)); fav.textContent = on ? '♥ 已收藏' : '♡ 收藏';
      $('#dp-say').classList.toggle('hidden', !showEn || !('speechSynthesis' in window));
      $('#dp-note-btn').textContent = '💡 記下來' + (g.notes.length ? '（' + g.notes.length + '）' : '');
      $('#dp-proxy').classList.toggle('hidden', isIce || g.everyone || g.pick && g.answerer === null);
      $('#dp-think').classList.toggle('hidden', isIce || !g.cfg.think);
      $('#dp-think').textContent = '想一想（' + g.cfg.think + ' 秒）';
      $('#dp-follow').classList.toggle('hidden', isIce);
      $('#dp-resp').classList.toggle('hidden', isIce);
    }
    $('#dp-next').textContent = g.view === 'prop' ? '好，繼續' : g.view === 'levelup' ? '進入下一層' : g.view === 'final' ? '結束遊戲' : isIce ? '下一個活動' : '說完了，下一位';
    $('#dp-next').disabled = !!(g.view === 'card' && g.pick && g.answerer === null);

    renderHelper();
  }

  /* ---------- closing screen ---------- */
  function liBi(ul, zhT, enT, srcText) {
    const li = mk('li');
    if (set.lang !== 'en') li.appendChild(mk('span', '', zhT));
    if (set.lang !== 'zh') { const e = mk('span', set.lang === 'en' ? '' : 'src', enT); e.style.display = 'block'; li.appendChild(e); }
    if (srcText) li.appendChild(mk('span', 'src', srcText));
    ul.appendChild(li);
  }
  function renderClosing() {
    const C = M.closing, l = set.lang;
    $('#dc-title').textContent = l === 'en' ? C.title.en : C.title.zh;
    const t = $('#dc-text'); t.textContent = ''; bi(t, C.text.zh, C.text.en, 'zh-p', 'en-p');
    $('#dc-lead').textContent = l === 'en' ? C.lead.en : C.lead.zh;
    const prompts = $('#dc-prompts'); prompts.textContent = '';
    (g.closing || []).forEach(i => liBi(prompts, D.closing[i].zh, D.closing[i].en));
    const notes = $('#dc-notes'); notes.textContent = '';
    if (!g.notes.length) notes.appendChild(mk('li', '', '這場沒有記下想法。'));
    g.notes.forEach(nn => { const li = mk('li', '', nn.text); const c = CARD[nn.cardId]; if (c) li.appendChild(mk('span', 'src', '來自：' + c.zh)); notes.appendChild(li); });
    const favs = $('#dc-favs'); favs.textContent = '';
    if (!g.favs.length) favs.appendChild(mk('li', '', '這場沒有收藏題目。'));
    g.favs.forEach(id => liBi(favs, CARD[id].zh, CARD[id].en));
    $('#dc-safety').textContent = M.opening.safety.zh;
    $('#dc-msg').textContent = '';
  }
  function summaryText() {
    const d = new Date(), pad = x => String(x).padStart(2, '0');
    const lines = ['話匣子・深度對話 ' + d.getFullYear() + '/' + pad(d.getMonth() + 1) + '/' + pad(d.getDate()), '玩家：' + g.players.join('、'), ''];
    lines.push('【今天記下的想法】');
    if (!g.notes.length) lines.push('（沒有）');
    g.notes.forEach((nn, i) => { const c = CARD[nn.cardId]; lines.push((i + 1) + '. ' + nn.text + (c ? '\n   來自：' + c.zh : '')); });
    lines.push('', '【收藏的題目】');
    if (!g.favs.length) lines.push('（沒有）');
    g.favs.forEach((id, i) => lines.push((i + 1) + '. ' + CARD[id].zh + '\n   ' + CARD[id].en));
    return lines.join('\n');
  }
  async function copySummary() {
    const text = summaryText(); let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
      try { const ta = mk('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); ok = document.execCommand('copy'); ta.remove(); } catch (e2) {}
    }
    $('#dc-msg').textContent = ok ? '已複製，可以貼到筆記或訊息。' : '這個瀏覽器無法自動複製，請手動選取上方內容。';
  }

  /* ---------- screen switching ---------- */
  function render() {
    ['setup', 'opening', 'play', 'closing'].forEach(p => $('#d-' + p).classList.toggle('hidden', p !== screen));
    if (screen === 'setup') resumeButton();
    else if (screen === 'opening') renderOpening();
    else if (screen === 'play') renderPlay();
    else renderClosing();
  }
  function finish() {
    stopTimers(); helper = null;
    g.closing = shuf(D.closing.map((_, i) => i)).slice(0, 2);
    phase = 'closing'; screen = 'closing'; saveGame(); render(); window.scrollTo({ top: 0 });
  }
  function leaveGame() { g = null; helper = null; stopTimers(); saveGame(); screen = 'setup'; render(); window.scrollTo({ top: 0 }); }

  /* ---------- events ---------- */
  $('#do-start').addEventListener('click', () => {
    phase = 'play'; screen = 'play'; g.level = 0; g.done = 0; g.sinceProp = 0; drawQuestion(); saveGame(); render(); window.scrollTo({ top: 0 });
  });
  $('#do-back').addEventListener('click', () => { screen = 'setup'; render(); window.scrollTo({ top: 0 }); });
  $('#dp-setup').addEventListener('click', () => { stopTimers(); helper = null; saveGame(); screen = 'setup'; render(); window.scrollTo({ top: 0 }); });
  $('#dp-next').addEventListener('click', () => {
    if (g.view === 'final') { finish(); return; }
    act(() => {
      if (g.view === 'card') completeCard();
      else if (g.view === 'prop') resolveProp();
      else if (g.view === 'levelup') { const lv = g.nextLevel; g.nextLevel = null; jump(lv); }
    });
  });
  let endArmed = null;
  $('#dp-end').addEventListener('click', e => {
    const b = e.currentTarget;
    if (endArmed) { clearTimeout(endArmed); endArmed = null; b.textContent = '結束遊戲'; finish(); return; }
    b.textContent = '再按一次，確定結束';
    endArmed = setTimeout(() => { endArmed = null; b.textContent = '結束遊戲'; }, 4000);
  });
  $('#dp-swap').addEventListener('click', () => act(() => { g.cardId = pickCard(g.level).id; }));
  $('#dp-proxy').addEventListener('click', () => setHelper({ type: 'proxy' }));
  $('#dp-think').addEventListener('click', startThink);
  $('#dp-follow').addEventListener('click', () => setHelper({ type: 'tip', kind: 'follow', tip: nextTip('follow') }));
  $('#dp-resp').addEventListener('click', () => setHelper({ type: 'tip', kind: 'resp', tip: nextTip('resp') }));
  $('#dp-note-btn').addEventListener('click', () => setHelper({ type: 'note' }));
  $('#dp-fav').addEventListener('click', () => {
    const id = g.cardId, i = s.favs.indexOf(id);
    if (i >= 0) { s.favs.splice(i, 1); g.favs = g.favs.filter(x => x !== id); }
    else { s.favs.push(id); if (!g.favs.includes(id)) g.favs.push(id); }
    saveFavs(); renderFavs(); saveGame(); renderPlay();
  });
  $('#dp-say').addEventListener('click', () => {
    const c = CARD[g.cardId];
    if (!c || !('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(c.en); u.lang = 'en-US'; u.rate = 0.9; speechSynthesis.speak(u);
  });
  chips($('#dp-lang'), [['both', '中英'], ['zh', '中文'], ['en', 'English']], 'lang', () => { syncLang(); if (screen === 'play') renderPlay(); });
  $('#dc-copy').addEventListener('click', copySummary);
  $('#dc-again').addEventListener('click', leaveGame);
  $('#dc-clear').addEventListener('click', () => { g.notes = []; saveGame(); renderClosing(); $('#dc-msg').textContent = '已清除。'; });

  /* ---------- tabs ---------- */
  const tabQuick = document.getElementById('tab-quick'), tabDeep = document.getElementById('tab-deep'), quick = document.getElementById('quick');
  window.TB_showTab = name => {
    const deepOn = name === 'deep';
    quick.classList.toggle('hidden', deepOn);
    root.classList.toggle('hidden', !deepOn);
    tabQuick.setAttribute('aria-selected', String(!deepOn));
    tabDeep.setAttribute('aria-selected', String(deepOn));
    try { localStorage.setItem(TAB_KEY, deepOn ? 'deep' : 'quick'); } catch (e) {}
    if (!deepOn) stopTimers(); else render();
  };
  tabQuick.addEventListener('click', () => window.TB_showTab('quick'));
  tabDeep.addEventListener('click', () => window.TB_showTab('deep'));

  setupInit();
  let start = 'quick';
  try { if (localStorage.getItem(TAB_KEY) === 'deep') start = 'deep'; } catch (e) {}
  window.TB_showTab(start);
})();
