import {start, move} from './game.js?v=1';
import {getHostSeat} from '../tabletop/seating.js?v=1';

export function code() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(8)), n => alphabet[n % 32]).join('');
}

export function exportSave({game, local, hostSeat = 0}) {
  return {
    format: 'blokus-1', local: !!local, hostSeat,
    names: game.players.map(p => p.name), moves: game.moves
  };
}

// Rebuild the board, inventory, passes and bonuses, without inheriting network identities.
export function readSave(text) {
  const {format, local, names, moves, hostSeat} = JSON.parse(text);
  if (format !== 'blokus-1' || typeof local !== 'boolean' || !Array.isArray(names) ||
      names.length !== 4 || names.some(n => typeof n !== 'string' || !n.trim() || n.length > 24) ||
      !Array.isArray(moves) || moves.length > 84) throw Error('Некорректное сохранение.');
  const players = names.map(name => ({name, uid: code()}));
  let game = start(players);
  for (const entry of moves) {
    if (!Array.isArray(entry) || entry.length !== 3) throw Error('Некорректный ход.');
    const [piece, orientation, origin] = entry;
    game = move(game, {type: 'place', piece, orientation, origin});
  }
  return {format: 1, code: code(), version: 0, local, players, game, hostSeat:getHostSeat({hostSeat, players})};
}
