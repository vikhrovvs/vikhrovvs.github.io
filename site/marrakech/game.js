export const colors = ['red', 'blue', 'gold', 'brown'];
export const labels = ['Красный', 'Бирюзовый', 'Жёлтый', 'Коричневый'];
export const arrows = ['↑', '→', '↓', '←'];
const offsets = [-7, 1, 7, -1];
const die = [1, 2, 2, 3, 3, 4];

function random(n) {
  const byte = new Uint8Array(1);
  do crypto.getRandomValues(byte);
  while (byte[0] >= 256 - 256 % n);
  return byte[0] % n;
}

export function code() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({length: 8}, () => alphabet[random(alphabet.length)]).join('');
}

function stack(index, count) {
  if (count > 2) return Array(count === 3 ? 15 : 12).fill(index);
  const deck = [...Array(12).fill(index), ...Array(12).fill(index + 2)];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function start(players) {
  if (players.length < 2 || players.length > 4) throw Error('За столом нужно от 2 до 4 игроков.');
  const decks = players.map((_, i) => stack(i, players.length));
  return {
    players: players.map((p, i) => ({...p, coins: 30, left: decks[i].length})),
    decks, board: Array(49).fill(null), pawn: 24, direction: 2,
    turn: 0, number: 1, phase: 'roll', color: decks[0].pop(), last: null
  };
}

export function neighbors(cell) {
  return offsets.map(d => cell + d).filter(n => n >= 0 && n < 49 &&
    Math.abs(n % 7 - cell % 7) <= 1);
}

// The two diagonal corner loops re-enter the same tile from the other edge.
export function step(cell, direction) {
  const next = cell + offsets[direction];
  if (neighbors(cell).includes(next)) return [next, direction];
  if (cell === 6 || cell === 42) return [cell, 3 - direction];
  const stride = direction % 2 ? 7 : 1;
  const index = Math.floor(cell / stride) % 7;
  const first = direction === 1 || direction === 2 ? 1 : 0;
  return [cell + ((index - first) % 2 ? -stride : stride), (direction + 2) % 4];
}

export function region(board, cell) {
  if (!board[cell]) return [];
  const group = new Set([cell]);
  for (const tile of group) {
    for (const n of neighbors(tile)) {
      if (board[n]?.color === board[cell].color) group.add(n);
    }
  }
  return [...group];
}

export function placements({pawn, board}) {
  const options = [];
  for (const a of neighbors(pawn)) {
    for (const b of neighbors(a)) {
      if (b === pawn || (board[a] && board[a].id === board[b]?.id)) continue;
      options.push([a, b]);
    }
  }
  return options;
}

export function move(game, action, roll = () => die[random(6)]) {
  const g = structuredClone(game);
  const player = g.players[g.turn];
  if (g.phase === 'roll' && action.type === 'roll' && [-1, 0, 1].includes(action.rotation)) {
    g.direction = (g.direction + action.rotation + 4) % 4;
    const steps = roll();
    const path = [];
    for (let i = 0; i < steps; i++) {
      [g.pawn, g.direction] = step(g.pawn, g.direction);
      path.push(g.pawn);
    }
    const owner = g.board[g.pawn]?.owner;
    const area = owner !== undefined && owner !== g.turn ? region(g.board, g.pawn) : [];
    const amount = Math.min(player.coins, area.length);
    if (amount) {
      player.coins -= amount;
      g.players[owner].coins += amount;
    }
    g.last = {steps, path, area, amount, owner, by: g.turn};
    g.phase = 'place';
    return g;
  }
  if (g.phase !== 'place' || action.type !== 'place' ||
      !placements(g).some(([a, b]) => a === action.a && b === action.b)) {
    throw Error('Этот ход недоступен.');
  }
  const rug = {id: g.number, owner: g.turn, color: g.color};
  g.board[action.a] = g.board[action.b] = rug;
  player.left--;
  g.turn = (g.turn + 1) % g.players.length;
  if (!g.players[g.turn].left) {
    g.phase = 'end';
    g.color = null;
  } else {
    g.number++;
    g.phase = 'roll';
    g.color = g.decks[g.turn].pop();
  }
  return g;
}

export function scores(game) {
  return game.players.map((player, index) => {
    const tiles = game.board.filter(t => t?.owner === index).length;
    return {...player, tiles, total: tiles + player.coins};
  }).sort((a, b) => b.total - a.total || b.coins - a.coins);
}
