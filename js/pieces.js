/*!
 * Gambit — original "Atelier" piece set, drawn as inline SVG.
 * Each piece is built from simple shapes on a 100×100 grid and shaded with shared gradients.
 */
(function (root) {
  'use strict';

  var BASE = '<rect x="21" y="79" width="58" height="11" rx="3.5"/>';

  var SHAPES = {
    p:
      '<path d="M41 45C41 60 34 70 29 80H71C66 70 59 60 59 45Z"/>' +
      '<circle cx="50" cy="28" r="12.5"/>' +
      '<rect x="35.5" y="39" width="29" height="7.5" rx="3.75"/>' +
      BASE,
    r:
      '<path d="M34.5 35H65.5L68 72H32Z"/>' +
      '<path d="M27 13h10v7h6.5v-7h13v7h6.5v-7h10v21a3 3 0 0 1-3 3H30a3 3 0 0 1-3-3Z"/>' +
      '<rect x="27" y="70" width="46" height="10" rx="3"/>' +
      BASE +
      '<path class="d" d="M36 48H64M35.5 59H64.5"/>',
    n:
      '<path d="M30 80C30.5 70 37 62 46.5 56.5C41 58.5 33.5 61.5 27.5 63C21 64.5 15.5 59 18.5 53L32.5 32.5C36.5 25.5 43.5 20.5 50 18.5L53 7.5L59.5 16.5C70.5 21.5 77.5 34 75.5 50C74.5 62 72.5 70 73 80Z"/>' +
      BASE +
      '<path class="d" d="M58.5 21C67 26.5 71.5 38 70 53"/>' +
      '<circle class="df" cx="38.5" cy="35" r="2.8"/>' +
      '<circle class="df" cx="23.5" cy="56" r="1.7"/>',
    b:
      '<path d="M41 66C41 72 34 76 29 80H71C66 76 59 72 59 66Z"/>' +
      '<path d="M50 19C63 29 68 42 64 53C62 58 57 61.5 50 61.5C43 61.5 38 58 36 53C32 42 37 29 50 19Z"/>' +
      '<circle cx="50" cy="14" r="5.5"/>' +
      '<rect x="35.5" y="59" width="29" height="8.5" rx="4.25"/>' +
      BASE +
      '<path class="d" d="M55.5 31.5L45 45.5"/>',
    q:
      '<path d="M33 68C34 73 30 77 27 80H73C70 77 66 73 67 68Z"/>' +
      '<path d="M31 62L22.5 30L38 49L37 22L46 46L50 18L54 46L63 22L62 49L77.5 30L69 62Z"/>' +
      '<rect x="28.5" y="60" width="43" height="9" rx="4"/>' +
      '<circle cx="22.5" cy="27" r="4.6"/><circle cx="37" cy="19" r="4.6"/>' +
      '<circle cx="50" cy="14.5" r="5.2"/><circle cx="63" cy="19" r="4.6"/><circle cx="77.5" cy="27" r="4.6"/>' +
      BASE,
    k:
      '<path d="M47 5h6v7h7v6h-7v26h-6V18h-7v-6h7Z"/>' +
      '<path d="M33 69C34 73 30 77 27 80H73C70 77 66 73 67 69Z"/>' +
      '<path d="M29 61C21 49 24 34 37 34C44 34 48 38 50 43C52 38 56 34 63 34C76 34 79 49 71 61Z"/>' +
      '<rect x="28" y="60" width="44" height="10" rx="4"/>' +
      BASE +
      '<path class="d" d="M50 46V59"/>'
  };

  var NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };

  /** Shared gradients, injected once into the document. */
  function ensureDefs() {
    if (typeof document === 'undefined' || document.getElementById('gambit-piece-defs')) return;
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('id', 'gambit-piece-defs');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.style.position = 'absolute';
    svg.innerHTML =
      '<defs>' +
      '<linearGradient id="gp-w" x1="0.15" y1="0" x2="0.85" y2="1">' +
      '<stop offset="0" stop-color="#ffffff"/><stop offset="0.55" stop-color="#f3eee4"/><stop offset="1" stop-color="#d6cdbb"/>' +
      '</linearGradient>' +
      '<linearGradient id="gp-b" x1="0.15" y1="0" x2="0.85" y2="1">' +
      '<stop offset="0" stop-color="#5d5e68"/><stop offset="0.5" stop-color="#34353d"/><stop offset="1" stop-color="#18181d"/>' +
      '</linearGradient>' +
      '</defs>';
    document.body.appendChild(svg);
  }

  /** SVG markup for a piece character (e.g. 'N' = white knight, 'q' = black queen). */
  function svg(piece, extraClass) {
    var white = piece === piece.toUpperCase();
    var t = piece.toLowerCase();
    return '<svg class="pc ' + (white ? 'pc-w' : 'pc-b') + (extraClass ? ' ' + extraClass : '') +
      '" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><g>' + SHAPES[t] + '</g></svg>';
  }

  function name(piece) {
    return (piece === piece.toUpperCase() ? 'White ' : 'Black ') + NAMES[piece.toLowerCase()];
  }

  root.GambitPieces = { svg: svg, name: name, ensureDefs: ensureDefs, NAMES: NAMES };
})(typeof self !== 'undefined' ? self : this);
