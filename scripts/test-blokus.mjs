import assert from 'node:assert/strict';
import {start, move, placements, scores, pieces, transform} from '../site/blokus/game.js';
import {exportSave, readSave} from '../site/blokus/store.js';
import {shufflePlayers, nextPlayers, startRound} from '../site/tabletop/seating.js';

const players = ['А', 'Б', 'В', 'Г'].map((name, i) => ({name, uid:String(i)}));
const initial = start(players);
assert.throws(() => start(players.slice(0, 3)));
assert.equal(pieces.length, 21);
assert.equal(new Set(pieces.flatMap(p => p.variants.map(v => v.offsets.join()))).size, 91);
assert.equal(pieces.reduce((sum, p) => sum + p.variants[0].offsets.length, 0), 89);
for (const [id, piece] of pieces.entries()) {
  for (const [index, v] of piece.variants.entries()) {
    let r = index;
    for (let i = 0; i < 4; i++) r = transform(id, r, false);
    assert.equal(r, index);
    assert.equal(transform(id, transform(id, index, true), true), index);
    assert.equal(v.offsets.length, Number(piece.name[1]));
  }
}

const play = (game, piece, origin, orientation = 0) => move(game, {type:'place', piece, origin, orientation});
assert.deepEqual([...placements(initial, 0)].map(p => p.origin), [0,19,399,380]);
assert.equal([...placements(initial, 18)].length, 0); // X cannot cover a corner.
assert.throws(() => play(initial, 0, 1));
assert.throws(() => play(initial, 1, 19)); // No wrapping.
assert.throws(() => play(initial, 0, 0, -1));
let state = initial;
for (const origin of [0,19,399,380]) state = play(state, 0, origin);
assert.equal(state.turn, 0);
assert.throws(() => play(state, 0, 21)); // Already used.
for (const origin of [0,1,20,22]) assert.throws(() => play(state, 1, origin));
assert.equal(play(state, 1, 21).board[22], 0);
assert.equal(state.board[22], null);
state.board[23] = 2;
assert.equal(play(state, 1, 21).board[22], 0); // A different color may touch.
state.board[22] = 2;
assert.throws(() => play(state, 1, 21));

for (const [id, total] of [[0,20], [1,15]]) {
  const game = structuredClone(state);
  game.players[0].left = [id];
  const result = play(game, id, 21, id);
  assert.equal(scores(result)[0].total, total);
}

// Independently scan every bounding box to check placements and automatic passes.
function legal(game, color, id) {
  const result = [];
  for (const [index, {width, height, offsets}] of pieces[id].variants.entries()) {
    for (let y = 0; y <= 20 - height; y++) for (let x = 0; x <= 20 - width; x++) {
      let touches = false, invalid = false;
      for (const d of offsets) {
        const col = x + d % 20, row = y + Math.floor(d / 20);
        if (game.board[row * 20 + col] !== null) { invalid = true; break; }
        if (game.players[color].left.length === 21 && [0,19].includes(col) && [0,19].includes(row)) touches = true;
        for (let r = Math.max(row-1, 0); r <= Math.min(row+1, 19); r++) {
          for (let c = Math.max(col-1, 0); c <= Math.min(col+1, 19); c++) {
            if (game.board[r * 20 + c] !== color) continue;
            if (r === row || c === col) invalid = true;
            else touches = true;
          }
        }
        if (invalid) break;
      }
      if (touches && !invalid) result.push([index, y * 20 + x]);
    }
  }
  return result;
}

let game = initial, skipped = false;
while (game.phase !== 'end') {
  const available = [];
  for (const id of game.players[game.turn].left) {
    const options = [...placements(game, id)];
    assert.deepEqual(options.map(p => [p.orientation, p.origin]).sort(), legal(game, game.turn, id).sort());
    available.push(...options);
  }
  const option = available[(game.number * 947) % available.length];
  const before = game.turn;
  game = move(game, {type:'place', ...option});
  if (game.phase !== 'end' && game.turn !== (before + 1) % 4) skipped = true;
  game.players.forEach((p, i) => {
    if (p.blocked) for (const id of p.left) assert.equal(legal(game, i, id).length, 0);
  });
}
assert(skipped);
assert(game.players.every(p => p.blocked));
assert.throws(() => play(game, 0, 0));
for (const {color, total} of scores(game)) {
  assert.equal(total, game.board.filter(n => n === color).length - 89);
}
const file = exportSave({game, local:true});
const restored = readSave(JSON.stringify(file));
assert.equal(readSave(JSON.stringify({...file, hostSeat:undefined})).hostSeat, 0);
assert.throws(() => readSave(JSON.stringify({...file, hostSeat:-1})));
const pending = shufflePlayers({game, players, local:true});
assert.deepEqual(exportSave(pending), file);
assert.notDeepEqual(nextPlayers(pending), players);
const rematch = startRound(pending, start);
assert.deepEqual(rematch.players, nextPlayers(pending));
assert.deepEqual(rematch.game.players.map(p => p.uid), rematch.players.map(p => p.uid));
assert.deepEqual(rematch.players.map(p => p.uid).sort(), players.map(p => p.uid));
const copy = readSave(JSON.stringify(exportSave(rematch)));
assert.equal(copy.players[copy.hostSeat].name, players[0].name);
assert.equal(copy.game.moves.length, 0);
assert.deepEqual(restored.game.board, game.board);
assert.deepEqual(scores(restored.game), scores(game));
assert.notEqual(restored.players[0].uid, players[0].uid);
assert.throws(() => readSave(JSON.stringify({...file, moves:[[1,0,1]]})));
assert.throws(() => readSave(JSON.stringify({...file, moves:[...file.moves,[0,0,0]]})));
console.log('OK: 21 pieces, 91 orientations, full game of ' + game.number + ' moves, passes, scoring and replay');
