export const size = 20;
export const colors = ['blue', 'yellow', 'red', 'green'];
export const labels = ['Синий', 'Жёлтый', 'Красный', 'Зелёный'];
export const corners = [0, 19, 399, 380];

// Each free polyomino appears once. Coordinates use the top left of its bounding box.
const shapes = {
  I1: '1', I2: '11', I3: '111', V3: '10/11',
  I4: '1111', O4: '11/11', T4: '111/010', L4: '100/111', Z4: '110/011',
  F5: '011/110/010', I5: '11111', L5: '1000/1111', N5: '1100/0111',
  P5: '111/110', T5: '111/010/010', U5: '101/111', V5: '100/100/111',
  W5: '100/110/011', X5: '010/111/010', Y5: '0100/1111', Z5: '110/010/011'
};

function orientations(pattern) {
  const cells = pattern.split('/').flatMap((row, y) =>
    [...row].flatMap((c, x) => c === '1' ? [[x, y]] : []));
  const variants = new Map();
  for (const sign of [1, -1]) {
    let points = cells.map(([x, y]) => [sign * x, y]);
    for (let r = 0; r < 4; r++) {
      const left = Math.min(...points.map(p => p[0]));
      const top = Math.min(...points.map(p => p[1]));
      const offsets = points.map(([x, y]) => x - left + size * (y - top)).sort((a, b) => a - b);
      variants.set(offsets.join(','), offsets);
      points = points.map(([x, y]) => [-y, x]);
    }
  }
  return [...variants.values()].map(offsets => ({
    offsets,
    width: 1 + Math.max(...offsets.map(d => d % size)),
    height: 1 + Math.floor(offsets.at(-1) / size)
  }));
}

export const pieces = Object.entries(shapes).map(([name, pattern]) => ({
  name, variants: orientations(pattern)
}));

export function transform(piece, orientation, flip) {
  const variants = pieces[piece].variants;
  const {offsets, height, width} = variants[orientation];
  const next = offsets.map(d => {
    const x = d % size, y = Math.floor(d / size);
    return flip ? width - 1 - x + y * size : height - 1 - y + x * size;
  });
  return variants.findIndex(v => next.every(d => v.offsets.includes(d)));
}

export function start(players) {
  if (players.length !== 4) throw Error('Для классической партии нужны четыре игрока.');
  return {
    players: players.map(({name, uid}) => ({name, uid, left: pieces.map((_, i) => i)})),
    board: Array(size * size).fill(null), turn: 0, number: 1, phase: 'place', moves: []
  };
}

function neighbors(cell, offsets) {
  return offsets.map(d => cell + d).filter(n =>
    n >= 0 && n < size * size && Math.abs(n % size - cell % size) <= 1);
}
const sides = Array.from({length: size * size}, (_, i) => neighbors(i, [-size, -1, 1, size]));
const diagonals = sides.map((_, i) => neighbors(i, [-size-1, -size+1, size-1, size+1]));

// Generate placements from corners only. Once blocked, a color cannot regain a move.
export function* placements(game, piece) {
  const {board, turn, players} = game;
  if (game.phase === 'end' || !players[turn].left.includes(piece)) return;
  const own = n => board[n] === turn;
  const free = board.map((c, i) => c === null && !sides[i].some(own));
  const anchors = players[turn].left.length === pieces.length ? corners :
    board.flatMap((_, i) => free[i] && diagonals[i].some(own) ? [i] : []);
  for (const [orientation, variant] of pieces[piece].variants.entries()) {
    const {offsets, width, height} = variant;
    const seen = new Set();
    for (const anchor of anchors) {
      for (const d of offsets) {
        const x = anchor % size - d % size;
        const origin = anchor - d;
        if (x < 0 || x + width > size || origin < 0 || origin >= size * (size - height + 1) ||
            seen.has(origin) || !offsets.every(delta => free[origin + delta])) continue;
        seen.add(origin);
        yield {piece, orientation, origin, cells: offsets.map(delta => origin + delta)};
      }
    }
  }
}

export function move(game, action) {
  const {piece, orientation, origin} = action;
  if (action.type !== 'place' || game.phase !== 'place') throw Error('Сейчас нельзя ходить.');
  let placement;
  for (const option of placements(game, piece)) {
    if (option.orientation === orientation && option.origin === origin) {
      placement = option;
      break;
    }
  }
  if (!placement) throw Error('Так поставить фигуру нельзя.');
  const next = structuredClone(game);
  const player = next.players[next.turn];
  player.left.splice(player.left.indexOf(piece), 1);
  if (!player.left.length) player.bonus = piece === 0 ? 20 : 15;
  for (const cell of placement.cells) next.board[cell] = next.turn;
  next.moves.push([piece, orientation, origin]);
  for (let i = 0; i < 4; i++) {
    next.turn = (next.turn + 1) % 4;
    const candidate = next.players[next.turn];
    if (candidate.blocked) continue;
    if (candidate.left.some(id => !placements(next, id).next().done)) {
      next.number++;
      return next;
    }
    candidate.blocked = true;
  }
  next.phase = 'end';
  return next;
}

export function scores(game) {
  return game.players.map((p, color) => ({
    name: p.name, color, total: p.bonus ?? -p.left.reduce((n, id) =>
      n + pieces[id].variants[0].offsets.length, 0)
  })).sort((a, b) => b.total - a.total);
}
