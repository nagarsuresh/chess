/*!
 * Gambit — application controller.
 * Board rendering & interaction, Pip's personality, the coach, review mode and persistence.
 */
(function () {
  'use strict';

  const Core = window.ChessCore;
  const AI = window.ChessAI;
  const Pieces = window.GambitPieces;
  const Openings = window.GambitOpenings;
  const Sound = window.GambitSound;
  const Confetti = window.GambitConfetti;
  const { Game, sqName, colorOf, opposite, START_FEN } = Core;
  const MATE = AI.MATE;

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  // ---------------------------------------------------------------------------
  // Configuration
  // ---------------------------------------------------------------------------
  const SETTINGS_KEY = 'gambit.settings.v1';
  const GAME_KEY = 'gambit.game.v1';

  const DEFAULT_SETTINGS = {
    board: 'walnut', theme: 'dark', side: 'w',
    legal: true, coach: true, feedback: true, evalBar: true, coords: true, sound: true,
    welcomed: false
  };

  const BOARDS = [
    { id: 'walnut', name: 'Walnut', light: '#eedfc2', dark: '#b38862' },
    { id: 'slate', name: 'Slate', light: '#dfe5eb', dark: '#8697a9' },
    { id: 'sage', name: 'Sage', light: '#ebeed8', dark: '#7f9b6c' },
    { id: 'midnight', name: 'Midnight', light: '#c5ccd9', dark: '#58668a' }
  ];

  const TOGGLES = [
    ['legal', 'Show legal moves', 'Dots mark where the selected piece can go'],
    ['coach', 'Danger alerts', 'Highlight your pieces that can be captured'],
    ['feedback', 'Move feedback', 'The coach rates every move you make'],
    ['evalBar', 'Evaluation bar', 'See who is ahead at a glance'],
    ['coords', 'Board coordinates', 'Show files and ranks on the board'],
    ['sound', 'Sound effects', 'Soft wooden clicks and chimes']
  ];

  const QUALITY = {
    best: { label: 'Best move', sym: '★', color: 'var(--c-best)', text: 'Exactly what the coach would play. Well found!' },
    excellent: { label: 'Excellent', sym: '!', color: 'var(--c-excellent)', text: 'Very close to the top choice. Great feel for the position.' },
    good: { label: 'Good move', sym: '✓', color: 'var(--c-good)', text: 'Solid and sensible. {best} was slightly more precise.' },
    book: { label: 'Book move', sym: 'book', color: 'var(--c-book)', text: 'A well-known opening move that strong players use too.' },
    inaccuracy: { label: 'Inaccuracy', sym: '?!', color: 'var(--c-inaccuracy)', text: 'Not bad, but {best} was stronger.' },
    mistake: { label: 'Mistake', sym: '?', color: 'var(--c-mistake)', text: 'This gives Pip a chance. {best} was better.' },
    blunder: { label: 'Blunder', sym: '??', color: 'var(--c-blunder)', text: 'Ouch. {best} was the move here.' }
  };
  const QUALITY_ORDER = ['best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'blunder'];

  const TIPS = {
    opening: [
      'Control the center: pawns and pieces on <b>e4, d4, e5 and d5</b> are powerful.',
      'Develop your knights and bishops early, and try not to move the same piece twice.',
      'Castle early to tuck your king safely behind its pawns.',
      'Bringing your queen out too early makes it a target for Pip\'s pieces.'
    ],
    middlegame: [
      'Before every move, ask yourself: <b>what is Pip threatening?</b>',
      'Look for <b>checks, captures and threats</b>, in that order.',
      'Rooks love open files. Connect them and bring them to the action.',
      'Keep your pieces protected. Loose pieces are easy targets.'
    ],
    endgame: [
      'In the endgame your king is a fighter. Bring it toward the center.',
      'Passed pawns must be pushed! Escort them with your king.',
      'When you are ahead in material, trade pieces, not pawns.'
    ]
  };

  const LINES = {
    hello: ["Hi, I'm Pip! I'm still learning too. Let's have fun!", 'Ready when you are. Good luck!', 'Ooh, a new game! I love new games.'],
    helloBlack: ["I'll go first then. Here goes…", 'White pieces for me? Neat! Let me think…'],
    botCapture: ["Yum! I'll take that.", 'Thanks for the snack!', 'Gotcha!', 'Mine now!'],
    playerCapture: ['Hey! I needed that.', "Oops, didn't see that coming.", 'Ouch!', 'Well spotted…'],
    botCheck: ['Check! Watch your king.', 'Check!', 'Your king looks a little lonely. Check!'],
    playerCheck: ['Yikes, check!', 'Eek! My king!', 'Okay, okay, I see it.'],
    botCastle: ['Safety first: castling!', 'Tucking my king away.'],
    playerBlunder: ['Hmm, are you sure about that?', 'Ooh, is that a gift?', 'Interesting choice…'],
    playerBest: ['Nice move!', "Ooh, that's a good one.", "You're getting the hang of this!"],
    hint: ['Psst, asking the coach for help?', 'No peeking at my plans!', 'The coach is on your side, huh?'],
    undo: ['Taking it back? No problem.', 'Do-over! Sure.', "Let's pretend that never happened."],
    botWin: ['Checkmate! Good game. Rematch?', 'I won? I actually won!'],
    playerWin: ['You got me! Well played.', "Checkmate… I'll get you next time!"],
    draw: ['A draw. Nicely fought!', 'Nobody wins, nobody loses!'],
    promote: ['A new queen? No fair!', 'Whoa, a promotion!'],
    botPromote: ['Look, my pawn grew up!'],
    resign: ['Good game! Want to try again?']
  };

  const PIECE_POINTS = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  const PIECE_NAMES = Pieces.NAMES;

  const PIP_SVG =
    '<svg viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="pipbg" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0" stop-color="#4a5d7e"/><stop offset="1" stop-color="#222b3c"/></linearGradient></defs>' +
    '<circle cx="24" cy="24" r="24" fill="url(#pipbg)"/>' +
    '<g transform="translate(4 3.4) scale(.4)" fill="#f4eee2" stroke="#1d2433" stroke-width="3" stroke-linejoin="round">' +
    '<path d="M41 45C41 60 34 70 29 80H71C66 70 59 60 59 45Z"/><circle cx="50" cy="28" r="12.5"/>' +
    '<rect x="35.5" y="39" width="29" height="7.5" rx="3.75"/><rect x="21" y="79" width="58" height="11" rx="3.5"/></g>' +
    '<circle cx="22.2" cy="14.2" r="1" fill="#1d2433"/><circle cx="25.8" cy="14.2" r="1" fill="#1d2433"/>' +
    '<path d="M22.4 16.2q1.6 1.3 3.2 0" fill="none" stroke="#1d2433" stroke-width=".9" stroke-linecap="round"/></svg>';

  const YOU_SVG =
    '<svg viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="youbg" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0" stop-color="#f0cb84"/><stop offset="1" stop-color="#b3812c"/></linearGradient></defs>' +
    '<circle cx="24" cy="24" r="24" fill="url(#youbg)"/>' +
    '<circle cx="24" cy="19" r="7.5" fill="#fff8ea"/><path d="M10.5 40c2-7.5 7.4-11 13.5-11s11.5 3.5 13.5 11" fill="#fff8ea"/></svg>';

  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------
  const S = {
    settings: loadSettings(),
    game: new Game(),
    player: 'w',
    orientation: 'w',
    fens: [START_FEN],
    view: null,         // ply being reviewed (null = live position)
    selected: -1,
    targets: [],
    thinking: false,
    token: 0,           // bumps on undo/new game to cancel stale async work
    analysis: {},       // ply -> Promise<scored moves>
    notes: {},          // ply -> coach verdict for the player's move made at that ply
    evals: { 0: 0 },    // ply -> centipawns from White's point of view
    over: null,
    hint: null,
    hintsUsed: 0,
    pieceEls: new Map(),
    drag: null,
    promo: null
  };

  // ---------------------------------------------------------------------------
  // Background engine (Web Worker with main-thread fallback)
  // ---------------------------------------------------------------------------
  const Engine = (function () {
    let worker = null, seq = 0;
    const pending = new Map();
    function fallbackAll() {
      pending.forEach((p, id) => { pending.delete(id); p.resolve(AI.run(p.type, p.fen)); });
    }
    try {
      if (window.Worker && location.protocol !== 'file:') {
        worker = new Worker('js/worker.js');
        worker.onmessage = (e) => {
          const p = pending.get(e.data.id);
          if (p) { pending.delete(e.data.id); p.resolve(e.data.result); }
        };
        worker.onerror = (e) => {
          if (e && e.preventDefault) e.preventDefault();
          try { worker.terminate(); } catch (_) { /* ignore */ }
          worker = null;
          fallbackAll();
        };
      }
    } catch (_) { worker = null; }
    return {
      run(type, fen) {
        return new Promise((resolve) => {
          if (worker) {
            const id = ++seq;
            pending.set(id, { resolve, type, fen });
            worker.postMessage({ id, type, fen });
          } else {
            setTimeout(() => resolve(AI.run(type, fen)), 20);
          }
        });
      }
    };
  })();

  // ---------------------------------------------------------------------------
  // Elements
  // ---------------------------------------------------------------------------
  const boardEl = $('board');
  const squaresEl = $('squares');
  const piecesEl = $('pieces');
  const arrowsEl = $('arrows');
  const badgesEl = $('badges');
  const promoEl = $('promo');
  const movesEl = $('moves');
  const sqEls = new Array(64);

  // ---------------------------------------------------------------------------
  // Settings & persistence
  // ---------------------------------------------------------------------------
  function loadSettings() {
    try {
      const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null');
      return Object.assign({}, DEFAULT_SETTINGS, raw || {});
    } catch (_) {
      return Object.assign({}, DEFAULT_SETTINGS);
    }
  }
  function saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(S.settings)); } catch (_) { /* private mode */ }
  }
  function saveGame() {
    try {
      localStorage.setItem(GAME_KEY, JSON.stringify({
        v: 1,
        player: S.player,
        orientation: S.orientation,
        moves: S.game.history.map((h) => ({ from: h.from, to: h.to, promotion: h.promotion })),
        notes: S.notes,
        evals: S.evals,
        over: S.over,
        hintsUsed: S.hintsUsed
      }));
    } catch (_) { /* ignore */ }
  }
  function restoreGame() {
    try {
      const data = JSON.parse(localStorage.getItem(GAME_KEY) || 'null');
      if (!data || data.v !== 1 || !Array.isArray(data.moves)) return false;
      const g = new Game();
      const fens = [g.fen()];
      for (const m of data.moves) {
        if (!g.move(m)) return false;
        fens.push(g.fen());
      }
      S.game = g;
      S.fens = fens;
      S.player = data.player === 'b' ? 'b' : 'w';
      S.orientation = data.orientation === 'b' ? 'b' : 'w';
      S.notes = data.notes || {};
      S.evals = data.evals || { 0: 0 };
      S.hintsUsed = data.hintsUsed || 0;
      const st = g.status();
      S.over = data.over || (st.over ? st : null);
      return true;
    } catch (_) {
      return false;
    }
  }

  function applySettings() {
    const html = document.documentElement;
    html.dataset.theme = S.settings.theme;
    html.dataset.board = S.settings.board;
    boardEl.classList.toggle('no-coords', !S.settings.coords);
    Sound.setEnabled(S.settings.sound);
    const btn = $('btnSound');
    btn.innerHTML = `<svg class="ic"><use href="#${S.settings.sound ? 'i-sound' : 'i-mute'}"/></svg>`;
    btn.setAttribute('aria-label', S.settings.sound ? 'Mute sounds' : 'Unmute sounds');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', S.settings.theme === 'light' ? '#f2eee6' : '#0c1117');
  }

  // ---------------------------------------------------------------------------
  // Geometry helpers
  // ---------------------------------------------------------------------------
  function visual(sq) {
    const r = sq >> 3, c = sq & 7;
    return S.orientation === 'w' ? [c, r] : [7 - c, 7 - r];
  }
  function sqFromPoint(x, y) {
    const rect = boardEl.getBoundingClientRect();
    const c = Math.floor(((x - rect.left) / rect.width) * 8);
    const r = Math.floor(((y - rect.top) / rect.height) * 8);
    if (c < 0 || c > 7 || r < 0 || r > 7) return -1;
    return S.orientation === 'w' ? r * 8 + c : (7 - r) * 8 + (7 - c);
  }
  function displayPly() { return S.view === null ? S.game.history.length : S.view; }
  function displayGame() { return S.view === null ? S.game : new Game(S.fens[S.view]); }
  function isLive() { return S.view === null; }
  function isPlayersTurn() { return !S.over && !S.thinking && S.game.turn === S.player; }
  function isInteractive() { return isLive() && isPlayersTurn() && !S.promo; }
  function moverOfPly(i) { return i % 2 === 0 ? 'w' : 'b'; }

  // ---------------------------------------------------------------------------
  // Board construction
  // ---------------------------------------------------------------------------
  function buildSquares() {
    squaresEl.innerHTML = '';
    for (let vr = 0; vr < 8; vr++) {
      for (let vc = 0; vc < 8; vc++) {
        const sq = S.orientation === 'w' ? vr * 8 + vc : (7 - vr) * 8 + (7 - vc);
        const el = document.createElement('div');
        const dark = ((sq >> 3) + (sq & 7)) % 2 === 1;
        el.className = 'sq ' + (dark ? 'dark' : 'light');
        el.dataset.sq = sq;
        let html = '<span class="dot"></span>';
        if (vc === 0) html += `<span class="coord rank">${8 - (sq >> 3)}</span>`;
        if (vr === 7) html += `<span class="coord file">${'abcdefgh'[sq & 7]}</span>`;
        el.innerHTML = html;
        sqEls[sq] = el;
        squaresEl.appendChild(el);
      }
    }
  }

  function placeEl(el, sq) {
    const [c, r] = visual(sq);
    el.style.transform = `translate(${c * 100}%, ${r * 100}%)`;
    el.dataset.sq = sq;
  }

  function createPieceEl(p) {
    const el = document.createElement('div');
    el.className = 'piece';
    el.dataset.piece = p;
    el.innerHTML = Pieces.svg(p);
    return el;
  }

  /** Reconcile piece elements with a board array, animating moves, captures and promotions. */
  function syncPieces(board, animate) {
    const old = S.pieceEls;
    const next = new Map();
    const unmatched = [];
    for (let s = 0; s < 64; s++) {
      const p = board[s];
      if (!p) continue;
      const el = old.get(s);
      if (el && el.dataset.piece === p) { next.set(s, el); old.delete(s); }
      else unmatched.push(s);
    }
    for (const s of unmatched) {
      const p = board[s];
      let el = null, bestKey = -1, bestD = 99;
      old.forEach((oel, os) => {
        if (oel.dataset.piece !== p) return;
        const d = Math.abs((os >> 3) - (s >> 3)) + Math.abs((os & 7) - (s & 7));
        if (d < bestD) { bestD = d; bestKey = os; }
      });
      if (bestKey >= 0) { el = old.get(bestKey); old.delete(bestKey); }
      else if ((s >> 3) === 0 || (s >> 3) === 7) {
        // Promotion: slide the pawn in, then reveal the new piece.
        const pawn = p === p.toUpperCase() ? 'P' : 'p';
        old.forEach((oel, os) => {
          if (el || oel.dataset.piece !== pawn) return;
          if (Math.abs((os >> 3) - (s >> 3)) === 1 && Math.abs((os & 7) - (s & 7)) <= 1) {
            el = oel; old.delete(os);
            el.dataset.piece = p;
            const swap = () => { el.innerHTML = Pieces.svg(p); el.classList.remove('appear'); void el.offsetWidth; el.classList.add('appear'); };
            if (animate) setTimeout(swap, 190); else swap();
          }
        });
      }
      if (!el) {
        el = createPieceEl(p);
        el.classList.add('instant');
        placeEl(el, s);
        piecesEl.appendChild(el);
        if (animate) el.classList.add('appear');
        void el.offsetWidth;
        el.classList.remove('instant');
        next.set(s, el);
        continue;
      }
      if (!animate) el.classList.add('instant');
      el.classList.add('lift');
      placeEl(el, s);
      next.set(s, el);
      const moved = el;
      setTimeout(() => moved.classList.remove('lift'), 280);
      if (!animate) { void el.offsetWidth; el.classList.remove('instant'); }
    }
    old.forEach((el) => {
      if (animate) { el.classList.add('vanish'); setTimeout(() => el.remove(), 380); }
      else el.remove();
    });
    next.forEach((el, s) => {
      const [c, r] = visual(s);
      const want = `translate(${c * 100}%, ${r * 100}%)`;
      if (el.style.transform !== want && !el.classList.contains('dragging')) {
        if (!animate) el.classList.add('instant');
        placeEl(el, s);
        if (!animate) { void el.offsetWidth; el.classList.remove('instant'); }
      }
    });
    S.pieceEls = next;
  }

  // ---------------------------------------------------------------------------
  // Coach helpers
  // ---------------------------------------------------------------------------
  function hangingSquares(g, color) {
    const out = [];
    const them = opposite(color);
    const val = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 99 };
    for (let s = 0; s < 64; s++) {
      const p = g.board[s];
      if (!p || colorOf(p) !== color) continue;
      const t = p.toLowerCase();
      if (t === 'k') continue;
      const att = g.attackers(s, them);
      if (!att.length) continue;
      const def = g.attackers(s, color);
      const minAtt = Math.min.apply(null, att.map((a) => val[a.toLowerCase()]));
      if (!def.length || minAtt < val[t]) out.push(s);
    }
    return out.sort((a, b) => val[g.board[b].toLowerCase()] - val[g.board[a].toLowerCase()]);
  }

  function winPct(cp) {
    const c = Math.max(-1500, Math.min(1500, cp));
    return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * c)) - 1);
  }

  function setEval(ply, score, mover) {
    S.evals[ply] = mover === 'w' ? score : -score;
    if (displayPly() === ply) renderEval();
  }

  function classify(ply, rec, list, fenBefore, sans) {
    const played = list.find((x) => x.from === rec.from && x.to === rec.to && (x.promotion || null) === (rec.promotion || null));
    if (!played) return;
    const best = list[0];
    const drop = Math.max(0, winPct(best.score) - winPct(played.score));
    const cpLoss = Math.max(0, best.score - played.score);
    let cls;
    if (ply < 16 && Openings.isBook(sans)) cls = 'book';
    else if (cpLoss <= 12) cls = 'best';
    else if (drop < 2) cls = 'excellent';
    else if (drop < 5) cls = 'good';
    else if (drop < 10) cls = 'inaccuracy';
    else if (drop < 17) cls = 'mistake';
    else cls = 'blunder';

    const acc = cls === 'book' ? 100 : Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * drop) - 3.1669));
    let bestSan = null;
    if (cls !== 'best' && cls !== 'book') {
      const g = new Game(fenBefore);
      const m = g.findMove(best);
      if (m) bestSan = g.san(m);
    }
    let detail = null;
    if (cls === 'mistake' || cls === 'blunder') {
      const after = new Game(S.fens[ply + 1] || fenBefore);
      const hang = hangingSquares(after, rec.color);
      if (hang.length) {
        const p = after.board[hang[0]];
        detail = `Your ${PIECE_NAMES[p.toLowerCase()]} on <b>${sqName(hang[0])}</b> can now be captured.`;
      }
    }
    S.notes[ply] = { cls, acc: Math.round(acc), bestSan, detail };
    setEval(ply + 1, played.score, rec.color);
    render();
    if (S.settings.feedback) {
      if (cls === 'blunder' && Math.random() < 0.6) say('playerBlunder', 900);
      else if (cls === 'best' && Math.random() < 0.18) say('playerBest', 900);
    }
    saveGame();
  }

  // ---------------------------------------------------------------------------
  // Game flow
  // ---------------------------------------------------------------------------
  function newGame(side) {
    S.token++;
    S.game = new Game();
    S.player = side === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : (side === 'b' ? 'b' : 'w');
    S.orientation = S.player;
    S.fens = [S.game.fen()];
    S.view = null;
    S.selected = -1;
    S.targets = [];
    S.thinking = false;
    S.analysis = {};
    S.notes = {};
    S.evals = { 0: 0 };
    S.over = null;
    S.hint = null;
    S.hintsUsed = 0;
    closePromotion();
    hideBubble();
    buildSquares();
    render(true);
    Sound.start();
    saveGame();
    setTimeout(() => say(S.player === 'w' ? 'hello' : 'helloBlack'), 350);
    nextTurn();
  }

  function nextTurn() {
    if (S.over) return;
    if (S.game.turn === S.player) startPlayerTurn();
    else botTurn();
  }

  function requestAnalysis(ply) {
    if (S.analysis[ply]) return S.analysis[ply];
    const token = S.token;
    const mover = S.game.turn;
    S.analysis[ply] = Engine.run('analyze', S.fens[ply]).then((list) => {
      if (token !== S.token) return null;
      if (list && list.length) setEval(ply, list[0].score, mover);
      return list;
    });
    return S.analysis[ply];
  }

  function startPlayerTurn() {
    requestAnalysis(S.game.history.length);
    render();
  }

  function botTurn() {
    S.thinking = true;
    const token = S.token;
    const started = performance.now();
    const delay = 650 + Math.random() * 700;
    render();
    Engine.run('bot', S.game.fen()).then((mv) => {
      const wait = Math.max(0, delay - (performance.now() - started));
      setTimeout(() => {
        if (token !== S.token) return;
        S.thinking = false;
        const rec = mv && S.game.move(mv);
        if (!rec) { render(); return; }
        afterMove(rec, true, true);
      }, wait);
    });
  }

  function afterMove(rec, byBot, animate) {
    S.fens.push(S.game.fen());
    S.selected = -1;
    S.targets = [];
    S.hint = null;
    const st = S.game.status();
    if (st.over) {
      S.over = st;
      S.evals[S.game.history.length] = st.winner ? (st.winner === 'w' ? MATE : -MATE) : 0;
    }
    playMoveSound(rec);
    render(animate);
    if (byBot) reactToBot(rec);
    else reactToPlayer(rec);
    saveGame();
    if (st.over) finishGame();
    else nextTurn();
  }

  function tryMove(from, to, animate) {
    const legal = S.game.legalMoves().filter((m) => m.from === from && m.to === to);
    if (!legal.length) return false;
    if (legal.some((m) => m.promotion)) { openPromotion(from, to); return true; }
    playerMove({ from, to }, animate);
    return true;
  }

  function playerMove(input, animate) {
    const ply = S.game.history.length;
    const fenBefore = S.fens[ply];
    const analysis = requestAnalysis(ply);
    const rec = S.game.move(input);
    if (!rec) return;
    const sans = S.game.history.map((h) => h.san);
    const token = S.token;
    afterMove(rec, false, animate);
    // Always rate the move (the summary uses it); display respects the feedback setting.
    analysis.then((list) => {
      if (token !== S.token || !list || !list.length) return;
      classify(ply, rec, list, fenBefore, sans);
    });
  }

  function playMoveSound(rec) {
    if (rec.san.indexOf('#') >= 0) { Sound.capture(); return; }
    if (rec.promotion) Sound.promote();
    else if (rec.flag === 'k' || rec.flag === 'q') Sound.castle();
    else if (rec.captured) Sound.capture();
    else Sound.move();
    if (rec.san.indexOf('+') >= 0) {
      setTimeout(() => Sound.check(), 60);
      boardEl.classList.remove('in-check-pulse');
      void boardEl.offsetWidth;
      boardEl.classList.add('in-check-pulse');
    }
  }

  function reactToBot(rec) {
    if (S.over) return;
    if (rec.san.indexOf('+') >= 0) say('botCheck');
    else if (rec.promotion) say('botPromote');
    else if (rec.captured) { if (Math.random() < 0.6) say('botCapture'); }
    else if ((rec.flag === 'k' || rec.flag === 'q') && Math.random() < 0.7) say('botCastle');
  }

  function reactToPlayer(rec) {
    if (S.over) return;
    if (rec.san.indexOf('+') >= 0) say('playerCheck');
    else if (rec.promotion) say('promote');
    else if (rec.captured && Math.random() < 0.55) say('playerCapture');
  }

  function finishGame() {
    const st = S.over;
    S.thinking = false;
    S.selected = -1;
    S.targets = [];
    const won = st.winner === S.player;
    const lost = st.winner && !won;
    setTimeout(() => {
      if (won) { Sound.win(); Confetti.celebrate(); say('playerWin'); }
      else if (lost) { Sound.lose(); say(st.reason === 'resignation' ? 'resign' : 'botWin'); }
      else { Sound.draw(); say('draw'); }
    }, 280);
    setTimeout(showGameOver, won ? 1300 : 1000);
    render();
    saveGame();
  }

  function undo() {
    const playerMoves = S.game.history.filter((h) => h.color === S.player).length;
    if (!playerMoves) { toast('Nothing to take back yet', 'i-undo'); return; }
    S.token++;
    S.thinking = false;
    S.over = null;
    S.view = null;
    closeModal('overModal');
    closePromotion();
    do { S.game.undo(); } while (S.game.history.length && S.game.turn !== S.player);
    const ply = S.game.history.length;
    S.fens.length = ply + 1;
    Object.keys(S.notes).forEach((k) => { if (+k >= ply) delete S.notes[k]; });
    Object.keys(S.evals).forEach((k) => { if (+k > ply) delete S.evals[k]; });
    S.analysis = {};
    S.selected = -1;
    S.targets = [];
    S.hint = null;
    Sound.move();
    render(true);
    if (Math.random() < 0.6) say('undo');
    saveGame();
    nextTurn();
  }

  function hint() {
    if (S.over) return;
    if (!isLive()) goTo(S.game.history.length);
    if (!isPlayersTurn()) { toast('Wait for Pip to finish its move', 'i-bulb'); return; }
    const token = S.token, ply = S.game.history.length;
    const btn = $('btnHint');
    btn.classList.add('busy');
    btn.disabled = true;
    Engine.run('hint', S.game.fen()).then((res) => {
      btn.classList.remove('busy');
      if (token !== S.token || ply !== S.game.history.length || !res) { renderControls(); return; }
      const m = S.game.findMove(res);
      if (!m) { renderControls(); return; }
      S.hint = { from: m.from, to: m.to };
      S.hintsUsed++;
      selectSquare(m.from);
      const san = S.game.san(m);
      Sound.hint();
      toast(`Coach suggests <b>${esc(san)}</b>`, 'i-bulb');
      if (Math.random() < 0.45) say('hint');
      render();
      saveGame();
    });
  }

  function resign() {
    if (S.over || !S.game.history.length) return;
    openModal('confirmModal');
  }

  function doResign() {
    closeModal('confirmModal');
    S.token++;
    S.thinking = false;
    S.view = null;
    S.over = { over: true, result: S.player === 'w' ? '0-1' : '1-0', reason: 'resignation', winner: opposite(S.player) };
    finishGame();
  }

  function flip() {
    S.orientation = opposite(S.orientation);
    buildSquares();
    render(true);
    saveGame();
  }

  function goTo(ply) {
    const max = S.game.history.length;
    ply = Math.max(0, Math.min(max, ply));
    const prev = displayPly();
    if (ply === prev && (ply === max) === isLive()) return;
    S.view = ply === max ? null : ply;
    S.selected = -1;
    S.targets = [];
    closePromotion(true);
    if (ply === prev + 1) playMoveSoundQuiet(S.game.history[ply - 1]);
    else Sound.move();
    render(true);
  }

  function playMoveSoundQuiet(rec) {
    if (rec.captured) Sound.capture(); else Sound.move();
  }

  // ---------------------------------------------------------------------------
  // Selection & pointer interaction
  // ---------------------------------------------------------------------------
  function selectSquare(sq) {
    S.selected = sq;
    S.targets = S.game.legalMoves().filter((m) => m.from === sq);
    renderMarks();
  }
  function deselect() {
    if (S.selected < 0) return;
    S.selected = -1;
    S.targets = [];
    renderMarks();
  }

  function onPointerDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    Sound.unlock();
    if (S.promo) return;
    if (!isLive()) { goTo(S.game.history.length); return; }
    if (!isInteractive()) return;
    const sq = sqFromPoint(e.clientX, e.clientY);
    if (sq < 0) return;
    const p = S.game.board[sq];
    if (S.selected >= 0 && S.targets.some((m) => m.to === sq)) {
      S.drag = { clickMove: true, sq };
      return;
    }
    if (p && colorOf(p) === S.player) {
      const was = S.selected === sq;
      selectSquare(sq);
      const el = S.pieceEls.get(sq);
      S.drag = { from: sq, el, x0: e.clientX, y0: e.clientY, active: false, was, over: -1 };
      try { boardEl.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      e.preventDefault();
    } else {
      deselect();
    }
  }

  function onPointerMove(e) {
    const d = S.drag;
    if (!d || !d.el) return;
    if (!d.active) {
      if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 4) return;
      d.active = true;
      d.el.classList.add('dragging');
      boardEl.classList.add('dragging');
    }
    const rect = boardEl.getBoundingClientRect();
    const size = rect.width / 8;
    const x = Math.max(-size / 2, Math.min(rect.width - size / 2, e.clientX - rect.left - size / 2));
    const y = Math.max(-size / 2, Math.min(rect.height - size / 2, e.clientY - rect.top - size / 2));
    d.el.style.transform = `translate(${x}px, ${y}px)`;
    const over = sqFromPoint(e.clientX, e.clientY);
    if (over !== d.over) {
      if (d.over >= 0) sqEls[d.over].classList.remove('drag-over');
      d.over = over;
      if (over >= 0 && S.targets.some((m) => m.to === over)) sqEls[over].classList.add('drag-over');
    }
  }

  function onPointerUp(e) {
    const d = S.drag;
    S.drag = null;
    if (!d) return;
    if (d.clickMove) {
      const sq = sqFromPoint(e.clientX, e.clientY);
      if (sq === d.sq && S.selected >= 0) tryMove(S.selected, sq, true);
      return;
    }
    if (d.over >= 0) sqEls[d.over].classList.remove('drag-over');
    if (d.active) {
      boardEl.classList.remove('dragging');
      const el = d.el;
      const sq = sqFromPoint(e.clientX, e.clientY);
      if (sq >= 0 && sq !== d.from && S.targets.some((m) => m.to === sq)) {
        el.classList.add('instant');
        placeEl(el, sq);
        el.classList.remove('dragging');
        void el.offsetWidth;
        el.classList.remove('instant');
        tryMove(d.from, sq, false);
      } else {
        el.classList.remove('dragging');
        placeEl(el, d.from);
        if (sq >= 0 && sq !== d.from) { Sound.illegal(); deselect(); }
      }
    } else if (d.was) {
      deselect();
    }
  }

  function onPointerCancel() {
    const d = S.drag;
    S.drag = null;
    if (!d || !d.el) return;
    boardEl.classList.remove('dragging');
    d.el.classList.remove('dragging');
    if (d.over >= 0) sqEls[d.over].classList.remove('drag-over');
    placeEl(d.el, d.from);
  }

  // ---------------------------------------------------------------------------
  // Promotion picker
  // ---------------------------------------------------------------------------
  function openPromotion(from, to) {
    const color = S.player;
    const [c, r] = visual(to);
    const atTop = r === 0;
    const el = S.pieceEls.get(from);
    if (el) placeEl(el, to);
    S.promo = { from, to };
    promoEl.innerHTML =
      `<div class="promo-col${atTop ? '' : ' up'}" style="left:${c * 12.5}%;${atTop ? 'top:0' : 'bottom:0'}">` +
      ['q', 'r', 'b', 'n'].map((t) => {
        const p = color === 'w' ? t.toUpperCase() : t;
        return `<button type="button" data-promo="${t}" aria-label="Promote to ${PIECE_NAMES[t]}">${Pieces.svg(p)}</button>`;
      }).join('') + '</div>';
    promoEl.hidden = false;
    boardEl.classList.remove('interactive');
  }

  function closePromotion(silent) {
    if (!S.promo) return;
    S.promo = null;
    promoEl.hidden = true;
    promoEl.innerHTML = '';
    if (!silent) render(true);
  }

  promoEl.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    const btn = e.target.closest('[data-promo]');
    const promo = S.promo;
    if (!promo) return;
    if (btn) {
      S.promo = null;
      promoEl.hidden = true;
      promoEl.innerHTML = '';
      playerMove({ from: promo.from, to: promo.to, promotion: btn.dataset.promo }, true);
    } else {
      closePromotion();
    }
  });

  // ---------------------------------------------------------------------------
  // Rendering
  // ---------------------------------------------------------------------------
  function render(animate) {
    const ply = displayPly();
    const g = displayGame();
    syncPieces(g.board, animate !== false);
    renderMarks(g, ply);
    renderBadges(ply);
    renderCards(g);
    renderStatus(g, ply);
    renderCoach(g, ply);
    renderMoves();
    renderEval();
    renderControls();
  }

  function renderMarks(g, ply) {
    g = g || displayGame();
    ply = ply === undefined ? displayPly() : ply;
    const interactive = isInteractive();
    boardEl.classList.toggle('interactive', interactive);
    for (let s = 0; s < 64; s++) {
      sqEls[s].classList.remove('last', 'sel', 'check', 'move', 'capture', 'hint', 'hanging', 'own');
    }
    const last = ply > 0 ? S.game.history[ply - 1] : null;
    if (last) { sqEls[last.from].classList.add('last'); sqEls[last.to].classList.add('last'); }
    if (g.inCheck()) sqEls[g.kings[g.turn]].classList.add('check');
    const arrows = [];
    if (interactive) {
      for (let s = 0; s < 64; s++) {
        const p = g.board[s];
        if (p && colorOf(p) === S.player) sqEls[s].classList.add('own');
      }
      if (S.settings.coach) hangingSquares(g, S.player).forEach((s) => sqEls[s].classList.add('hanging'));
      if (S.hint) {
        sqEls[S.hint.from].classList.add('hint');
        sqEls[S.hint.to].classList.add('hint');
        arrows.push({ from: S.hint.from, to: S.hint.to, color: 'rgba(34, 176, 140, .9)' });
      }
      if (S.selected >= 0) {
        sqEls[S.selected].classList.add('sel');
        if (S.settings.legal) {
          S.targets.forEach((m) => sqEls[m.to].classList.add(m.captured ? 'capture' : 'move'));
        }
      }
    }
    drawArrows(arrows);
  }

  function drawArrows(list) {
    arrowsEl.innerHTML = list.map(arrowSVG).join('');
  }

  function center(sq) {
    const [c, r] = visual(sq);
    return [c * 100 + 50, r * 100 + 50];
  }

  function arrowSVG(a) {
    const [x1, y1] = center(a.from);
    const [x2, y2] = center(a.to);
    const dc = Math.abs((a.from & 7) - (a.to & 7)), dr = Math.abs((a.from >> 3) - (a.to >> 3));
    const knight = (dc === 1 && dr === 2) || (dc === 2 && dr === 1);
    const head = 36, half = 26, width = 16;
    let pts;
    if (knight) {
      // L-shaped arrow: travel the long leg first, then turn.
      const corner = Math.abs(y2 - y1) > Math.abs(x2 - x1) ? [x1, y2] : [x2, y1];
      pts = [[x1, y1], corner, [x2, y2]];
    } else {
      pts = [[x1, y1], [x2, y2]];
    }
    const [px, py] = pts[pts.length - 2];
    const len = Math.hypot(x2 - px, y2 - py);
    const ux = (x2 - px) / len, uy = (y2 - py) / len;
    const tipX = x2 - ux * 8, tipY = y2 - uy * 8;
    const baseX = tipX - ux * head, baseY = tipY - uy * head;
    // Start a little away from the origin square's center.
    const [sx0, sy0] = pts[0], [nx, ny] = pts[1];
    const sl = Math.hypot(nx - sx0, ny - sy0);
    const start = [sx0 + ((nx - sx0) / sl) * 22, sy0 + ((ny - sy0) / sl) * 22];
    const shaft = [start].concat(pts.slice(1, -1)).concat([[baseX, baseY]]);
    const d = 'M' + shaft.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L');
    const nxp = -uy, nyp = ux;
    const headPts = [
      [baseX + nxp * half, baseY + nyp * half],
      [tipX, tipY],
      [baseX - nxp * half, baseY - nyp * half]
    ].map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
    return `<g class="arrow"><path d="${d}" fill="none" stroke="${a.color}" stroke-width="${width}" stroke-linejoin="round"/>` +
      `<polygon points="${headPts}" fill="${a.color}"/></g>`;
  }

  function badgeInner(q) {
    if (q.sym === 'book') return '<svg class="ic" style="stroke:#fff;stroke-width:2.4"><use href="#i-book"/></svg>';
    return esc(q.sym);
  }

  function renderBadges(ply) {
    badgesEl.innerHTML = '';
    if (!ply || !S.settings.feedback) return;
    const note = S.notes[ply - 1];
    const mv = S.game.history[ply - 1];
    if (!note || !mv) return;
    const q = QUALITY[note.cls];
    const [c, r] = visual(mv.to);
    const el = document.createElement('div');
    el.className = 'badge';
    el.style.left = `calc(${(c + 1) * 12.5}% - 4.6%)`;
    el.style.top = `calc(${r * 12.5}% + .5%)`;
    el.style.background = q.color;
    el.title = q.label;
    el.innerHTML = badgeInner(q);
    badgesEl.appendChild(el);
  }

  function capturedFor(color, board) {
    // Pieces of the opponent that `color` has captured, accounting for promotions.
    const start = { q: 1, r: 2, b: 2, n: 2, p: 8 };
    const count = { q: 0, r: 0, b: 0, n: 0, p: 0 };
    const oppWhite = color === 'b';
    for (let s = 0; s < 64; s++) {
      const p = board[s];
      if (!p || (p === p.toUpperCase()) !== oppWhite) continue;
      const t = p.toLowerCase();
      if (t in count) count[t]++;
    }
    let promoted = 0;
    ['q', 'r', 'b', 'n'].forEach((t) => { promoted += Math.max(0, count[t] - start[t]); });
    const missing = {};
    ['q', 'r', 'b', 'n'].forEach((t) => { missing[t] = Math.max(0, start[t] - count[t]); });
    missing.p = Math.max(0, 8 - count.p - promoted);
    return missing;
  }

  function materialOf(color, board) {
    let m = 0;
    for (let s = 0; s < 64; s++) {
      const p = board[s];
      if (p && colorOf(p) === color) m += PIECE_POINTS[p.toLowerCase()];
    }
    return m;
  }

  function renderCards(g) {
    const topColor = S.orientation === 'w' ? 'b' : 'w';
    renderCard($('cardTop'), topColor, g, 'top');
    renderCard($('cardBottom'), opposite(topColor), g, 'bottom');
  }

  function renderCard(el, color, g, where) {
    const isBot = color !== S.player;
    const key = (isBot ? 'bot' : 'you') + color;
    if (el.dataset.key !== key) {
      el.dataset.key = key;
      el.dataset.who = isBot ? 'bot' : 'you';
      el.className = 'player-card ' + where;
      el.innerHTML =
        `<div class="avatar">${isBot ? PIP_SVG : YOU_SVG}</div>` +
        `<div class="pinfo"><div class="pname">${isBot ? 'Pip' : 'You'}<span class="ptag">${isBot ? 'Beginner bot' : (color === 'w' ? 'White' : 'Black')}</span></div>` +
        '<div class="captured"></div></div>' +
        '<div class="bubble" role="status"><div class="bubble-text"></div></div>' +
        '<div class="turn-pill"></div>';
    }
    const missing = capturedFor(color, g.board);
    let capHTML = '';
    ['p', 'n', 'b', 'r', 'q'].forEach((t) => {
      if (!missing[t]) return;
      const p = color === 'w' ? t : t.toUpperCase();
      let grp = '';
      for (let i = 0; i < missing[t]; i++) grp += Pieces.svg(p);
      capHTML += `<span class="cap-group">${grp}</span>`;
    });
    const adv = materialOf(color, g.board) - materialOf(opposite(color), g.board);
    if (adv > 0) capHTML += `<span class="adv">+${adv}</span>`;
    const capEl = el.querySelector('.captured');
    if (capEl.innerHTML !== capHTML) capEl.innerHTML = capHTML;

    const live = isLive();
    const active = live && !S.over && g.turn === color;
    el.classList.toggle('active', active);
    const pill = el.querySelector('.turn-pill');
    let pillHTML;
    if (isBot) pillHTML = S.thinking && live ? '<span class="typing"><i></i><i></i><i></i></span><span class="pill-text">Thinking</span>' : '<span class="pulse"></span><span class="pill-text">To move</span>';
    else pillHTML = '<span class="pulse"></span><span class="pill-text">Your turn</span>';
    if (pill.innerHTML !== pillHTML) pill.innerHTML = pillHTML;
  }

  let bubbleTimer = 0;
  function say(key, delay) {
    const run = () => {
      const card = document.querySelector('.player-card[data-who="bot"]');
      if (!card) return;
      const bubble = card.querySelector('.bubble');
      bubble.querySelector('.bubble-text').textContent = pick(LINES[key]);
      bubble.classList.remove('show');
      void bubble.offsetWidth;
      bubble.classList.add('show');
      clearTimeout(bubbleTimer);
      bubbleTimer = setTimeout(hideBubble, 4200);
    };
    if (delay) setTimeout(run, delay); else run();
  }
  function hideBubble() {
    document.querySelectorAll('.bubble.show').forEach((b) => b.classList.remove('show'));
  }

  const REASONS = {
    checkmate: 'Checkmate',
    resignation: 'Resignation',
    stalemate: 'Stalemate',
    repetition: 'Draw by repetition',
    insufficient: 'Draw · insufficient material',
    fifty: 'Draw · 50-move rule'
  };

  function renderStatus(g, ply) {
    const title = $('statusTitle'), sub = $('statusSub'), dot = $('statusDot');
    dot.className = 'status-dot';
    const live = isLive();
    if (S.over && live) {
      const won = S.over.winner === S.player, lost = S.over.winner && !won;
      title.textContent = won ? 'You win!' : lost ? 'Pip wins' : 'Draw';
      sub.textContent = REASONS[S.over.reason] + (won ? '. Brilliant play!' : lost ? '. Ready for a rematch?' : '. Nicely fought!');
      dot.classList.add('done');
    } else if (!live) {
      const n = Math.ceil(ply / 2);
      const mv = ply ? S.game.history[ply - 1] : null;
      title.textContent = ply ? `Move ${n}${mv.color === 'b' ? '…' : '.'} ${mv.san}` : 'Starting position';
      sub.textContent = `Reviewing ${ply} of ${S.game.history.length} half-moves. Use ← → to step through.`;
    } else if (S.thinking) {
      title.textContent = 'Pip is thinking…';
      sub.textContent = 'Use this moment to look for threats on the board.';
      dot.classList.add('busy');
    } else {
      const check = g.inCheck();
      title.textContent = check ? 'Check! Your move' : 'Your move';
      sub.textContent = `You play the ${S.player === 'w' ? 'white' : 'black'} pieces · move ${g.fullmove}`;
      if (check) dot.classList.add('warn');
    }
    const sans = S.game.history.slice(0, ply).map((h) => h.san);
    const name = Openings.name(sans);
    $('openingName').textContent = name || (ply ? 'Unnamed opening' : 'Starting position');
  }

  function setCoach(tone, title, html) {
    const card = $('coachCard');
    const changed = card.dataset.tone !== tone || $('coachTitle').textContent !== title;
    card.dataset.tone = tone;
    $('coachTitle').textContent = title;
    if ($('coachText').innerHTML !== html) $('coachText').innerHTML = html;
    if (changed && tone !== 'tip') {
      card.classList.remove('flash');
      void card.offsetWidth;
      card.classList.add('flash');
    }
  }

  function noteHTML(note) {
    const q = QUALITY[note.cls];
    let text = q.text;
    if (note.bestSan) text = text.replace('{best}', `<b>${esc(note.bestSan)}</b>`);
    else text = text.replace(/\s*\{best\}[^.]*\./, '').replace('{best}', 'Another move');
    if (note.detail) text += ' ' + note.detail;
    return text;
  }

  function renderCoach(g, ply) {
    const live = isLive();
    if (!live) {
      const idx = ply - 1;
      const note = S.notes[idx];
      const mv = S.game.history[idx];
      if (note && mv) {
        const q = QUALITY[note.cls];
        setCoach(note.cls, `${q.label} · ${mv.san}`, noteHTML(note));
      } else if (mv && mv.color !== S.player) {
        setCoach('tip', `Pip played ${mv.san}`, 'Step forward to see how you answered.');
      } else {
        setCoach('tip', 'Game review', 'Step through the game with ← → and see how each of your moves was rated.');
      }
      return;
    }
    if (S.over) {
      const won = S.over.winner === S.player;
      setCoach('tip', won ? 'Great game' : 'Keep going', won
        ? 'Press <b>Review game</b> to replay your best moments, or start a new game to keep the streak alive.'
        : 'Every game teaches something. Review the game to spot the turning points, then try again!');
      return;
    }
    // Most recent rating of the player's own move (within the last two plies).
    const lastIdx = S.game.history.length - 1;
    let recent = null, recentIdx = -1;
    for (let i = lastIdx; i >= Math.max(0, lastIdx - 1); i--) {
      if (S.game.history[i].color === S.player && S.notes[i]) { recent = S.notes[i]; recentIdx = i; break; }
    }
    if (isPlayersTurn()) {
      if (g.inCheck()) {
        setCoach('danger', 'You are in check', 'Move your king to safety, block the check, or capture the attacking piece.');
        return;
      }
      if (S.settings.coach) {
        const hang = hangingSquares(g, S.player);
        if (hang.length) {
          const p = g.board[hang[0]];
          const more = hang.length > 1 ? ` (and ${hang.length - 1} more)` : '';
          setCoach('danger', 'Heads up!', `Your ${PIECE_NAMES[p.toLowerCase()]} on <b>${sqName(hang[0])}</b>${more} can be captured. Protect it, move it, or make a bigger threat.`);
          return;
        }
      }
    }
    if (recent && S.settings.feedback) {
      const q = QUALITY[recent.cls];
      setCoach(recent.cls, `${q.label} · ${S.game.history[recentIdx].san}`, noteHTML(recent));
      return;
    }
    let phase = 'middlegame';
    let pieces = 0;
    for (let s = 0; s < 64; s++) if (g.board[s] && 'pkPK'.indexOf(g.board[s]) < 0) pieces++;
    if (g.fullmove <= 8) phase = 'opening';
    else if (pieces <= 6) phase = 'endgame';
    const tips = TIPS[phase];
    setCoach('tip', 'Tip', tips[Math.floor(g.fullmove / 2) % tips.length]);
  }

  function sanHTML(m) {
    const s = m.san;
    const first = s[0];
    if ('NBRQK'.indexOf(first) >= 0) return Pieces.svg(first, 'fig') + esc(s.slice(1));
    const eq = s.indexOf('=');
    if (eq > 0) return esc(s.slice(0, eq + 1)) + Pieces.svg(s[eq + 1], 'fig') + esc(s.slice(eq + 2));
    return esc(s);
  }

  function renderMoves() {
    const h = S.game.history;
    const cur = displayPly();
    if (!h.length) {
      movesEl.innerHTML = `<div class="moves-empty">${S.player === 'w' ? 'Your move! Tap a piece to see where it can go.' : 'Pip is about to make the first move…'}</div>`;
      return;
    }
    const cell = (i) => {
      const m = h[i];
      const note = S.settings.feedback ? S.notes[i] : null;
      const q = note ? QUALITY[note.cls] : null;
      const dot = q ? `<span class="q" style="background:${q.color}" title="${q.label}"></span>` : '';
      return `<button type="button" class="mv${i + 1 === cur ? ' current' : ''}" data-ply="${i + 1}"><span class="san">${sanHTML(m)}</span>${dot}</button>`;
    };
    let html = '';
    for (let i = 0; i < h.length; i += 2) {
      html += `<div class="mrow"><span class="mnum">${i / 2 + 1}.</span>${cell(i)}${i + 1 < h.length ? cell(i + 1) : '<span></span>'}</div>`;
    }
    if (movesEl.innerHTML !== html) {
      const atBottom = movesEl.scrollTop + movesEl.clientHeight >= movesEl.scrollHeight - 30;
      movesEl.innerHTML = html;
      if (isLive() && atBottom) movesEl.scrollTop = movesEl.scrollHeight;
    }
    const curEl = movesEl.querySelector('.mv.current');
    if (curEl && !isLive()) curEl.scrollIntoView({ block: 'nearest' });
    if (isLive()) movesEl.scrollTop = movesEl.scrollHeight;
  }

  function renderEval() {
    const bar = $('evalBar');
    bar.classList.toggle('off', !S.settings.evalBar);
    bar.classList.toggle('flipped', S.orientation === 'b');
    let ply = displayPly();
    while (ply > 0 && S.evals[ply] === undefined) ply--;
    const cp = S.evals[ply] || 0;
    const pct = Math.abs(cp) >= MATE - 1000 ? (cp > 0 ? 100 : 0) : winPct(cp);
    $('evalFill').style.height = pct.toFixed(1) + '%';
    const label = $('evalLabel');
    let text;
    if (Math.abs(cp) >= MATE - 1000) {
      const n = Math.ceil((MATE - Math.abs(cp)) / 2);
      text = n <= 0 ? '#' : 'M' + n;
    } else {
      const v = Math.abs(cp) / 100;
      text = v >= 10 ? v.toFixed(0) : v.toFixed(1);
    }
    label.textContent = text;
    const whiteAhead = cp >= 0;
    const whiteAtBottom = S.orientation === 'w';
    label.className = 'eval-label ' + (whiteAhead === whiteAtBottom ? 'at-bottom' : 'at-top');
    label.style.color = whiteAhead ? '#2b2b30' : '#e9e6df';
    bar.title = `Evaluation: ${cp >= 0 ? '+' : '−'}${text} (${whiteAhead ? 'White' : 'Black'} is ${Math.abs(cp) < 40 ? 'about equal' : 'better'})`;
  }

  function renderControls() {
    const max = S.game.history.length, cur = displayPly();
    $('navFirst').disabled = cur === 0;
    $('navPrev').disabled = cur === 0;
    $('navNext').disabled = cur >= max;
    $('navLast').disabled = cur >= max;
    const playerMoves = S.game.history.some((h) => h.color === S.player);
    $('btnUndo').disabled = !playerMoves;
    const hintBtn = $('btnHint');
    if (!hintBtn.classList.contains('busy')) hintBtn.disabled = !!S.over || S.thinking || S.game.turn !== S.player;
    $('btnResign').disabled = !!S.over || !S.game.history.length;
    const banner = $('reviewBanner');
    banner.hidden = isLive();
    if (!isLive()) $('reviewText').textContent = cur === 0 ? 'Viewing the starting position' : `Viewing move ${Math.ceil(cur / 2)}${cur % 2 ? '' : '…'}`;
  }

  // ---------------------------------------------------------------------------
  // Game over modal
  // ---------------------------------------------------------------------------
  function showGameOver() {
    const st = S.over;
    if (!st) return;
    const won = st.winner === S.player, lost = st.winner && !won;
    const icon = $('overIcon');
    icon.className = 'over-icon' + (won ? '' : lost ? ' lose' : ' draw');
    icon.innerHTML = `<svg class="ic"><use href="#${won ? 'i-trophy' : lost ? 'i-flag' : 'i-handshake'}"/></svg>`;
    $('overTitle').textContent = won ? 'You win!' : lost ? 'Pip wins this time' : "It's a draw";
    const moves = Math.ceil(S.game.history.length / 2);
    const why = {
      checkmate: won ? `Checkmate in ${moves} moves. Superb!` : `Pip found a checkmate in ${moves} moves.`,
      resignation: 'You resigned. There is always a next game!',
      stalemate: 'Stalemate: no legal moves, but the king is not in check.',
      repetition: 'The same position appeared three times.',
      insufficient: 'Neither side has enough pieces left to checkmate.',
      fifty: 'Fifty moves passed without a capture or pawn move.'
    };
    $('overSub').textContent = why[st.reason] || '';
    const mine = Object.keys(S.notes).map((k) => S.notes[k]);
    const accuracy = mine.length ? Math.round(mine.reduce((a, n) => a + n.acc, 0) / mine.length) : null;
    const playerMoves = S.game.history.filter((h) => h.color === S.player).length;
    $('overStats').innerHTML =
      `<div class="stat"><div class="stat-v">${accuracy === null ? '—' : accuracy + '%'}</div><div class="stat-l">Accuracy</div></div>` +
      `<div class="stat"><div class="stat-v">${playerMoves}</div><div class="stat-l">Your moves</div></div>` +
      `<div class="stat"><div class="stat-v">${S.hintsUsed}</div><div class="stat-l">Hints used</div></div>`;
    const counts = {};
    mine.forEach((n) => { counts[n.cls] = (counts[n.cls] || 0) + 1; });
    $('overBreakdown').innerHTML = QUALITY_ORDER.filter((k) => counts[k]).map((k) =>
      `<span class="chip"><i style="background:${QUALITY[k].color}"></i>${counts[k]} ${QUALITY[k].label.replace(' move', '')}</span>`).join('');
    openModal('overModal');
  }

  // ---------------------------------------------------------------------------
  // Modals, toast and settings UI
  // ---------------------------------------------------------------------------
  let lastFocus = null;
  function openModal(id) {
    const m = $(id);
    lastFocus = document.activeElement;
    m.hidden = false;
    const card = m.querySelector('.modal-card');
    if (card) setTimeout(() => card.focus({ preventScroll: true }), 30);
  }
  function closeModal(id) {
    const m = $(id);
    if (m.hidden) return;
    m.hidden = true;
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  function openModalCount() { return document.querySelectorAll('.modal:not([hidden])').length; }

  let toastTimer = 0;
  function toast(html, icon) {
    const t = $('toast');
    t.innerHTML = `<svg class="ic"><use href="#${icon || 'i-sparkle'}"/></svg><span>${html}</span>`;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  function openNewGame(first) {
    $('newGameEyebrow').textContent = first ? 'Welcome to Gambit' : 'New game';
    $('newGameTitle').textContent = first ? 'Play chess, learn as you go' : 'Ready for another round?';
    $('newGameLede').innerHTML = first
      ? 'Your opponent is <strong>Pip</strong>, a friendly beginner bot. The coach rates your moves, warns you about loose pieces and gives hints whenever you need one.'
      : 'Pick a side and Pip will be ready. Remember: the coach is always on your side.';
    syncSidePicker();
    openModal('newGameModal');
  }

  function syncSidePicker() {
    document.querySelectorAll('.side').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.side === S.settings.side)));
  }

  function buildStaticArt() {
    document.querySelectorAll('[data-piece]').forEach((el) => {
      if (!el.innerHTML) el.innerHTML = Pieces.svg(el.dataset.piece);
    });
    $('heroArt').innerHTML = ['N', 'b', 'K', 'q', 'R'].map((p) => `<div class="tile">${Pieces.svg(p)}</div>`).join('');
  }

  function buildSettingsUI() {
    $('themePicker').innerHTML = BOARDS.map((b) =>
      `<button type="button" class="theme" role="radio" data-board="${b.id}" aria-checked="${b.id === S.settings.board}">` +
      `<span class="swatch"><i style="background:${b.light}"></i><i style="background:${b.dark}"></i><i style="background:${b.dark}"></i><i style="background:${b.light}"></i></span>${b.name}</button>`
    ).join('');
    $('toggles').innerHTML = TOGGLES.map(([key, title, desc]) =>
      `<button type="button" class="toggle" role="switch" data-key="${key}" aria-checked="${!!S.settings[key]}">` +
      `<span class="toggle-text"><span class="toggle-title">${title}</span><span class="toggle-desc">${desc}</span></span><span class="switch"></span></button>`
    ).join('');
    syncSettingsUI();
  }

  function syncSettingsUI() {
    document.querySelectorAll('.theme').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.board === S.settings.board)));
    document.querySelectorAll('[data-appearance]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.appearance === S.settings.theme)));
    document.querySelectorAll('.toggle').forEach((b) => b.setAttribute('aria-checked', String(!!S.settings[b.dataset.key])));
  }

  function updateSetting(key, value) {
    S.settings[key] = value;
    saveSettings();
    applySettings();
    syncSettingsUI();
    render(false);
  }

  // ---------------------------------------------------------------------------
  // Events
  // ---------------------------------------------------------------------------
  function bindEvents() {
    boardEl.addEventListener('pointerdown', onPointerDown);
    boardEl.addEventListener('pointermove', onPointerMove);
    boardEl.addEventListener('pointerup', onPointerUp);
    boardEl.addEventListener('pointercancel', onPointerCancel);
    boardEl.addEventListener('contextmenu', (e) => e.preventDefault());

    $('btnNew').addEventListener('click', () => openNewGame(false));
    $('btnSettings').addEventListener('click', () => openModal('settingsModal'));
    $('btnSound').addEventListener('click', () => {
      updateSetting('sound', !S.settings.sound);
      Sound.unlock();
      if (S.settings.sound) Sound.move();
      toast(S.settings.sound ? 'Sound on' : 'Sound off', S.settings.sound ? 'i-sound' : 'i-mute');
    });
    $('btnUndo').addEventListener('click', undo);
    $('btnHint').addEventListener('click', hint);
    $('btnFlip').addEventListener('click', flip);
    $('btnResign').addEventListener('click', resign);
    $('confirmOk').addEventListener('click', doResign);
    $('navFirst').addEventListener('click', () => goTo(0));
    $('navPrev').addEventListener('click', () => goTo(displayPly() - 1));
    $('navNext').addEventListener('click', () => goTo(displayPly() + 1));
    $('navLast').addEventListener('click', () => goTo(S.game.history.length));
    $('reviewBanner').addEventListener('click', () => goTo(S.game.history.length));
    movesEl.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ply]');
      if (b) goTo(+b.dataset.ply);
    });

    document.querySelectorAll('.side').forEach((b) => b.addEventListener('click', () => {
      S.settings.side = b.dataset.side;
      saveSettings();
      syncSidePicker();
    }));
    $('btnStart').addEventListener('click', () => {
      Sound.unlock();
      S.settings.welcomed = true;
      saveSettings();
      closeModal('newGameModal');
      newGame(S.settings.side);
    });
    $('btnRematch').addEventListener('click', () => {
      closeModal('overModal');
      newGame(S.settings.side);
    });
    $('btnReview').addEventListener('click', () => {
      closeModal('overModal');
      goTo(0);
      toast('Use ← → or the arrows to step through your game', 'i-play');
    });

    $('themePicker').addEventListener('click', (e) => {
      const b = e.target.closest('[data-board]');
      if (b) updateSetting('board', b.dataset.board);
    });
    $('appearancePicker').addEventListener('click', (e) => {
      const b = e.target.closest('[data-appearance]');
      if (b) updateSetting('theme', b.dataset.appearance);
    });
    $('toggles').addEventListener('click', (e) => {
      const b = e.target.closest('[data-key]');
      if (b) updateSetting(b.dataset.key, !S.settings[b.dataset.key]);
    });

    document.querySelectorAll('.modal').forEach((m) => {
      m.addEventListener('click', (e) => {
        if (e.target === m || e.target.closest('[data-close]')) {
          closeModal(m.id);
          if (m.id === 'newGameModal' && !S.settings.welcomed) { S.settings.welcomed = true; saveSettings(); }
        }
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape') {
        const open = document.querySelector('.modal:not([hidden])');
        if (open) { closeModal(open.id); return; }
        if (S.promo) { closePromotion(); return; }
        deselect();
        return;
      }
      if (openModalCount()) return;
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      switch (e.key) {
        case 'ArrowLeft': e.preventDefault(); goTo(displayPly() - 1); break;
        case 'ArrowRight': e.preventDefault(); goTo(displayPly() + 1); break;
        case 'ArrowUp': case 'Home': e.preventDefault(); goTo(0); break;
        case 'ArrowDown': case 'End': e.preventDefault(); goTo(S.game.history.length); break;
        case 'f': case 'F': flip(); break;
        case 'h': case 'H': hint(); break;
        case 'u': case 'U': undo(); break;
        case 'n': case 'N': openNewGame(false); break;
        case 'm': case 'M': $('btnSound').click(); break;
        default: break;
      }
    });

    document.addEventListener('pointerdown', () => Sound.unlock(), { once: true });
  }

  // ---------------------------------------------------------------------------
  // Boot
  // ---------------------------------------------------------------------------
  function init() {
    Pieces.ensureDefs();
    applySettings();
    buildStaticArt();
    buildSettingsUI();
    const restored = restoreGame();
    buildSquares();
    bindEvents();
    render(false);
    if (restored && (S.game.history.length || S.over)) {
      if (!S.over) nextTurn();
      if (S.game.history.length) toast('Welcome back! Your game is right where you left it.', 'i-sparkle');
    } else {
      nextTurn();
      openNewGame(!S.settings.welcomed);
    }
  }

  // Exposed for debugging and automated checks.
  window.Gambit = { state: S, newGame, goTo, undo, hint };

  init();
})();
