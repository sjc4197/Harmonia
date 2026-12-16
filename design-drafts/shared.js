/* Harmonia 디자인 시안 공용 로직.
   시안을 실제로 눌러 볼 수 있게 하는 용도이며, 본 구현에서는 src/theory 등으로 새로 작성한다. */
(function () {
  'use strict';

  const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  const LPC = [0, 2, 4, 5, 7, 9, 11];
  const KO = ['도', '레', '미', '파', '솔', '라', '시'];
  const ROOTS = ['C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B'];

  // 음정 = [도수, 반음 수, 이름]
  const IV = {
    '1': [1, 0, '근음'], '2': [2, 2, '장2도'], 'b3': [3, 3, '단3도'], '3': [3, 4, '장3도'],
    '4': [4, 5, '완전4도'], 'b5': [5, 6, '감5도'], '5': [5, 7, '완전5도'], '#5': [5, 8, '증5도'],
    '6': [6, 9, '장6도'], 'bb7': [7, 9, '감7도'], 'b7': [7, 10, '단7도'], '7': [7, 11, '장7도'],
    '9': [9, 14, '장9도'], 'b9': [9, 13, '단9도'], '13': [13, 21, '장13도'],
  };
  const GAP = { 1: '단2도', 2: '장2도', 3: '단3도', 4: '장3도', 5: '완전4도', 6: '증4도', 7: '완전5도' };

  const TYPES = [
    { id: 'M', sym: '', lab: 'M', ko: '메이저', iv: ['1', '3', '5'], desc: '밝고 안정적인 소리. 근음 위에 장3도와 완전5도를 쌓습니다.' },
    { id: 'm', sym: 'm', lab: 'm', ko: '마이너', iv: ['1', 'b3', '5'], desc: '어둡고 차분한 소리. 근음 위에 단3도와 완전5도를 쌓습니다.' },
    { id: 'dim', sym: 'dim', lab: 'dim', ko: '디미니시', iv: ['1', 'b3', 'b5'], desc: '불안하고 긴장된 소리. 단3도를 두 번 쌓습니다.' },
    { id: 'aug', sym: 'aug', lab: 'aug', ko: '어그먼트', iv: ['1', '3', '#5'], desc: '붕 뜨는 듯한 소리. 장3도를 두 번 쌓습니다.' },
    { id: '7', sym: '7', lab: '7', ko: '세븐', iv: ['1', '3', '5', 'b7'], desc: '다음 코드로 넘어가려는 힘이 강한 소리. 메이저 코드에 단7도를 더합니다.' },
    { id: 'maj7', sym: 'maj7', lab: 'maj7', ko: '메이저 세븐', iv: ['1', '3', '5', '7'], desc: '부드럽고 세련된 소리. 메이저 코드에 장7도를 더합니다.' },
    { id: 'm7', sym: 'm7', lab: 'm7', ko: '마이너 세븐', iv: ['1', 'b3', '5', 'b7'], desc: '부드럽고 차분한 소리. 마이너 코드에 단7도를 더합니다.' },
    { id: 'sus4', sym: 'sus4', lab: 'sus4', ko: '서스 포', iv: ['1', '4', '5'], desc: '3도 대신 완전4도를 쓴, 해결을 기다리는 소리.' },
    { id: 'sus2', sym: 'sus2', lab: 'sus2', ko: '서스 투', iv: ['1', '2', '5'], desc: '3도 대신 장2도를 쓴, 열려 있는 소리.' },
    { id: '6', sym: '6', lab: '6', ko: '식스', iv: ['1', '3', '5', '6'], desc: '메이저 코드에 장6도를 더한 포근한 소리.' },
    { id: 'm6', sym: 'm6', lab: 'm6', ko: '마이너 식스', iv: ['1', 'b3', '5', '6'], desc: '마이너 코드에 장6도를 더한 소리.' },
    { id: 'dim7', sym: 'dim7', lab: 'dim7', ko: '디미니시 세븐', iv: ['1', 'b3', 'b5', 'bb7'], desc: '단3도를 세 번 쌓은, 긴장이 가장 강한 소리.' },
    { id: 'm7b5', sym: 'm7♭5', lab: 'm7♭5', ko: '하프 디미니시', iv: ['1', 'b3', 'b5', 'b7'], desc: '마이너 세븐에서 5도를 반음 내린 소리.' },
    { id: 'mM7', sym: 'mM7', lab: 'mM7', ko: '마이너 메이저 세븐', iv: ['1', 'b3', '5', '7'], desc: '마이너 코드에 장7도를 더한 소리.' },
    { id: 'add9', sym: 'add9', lab: 'add9', ko: '애드 나인', iv: ['1', '3', '5', '9'], desc: '메이저 코드에 9도를 더한 맑은 소리.' },
    { id: '9', sym: '9', lab: '9', ko: '나인', iv: ['1', '3', '5', 'b7', '9'], desc: '세븐 코드에 9도를 더한 풍성한 소리.' },
    { id: '7sus4', sym: '7sus4', lab: '7sus4', ko: '세븐 서스 포', iv: ['1', '4', '5', 'b7'], desc: '세븐 코드의 3도를 완전4도로 바꾼 소리.', hidden: true },
    { id: '69', sym: '6(9)', lab: '6(9)', ko: '식스 나인', iv: ['1', '3', '5', '6', '9'], desc: '식스 코드에 9도를 더한 소리.', hidden: true },
    { id: 'm9', sym: 'm9', lab: 'm9', ko: '마이너 나인', iv: ['1', 'b3', '5', 'b7', '9'], desc: '마이너 세븐에 9도를 더한 소리.', hidden: true },
    { id: 'maj9', sym: 'maj9', lab: 'maj9', ko: '메이저 나인', iv: ['1', '3', '5', '7', '9'], desc: '메이저 세븐에 9도를 더한 소리.', hidden: true },
    { id: '7b9', sym: '7(♭9)', lab: '7(♭9)', ko: '세븐 플랫 나인', iv: ['1', '3', '5', 'b7', 'b9'], desc: '세븐 코드에 반음 내린 9도를 더한 소리.', hidden: true },
    { id: '13', sym: '13', lab: '13', ko: '서틴', iv: ['1', '3', '5', 'b7', '9', '13'], desc: '나인 코드에 13도를 더한 소리.', hidden: true },
  ];
  const INV_KO = ['기본 자리', '1전위', '2전위', '3전위', '4전위'];

  const accStr = n => (n > 0 ? '♯'.repeat(n) : '♭'.repeat(-n));
  const pretty = r => r[0] + (r[1] === '#' ? '♯' : r[1] === 'b' ? '♭' : '');
  const prettyDeg = k => k.replace(/b/g, '♭').replace(/#/g, '♯');
  const typeOf = id => TYPES.find(t => t.id === id);
  const A = str => String(str).replace(/[♭♯]/g, m => '<span class="acc">' + m + '</span>');

  function chord(rootName, typeId, inv) {
    const t = typeOf(typeId);
    const li = LETTERS.indexOf(rootName[0]);
    const ra = rootName[1] === '#' ? 1 : rootName[1] === 'b' ? -1 : 0;
    const rootPc = (LPC[li] + ra + 12) % 12;
    let base = 48 + rootPc;
    if (rootPc < 5) base += 12;            // 근음: F3~B3, C4~E4
    let prev = 0;
    const notes = t.iv.map((k, idx) => {
      const [deg, semi, ivKo] = IV[k];
      const l = (li + deg - 1) % 7;
      const a = (((rootPc + semi) % 12 - LPC[l] + 18) % 12) - 6;
      const n = {
        idx, en: LETTERS[l] + accStr(a), ko: KO[l] + accStr(a), deg: prettyDeg(k), ivKo, semi,
        midi: base + semi, pc: (rootPc + semi) % 12, isRoot: idx === 0,
        gapKo: idx ? (GAP[semi - prev] || '') : '',
      };
      prev = semi;
      return n;
    });
    inv = Math.min(inv || 0, notes.length - 1);
    for (let i = 0; i < inv; i++) notes[i].midi += 12;
    if (Math.max.apply(null, notes.map(n => n.midi)) > 83) notes.forEach(n => { n.midi -= 12; });
    return {
      root: rootName, rootEn: pretty(rootName), rootPc, type: t, inv,
      name: pretty(rootName) + t.sym, notes,
      sounding: notes.slice().sort((a, b) => a.midi - b.midi),
    };
  }

  const H = { ROOTS, TYPES, LETTERS, KO, chord, pretty, INV_KO, acc: A };
  const s = H.state = {
    root: 'C', type: 'M', inv: 0,
    tray: [{ root: 'C', type: 'M' }, { root: 'G', type: 'M' }, { root: 'A', type: 'm' }, { root: 'F', type: 'M' }],
    ti: -1,
  };
  const ev = {};
  H.on = (e, f) => { (ev[e] = ev[e] || []).push(f); };
  const emit = (e, a) => (ev[e] || []).forEach(f => f(a));
  H.current = () => chord(s.root, s.type, s.inv);

  /* ---------- 소리 (시안용 합성음. 본 구현은 실제 피아노 샘플) ---------- */
  let ctx, out;
  function audio() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const comp = ctx.createDynamicsCompressor();
      out = ctx.createGain(); out.gain.value = 0.55;
      out.connect(comp); comp.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(midi, delay) {
    const c = audio(), t = c.currentTime + (delay || 0);
    const f = 440 * Math.pow(2, (midi - 69) / 12);
    const g = c.createGain(), lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(f * 7, 10000), t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(f * 1.6, 320), t + 1.3);
    [[1, 'triangle', 0.5], [2, 'sine', 0.2], [3, 'sine', 0.07]].forEach(p => {
      const o = c.createOscillator(), og = c.createGain();
      o.type = p[1]; o.frequency.value = f * p[0]; og.gain.value = p[2];
      o.connect(og); og.connect(g); o.start(t); o.stop(t + 2.4);
    });
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.5, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 2.3);
    g.connect(lp); lp.connect(out);
  }

  /* ---------- 건반 ---------- */
  const piano = H.piano = { el: null, keys: {}, pos: {}, from: 48, to: 83 };
  function buildPiano(el) {
    piano.el = el; el.classList.add('h-piano'); el.innerHTML = '';
    let w = 0;
    for (let m = piano.from; m <= piano.to; m++) w += [1, 3, 6, 8, 10].includes(m % 12) ? 0 : 1;
    el.style.setProperty('--whites', w);
    let i = 0;
    for (let m = piano.from; m <= piano.to; m++) {
      const pc = m % 12, black = [1, 3, 6, 8, 10].includes(pc);
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'key ' + (black ? 'black' : 'white'); b.dataset.midi = m;
      b.style.setProperty('--i', black ? i - 1 : i);
      b.innerHTML = '<span class="key-lbl"><b></b><i></i></span>';
      piano.pos[m] = black
        ? { left: (i / w - 0.29 / w) * 100, width: 0.58 / w * 100 }
        : { left: i / w * 100, width: 100 / w };
      if (!black) {
        const l = LPC.indexOf(pc);
        b.dataset.en = LETTERS[l] + (pc === 0 ? Math.floor(m / 12) - 1 : '');
        b.dataset.ko = KO[l];
        i++;
      }
      b.addEventListener('pointerdown', e => {
        e.preventDefault(); tone(m);
        const n = H.current().notes.find(x => x.midi === m);
        press(m, n ? n.idx : -1);
      });
      piano.keys[m] = b; el.appendChild(b);
    }
  }
  H.keyPos = m => piano.pos[m];
  function press(midi, idx) {
    const el = piano.keys[midi];
    if (el) { el.classList.add('down'); setTimeout(() => el.classList.remove('down'), 240); }
    emit('note', { midi, idx, el, pos: piano.pos[midi] });
  }
  H.play = function () {
    const c = H.current();
    c.sounding.forEach((n, i) => { tone(n.midi, i * 0.055); setTimeout(() => press(n.midi, n.idx), i * 55); });
    emit('play', c);
  };

  /* ---------- 상태 변경 ---------- */
  H.set = function (patch, opt) {
    Object.assign(s, patch);
    if ((patch.root || patch.type) && !(opt && opt.tray)) s.ti = -1;
    if (s.inv > typeOf(s.type).iv.length - 1) s.inv = 0;
    render();
    if (!(opt && opt.quiet)) H.play();
  };
  H.add = function () { s.tray.push({ root: s.root, type: s.type }); s.ti = s.tray.length - 1; render(); emit('add'); };
  H.go = function (i) { s.ti = i; H.set({ root: s.tray[i].root, type: s.tray[i].type, inv: 0 }, { tray: true }); };
  H.step = function (d) {
    const n = s.tray.length; if (!n) return;
    H.go(s.ti < 0 ? (d > 0 ? 0 : n - 1) : (s.ti + d + n) % n);
  };

  /* ---------- 화면 채우기: data-h 속성이 붙은 자리를 채운다 ---------- */
  const $$ = sel => Array.prototype.slice.call(document.querySelectorAll(sel));
  const slot = name => $$('[data-h="' + name + '"]');

  function build() {
    slot('roots').forEach(el => {
      el.innerHTML = ROOTS.map(r =>
        '<button type="button" class="root-btn" data-root="' + r + '" data-kind="' +
        (r[1] === '#' ? 'sharp' : r[1] === 'b' ? 'flat' : 'nat') + '">' + A(pretty(r)) + '</button>').join('');
      el.addEventListener('click', e => { const b = e.target.closest('.root-btn'); if (b) H.set({ root: b.dataset.root }); });
    });
    slot('types').forEach(el => {
      el.innerHTML = TYPES.filter(t => !t.hidden).map(t =>
        '<button type="button" class="type-btn" data-type="' + t.id + '"><span class="t-sym">' + A(t.lab) +
        '</span><span class="t-ko">' + t.ko + '</span></button>').join('');
      el.addEventListener('click', e => { const b = e.target.closest('.type-btn'); if (b) H.set({ type: b.dataset.type }); });
    });
    slot('inv').forEach(el => el.addEventListener('click', e => {
      const b = e.target.closest('.inv-btn'); if (b) H.set({ inv: +b.dataset.inv });
    }));
    slot('tray').forEach(el => el.addEventListener('click', e => {
      const b = e.target.closest('.chip'); if (b) H.go(+b.dataset.i);
    }));
    slot('play').forEach(el => el.addEventListener('click', () => H.play()));
    slot('add').forEach(el => el.addEventListener('click', () => H.add()));
    slot('prev').forEach(el => el.addEventListener('click', () => H.step(-1)));
    slot('next').forEach(el => el.addEventListener('click', () => H.step(1)));
    slot('piano').forEach(buildPiano);
    document.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') { e.preventDefault(); H.step(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); H.step(-1); }
      else if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); H.play(); }
    });
  }

  function render() {
    const c = H.current();
    slot('name').forEach(el => {
      el.innerHTML = '<span class="nm-l">' + c.root[0] + '</span>' +
        (c.root[1] ? '<span class="nm-a acc">' + (c.root[1] === '#' ? '♯' : '♭') + '</span>' : '') +
        (c.type.sym ? '<span class="nm-s">' + A(c.type.sym) + '</span>' : '');
    });
    slot('typename').forEach(el => { el.textContent = c.type.ko; });
    slot('desc').forEach(el => { el.textContent = c.type.desc; });
    slot('formula').forEach(el => { el.innerHTML = c.notes.map(n => '<span class="fx">' + A(n.deg) + '</span>').join(''); });
    slot('notes').forEach(el => {
      el.innerHTML = c.notes.map(n =>
        '<li class="note' + (n.isRoot ? ' root' : '') + '" style="--n:' + n.idx + '" data-gap="' + n.gapKo + '">' +
        '<span class="note-deg">' + A(n.deg) + '</span><span class="note-en">' + A(n.en) + '</span>' +
        '<span class="note-ko">' + A(n.ko) + '</span><span class="note-iv">' + n.ivKo + '</span></li>').join('');
    });
    slot('inv').forEach(el => {
      el.innerHTML = c.notes.map((n, i) => i > 3 ? '' :
        '<button type="button" class="inv-btn" data-inv="' + i + '" aria-pressed="' + (i === c.inv) + '">' + INV_KO[i] + '</button>').join('');
    });
    slot('tray').forEach(el => {
      el.innerHTML = s.tray.map((t, i) =>
        '<button type="button" class="chip" data-i="' + i + '"' + (i === s.ti ? ' aria-current="true"' : '') + '>' +
        '<span class="chip-n">' + (i + 1) + '</span><span class="chip-t">' + A(pretty(t.root) + typeOf(t.type).sym) + '</span></button>').join('');
    });
    slot('count').forEach(el => { el.textContent = (s.ti < 0 ? '–' : s.ti + 1) + ' / ' + s.tray.length; });
    $$('.root-btn').forEach(b => b.setAttribute('aria-pressed', b.dataset.root === s.root));
    $$('.type-btn').forEach(b => b.setAttribute('aria-pressed', b.dataset.type === s.type));
    if (piano.el) {
      Object.keys(piano.keys).forEach(m => {
        const k = piano.keys[m], n = c.notes.find(x => x.midi === +m);
        k.classList.toggle('on', !!n); k.classList.toggle('root', !!(n && n.isRoot));
        k.style.setProperty('--n', n ? c.sounding.indexOf(n) : 0);
        k.querySelector('b').innerHTML = n ? A(n.en) : (k.dataset.en || '');
        k.querySelector('i').innerHTML = n ? A(n.ko) : (k.dataset.ko || '');
      });
    }
    emit('change', c);
  }

  H.init = function () {
    // 주소 끝에 #루트-유형-전위 를 붙이면 그 코드로 연다 (예: #Db-dim7-1)
    const h = decodeURIComponent(location.hash.slice(1)).split('-');
    if (ROOTS.includes(h[0]) && typeOf(h[1])) { s.root = h[0]; s.type = h[1]; s.inv = +h[2] || 0; }
    build(); render();
  };
  if (typeof window !== 'undefined') window.Harmonia = H;
  if (typeof module !== 'undefined') module.exports = H;
})();
