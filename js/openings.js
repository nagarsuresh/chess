/*!
 * Gambit — a small, friendly opening explorer. Names the opening as you play it.
 * Sequences are written in SAN without check marks.
 */
(function (root) {
  'use strict';

  var LIST = [
    ['e4', "King's Pawn Opening"],
    ['d4', "Queen's Pawn Opening"],
    ['c4', 'English Opening'],
    ['Nf3', 'Zukertort Opening'],
    ['f4', "Bird's Opening"],
    ['b3', 'Nimzo-Larsen Attack'],
    ['g3', 'Hungarian Opening'],
    ['Nc3', 'Van Geet Opening'],
    ['e3', "Van 't Kruijs Opening"],
    ['d3', 'Mieses Opening'],

    ['e4 e5', "King's Pawn Game"],
    ['e4 e5 Nf3', "King's Knight Opening"],
    ['e4 e5 Nf3 Nc6', "King's Knight Opening: Normal Variation"],
    ['e4 e5 Nf3 Nc6 Bb5', 'Ruy López (Spanish Opening)'],
    ['e4 e5 Nf3 Nc6 Bb5 a6', 'Ruy López: Morphy Defense'],
    ['e4 e5 Nf3 Nc6 Bb5 a6 Bxc6', 'Ruy López: Exchange Variation'],
    ['e4 e5 Nf3 Nc6 Bb5 Nf6', 'Ruy López: Berlin Defense'],
    ['e4 e5 Nf3 Nc6 Bc4', 'Italian Game'],
    ['e4 e5 Nf3 Nc6 Bc4 Bc5', 'Italian Game: Giuoco Piano'],
    ['e4 e5 Nf3 Nc6 Bc4 Bc5 b4', 'Evans Gambit'],
    ['e4 e5 Nf3 Nc6 Bc4 Bc5 c3', 'Italian Game: Giuoco Piano, Main Line'],
    ['e4 e5 Nf3 Nc6 Bc4 Nf6', 'Italian Game: Two Knights Defense'],
    ['e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5', 'Two Knights Defense: Knight Attack'],
    ['e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7', 'Two Knights Defense: Fried Liver Attack'],
    ['e4 e5 Nf3 Nc6 Bc4 Be7', 'Italian Game: Hungarian Defense'],
    ['e4 e5 Nf3 Nc6 d4', 'Scotch Game'],
    ['e4 e5 Nf3 Nc6 d4 exd4 Bc4', 'Scotch Gambit'],
    ['e4 e5 Nf3 Nc6 Nc3', 'Three Knights Opening'],
    ['e4 e5 Nf3 Nc6 Nc3 Nf6', 'Four Knights Game'],
    ['e4 e5 Nf3 Nc6 c3', 'Ponziani Opening'],
    ['e4 e5 Nf3 Nf6', 'Petrov Defense (Russian Game)'],
    ['e4 e5 Nf3 d6', 'Philidor Defense'],
    ['e4 e5 Nf3 f5', 'Latvian Gambit'],
    ['e4 e5 Nf3 d5', 'Elephant Gambit'],
    ['e4 e5 f4', "King's Gambit"],
    ['e4 e5 f4 exf4', "King's Gambit Accepted"],
    ['e4 e5 f4 Bc5', "King's Gambit Declined: Classical"],
    ['e4 e5 Nc3', 'Vienna Game'],
    ['e4 e5 Nc3 Nf6', 'Vienna Game: Falkbeer Variation'],
    ['e4 e5 Bc4', "Bishop's Opening"],
    ['e4 e5 d4', 'Center Game'],
    ['e4 e5 d4 exd4 c3', 'Danish Gambit'],
    ['e4 e5 Qh5', 'Wayward Queen Attack'],
    ['e4 e5 Qh5 Nc6 Bc4 Nf6 Qxf7', "Scholar's Mate"],
    ['e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7', "Scholar's Mate"],
    ['e4 e5 Qf3', "King's Pawn Game: Napoleon Attack"],

    ['e4 c5', 'Sicilian Defense'],
    ['e4 c5 Nf3 d6', 'Sicilian Defense: Modern Variations'],
    ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6', 'Sicilian Defense: Najdorf Variation'],
    ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6', 'Sicilian Defense: Dragon Variation'],
    ['e4 c5 Nf3 Nc6', 'Sicilian Defense: Old Sicilian'],
    ['e4 c5 Nf3 e6', 'Sicilian Defense: French Variation'],
    ['e4 c5 Nc3', 'Sicilian Defense: Closed'],
    ['e4 c5 c3', 'Sicilian Defense: Alapin Variation'],
    ['e4 c5 d4 cxd4 c3', 'Sicilian Defense: Smith-Morra Gambit'],
    ['e4 c5 b4', 'Sicilian Defense: Wing Gambit'],

    ['e4 e6', 'French Defense'],
    ['e4 e6 d4 d5', 'French Defense: Normal Variation'],
    ['e4 e6 d4 d5 e5', 'French Defense: Advance Variation'],
    ['e4 e6 d4 d5 exd5', 'French Defense: Exchange Variation'],
    ['e4 e6 d4 d5 Nc3', 'French Defense: Paulsen Variation'],
    ['e4 e6 d4 d5 Nd2', 'French Defense: Tarrasch Variation'],
    ['e4 c6', 'Caro-Kann Defense'],
    ['e4 c6 d4 d5 e5', 'Caro-Kann Defense: Advance Variation'],
    ['e4 c6 d4 d5 exd5 cxd5', 'Caro-Kann Defense: Exchange Variation'],
    ['e4 c6 d4 d5 Nc3', 'Caro-Kann Defense: Main Line'],
    ['e4 d5', 'Scandinavian Defense'],
    ['e4 d5 exd5 Qxd5', 'Scandinavian Defense: Main Line'],
    ['e4 d5 exd5 Nf6', 'Scandinavian Defense: Modern Variation'],
    ['e4 Nf6', 'Alekhine Defense'],
    ['e4 d6', 'Pirc Defense'],
    ['e4 g6', 'Modern Defense'],
    ['e4 Nc6', 'Nimzowitsch Defense'],
    ['e4 b6', 'Owen Defense'],
    ['e4 a6', 'St. George Defense'],

    ['d4 d5', "Queen's Pawn Game"],
    ['d4 d5 c4', "Queen's Gambit"],
    ['d4 d5 c4 dxc4', "Queen's Gambit Accepted"],
    ['d4 d5 c4 e6', "Queen's Gambit Declined"],
    ['d4 d5 c4 c6', 'Slav Defense'],
    ['d4 d5 c4 e5', 'Albin Countergambit'],
    ['d4 d5 c4 Nc6', 'Chigorin Defense'],
    ['d4 d5 Bf4', 'London System'],
    ['d4 d5 Nf3 Nf6 Bf4', 'London System'],
    ['d4 d5 e4', 'Blackmar-Diemer Gambit'],
    ['d4 d5 Nf3', "Queen's Pawn Game: Zukertort Variation"],
    ['d4 Nf6', 'Indian Defense'],
    ['d4 Nf6 Bf4', 'London System'],
    ['d4 Nf6 Bg5', 'Trompowsky Attack'],
    ['d4 Nf6 c4', 'Indian Defense: Normal Variation'],
    ['d4 Nf6 c4 e6', 'Indian Defense'],
    ['d4 Nf6 c4 e6 Nc3 Bb4', 'Nimzo-Indian Defense'],
    ['d4 Nf6 c4 e6 Nf3 b6', "Queen's Indian Defense"],
    ['d4 Nf6 c4 e6 g3', 'Catalan Opening'],
    ['d4 Nf6 c4 g6', "King's Indian Defense"],
    ['d4 Nf6 c4 g6 Nc3 d5', 'Grünfeld Defense'],
    ['d4 Nf6 c4 c5', 'Benoni Defense'],
    ['d4 Nf6 c4 c5 d5 b5', 'Benko Gambit'],
    ['d4 Nf6 c4 e5', 'Budapest Gambit'],
    ['d4 f5', 'Dutch Defense'],
    ['d4 g6', 'Modern Defense'],
    ['d4 e6', 'Horwitz Defense'],
    ['d4 c5', 'Old Benoni Defense'],

    ['c4 e5', 'English Opening: Reversed Sicilian'],
    ['c4 c5', 'English Opening: Symmetrical Variation'],
    ['c4 Nf6', 'English Opening: Anglo-Indian Defense'],
    ['c4 e6', 'English Opening: Agincourt Defense'],
    ['Nf3 d5 c4', 'Réti Opening'],
    ['f4 e5', "From's Gambit"],

    ['f3 e5 g4 Qh4', "Fool's Mate"],
    ['f3 e6 g4 Qh4', "Fool's Mate"],
    ['f4 e5 g4 Qh4', "Fool's Mate"],
    ['f4 e6 g4 Qh4', "Fool's Mate"]
  ];

  var MAP = Object.create(null);
  var PREFIXES = Object.create(null);
  LIST.forEach(function (row) {
    MAP[row[0]] = row[1];
    var parts = row[0].split(' ');
    for (var i = 1; i <= parts.length; i++) PREFIXES[parts.slice(0, i).join(' ')] = true;
  });

  function clean(san) { return san.replace(/[+#?!]/g, ''); }

  /** Name of the deepest known opening for a list of SAN moves (or null). */
  function name(sans) {
    var found = null;
    for (var i = 1; i <= sans.length && i <= 14; i++) {
      var key = sans.slice(0, i).map(clean).join(' ');
      if (MAP[key]) found = MAP[key];
      if (!PREFIXES[key]) break;
    }
    return found;
  }

  /** True when the line so far is still inside the opening book. */
  function isBook(sans) {
    if (!sans.length || sans.length > 14) return false;
    return !!PREFIXES[sans.map(clean).join(' ')];
  }

  root.GambitOpenings = { name: name, isBook: isBook };
})(typeof self !== 'undefined' ? self : this);
