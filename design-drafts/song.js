/* 노래 화면 시안용: 예시 곡과 흉내 낸 재생. 본 구현에서는 새로 작성한다.
   가사는 시안을 위해 지어낸 문장이다. */
(function () {
  'use strict';
  const H = window.Harmonia;
  const SONG = {
    title: '예시 곡', bpm: 96, beats: 4,
    lines: [
      { bars: 'C | G | Am | F' },
      { bars: 'F | G | Em | Am', ja: '窓の外に朝が来る', ko: '창밖에 아침이 온다' },
      { bars: 'F | G | C | C', ja: '眠い目をこすりながら', ko: '졸린 눈을 비비면서' },
      { bars: 'F | G | Em | Am', ja: '白い鍵盤に指を置く', ko: '하얀 건반에 손가락을 올려' },
      { bars: 'Dm7 | G7 | C | C7', ja: '最初の音が部屋に響く', ko: '첫 소리가 방에 울린다' },
      { bars: 'F | G | Em | Am', ja: '間違えてもかまわない', ko: '틀려도 괜찮아' },
      { bars: 'Dm7 | G | C | C', ja: 'もう一度ゆっくり弾こう', ko: '한 번 더 천천히 치자' },
      { bars: 'Am | F | G | C', ja: '昨日より少しだけ', ko: '어제보다 조금 더' },
      { bars: 'F G | Em Am | Dm7 G7 | C', ja: '遠くまで届くように', ko: '멀리까지 닿도록' },
    ],
  };
  const TYPE = { '': 'M', m: 'm', '7': '7', maj7: 'maj7', m7: 'm7', sus4: 'sus4' };
  const parse = sym => { const m = /^([A-G][#b]?)(.*)$/.exec(sym); return { root: m[1], type: TYPE[m[2]], name: H.pretty(m[1]) + m[2] }; };
  const bars = [];
  SONG.lines.forEach((ln, li) => {
    ln.index = li;
    ln.cells = ln.bars.split('|').map((txt, bi) => {
      const b = { line: li, idx: bars.length, inLine: bi, chords: txt.trim().split(/\s+/).map(parse) };
      bars.push(b); return b;
    });
  });
  const total = bars.length * SONG.beats;
  const st = { playing: false, beat: 0, t0: 0, sound: false };
  const subs = [];
  let lastChord = '';

  function info() {
    const beat = ((st.beat % total) + total) % total;
    const bi = Math.floor(beat / SONG.beats), bar = bars[bi], frac = beat / SONG.beats - bi;
    const ci = Math.min(bar.chords.length - 1, Math.floor(frac * bar.chords.length));
    let next = null;
    for (let k = bi * 8 + ci + 1, n = 0; n < 40 && !next; k++, n++) {
      const b = bars[Math.floor(k / 8) % bars.length], c = b.chords[k % 8];
      if (c && c.name !== bar.chords[ci].name) next = c;
      if (!c) k = (Math.floor(k / 8) + 1) * 8 - 1;
    }
    return { beat, bi, bar, frac, ci, chord: bar.chords[ci], next, beatInBar: Math.floor(beat % SONG.beats), line: SONG.lines[bar.line] };
  }
  function frame(now) {
    if (st.playing) st.beat = (now - st.t0) / 1000 * SONG.bpm / 60;
    const i = info(), key = i.chord.name;
    if (key !== lastChord) {
      lastChord = key;
      H.set({ root: i.chord.root, type: i.chord.type, inv: 0 }, { quiet: !(st.playing && st.sound) });
    }
    subs.forEach(f => f(i));
    requestAnimationFrame(frame);
  }
  const Song = window.Song = {
    data: SONG, bars, state: st, info,
    on: f => subs.push(f),
    chordHtml: c => H.acc(c.name),
    barHtml: b => b.chords.map(c => '<span class="ch">' + H.acc(c.name) + '</span>').join(''),
    toggle() { st.playing = !st.playing; st.t0 = performance.now() - st.beat * 60000 / SONG.bpm; sync(); },
    seek(barIdx) { st.beat = barIdx * SONG.beats; st.t0 = performance.now() - st.beat * 60000 / SONG.bpm; },
    start() {
      H.init();
      document.querySelectorAll('[data-s="play"]').forEach(b => b.addEventListener('click', Song.toggle));
      document.querySelectorAll('[data-s="rew"]').forEach(b => b.addEventListener('click', () => Song.seek(0)));
      document.querySelectorAll('.tog').forEach(b => b.addEventListener('click', () => {
        const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on);
        if (b.dataset.s === 'sound') st.sound = on;
      }));
      document.addEventListener('click', e => { const b = e.target.closest('[data-bar]'); if (b) Song.seek(+b.dataset.bar); });
      document.addEventListener('keydown', e => { if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); Song.toggle(); } });
      Song.on(i => {
        document.querySelectorAll('[data-s="bar"]').forEach(el => { el.textContent = i.bi + 1; });
        document.querySelectorAll('[data-s="next"]').forEach(el => { const h = i.next ? H.acc(i.next.name) : '–'; if (el.innerHTML !== h) el.innerHTML = h; });
        document.querySelectorAll('.beatdots').forEach(el => [...el.children].forEach((d, n) => d.classList.toggle('on', st.playing && n === i.beatInBar)));
      });
      sync();
      if (location.hash === '#play') Song.toggle();
      else if (/^#bar/.test(location.hash)) st.beat = +location.hash.slice(4) * SONG.beats;
      requestAnimationFrame(frame);
    },
  };
  function sync() { document.querySelectorAll('[data-s="play"]').forEach(b => { b.textContent = st.playing ? '일시정지' : '재생'; }); }
})();
