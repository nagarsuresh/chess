/*!
 * Gambit — chess rules engine.
 * Plain JavaScript, no dependencies. Works in the browser, in a Web Worker and in Node.
 *
 * Board layout: index 0 = a8, 7 = h8, 56 = a1, 63 = h1 (same order as FEN).
 * Pieces are single characters: uppercase = white (PNBRQK), lowercase = black.
 */
(function (root) {
  'use strict';

  var START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  var FILES = 'abcdefgh';

  function isWhite(p) { return p >= 'A' && p <= 'Z'; }
  function colorOf(p) { return isWhite(p) ? 'w' : 'b'; }
  function opposite(c) { return c === 'w' ? 'b' : 'w'; }
  function sqName(i) { return FILES[i & 7] + (8 - (i >> 3)); }
  function sqIndex(n) { return (8 - Number(n[1])) * 8 + FILES.indexOf(n[0]); }

  // ---------------------------------------------------------------------------
  // Precomputed board geometry
  // ---------------------------------------------------------------------------
  var KNIGHT = [], KING = [], DIAG = [], ORTHO = [];
  (function build() {
    var nD = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
    var kD = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
    var dD = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    var oD = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    function inside(r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; }
    for (var s = 0; s < 64; s++) {
      var r = s >> 3, c = s & 7;
      KNIGHT[s] = nD.filter(function (d) { return inside(r + d[0], c + d[1]); })
        .map(function (d) { return (r + d[0]) * 8 + c + d[1]; });
      KING[s] = kD.filter(function (d) { return inside(r + d[0], c + d[1]); })
        .map(function (d) { return (r + d[0]) * 8 + c + d[1]; });
      DIAG[s] = rays(r, c, dD);
      ORTHO[s] = rays(r, c, oD);
    }
    function rays(r0, c0, dirs) {
      var out = [];
      dirs.forEach(function (d) {
        var ray = [], r1 = r0 + d[0], c1 = c0 + d[1];
        while (inside(r1, c1)) { ray.push(r1 * 8 + c1); r1 += d[0]; c1 += d[1]; }
        if (ray.length) out.push(ray);
      });
      return out;
    }
  })();

  // Squares that, when a piece leaves or lands on them, remove castling rights.
  var CASTLE_CLEAR = { 60: 'KQ', 63: 'K', 56: 'Q', 4: 'kq', 7: 'k', 0: 'q' };

  function mkMove(from, to, piece, captured, promotion, flag) {
    return { from: from, to: to, piece: piece, captured: captured, promotion: promotion, flag: flag };
  }

  // ---------------------------------------------------------------------------
  // Game
  // ---------------------------------------------------------------------------
  function Game(fen) {
    this.load(fen || START_FEN);
  }

  Game.prototype.load = function (fen) {
    var parts = String(fen).trim().split(/\s+/);
    var b = new Array(64).fill(null);
    var i = 0;
    for (var k = 0; k < parts[0].length; k++) {
      var ch = parts[0][k];
      if (ch === '/') continue;
      if (ch >= '1' && ch <= '8') i += Number(ch);
      else b[i++] = ch;
    }
    this.board = b;
    this.turn = parts[1] === 'b' ? 'b' : 'w';
    this.castling = (parts[2] && parts[2] !== '-') ? parts[2] : '';
    this.ep = (parts[3] && parts[3] !== '-') ? sqIndex(parts[3]) : -1;
    this.halfmove = Number(parts[4] || 0);
    this.fullmove = Number(parts[5] || 1);
    this.kings = { w: b.indexOf('K'), b: b.indexOf('k') };
    this.startFen = this.fen();
    this.history = [];
    this._stack = [];
    this._positions = Object.create(null);
    this._bump(1);
  };

  Game.prototype.clone = function () {
    var g = new Game(this.startFen);
    for (var i = 0; i < this.history.length; i++) g.move(this.history[i]);
    return g;
  };

  // ---- FEN & position keys --------------------------------------------------
  Game.prototype.fen = function () {
    var rows = [];
    for (var r = 0; r < 8; r++) {
      var row = '', empty = 0;
      for (var c = 0; c < 8; c++) {
        var p = this.board[r * 8 + c];
        if (!p) { empty++; continue; }
        if (empty) { row += empty; empty = 0; }
        row += p;
      }
      if (empty) row += empty;
      rows.push(row);
    }
    return rows.join('/') + ' ' + this.turn + ' ' + (this.castling || '-') + ' ' +
      (this.ep >= 0 ? sqName(this.ep) : '-') + ' ' + this.halfmove + ' ' + this.fullmove;
  };

  // En passant only counts toward repetition when a capture is actually possible.
  Game.prototype._epRelevant = function () {
    if (this.ep < 0) return false;
    var c = this.ep & 7, b = this.board;
    if (this.turn === 'w') {
      return (c > 0 && b[this.ep + 7] === 'P') || (c < 7 && b[this.ep + 9] === 'P');
    }
    return (c > 0 && b[this.ep - 9] === 'p') || (c < 7 && b[this.ep - 7] === 'p');
  };

  Game.prototype.positionKey = function () {
    var s = '';
    for (var i = 0; i < 64; i++) s += this.board[i] || '.';
    return s + this.turn + this.castling + (this._epRelevant() ? this.ep : '');
  };

  Game.prototype._bump = function (d) {
    var k = this.positionKey();
    this._positions[k] = (this._positions[k] || 0) + d;
  };

  // ---- Attack detection -----------------------------------------------------
  Game.prototype.attacked = function (sq, by) {
    var b = this.board, r = sq >> 3, c = sq & 7, i, j, t, ray, p;
    if (by === 'w') {
      if (r < 7) {
        if (c > 0 && b[sq + 7] === 'P') return true;
        if (c < 7 && b[sq + 9] === 'P') return true;
      }
    } else if (r > 0) {
      if (c > 0 && b[sq - 9] === 'p') return true;
      if (c < 7 && b[sq - 7] === 'p') return true;
    }
    var N = by === 'w' ? 'N' : 'n', K = by === 'w' ? 'K' : 'k';
    var Bq = by === 'w' ? 'B' : 'b', R = by === 'w' ? 'R' : 'r', Q = by === 'w' ? 'Q' : 'q';
    t = KNIGHT[sq];
    for (i = 0; i < t.length; i++) if (b[t[i]] === N) return true;
    t = KING[sq];
    for (i = 0; i < t.length; i++) if (b[t[i]] === K) return true;
    t = DIAG[sq];
    for (i = 0; i < t.length; i++) {
      ray = t[i];
      for (j = 0; j < ray.length; j++) {
        p = b[ray[j]];
        if (p) { if (p === Bq || p === Q) return true; break; }
      }
    }
    t = ORTHO[sq];
    for (i = 0; i < t.length; i++) {
      ray = t[i];
      for (j = 0; j < ray.length; j++) {
        p = b[ray[j]];
        if (p) { if (p === R || p === Q) return true; break; }
      }
    }
    return false;
  };

  /** All pieces of colour `by` that attack `sq` (as piece characters). Used by the coach. */
  Game.prototype.attackers = function (sq, by) {
    var b = this.board, r = sq >> 3, c = sq & 7, out = [], i, j, t, ray, p;
    if (by === 'w') {
      if (r < 7) {
        if (c > 0 && b[sq + 7] === 'P') out.push('P');
        if (c < 7 && b[sq + 9] === 'P') out.push('P');
      }
    } else if (r > 0) {
      if (c > 0 && b[sq - 9] === 'p') out.push('p');
      if (c < 7 && b[sq - 7] === 'p') out.push('p');
    }
    var mine = function (q) { return q && colorOf(q) === by; };
    t = KNIGHT[sq];
    for (i = 0; i < t.length; i++) { p = b[t[i]]; if (mine(p) && p.toLowerCase() === 'n') out.push(p); }
    t = KING[sq];
    for (i = 0; i < t.length; i++) { p = b[t[i]]; if (mine(p) && p.toLowerCase() === 'k') out.push(p); }
    t = DIAG[sq];
    for (i = 0; i < t.length; i++) {
      ray = t[i];
      for (j = 0; j < ray.length; j++) {
        p = b[ray[j]];
        if (p) { if (mine(p) && 'bq'.indexOf(p.toLowerCase()) >= 0) out.push(p); break; }
      }
    }
    t = ORTHO[sq];
    for (i = 0; i < t.length; i++) {
      ray = t[i];
      for (j = 0; j < ray.length; j++) {
        p = b[ray[j]];
        if (p) { if (mine(p) && 'rq'.indexOf(p.toLowerCase()) >= 0) out.push(p); break; }
      }
    }
    return out;
  };

  Game.prototype.inCheck = function (color) {
    color = color || this.turn;
    var k = this.kings[color];
    return k >= 0 && this.attacked(k, opposite(color));
  };

  // ---- Move generation ------------------------------------------------------
  Game.prototype._pseudo = function (us, out, capturesOnly) {
    var b = this.board;
    for (var s = 0; s < 64; s++) {
      var p = b[s];
      if (!p || colorOf(p) !== us) continue;
      switch (p.toLowerCase()) {
        case 'p': this._pawn(s, p, us, out, capturesOnly); break;
        case 'n': this._step(s, p, us, KNIGHT[s], out, capturesOnly); break;
        case 'b': this._slide(s, p, us, DIAG[s], out, capturesOnly); break;
        case 'r': this._slide(s, p, us, ORTHO[s], out, capturesOnly); break;
        case 'q':
          this._slide(s, p, us, DIAG[s], out, capturesOnly);
          this._slide(s, p, us, ORTHO[s], out, capturesOnly);
          break;
        case 'k':
          this._step(s, p, us, KING[s], out, capturesOnly);
          if (!capturesOnly) this._castle(us, out);
          break;
      }
    }
  };

  Game.prototype._step = function (s, p, us, targets, out, capturesOnly) {
    var b = this.board;
    for (var i = 0; i < targets.length; i++) {
      var t = targets[i], q = b[t];
      if (!q) { if (!capturesOnly) out.push(mkMove(s, t, p, null, null, 'n')); }
      else if (colorOf(q) !== us) out.push(mkMove(s, t, p, q, null, 'n'));
    }
  };

  Game.prototype._slide = function (s, p, us, rays, out, capturesOnly) {
    var b = this.board;
    for (var i = 0; i < rays.length; i++) {
      var ray = rays[i];
      for (var j = 0; j < ray.length; j++) {
        var t = ray[j], q = b[t];
        if (!q) { if (!capturesOnly) out.push(mkMove(s, t, p, null, null, 'n')); continue; }
        if (colorOf(q) !== us) out.push(mkMove(s, t, p, q, null, 'n'));
        break;
      }
    }
  };

  Game.prototype._pawn = function (s, p, us, out, capturesOnly) {
    var b = this.board, dir = us === 'w' ? -8 : 8, r = s >> 3, c = s & 7;
    var startRow = us === 'w' ? 6 : 1, promoRow = us === 'w' ? 0 : 7;
    var one = s + dir;
    if (one < 0 || one > 63) return;
    if (!b[one]) {
      if ((one >> 3) === promoRow) addPromotions(s, one, p, null, out, capturesOnly);
      else if (!capturesOnly) {
        out.push(mkMove(s, one, p, null, null, 'n'));
        if (r === startRow && !b[one + dir]) out.push(mkMove(s, one + dir, p, null, null, 'b'));
      }
    }
    for (var dc = -1; dc <= 1; dc += 2) {
      var cc = c + dc;
      if (cc < 0 || cc > 7) continue;
      var t = one + dc, q = b[t];
      if (q && colorOf(q) !== us) {
        if ((t >> 3) === promoRow) addPromotions(s, t, p, q, out, false);
        else out.push(mkMove(s, t, p, q, null, 'n'));
      } else if (t === this.ep && !q) {
        out.push(mkMove(s, t, p, us === 'w' ? 'p' : 'P', null, 'e'));
      }
    }
  };

  function addPromotions(from, to, p, captured, out, queenOnly) {
    var list = queenOnly ? ['q'] : ['q', 'r', 'b', 'n'];
    for (var i = 0; i < list.length; i++) out.push(mkMove(from, to, p, captured, list[i], 'n'));
  }

  Game.prototype._castle = function (us, out) {
    var b = this.board, them = opposite(us), cr = this.castling;
    if (!cr) return;
    if (us === 'w') {
      if (b[60] !== 'K') return;
      if (cr.indexOf('K') >= 0 && b[63] === 'R' && !b[61] && !b[62] &&
        !this.attacked(60, them) && !this.attacked(61, them) && !this.attacked(62, them)) {
        out.push(mkMove(60, 62, 'K', null, null, 'k'));
      }
      if (cr.indexOf('Q') >= 0 && b[56] === 'R' && !b[57] && !b[58] && !b[59] &&
        !this.attacked(60, them) && !this.attacked(59, them) && !this.attacked(58, them)) {
        out.push(mkMove(60, 58, 'K', null, null, 'q'));
      }
    } else {
      if (b[4] !== 'k') return;
      if (cr.indexOf('k') >= 0 && b[7] === 'r' && !b[5] && !b[6] &&
        !this.attacked(4, them) && !this.attacked(5, them) && !this.attacked(6, them)) {
        out.push(mkMove(4, 6, 'k', null, null, 'k'));
      }
      if (cr.indexOf('q') >= 0 && b[0] === 'r' && !b[1] && !b[2] && !b[3] &&
        !this.attacked(4, them) && !this.attacked(3, them) && !this.attacked(2, them)) {
        out.push(mkMove(4, 2, 'k', null, null, 'q'));
      }
    }
  };

  /** Legal moves for the side to move. With capturesOnly, only captures/promotions (for search). */
  Game.prototype.legalMoves = function (capturesOnly) {
    var us = this.turn, them = opposite(us), out = [], res = [];
    this._pseudo(us, out, !!capturesOnly);
    for (var i = 0; i < out.length; i++) {
      this._make(out[i]);
      if (!this.attacked(this.kings[us], them)) res.push(out[i]);
      this._unmake();
    }
    return res;
  };

  // ---- Make / unmake (fast path, used by search) ------------------------------
  Game.prototype._make = function (m) {
    var b = this.board, us = this.turn;
    this._stack.push({ m: m, castling: this.castling, ep: this.ep, half: this.halfmove, full: this.fullmove });
    b[m.to] = m.promotion ? (us === 'w' ? m.promotion.toUpperCase() : m.promotion) : m.piece;
    b[m.from] = null;
    if (m.flag === 'e') b[m.to + (us === 'w' ? 8 : -8)] = null;
    else if (m.flag === 'k') { var rk = us === 'w' ? 63 : 7; b[rk - 2] = b[rk]; b[rk] = null; }
    else if (m.flag === 'q') { var rq = us === 'w' ? 56 : 0; b[rq + 3] = b[rq]; b[rq] = null; }
    if (m.piece === 'K') this.kings.w = m.to;
    else if (m.piece === 'k') this.kings.b = m.to;
    if (this.castling) {
      var cr = this.castling, x = CASTLE_CLEAR[m.from], y = CASTLE_CLEAR[m.to], i;
      if (x) for (i = 0; i < x.length; i++) cr = cr.replace(x[i], '');
      if (y) for (i = 0; i < y.length; i++) cr = cr.replace(y[i], '');
      this.castling = cr;
    }
    this.ep = m.flag === 'b' ? (m.from + m.to) >> 1 : -1;
    this.halfmove = (m.piece === 'P' || m.piece === 'p' || m.captured) ? 0 : this.halfmove + 1;
    if (us === 'b') this.fullmove++;
    this.turn = opposite(us);
  };

  Game.prototype._unmake = function () {
    var st = this._stack.pop(), m = st.m, b = this.board;
    this.turn = opposite(this.turn);
    var us = this.turn;
    b[m.from] = m.piece;
    if (m.flag === 'e') { b[m.to] = null; b[m.to + (us === 'w' ? 8 : -8)] = m.captured; }
    else b[m.to] = m.captured;
    if (m.flag === 'k') { var rk = us === 'w' ? 63 : 7; b[rk] = b[rk - 2]; b[rk - 2] = null; }
    else if (m.flag === 'q') { var rq = us === 'w' ? 56 : 0; b[rq] = b[rq + 3]; b[rq + 3] = null; }
    if (m.piece === 'K') this.kings.w = m.from;
    else if (m.piece === 'k') this.kings.b = m.from;
    this.castling = st.castling;
    this.ep = st.ep;
    this.halfmove = st.half;
    this.fullmove = st.full;
  };

  // ---- SAN ------------------------------------------------------------------
  Game.prototype.san = function (m, legal) {
    legal = legal || this.legalMoves();
    var s;
    if (m.flag === 'k') s = 'O-O';
    else if (m.flag === 'q') s = 'O-O-O';
    else {
      var t = m.piece.toLowerCase();
      if (t === 'p') {
        s = m.captured ? FILES[m.from & 7] + 'x' + sqName(m.to) : sqName(m.to);
        if (m.promotion) s += '=' + m.promotion.toUpperCase();
      } else {
        s = t.toUpperCase();
        var amb = legal.filter(function (o) { return o.piece === m.piece && o.to === m.to && o.from !== m.from; });
        if (amb.length) {
          var sameFile = amb.some(function (o) { return (o.from & 7) === (m.from & 7); });
          var sameRank = amb.some(function (o) { return (o.from >> 3) === (m.from >> 3); });
          if (!sameFile) s += FILES[m.from & 7];
          else if (!sameRank) s += String(8 - (m.from >> 3));
          else s += sqName(m.from);
        }
        if (m.captured) s += 'x';
        s += sqName(m.to);
      }
    }
    this._make(m);
    if (this.inCheck()) s += this.legalMoves().length ? '+' : '#';
    this._unmake();
    return s;
  };

  /** Find the legal move matching {from, to, promotion}; squares may be indexes or names. */
  Game.prototype.findMove = function (input, legal) {
    legal = legal || this.legalMoves();
    var from = typeof input.from === 'string' ? sqIndex(input.from) : input.from;
    var to = typeof input.to === 'string' ? sqIndex(input.to) : input.to;
    var promo = input.promotion ? String(input.promotion).toLowerCase() : null;
    for (var i = 0; i < legal.length; i++) {
      var m = legal[i];
      if (m.from !== from || m.to !== to) continue;
      if (m.promotion && (promo || 'q') !== m.promotion) continue;
      return m;
    }
    return null;
  };

  /** Play a move (object {from,to,promotion} or SAN string). Returns the move record or null. */
  Game.prototype.move = function (input) {
    var legal = this.legalMoves(), m = null;
    if (typeof input === 'string') {
      var clean = input.replace(/[+#?!]/g, '');
      for (var i = 0; i < legal.length; i++) {
        if (this.san(legal[i], legal).replace(/[+#]/g, '') === clean) { m = legal[i]; break; }
      }
    } else {
      m = this.findMove(input, legal);
    }
    if (!m) return null;
    var record = {
      from: m.from, to: m.to, piece: m.piece, captured: m.captured, promotion: m.promotion,
      flag: m.flag, color: this.turn, san: this.san(m, legal)
    };
    this._make(m);
    this.history.push(record);
    this._bump(1);
    return record;
  };

  Game.prototype.undo = function () {
    if (!this.history.length) return null;
    this._bump(-1);
    this._unmake();
    return this.history.pop();
  };

  // ---- Game state -----------------------------------------------------------
  Game.prototype.insufficientMaterial = function () {
    var pcs = [], b = this.board;
    for (var s = 0; s < 64; s++) {
      var p = b[s];
      if (p && p !== 'K' && p !== 'k') pcs.push([p.toLowerCase(), s]);
    }
    if (!pcs.length) return true;
    if (pcs.length === 1 && (pcs[0][0] === 'n' || pcs[0][0] === 'b')) return true;
    if (pcs.every(function (x) { return x[0] === 'b'; })) {
      var shade = (pcs[0][1] >> 3) + (pcs[0][1] & 7) & 1;
      return pcs.every(function (x) { return (((x[1] >> 3) + (x[1] & 7)) & 1) === shade; });
    }
    return false;
  };

  Game.prototype.repetitions = function () {
    return this._positions[this.positionKey()] || 0;
  };

  /** { over, result: '1-0' | '0-1' | '1/2-1/2', reason, winner } */
  Game.prototype.status = function () {
    var moves = this.legalMoves();
    if (!moves.length) {
      if (this.inCheck()) {
        var winner = opposite(this.turn);
        return { over: true, result: winner === 'w' ? '1-0' : '0-1', reason: 'checkmate', winner: winner };
      }
      return { over: true, result: '1/2-1/2', reason: 'stalemate', winner: null };
    }
    if (this.insufficientMaterial()) return { over: true, result: '1/2-1/2', reason: 'insufficient', winner: null };
    if (this.repetitions() >= 3) return { over: true, result: '1/2-1/2', reason: 'repetition', winner: null };
    if (this.halfmove >= 100) return { over: true, result: '1/2-1/2', reason: 'fifty', winner: null };
    return { over: false, result: '*', reason: null, winner: null };
  };

  Game.prototype.perft = function (depth) {
    if (depth === 0) return 1;
    var moves = this.legalMoves();
    if (depth === 1) return moves.length;
    var n = 0;
    for (var i = 0; i < moves.length; i++) {
      this._make(moves[i]);
      n += this.perft(depth - 1);
      this._unmake();
    }
    return n;
  };

  var ChessCore = {
    Game: Game,
    START_FEN: START_FEN,
    FILES: FILES,
    sqName: sqName,
    sqIndex: sqIndex,
    colorOf: colorOf,
    opposite: opposite
  };

  root.ChessCore = ChessCore;
  if (typeof module !== 'undefined' && module.exports) module.exports = ChessCore;
})(typeof self !== 'undefined' ? self : (typeof globalThis !== 'undefined' ? globalThis : this));
