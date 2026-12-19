/* Run with: node tests/engine.test.js — validates move generation (perft) and game rules. */
'use strict';
const path = require('path');
const { Game } = require(path.join(__dirname, '..', 'js', 'engine.js'));

let failed = 0;
function check(name, actual, expected) {
  const ok = actual === expected;
  if (!ok) failed++;
  console.log(`${ok ? '✓' : '✗'} ${name}: ${actual}${ok ? '' : ` (expected ${expected})`}`);
}

const perfts = [
  ['start', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', [20, 400, 8902, 197281]],
  ['kiwipete', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', [48, 2039, 97862]],
  ['pos3', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', [14, 191, 2812, 43238]],
  ['pos4', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', [6, 264, 9467]],
  ['pos5', 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', [44, 1486, 62379]],
  ['pos6', 'r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10', [46, 2079, 89890]],
];
for (const [name, fen, counts] of perfts) {
  const g = new Game(fen);
  counts.forEach((n, i) => check(`perft ${name} d${i + 1}`, g.perft(i + 1), n));
  check(`${name} fen roundtrip`, g.fen(), fen);
}

// SAN and game flow
let g = new Game();
['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'Nf6', 'Qxf7#'].forEach(s => { if (!g.move(s)) { failed++; console.log('✗ could not play', s); } });
check('scholar mate SAN', g.history.map(m => m.san).join(' '), 'e4 e5 Qh5 Nc6 Bc4 Nf6 Qxf7#');
check('scholar mate status', g.status().reason, 'checkmate');
check('scholar mate winner', g.status().winner, 'w');

g = new Game();
['f3', 'e5', 'g4', 'Qh4#'].forEach(s => g.move(s));
check('fool mate', g.status().result, '0-1');

g = new Game('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
check('stalemate', g.status().reason, 'stalemate');

g = new Game('8/8/4k3/8/8/3BK3/8/8 w - - 0 1');
check('insufficient K+B v K', g.status().reason, 'insufficient');

g = new Game();
['Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1', 'Ng8'].forEach(s => g.move(s));
check('threefold repetition', g.status().reason, 'repetition');

g = new Game('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
check('castle SAN', g.move({ from: 'e1', to: 'g1' }).san, 'O-O');
check('castle rook moved', g.board[61], 'R');
check('castle black long', g.move({ from: 'e8', to: 'c8' }).san, 'O-O-O');
check('castling rights after', g.castling, '');
g.undo(); g.undo();
check('undo restores castling', g.castling, 'KQkq');
check('undo restores fen', g.fen(), 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');

g = new Game('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2');
check('en passant SAN', g.move({ from: 'e5', to: 'd6' }).san, 'exd6');
check('en passant removed pawn', g.board[27], null);

g = new Game('4k3/1P6/8/8/8/8/8/4K3 w - - 0 1');
check('promotion SAN', g.move({ from: 'b7', to: 'b8', promotion: 'n' }).san, 'b8=N');

g = new Game('4k3/8/8/8/8/8/K7/R6R w - - 0 1');
const rookMoves = g.legalMoves().filter(m => m.to === 59 && m.piece === 'R');
check('file disambiguation', g.san(rookMoves.find(m => m.from === 56)), 'Rad1');
g = new Game('4k3/8/8/R7/8/8/7K/R7 w - - 0 1');
const rankMoves = g.legalMoves().filter(m => m.to === 40 && m.piece === 'R');
check('rank disambiguation', g.san(rankMoves.find(m => m.from === 56)), 'R1a3');

console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
