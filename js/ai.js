/*!
 * Gambit — evaluation, search and the beginner bot "Pip".
 * Depends on ChessCore (engine.js). Works in the browser, in a Web Worker and in Node.
 */
(function (root) {
  'use strict';

  var MATE = 100000;
  var INF = 1e9;
  var VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };

  // Piece-square tables from White's point of view (index 0 = a8).
  var PST = {
    p: [
      0, 0, 0, 0, 0, 0, 0, 0,
      50, 50, 50, 50, 50, 50, 50, 50,
      10, 10, 20, 30, 30, 20, 10, 10,
      5, 5, 10, 25, 25, 10, 5, 5,
      0, 0, 0, 20, 20, 0, 0, 0,
      5, -5, -10, 0, 0, -10, -5, 5,
      5, 10, 10, -20, -20, 10, 10, 5,
      0, 0, 0, 0, 0, 0, 0, 0],
    n: [
      -50, -40, -30, -30, -30, -30, -40, -50,
      -40, -20, 0, 0, 0, 0, -20, -40,
      -30, 0, 10, 15, 15, 10, 0, -30,
      -30, 5, 15, 20, 20, 15, 5, -30,
      -30, 0, 15, 20, 20, 15, 0, -30,
      -30, 5, 10, 15, 15, 10, 5, -30,
      -40, -20, 0, 5, 5, 0, -20, -40,
      -50, -40, -30, -30, -30, -30, -40, -50],
    b: [
      -20, -10, -10, -10, -10, -10, -10, -20,
      -10, 0, 0, 0, 0, 0, 0, -10,
      -10, 0, 5, 10, 10, 5, 0, -10,
      -10, 5, 5, 10, 10, 5, 5, -10,
      -10, 0, 10, 10, 10, 10, 0, -10,
      -10, 10, 10, 10, 10, 10, 10, -10,
      -10, 5, 0, 0, 0, 0, 5, -10,
      -20, -10, -10, -10, -10, -10, -10, -20],
    r: [
      0, 0, 0, 0, 0, 0, 0, 0,
      5, 10, 10, 10, 10, 10, 10, 5,
      -5, 0, 0, 0, 0, 0, 0, -5,
      -5, 0, 0, 0, 0, 0, 0, -5,
      -5, 0, 0, 0, 0, 0, 0, -5,
      -5, 0, 0, 0, 0, 0, 0, -5,
      -5, 0, 0, 0, 0, 0, 0, -5,
      0, 0, 0, 5, 5, 0, 0, 0],
    q: [
      -20, -10, -10, -5, -5, -10, -10, -20,
      -10, 0, 0, 0, 0, 0, 0, -10,
      -10, 0, 5, 5, 5, 5, 0, -10,
      -5, 0, 5, 5, 5, 5, 0, -5,
      0, 0, 5, 5, 5, 5, 0, -5,
      -10, 5, 5, 5, 5, 5, 0, -10,
      -10, 0, 5, 0, 0, 0, 0, -10,
      -20, -10, -10, -5, -5, -10, -10, -20],
    k: [
      -30, -40, -40, -50, -50, -40, -40, -30,
      -30, -40, -40, -50, -50, -40, -40, -30,
      -30, -40, -40, -50, -50, -40, -40, -30,
      -30, -40, -40, -50, -50, -40, -40, -30,
      -20, -30, -30, -40, -40, -30, -30, -20,
      -10, -20, -20, -20, -20, -20, -20, -10,
      20, 20, 0, 0, 0, 0, 20, 20,
      20, 30, 10, 0, 0, 10, 30, 20],
    kEnd: [
      -50, -40, -30, -20, -20, -30, -40, -50,
      -30, -20, -10, 0, 0, -10, -20, -30,
      -30, -10, 20, 30, 30, 20, -10, -30,
      -30, -10, 30, 40, 40, 30, -10, -30,
      -30, -10, 30, 40, 40, 30, -10, -30,
      -30, -10, 20, 30, 30, 20, -10, -30,
      -30, -30, 0, 0, 0, 0, -30, -30,
      -50, -30, -30, -30, -30, -30, -30, -50]
  };

  function centerDistance(s) {
    var r = s >> 3, c = s & 7;
    return Math.max(3 - r, r - 4) + Math.max(3 - c, c - 4);
  }
  function kingDistance(a, b) {
    return Math.abs((a >> 3) - (b >> 3)) + Math.abs((a & 7) - (b & 7));
  }

  /** Static evaluation in centipawns from White's point of view. */
  function evaluate(g) {
    var b = g.board, score = 0, npm = 0, wMat = 0, bMat = 0, wk = -1, bk = -1;
    for (var s = 0; s < 64; s++) {
      var p = b[s];
      if (!p) continue;
      if (p === 'K') { wk = s; continue; }
      if (p === 'k') { bk = s; continue; }
      var t = p.toLowerCase();
      if (t !== 'p') npm += VAL[t];
      if (p === t) { score -= VAL[t] + PST[t][s ^ 56]; bMat += VAL[t]; }
      else { score += VAL[t] + PST[t][s]; wMat += VAL[t]; }
    }
    var endgame = npm <= 1300;
    var kt = endgame ? PST.kEnd : PST.k;
    if (wk >= 0) score += kt[wk];
    if (bk >= 0) score -= kt[bk ^ 56];
    // Mop-up: when clearly winning an endgame, drive the enemy king to the edge.
    if (endgame && wk >= 0 && bk >= 0) {
      var diff = wMat - bMat;
      if (diff >= 400) score += centerDistance(bk) * 12 + (14 - kingDistance(wk, bk)) * 5;
      else if (diff <= -400) score -= centerDistance(wk) * 12 + (14 - kingDistance(wk, bk)) * 5;
    }
    return score;
  }

  function evalSide(g) {
    var e = evaluate(g);
    return g.turn === 'w' ? e : -e;
  }

  function orderMoves(moves) {
    for (var i = 0; i < moves.length; i++) {
      var m = moves[i], k = 0;
      if (m.captured) k = 10 * VAL[m.captured.toLowerCase()] - VAL[m.piece.toLowerCase()] + 10000;
      if (m.promotion) k += 9000 + VAL[m.promotion];
      if (m.flag === 'k' || m.flag === 'q') k += 50;
      m._k = k;
    }
    moves.sort(function (a, b) { return b._k - a._k; });
    return moves;
  }

  function quiesce(g, alpha, beta, depth) {
    var stand = evalSide(g);
    if (stand >= beta) return stand;
    if (stand > alpha) alpha = stand;
    if (depth >= 8) return stand;
    var moves = orderMoves(g.legalMoves(true));
    for (var i = 0; i < moves.length; i++) {
      g._make(moves[i]);
      var score = -quiesce(g, -beta, -alpha, depth + 1);
      g._unmake();
      if (score >= beta) return score;
      if (score > alpha) alpha = score;
    }
    return alpha;
  }

  function negamax(g, depth, alpha, beta, ply, useQ) {
    if (depth <= 0) return useQ ? quiesce(g, alpha, beta, 0) : evalSide(g);
    var moves = g.legalMoves();
    if (!moves.length) return g.inCheck() ? -MATE + ply : 0;
    if (g.halfmove >= 100) return 0;
    orderMoves(moves);
    var best = -INF;
    for (var i = 0; i < moves.length; i++) {
      g._make(moves[i]);
      var score = -negamax(g, depth - 1, -beta, -alpha, ply + 1, useQ);
      g._unmake();
      if (score > best) best = score;
      if (score > alpha) alpha = score;
      if (alpha >= beta) break;
    }
    return best;
  }

  function slim(m) {
    return { from: m.from, to: m.to, promotion: m.promotion || null };
  }

  /**
   * Score every legal move (exact, full window) from the mover's perspective.
   * depth counts plies including the move itself. Quiescence is applied at the leaves.
   */
  function analyze(g, depth) {
    depth = depth || 2;
    var moves = orderMoves(g.legalMoves());
    var out = [];
    for (var i = 0; i < moves.length; i++) {
      g._make(moves[i]);
      var score = -negamax(g, depth - 1, -INF, INF, 1, true);
      g._unmake();
      out.push({ move: slim(moves[i]), score: score });
    }
    out.sort(function (a, b) { return b.score - a.score; });
    return out;
  }

  /** Strongest move we can find quickly (used for hints). */
  function bestMove(g, depth) {
    depth = depth || 3;
    var moves = orderMoves(g.legalMoves());
    if (!moves.length) return null;
    var alpha = -INF, best = moves[0], bestScore = -INF;
    for (var i = 0; i < moves.length; i++) {
      g._make(moves[i]);
      var score = -negamax(g, depth - 1, -INF, -alpha, 1, true);
      g._unmake();
      if (score > bestScore) { bestScore = score; best = moves[i]; }
      if (score > alpha) alpha = score;
    }
    return { move: slim(best), score: bestScore };
  }

  function gauss() {
    var u = 0, v = 0;
    while (!u) u = Math.random();
    while (!v) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  function pick(list) { return list[Math.floor(Math.random() * list.length)]; }

  /**
   * Opening "manners" a beginner is taught: develop, castle, don't retreat, don't rush the queen.
   * Gives Pip a recognisable, human style without making it tactically stronger.
   */
  function style(g, m) {
    if (g.fullmove > 12) return 0;
    var t = m.piece.toLowerCase(), white = m.piece === m.piece.toUpperCase();
    var back = white ? 7 : 0, fromRow = m.from >> 3, toRow = m.to >> 3, bonus = 0;
    if (m.flag === 'k' || m.flag === 'q') return 35;
    if (t === 'n' || t === 'b') {
      if (fromRow === back && toRow !== back) bonus += 25;
      if (toRow === back) bonus -= 35;
    }
    if (t === 'q' && g.fullmove < 7 && !m.captured) bonus -= 20;
    if (t === 'k') bonus -= 30;
    if (t === 'p' && ((m.to & 7) === 3 || (m.to & 7) === 4) && g.fullmove < 5) bonus += 12;
    return bonus;
  }

  /**
   * Pip, the beginner bot. Looks only two plies ahead (its move and your reply),
   * adds a dose of "personality" noise and sometimes misses the best idea entirely.
   * Plays roughly like a club newcomer: it grabs loose pieces and spots mate in one,
   * but it overlooks tactics and multi-move plans.
   */
  function botMove(g) {
    var moves = g.legalMoves();
    if (!moves.length) return null;
    if (moves.length === 1) return slim(moves[0]);
    orderMoves(moves);
    var scored = [];
    for (var i = 0; i < moves.length; i++) {
      g._make(moves[i]);
      var s = -negamax(g, 1, -INF, INF, 1, false);
      g._unmake();
      scored.push({ m: moves[i], s: s });
    }
    var mates = scored.filter(function (x) { return x.s > MATE - 100; });
    if (mates.length && Math.random() < 0.85) return slim(pick(mates).m);

    for (var j = 0; j < scored.length; j++) scored[j].n = scored[j].s + style(g, scored[j].m) + gauss() * 40;
    scored.sort(function (a, b) { return b.n - a.n; });
    var r = Math.random();
    if (r < 0.12) {
      // A "beginner moment": any reasonable-looking move from the better half.
      var sane = scored.filter(function (x) { return x.s > -MATE + 100; });
      var pool = sane.slice(0, Math.max(2, Math.ceil(sane.length / 2)));
      return slim(pick(pool.length ? pool : scored).m);
    }
    if (r < 0.32 && scored.length > 1 && scored[1].s > -MATE + 100) return slim(scored[1].m);
    return slim(scored[0].m);
  }

  /** Run a job by name (shared by the worker and the main-thread fallback). */
  function run(type, fen) {
    var g = new root.ChessCore.Game(fen);
    if (type === 'bot') return botMove(g);
    if (type === 'hint') {
      var h = bestMove(g, 3);
      return h ? { from: h.move.from, to: h.move.to, promotion: h.move.promotion, score: h.score } : null;
    }
    if (type === 'analyze') {
      return analyze(g, 2).map(function (x) {
        return { from: x.move.from, to: x.move.to, promotion: x.move.promotion, score: x.score };
      });
    }
    return null;
  }

  var ChessAI = {
    MATE: MATE,
    VAL: VAL,
    evaluate: evaluate,
    analyze: analyze,
    bestMove: bestMove,
    botMove: botMove,
    run: run
  };

  root.ChessAI = ChessAI;
  if (typeof module !== 'undefined' && module.exports) module.exports = ChessAI;
})(typeof self !== 'undefined' ? self : (typeof globalThis !== 'undefined' ? globalThis : this));
