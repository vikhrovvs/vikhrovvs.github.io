import assert from 'node:assert/strict';
import {start, move, placements, scores, pieces, transform, hands, currentColor} from '../site/blokus/game.js';
import {exportSave, readSave} from '../site/blokus/store.js';
import {shufflePlayers, nextPlayers, startRound} from '../site/tabletop/seating.js';

const players = ['А', 'Б', 'В', 'Г'].map((name, i) => ({name, uid:String(i)}));
const initial = start(players);
const two = players.slice(0, 2);
assert.throws(() => start(two));
assert.throws(() => start(two, 'unknown'));
assert.throws(() => start(players, 'pairs'));
assert.throws(() => start(players, 'duel'));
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
  game.hands[0].left = [id];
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
        if (hands(game)[color].left.length === 21 && [0,19].includes(col) && [0,19].includes(row)) touches = true;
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

function finish(game) {
  let skipped = false;
  while (game.phase !== 'end') {
    const available = [];
    const before = game.color;
    assert.equal(game.turn, before % game.players.length);
    for (const id of game.hands[before].left) {
      const options = [...placements(game, id)];
      assert.deepEqual(options.map(p => [p.orientation, p.origin]).sort(), legal(game, before, id).sort());
      available.push(...options);
    }
    const option = available[(game.number * 947) % available.length];
    game = move(game, {type:'place', ...option});
    if (game.phase !== 'end' && game.color !== (before + 1) % game.hands.length) skipped = true;
    game.hands.forEach((p, i) => {
      if (p.blocked) for (const id of p.left) assert.equal(legal(game, i, id).length, 0);
    });
  }
  if (game.hands.length === 4) assert(skipped);
  assert(game.hands.every(p => p.blocked));
  assert.throws(() => play(game, 0, 0));
  const results = scores(game);
  assert.equal(results.length, game.players.length);
  for (const {name, parts, total} of results) {
    assert.equal(parts.length, game.hands.length / game.players.length);
    for (const {color, points} of parts) {
      assert.equal(name, game.players[color % game.players.length].name);
      const occupied = game.board.filter(n => n === color).length;
      assert.equal(points, occupied === 89 ? game.hands[color].bonus : occupied - 89);
    }
    assert.equal(total, parts.reduce((sum, p) => sum + p.points, 0));
  }
  return game;
}
const game = finish(initial);
const pairs = finish(start(two, 'pairs'));
const duel = finish(start(two, 'duel'));
assert.deepEqual(pairs.board, game.board);
assert.deepEqual(pairs.hands, game.hands);
assert(duel.board.every(c => c === null || c === 0 || c === 1));
assert.equal(duel.hands.length, 2);

let opening = start(two, 'pairs');
for (const [i, corner] of [0,19,399,380].entries()) {
  assert.equal(opening.turn, i % 2);
  assert.equal(opening.color, i);
  assert.equal(opening.hands[i].left.length, 21);
  opening = play(opening, 0, corner);
}
assert.throws(() => play(opening, 1, 377)); // Blue cannot build from its owner's red corner.
opening.hands[1].left = [];
opening.hands[1].bonus = 20;
opening = play(opening, 1, 21);
assert.equal(opening.turn, 0);
assert.equal(opening.color, 2); // Yellow skipped, green remains in play.
assert.equal(scores(opening).find(p => p.name === 'Б').total, 20 - 88);

for (const finished of [pairs, duel]) {
  const exported = exportSave({game:finished, hostSeat:1});
  const saved = readSave(JSON.stringify(exported));
  assert.equal(saved.mode, finished.mode);
  assert.equal(saved.hostSeat, 1);
  assert.deepEqual(saved.game.board, finished.board);
  assert.deepEqual(scores(saved.game), scores(finished));
  assert.throws(() => readSave(JSON.stringify({...exported, mode:undefined})));
  const shuffled = shufflePlayers(saved);
  assert.equal(startRound(shuffled, start).game.mode, finished.mode);
  shuffled.mode = finished.mode === 'pairs' ? 'duel' : 'pairs';
  assert.deepEqual(exportSave(shuffled), exported);
  const next = startRound(shuffled, start);
  assert.equal(next.hostSeat, 0);
  assert.equal(next.game.mode, shuffled.mode);
}

// Before the two-player modes, local snapshots had a single color per player.
const legacy = structuredClone(initial);
legacy.players.forEach((p, i) => Object.assign(p, legacy.hands[i]));
delete legacy.hands;
delete legacy.mode;
delete legacy.color;
legacy.turn = 1;
assert.equal(currentColor(legacy), 1);
assert.equal(play(legacy, 0, 19).board[19], 1);
const file = exportSave({game, local:true});
assert.deepEqual(readSave(JSON.stringify({...file, mode:undefined})).game.board, game.board);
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
console.log('OK: classic, pairs and duel (' + [game, pairs, duel].map(g => g.number).join('/') + ' moves), passes, scores, replay and rematches');
