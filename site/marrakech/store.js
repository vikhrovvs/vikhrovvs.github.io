import {colors, code} from './game.js?v=1';

function store(mode, operation) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('marrakech', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('games', {keyPath: 'code'});
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('games', mode);
      const request = operation(tx.objectStore('games'));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
      db.close();
    };
  });
}

export const saves = () => store('readonly', s => s.getAll());
export const load = id => store('readonly', s => s.get(id));
export const save = room => store('readwrite', s => s.put(room));

export function readSave(text) {
  const {game, format, local} = JSON.parse(text);
  const {players, board, decks, phase, turn, number, direction, pawn, color} = game;
  const validColor = c => Number.isInteger(c) && !!colors[c];
  const count = players.length;
  const supply = [0, 0, 24, 15, 12][count];
  if (format !== 1 || !supply || !Array.isArray(players) || !Array.isArray(decks) ||
      !['place', 'roll', 'end'].includes(phase) || !Number.isInteger(turn) || !players[turn] ||
      !Number.isInteger(pawn) || pawn < 0 || pawn >= 49 || !validColor(direction) ||
      !Number.isInteger(number) || number < 1 || number > supply * count ||
      (phase !== 'end' && !validColor(color)) || decks.length !== count ||
      !Array.isArray(board) || board.length !== 49 || board.some(t => t !== null &&
        (!validColor(t.color) || !Number.isInteger(t.owner) || !players[t.owner] ||
         !Number.isInteger(t.id) || t.id < 1 || t.id > number)) ||
      players.some((p, i) => typeof p.name !== 'string' || !p.name.trim() || p.name.length > 24 ||
        !Number.isInteger(p.coins) || p.coins < 0 || !Number.isInteger(p.left) ||
        p.left < 0 || p.left > supply || !decks[i].every(validColor) ||
        decks[i].length !== p.left - Number(i === turn && phase !== 'end')) ||
      players.reduce((sum, p) => sum + p.coins, 0) !== count * 30) {
    throw Error('Некорректное сохранение.');
  }
  if (phase === 'place' && (!Array.isArray(game.last?.area) || !Array.isArray(game.last?.path))) {
    throw Error('Нет результата броска.');
  }
  return {format, code: code(), local: local === true, version: 0, game, players};
}
