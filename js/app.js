// =====================================================================
// ReproScience AR — app shell, screens and navigation (hash router)
// =====================================================================
import { SUBTOPICS, CHAPTER, byId } from './content.js';
import { db } from './db.js';
import { I } from './icons.js';

export const ABOUT = {
  app: 'ReproScience AR',
  by: 'Aziz',
  note: 'Final Year Project prototype · Multimedia',
};

const root = document.getElementById('app');
let cleanup = null;              // dispose() of the current screen (camera, WebGL…)
let progress = { topics: {}, attempts: [] };

// ------------------------------------------------------------ utilities
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (sel, el = root) => el.querySelector(sel);
const $$ = (sel, el = root) => [...el.querySelectorAll(sel)];
const go = (hash) => { location.hash = hash; };

function toast(msg, ms = 2200) {
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('show');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), ms);
}

// Topic progress: 4 steps — Learn, 3D/AR card, Animation, Quiz (≥3/5)
function steps(id) {
  const t = progress.topics[id] || {};
  return {
    learn: !!t.viewed,
    ar: !!(t.scanned || t.explored),
    anim: !!t.animWatched,
    quiz: (t.bestScore || 0) >= 3,
  };
}
function pct(id) { const s = steps(id); return Math.round((Object.values(s).filter(Boolean).length / 4) * 100); }
function overall() { return Math.round(SUBTOPICS.reduce((a, s) => a + pct(s.id), 0) / SUBTOPICS.length); }

async function mark(id, patch) {
  try { progress = await db.saveTopic(id, patch); } catch (e) { console.warn(e); }
}

