/* Gambit — background thinker. Keeps the board silky smooth while Pip and the coach think. */
/* global importScripts, ChessAI */
importScripts('engine.js', 'ai.js');

self.onmessage = function (e) {
  var data = e.data || {};
  var result = null;
  try {
    result = ChessAI.run(data.type, data.fen);
  } catch (err) {
    result = null;
  }
  self.postMessage({ id: data.id, result: result });
};
