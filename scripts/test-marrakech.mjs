import assert from 'node:assert/strict';
import {move, start, placements, step, scores, region} from '../site/marrakech/game.js';
import {exportSave, readSave} from '../site/marrakech/store.js';
import {shufflePlayers, nextPlayers, reseat, startRound} from '../site/tabletop/seating.js';

for (let cell = 0; cell < 49; cell++) {
  for (let dir = 0; dir < 4; dir++) {
    const [target, facing] = step(cell, dir);
    assert(target >= 0 && target < 49);
    assert.deepEqual(step(target, (facing + 2) % 4), [cell, (dir + 2) % 4]);
  }
}
assert.deepEqual(step(6, 0), [6, 3]);
assert.deepEqual(step(42, 3), [42, 0]);
assert.deepEqual(step(48, 2), [47, 0]);

const players = ['А', 'Б', 'В', 'Г'].map((name, i) => ({name, uid:String(i)}));
const lobby = shufflePlayers({players:players.slice(0, 2)});
assert.deepEqual(lobby.players, [players[1], players[0]]);
assert.equal(lobby.hostSeat, 1);
assert.equal(reseat(lobby, [players[0]]).hostSeat, 0);
assert.throws(() => reseat(lobby, [players[1]]));
const round = startRound(lobby, start);
assert.equal(round.game.players[round.game.turn].uid, players[1].uid);
const file = exportSave(round);
assert.equal(readSave(JSON.stringify(file)).hostSeat, 1);
assert.throws(() => readSave(JSON.stringify({...file, hostSeat:2})));
const game = start(players.slice(0, 2));
game.board[31] = game.board[32] = {id:1, color:1, owner:1};
game.board[33] = {id:2, color:3, owner:1};
game.board[40] = {id:3, color:1, owner:1};
assert.deepEqual(region(game.board, 31), [31, 32]);
assert(!placements(game).some(([a,b]) => a === 31 && b === 32));
game.board[32] = {...game.board[32], id:4};
assert(placements(game).some(([a,b]) => a === 31 && b === 32));
const rolled = move(game, {type:'roll', rotation:0}, () => 1);
assert.deepEqual(rolled.players.map(p => p.coins), [28, 32]);
assert.throws(() => move(rolled, {type:'roll', rotation:0}));
assert.throws(() => move(game, {type:'roll', rotation:2}));
for (const n of [2,3,4]) {
  let state = start(players.slice(0,n));
  for (let i = 0; i < (n === 3 ? 45 : 48); i++) {
    state = move(state, {type:'roll', rotation:i % 3 - 1}, () => 1 + i % 4);
    const saved = readSave(JSON.stringify({format:1, game:state}));
    assert.equal(saved.hostSeat, 0);
    assert.deepEqual(saved.game.board, state.board);
    const options = placements(state);
    const [a,b] = options[i % options.length];
    state = move(saved.game, {type:'place', a, b});
  }
  assert.equal(state.phase, 'end');
  const finished = {players:players.slice(0,n), game:state};
  const pending = shufflePlayers(finished);
  assert.deepEqual(exportSave(pending), exportSave(finished));
  assert.notDeepEqual(nextPlayers(pending), finished.players);
  assert.deepEqual(startRound(finished, start).players, finished.players);
  const rematch = startRound(pending, start);
  assert.deepEqual(rematch.players, nextPlayers(pending));
  assert.equal(rematch.players[rematch.hostSeat].uid, players[0].uid);
  assert.equal(rematch.rematchOrder, undefined);
  assert.equal(scores(state).reduce((sum,p) => sum + p.total, 0), 30 * n + state.board.filter(Boolean).length);
}
console.log('OK: 196 transitions, overlap, payment, reloads and 2–4 player games');