function ring(p, color, size = 44) {
  const r = 18, c = 2 * Math.PI * r;
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 44 44">
    <circle cx="22" cy="22" r="${r}" stroke="#E7EAF0" stroke-width="5" fill="none"/>
    <circle cx="22" cy="22" r="${r}" stroke="${color}" stroke-width="5" fill="none" stroke-linecap="round"
      stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p / 100)}" transform="rotate(-90 22 22)"/>
    <text x="22" y="26" text-anchor="middle" font-size="11" font-weight="700" fill="#1C2333">${p}%</text></svg>`;
}

function nav(active) {
  const item = (hash, icon, label, key) =>
    `<a href="#/${hash}" class="nav-item ${active === key ? 'active' : ''}">${icon}<span>${label}</span></a>`;
  return `<nav class="bottom-nav">
    ${item('home', I.home, 'Home', 'home')}
    ${item('cards', I.cards, 'AR Cards', 'cards')}
    <a href="#/scan" class="nav-scan" aria-label="Scan AR card">${I.scan}</a>
    ${item('progress', I.chart, 'Progress', 'progress')}
    ${item('profile', I.user, 'Profile', 'profile')}
  </nav>`;
}

function topbar(title, back = '#/home', extra = '') {
  return `<header class="topbar"><a class="icon-btn" href="${back}" aria-label="Back">${I.back}</a>
    <h1>${esc(title)}</h1>${extra || '<span class="icon-btn ghost"></span>'}</header>`;
}

// ------------------------------------------------------------ screens
const screens = {};

screens.login = () => {
  const local = db.mode === 'local';
  root.innerHTML = `
  <div class="screen login">
    <div class="login-hero">
      <div class="logo">${I.cube}</div>
      <h1>ReproScience <span>AR</span></h1>
      <p>${esc(CHAPTER.title)} · ${esc(CHAPTER.subtitle)}</p>
    </div>
    <div class="card login-card">
      <div class="seg" role="tablist">
        <button class="on" data-tab="login">Log in</button><button data-tab="register">Register</button>
      </div>
      <form id="authForm" autocomplete="on">
        <label class="field reg-only" hidden>Full name<input name="name" autocomplete="name" placeholder="e.g. Nur Aisyah"></label>
        <label class="field">Email<input name="email" type="email" autocomplete="email" required placeholder="student@email.com"></label>
        <label class="field">Password<input name="pass" type="password" minlength="6" required autocomplete="current-password" placeholder="At least 6 characters"></label>
        <p class="err" id="authErr"></p>
        <button class="btn primary block" type="submit" id="authBtn">Log in</button>
      </form>
      <div class="or"><span>or</span></div>
      <button class="btn ghost block" id="guestBtn">Continue as guest</button>
    </div>
    <p class="mode-note">${local ? `${I.phone} Local demo mode: use a guest account or fictional credentials. Scores stay on this device.` : `${I.cloud} Online mode: synced with Firebase.`}</p>
  </div>`;
  let tab = 'login';
  $$('.seg button').forEach((b) => b.onclick = () => {
    tab = b.dataset.tab;
    $$('.seg button').forEach((x) => x.classList.toggle('on', x === b));
    $$('.reg-only').forEach((x) => (x.hidden = tab !== 'register'));
    $('[name=name]').required = tab === 'register';
    $('#authBtn').textContent = tab === 'login' ? 'Log in' : 'Create account';
    $('[name=pass]').autocomplete = tab === 'login' ? 'current-password' : 'new-password';
  });
  $('#authForm').onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const btn = $('#authBtn'); btn.disabled = true; $('#authErr').textContent = '';
    try {
      if (tab === 'login') await db.login(f.get('email'), f.get('pass'));
      else await db.register(f.get('name').trim(), f.get('email'), f.get('pass'));
      go('#/home');
    } catch (err) { $('#authErr').textContent = err.message; }
    btn.disabled = false;
  };
  $('#guestBtn').onclick = async () => {
    const name = prompt('What is your name?', '') || 'Guest';
    try { await db.guest(name.slice(0, 30)); go('#/home'); } catch (err) { $('#authErr').textContent = err.message; }
  };
};

screens.home = () => {
  const u = db.user();
  const first = (u.name || 'Student').split(' ')[0];
  const next = SUBTOPICS.find((s) => pct(s.id) < 100) || SUBTOPICS[0];
  root.innerHTML = `
  <div class="screen has-nav">
    <div class="brand-strip"><span class="brand-mark">${I.cube}</span><strong>ReproScience <em>AR</em></strong><span class="grade">FORM 1</span></div>
    <header class="home-head">
      <div><p class="muted">Hi, ${esc(first)} 👋</p><h1>Let’s explore<br>Reproduction</h1></div>
      ${ring(overall(), '#4F8FE8', 58)}
    </header>
    <section class="chapter-banner"><span>SCIENCE / CHAPTER 04</span><h2>Discover the<br>science of life.</h2><p>Explore reproduction through interactive lessons and augmented reality.</p><a href="#/topic/${next.id}" class="chapter-cta">Start learning →</a><div class="chapter-art" aria-hidden="true">${I.cube}</div></section>
    <div class="quick-grid"><a class="quick-tile" href="#/scan">${I.scan}<strong>Scan AR</strong><small>Bring cards to life</small></a><a class="quick-tile" href="#/topic/${next.id}/3d">${I.cube}<strong>Explore 3D</strong><small>Rotate and discover</small></a><a class="quick-tile" href="#/glossary">${I.book}<strong>Glossary</strong><small>Science vocabulary</small></a></div>
    <a class="scan-banner" href="#/scan">
      <div><strong>Scan an AR card</strong><span>Point your camera at a printed card to see it come alive in 3D</span></div>
      <div class="scan-ico">${I.scan}</div>
    </a>
    <div class="continue card" style="--c:${next.color}">
      <span class="pill" style="background:${next.color}">${next.id}</span>
      <div><small class="muted">Continue learning</small><strong>${esc(next.title)}</strong></div>
      <a class="btn small" href="#/topic/${next.id}">Go</a>
    </div>
    <h2 class="section-title">${esc(CHAPTER.title)} <small>${SUBTOPICS.length} subtopics</small></h2>
    <div class="topic-list">
      ${SUBTOPICS.map((s) => `
        <a class="topic-card" href="#/topic/${s.id}" style="--c:${s.color}">
          <div class="num">${s.id}</div>
          <div class="txt"><strong>${esc(s.title)}</strong><span>${esc(s.short)}</span></div>
          ${ring(pct(s.id), s.color, 44)}
        </a>`).join('')}
    </div>
  </div>${nav('home')}`;
};

screens.topic = async (id, tab = 'learn') => {
  const s = byId(id);
  if (!s) return go('#/home');
  const st = steps(id);
  const tabs = [['learn', 'Learn', I.book], ['3d', '3D Model', I.cube], ['quiz', 'Quiz', I.quiz]];
  root.innerHTML = `
  <div class="screen topic" style="--c:${s.color}">
    <div class="topic-hero">
      ${topbar(`Subtopic ${s.id}`)}
      <h1>${esc(s.title)}</h1>
      <div class="step-row">
        ${[['learn', 'Learn'], ['ar', '3D / AR'], ['anim', 'Animation'], ['quiz', 'Quiz']].map(([k, l]) => `<span class="${st[k] ? 'done' : ''}">${st[k] ? I.check : ''}${l}</span>`).join('')}
      </div>
      <div class="ar-actions">
        <a class="ar-btn" href="#/ar/${s.id}">${I.ar}<span><strong>AR Animation</strong><small>${esc(s.anim.title)}</small></span></a>
        <a class="ar-btn alt" href="#/scan">${I.scan}<span><strong>Scan card</strong><small>Card ${s.card + 1} of 7</small></span></a>
      </div>
    </div>
    <div class="tabs">${tabs.map(([k, l, ic]) => `<a href="#/topic/${s.id}/${k}" class="${tab === k ? 'on' : ''}">${ic}${l}</a>`).join('')}</div>
    <div id="tabBody" class="tab-body"></div>
  </div>`;
  const body = $('#tabBody');
  if (tab === 'learn') {
    body.innerHTML = `
      <div class="card objectives"><h3>Learning objectives</h3><ul>${s.objectives.map((o) => `<li>${esc(o)}</li>`).join('')}</ul></div>
      ${s.sections.map((sec) => `<section class="card lesson">
        <h3>${esc(sec.heading)}</h3>
        ${sec.text ? `<p>${esc(sec.text)}</p>` : ''}
        ${sec.bullets ? `<ul>${sec.bullets.map((b) => `<li>${fmt(b)}</li>`).join('')}</ul>` : ''}
      </section>`).join('')}
      <div class="next-row">
        <a class="btn ghost" href="#/topic/${s.id}/3d">${I.cube} See it in 3D</a>
        <a class="btn primary" href="#/topic/${s.id}/quiz">${I.quiz} Take the quiz</a>
      </div>`;
    if (!st.learn) mark(id, { viewed: true });
  } else if (tab === '3d') {
    body.innerHTML = `
      <div class="viewer-wrap card">
        <div id="viewer" class="viewer"><div class="loading">Loading 3D model…</div></div>
        <div class="viewer-tools">
          <button class="chip on" id="lblBtn">${I.tag} Labels</button>
          ${s.ar.model === 'female-system' ? `<button class="chip" id="varBtn">${I.swap} Show male</button>` : ''}
          <span class="muted small">Drag to rotate · pinch to zoom</span>
        </div>
      </div>
      <div class="card part-info" id="partInfo"><strong>Tap a part of the model</strong><p class="muted">${esc(s.ar.caption)}</p></div>`;
    const { mountViewer } = await import('./viewer.js');
    const v = await mountViewer($('#viewer'), s, {
      onPart: (p) => showPart($('#partInfo'), p, s),
    });
    $('#viewer .loading')?.remove();
    cleanup = () => v.dispose();
    let lbl = true;
    $('#lblBtn').onclick = (e) => { lbl = !lbl; v.setLabels(lbl); e.currentTarget.classList.toggle('on', lbl); };
    const vb = $('#varBtn');
    if (vb) { let i = 0; vb.onclick = () => { i = 1 - i; v.setVariant(i); vb.innerHTML = `${I.swap} Show ${i ? 'female' : 'male'}`; }; }
    if (!steps(id).ar) mark(id, { explored: true });
  } else {
    const t = progress.topics[id] || {};
    body.innerHTML = `
      <div class="card quiz-intro">
        <div class="quiz-ico">${I.quiz}</div>
        <h3>${s.quiz.length} questions</h3>
        <p class="muted">Score at least 3 to complete this subtopic.</p>
        ${t.attempts ? `<p>Best score: <strong>${t.bestScore}/${s.quiz.length}</strong> · Attempts: ${t.attempts}</p>` : ''}
        <a class="btn primary block" href="#/quiz/${s.id}">${t.attempts ? 'Try again' : 'Start quiz'}</a>
      </div>`;
  }
};

function fmt(b) {
  // bold the term before the first ":" e.g. "Testis: produces…"
  const i = b.indexOf(':');
  return i > 0 && i < 48 ? `<strong>${esc(b.slice(0, i))}</strong>${esc(b.slice(i))}` : esc(b);
}

function showPart(el, p, s) {
  if (!el) return;
  if (!p) { el.innerHTML = `<strong>Tap a part of the model</strong><p class="muted">${esc(s.ar.caption)}</p>`; return; }
  el.innerHTML = `<strong>${esc(p.name)}</strong><p>${esc(p.info || '')}</p>`;
  el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
}

// --------------------------------------------- AR animation (camera view)
screens.ar = async (id) => {
  const s = byId(id);
  if (!s) return go('#/home');
  root.innerHTML = `
  <div class="screen arview" style="--c:${s.color}">
    <div id="arStage" class="ar-stage"></div>
    <header class="ar-top">
      <a class="icon-btn dark" href="#/topic/${s.id}" aria-label="Close">${I.close}</a>
      <div class="ar-title"><small>${s.id} · AR Animation</small><strong>${esc(s.anim.title)}</strong></div>
      <button class="icon-btn dark" id="lblBtn" aria-label="Labels">${I.tag}</button>
    </header>
    <p class="ar-hint" id="hint">Drag to rotate · Pinch to zoom · Tap a part</p>
    <div class="ar-sheet">
      <p class="caption" id="caption">${esc(s.anim.steps[0].text)}</p>
      <div class="timeline"><div class="bar" id="bar"></div>
        ${s.anim.steps.map((st) => `<i style="left:${(st.at / 12) * 100}%"></i>`).join('')}</div>
      <div class="ar-controls">
        <button class="icon-btn" id="restart" aria-label="Restart">${I.restart}</button>
        <button class="play" id="play" aria-label="Pause">${I.pause}</button>
        <a class="icon-btn" href="#/topic/${s.id}/quiz" aria-label="Quiz">${I.quiz}</a>
      </div>
      <p class="part-line" id="partLine"></p>
    </div>
  </div>`;
  const { mountARAnimation } = await import('./viewer.js');
  let stepIdx = -1, watched = !!(progress.topics[id] || {}).animWatched;
  const v = await mountARAnimation($('#arStage'), s, {
    onCamera: (ok) => { if (!ok) { $('#arStage').classList.add('nocam'); $('#hint').textContent = 'Camera not available: showing the 3D animation only'; } },
    onTime: (t, d) => {
      $('#bar').style.width = `${(t / d) * 100}%`;
      let i = 0; s.anim.steps.forEach((st, k) => { if (t >= st.at) i = k; });
      if (i !== stepIdx) { stepIdx = i; const c = $('#caption'); c.textContent = s.anim.steps[i].text; c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); }
    },
    onLoop: () => { if (!watched) { watched = true; mark(id, { animWatched: true }); toast('Animation completed ✓'); } },
    onPart: (p) => { $('#partLine').innerHTML = p ? `<strong>${esc(p.name)}:</strong> ${esc(p.info)}` : ''; },
  });
  cleanup = () => v.dispose();
  v.setLabels(false);
  let lbl = false;
  $('#lblBtn').onclick = (e) => { lbl = !lbl; v.setLabels(lbl); e.currentTarget.classList.toggle('on', lbl); };
  $('#play').onclick = (e) => { const p = v.toggle(); e.currentTarget.innerHTML = p ? I.pause : I.play; };
  $('#restart').onclick = () => { v.restart(); $('#play').innerHTML = I.pause; };
  setTimeout(() => $('#hint')?.classList.add('fade'), 3500);
};

// --------------------------------------------- AR card scanner
screens.scan = async () => {
  root.innerHTML = `
  <div class="screen arview scan">
    <div id="scanStage" class="ar-stage"></div>
    <header class="ar-top">
      <a class="icon-btn dark" href="#/home" aria-label="Close">${I.close}</a>
      <div class="ar-title"><small>AR Scanner</small><strong>Scan a ReproScience card</strong></div>
      <a class="icon-btn dark" href="#/cards" aria-label="Cards">${I.cards}</a>
    </header>
    <div class="scan-frame" id="frame"><i></i><i></i><i></i><i></i><p id="status">Starting camera…</p></div>
    <div class="ar-sheet found" id="sheet" hidden>
      <div class="found-head"><span class="pill" id="fPill"></span><strong id="fTitle"></strong></div>
      <p class="caption" id="fCap"></p>
      <div class="timeline" id="fTime" hidden><div class="bar" id="fBar"></div></div>
      <div class="chips">
        <button class="chip on" id="sLbl">${I.tag} Labels</button>
        <button class="chip" id="sVar" hidden>${I.swap} Show male</button>
        <button class="chip" id="sAnim">${I.play} Animation</button>
        <a class="chip" id="sOpen">${I.book} Lesson</a>
      </div>
    </div>
  </div>`;
  const { mountScanner } = await import('./scan.js');
  let sc, variant = 0, labels = true;
  const status = $('#status');
  try {
    sc = await mountScanner($('#scanStage'), {
      onFound: (s, slot) => {
        $('#frame').classList.add('hide');
        const sh = $('#sheet'); sh.hidden = false; sh.style.setProperty('--c', s.color);
        $('#fPill').textContent = s.id; $('#fPill').style.background = s.color;
        $('#fTitle').textContent = s.title;
        $('#fCap').textContent = slot.mode === 'anim' ? s.anim.steps[0].text : s.ar.caption;
        $('#sOpen').href = `#/topic/${s.id}`;
        $('#sVar').hidden = s.ar.model !== 'female-system' || slot.mode === 'anim';
        $('#sAnim').innerHTML = slot.mode === 'anim' ? `${I.cube} 3D model` : `${I.play} Animation`;
        $('#fTime').hidden = slot.mode !== 'anim';
        if (!steps(s.id).ar || !(progress.topics[s.id] || {}).scanned) mark(s.id, { scanned: true });
        navigator.vibrate?.(30);
      },
      onLost: () => { $('#sheet').hidden = true; $('#frame').classList.remove('hide'); status.textContent = 'Card lost. Point at a card again'; },
      onPart: (p) => {
        const cur = sc.current; if (!cur) return;
        $('#fCap').innerHTML = p ? `<strong>${esc(p.name)}:</strong> ${esc(p.info)}` : esc(cur.sub.ar.caption);
      },
      onAnimTime: (t, d) => {
        const cur = sc.current; if (!cur) return;
        $('#fBar').style.width = `${(t / d) * 100}%`;
        let i = 0; cur.sub.anim.steps.forEach((st, k) => { if (t >= st.at) i = k; });
        const txt = cur.sub.anim.steps[i].text;
        if ($('#fCap').textContent !== txt && !$('#fCap').querySelector('strong')) $('#fCap').textContent = txt;
        if (t > d - 0.2 && !cur.recordedAnimation) { cur.recordedAnimation = true; mark(cur.sub.id, { animWatched: true }); }
      },
    });
    status.textContent = 'Point the camera at an AR card';
  } catch (e) {
    console.error(e);
    status.innerHTML = `Camera could not start.<br><small>${esc(e.message || e)}<br>Allow camera access, and open the app over https:// (or localhost).</small>`;
    return;
  }
  cleanup = () => sc.dispose();
  $('#sLbl').onclick = (e) => { labels = !labels; sc.setLabels(labels); e.currentTarget.classList.toggle('on', labels); };
  $('#sVar').onclick = (e) => { variant = 1 - variant; sc.setVariant(variant); e.currentTarget.innerHTML = `${I.swap} Show ${variant ? 'female' : 'male'}`; };
  $('#sAnim').onclick = (e) => {
    const on = sc.toggleAnimation();
    const cur = sc.current;
    if (!cur) return;
    e.currentTarget.innerHTML = on ? `${I.cube} 3D model` : `${I.play} Animation`;
    $('#fTime').hidden = !on;
    $('#sVar').hidden = on || cur.sub.ar.model !== 'female-system';
    $('#fCap').textContent = on ? cur.sub.anim.steps[0].text : cur.sub.ar.caption;
  };
};

// --------------------------------------------- Quiz
screens.quiz = (id) => {
  const s = byId(id);
  if (!s) return go('#/home');
  const qs = [...s.quiz].sort(() => Math.random() - 0.5);
  let i = 0, score = 0;
  const render = () => {
    const q = qs[i];
    root.innerHTML = `
    <div class="screen quiz" style="--c:${s.color}">
      ${topbar(`Quiz ${s.id}`, `#/topic/${s.id}/quiz`, `<span class="q-count">${i + 1}/${qs.length}</span>`)}
      <div class="q-progress"><div style="width:${(i / qs.length) * 100}%"></div></div>
      <div class="q-body">
        <p class="muted small">${esc(s.title)}</p>
        <h2>${esc(q.q)}</h2>
        <div class="options">${q.options.map((o, k) => `<button class="opt" data-k="${k}"><b>${'ABCD'[k]}</b><span>${esc(o)}</span></button>`).join('')}</div>
        <div class="feedback" id="fb" hidden></div>
      </div>
    </div>`;
    $$('.opt').forEach((b) => b.onclick = () => {
      const k = +b.dataset.k, ok = k === q.answer;
      if (ok) score++;
      $$('.opt').forEach((x) => { x.disabled = true; const kk = +x.dataset.k; if (kk === q.answer) x.classList.add('right'); else if (kk === k) x.classList.add('wrong'); });
      const fb = $('#fb'); fb.hidden = false; fb.className = `feedback ${ok ? 'ok' : 'no'}`;
      fb.innerHTML = `<strong>${ok ? 'Correct! 🎉' : 'Not quite.'}</strong><p>${esc(q.explain)}</p>
        <button class="btn primary block" id="nextBtn">${i + 1 < qs.length ? 'Next question' : 'See my score'}</button>`;
      navigator.vibrate?.(ok ? 20 : [30, 40, 30]);
      $('#nextBtn').onclick = () => { i++; i < qs.length ? render() : finish(); };
      fb.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  };
  const finish = async () => {
    try { progress = await db.addAttempt(id, score, qs.length); } catch (e) { console.warn(e); }
    const pass = score >= 3;
    const best = (progress.topics[id] || {}).bestScore || score;
    const nextSub = SUBTOPICS[SUBTOPICS.indexOf(s) + 1];
    root.innerHTML = `
    <div class="screen quiz" style="--c:${s.color}">
      ${topbar(`Quiz ${s.id}`, `#/topic/${s.id}`)}
      <div class="result card">
        ${ring(Math.round((score / qs.length) * 100), s.color, 120)}
        <h2>${score}/${qs.length} ${pass ? 'Well done!' : 'Keep trying!'}</h2>
        <p class="muted">${pass ? 'You have completed the quiz for this subtopic.' : 'Score 3 or more to complete this subtopic. Review the lesson and try again.'}</p>
        <p class="small">Best score: <strong>${best}/${qs.length}</strong></p>
        <div class="stars">${[0, 1, 2].map((k) => `<span class="${score >= [3, 4, 5][k] ? 'on' : ''}">${I.star}</span>`).join('')}</div>
        <a class="btn primary block" href="#/quiz/${s.id}?r=${Date.now()}">Try again</a>
        ${nextSub ? `<a class="btn ghost block" href="#/topic/${nextSub.id}">Next: ${esc(nextSub.id)} ${esc(nextSub.title)}</a>` : `<a class="btn ghost block" href="#/progress">View my progress</a>`}
      </div>
    </div>`;
  };
  render();
};

// --------------------------------------------- Progress
screens.progress = () => {
  const done = SUBTOPICS.filter((s) => pct(s.id) === 100).length;
  const totalBest = SUBTOPICS.reduce((a, s) => a + ((progress.topics[s.id] || {}).bestScore || 0), 0);
  const totalQ = SUBTOPICS.reduce((a, s) => a + s.quiz.length, 0);
  const scanned = SUBTOPICS.filter((s) => (progress.topics[s.id] || {}).scanned).length;
  root.innerHTML = `
  <div class="screen has-nav">
    <header class="page-head"><h1>My Progress</h1><p class="muted">${esc(CHAPTER.title)}</p></header>
    <div class="stats">
      <div class="stat card">${ring(overall(), '#4F8FE8', 64)}<span>Overall</span></div>
      <div class="stat card"><b>${done}/7</b><span>Subtopics done</span></div>
      <div class="stat card"><b>${totalBest}/${totalQ}</b><span>Best quiz marks</span></div>
      <div class="stat card"><b>${scanned}/7</b><span>Cards scanned</span></div>
    </div>
    <h2 class="section-title">Subtopics</h2>
    <div class="prog-list">
      ${SUBTOPICS.map((s) => {
        const st = steps(s.id), t = progress.topics[s.id] || {};
        return `<a class="prog-row card" href="#/topic/${s.id}" style="--c:${s.color}">
          <span class="pill" style="background:${s.color}">${s.id}</span>
          <div class="grow"><strong>${esc(s.title)}</strong>
            <div class="dots">${[['learn', 'Learn'], ['ar', '3D/AR'], ['anim', 'Anim'], ['quiz', 'Quiz']].map(([k, l]) => `<span class="${st[k] ? 'on' : ''}">${l}</span>`).join('')}</div>
          </div>
          <div class="score">${t.attempts ? `${t.bestScore}/${s.quiz.length}` : '-'}</div>
        </a>`;
      }).join('')}
    </div>
    ${progress.attempts.length ? `<h2 class="section-title">Recent quiz attempts</h2>
      <div class="card attempts">${progress.attempts.slice(0, 8).map((a) => `<div><span>${esc(a.id)} ${esc((byId(a.id) || {}).title || '')}</span><b>${a.score}/${a.total}</b><small>${new Date(a.at).toLocaleDateString()}</small></div>`).join('')}</div>` : ''}
  </div>${nav('progress')}`;
};

// --------------------------------------------- Printable AR cards
screens.cards = () => {
  root.innerHTML = `
  <div class="screen has-nav">
    <header class="page-head"><h1>AR Cards</h1><p class="muted">Print these cards, then tap the scan button and point your camera at a card.</p></header>
    <div class="card tips">
      <p>${I.info} <strong>Tips:</strong> print in colour on A4 (or show the card on another screen), keep the card flat, and use good lighting.</p>
      <div class="row"><a class="btn primary" href="assets/cards/ReproScience-AR-Cards.pdf" target="_blank" rel="noopener">${I.print} Open printable PDF</a></div>
    </div>
    <div class="card-grid">
      ${SUBTOPICS.map((s) => `<figure class="print-card"><a href="assets/cards/card-${s.card + 1}.png" target="_blank" rel="noopener"><img src="assets/cards/card-${s.card + 1}.png" alt="AR card ${s.id}" loading="lazy"></a><figcaption>${s.id} ${esc(s.title)}</figcaption></figure>`).join('')}
    </div>
  </div>${nav('cards')}`;
};

// --------------------------------------------- Profile
screens.profile = () => {
  const u = db.user();
  const initials = (u.name || 'S').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  root.innerHTML = `
  <div class="screen has-nav">
    <header class="page-head profile-head">
      <div class="avatar">${esc(initials)}</div>
      <h1>${esc(u.name)}</h1>
      <p class="muted">${u.guest ? 'Guest account' : esc(u.email)}</p>
      <span class="badge">${db.mode === 'local' ? 'Local demo database' : 'Firebase cloud database'}</span>
    </header>
    <div class="card menu">
      <a href="#/glossary">${I.book}<span>Learning glossary</span></a>
      <a href="#/guide">${I.scan}<span>How to use AR</span></a>
      <a href="#/cards">${I.cards}<span>Printable AR cards</span></a>
      <a href="#/progress">${I.chart}<span>My progress</span></a>
      <button id="resetBtn">${I.trash}<span>Reset my progress</span></button>
      <button id="outBtn">${I.logout}<span>Log out</span></button>
    </div>
    <div class="card about">
      <h3>About</h3>
      <p><strong>${esc(ABOUT.app)}</strong>: an augmented reality learning app for ${esc(CHAPTER.title)} (${esc(CHAPTER.subtitle)}).</p>
      <p class="muted small">${esc(ABOUT.note)} · by ${esc(ABOUT.by)}<br>Built with three.js and MindAR (WebAR).</p>
    </div>
  </div>${nav('profile')}`;
  $('#outBtn').onclick = async () => { await db.logout(); go('#/login'); };
  $('#resetBtn').onclick = async () => {
    if (!confirm('Reset all your progress and quiz scores?')) return;
    await db.resetProgress(); progress = await db.getProgress(); toast('Progress reset'); screens.profile();
  };
};

screens.glossary = () => {
  const terms = [['Asexual reproduction','Reproduction without fusion of gametes.'],['Embryo','Early stage of development after fertilisation.'],['Fertilisation','Fusion of male and female gametes.'],['Foetus','Developing unborn baby after the embryonic stage.'],['Gamete','Reproductive cell, such as sperm or ovum.'],['Implantation','Attachment of the early embryo to the uterine lining.'],['Menstruation','Shedding of the uterine lining.'],['Ovulation','Release of an ovum from an ovary.'],['Placenta','Organ that enables exchange of substances between mother and foetus.'],['Pollination','Transfer of pollen from anther to stigma.'],['Zygote','Cell formed by fusion of gametes.']];
  root.innerHTML = `<div class="screen has-nav">${topbar('Glossary')}<p class="muted">Explore key scientific vocabulary.</p><label class="field">Search terms<input id="termSearch" type="search" placeholder="e.g. pollination"></label><div id="terms" class="topic-list"></div></div>${nav('home')}`;
  const render = () => { const q = $('#termSearch').value.toLowerCase(); $('#terms').innerHTML = terms.filter(t => t.join(' ').toLowerCase().includes(q)).map(t => `<article class="card"><h3>${esc(t[0])}</h3><p>${esc(t[1])}</p></article>`).join('') || '<p>No matching terms.</p>'; }; $('#termSearch').oninput = render; render();
};
screens.guide = () => { root.innerHTML = `<div class="screen has-nav">${topbar('AR quick guide')}<div class="card lesson"><h3>1. Prepare a card</h3><p>Print a marker or display it on a second screen.</p><a class="btn ghost" href="#/cards">Open AR cards</a></div><div class="card lesson"><h3>2. Scan the image</h3><p>Allow camera access on an HTTPS website. Keep the full card visible in good lighting.</p></div><div class="card lesson"><h3>3. Explore</h3><p>Tap model parts for explanations or select Animation. Camera-overlay animations are not surface-tracked AR.</p><a class="btn primary" href="#/scan">Open scanner</a></div><div class="card lesson"><h3>No camera?</h3><p>Open any lesson and select 3D Model instead.</p></div></div>${nav('home')}`; };

// ------------------------------------------------------------ router
async function route() {
  if (cleanup) { try { await cleanup(); } catch (e) { console.warn(e); } cleanup = null; }
  const [path] = location.hash.replace(/^#\/?/, '').split('?');
  const [name, a, b] = path.split('/');
  const user = db.user();
  if (!user && name !== 'login') return go('#/login');
  if (user && (!name || name === 'login')) return go('#/home');
  if (user) { try { progress = await db.getProgress(); } catch (e) { console.warn(e); } }
  const fn = screens[name] || screens.home;
  document.body.dataset.screen = name;
  window.scrollTo(0, 0);
  try { await fn(a, b); } catch (e) { console.error(e); toast("This view could not load. Try again or return home."); }
}

async function start() {
  try { await db.init(); } catch (e) { console.error('Database init failed', e); toast('Database offline: using this device only'); }
  window.addEventListener('hashchange', route);
  route();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
start();
