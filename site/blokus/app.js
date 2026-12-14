import {$, add, button, room, channel, online, drawRemove, act, setup} from '../tabletop/table.js?v=3';
import {colors, labels, size, corners, pieces, modes, hands, currentColor, start, move, placements, transform, scores} from './game.js?v=2';
import {code, exportSave, readSave} from './store.js?v=3';

let piece, orientation, selected, cursor, active;
const options = new Map();
const board = $('board');
const coord = cell => String.fromCharCode(65 + cell % size) + (1 + Math.floor(cell / size));

function reset() {
  piece = null;
  orientation = 0;
  selected = null;
  cursor = 0;
  options.clear();
}

function swatch(row, color) {
  const tile = add(row, 'span', '', 'swatch ' + colors[color]);
  tile.title = labels[color];
  tile.setAttribute('aria-label', tile.title);
}

function drawPlayers(players, game) {
  const panel = $('players');
  panel.replaceChildren();
  const rows = game ? hands(game) : players;
  rows.forEach((p, index) => {
    const owner = players[index % players.length];
    const playing = game && currentColor(game) === index && !p.blocked;
    const row = add(panel, 'div', '', playing ? 'row active' : 'row');
    swatch(row, index);
    if (!game && room.mode === 'pairs') swatch(row, index + 2);
    add(row, 'strong', owner.name + (channel?.uid === owner.uid ? ' · вы' : ''));
    if (channel && !online[owner.uid]) add(row, 'small', 'вне сети');
    if (game) {
      const count = p.left.reduce((n, id) => n + pieces[id].variants[0].offsets.length, 0);
      if (!p.left.length) {
        add(row, 'small', 'Все на поле');
        return;
      }
      const summary = add(row, 'details', '', 'reserve');
      add(summary, 'summary', (p.blocked ? 'Нет ходов' : 'Фигур ' + p.left.length) + ' · клеток ' + count);
      const inventory = add(summary, 'div', '', 'inventory ' + colors[index]);
      for (const id of p.left) {
        const item = add(inventory, 'span', '');
        item.setAttribute('aria-label', pieces[id].name);
        shape(item, id, 0);
      }
    } else drawRemove(row, index);
  });
}

function drawBoard(game, canPlay) {
  active = canPlay;
  board.hidden = !game;
  $('cover').hidden = !!game;
  $('tray').hidden = !active;
  if (!game) return;
  board.className = colors[currentColor(game)];
  if (!board.children.length) {
    for (let cell = 0; cell < size * size; cell++) {
      const square = button(board, '', () => choose(cell), 'square');
      square.onpointerenter = e => {
        if (active && !selected && e.pointerType === 'mouse') preview(preferred(cell));
      };
    }
    board.onpointerleave = () => preview(selected);
  }
  const last = game.moves.at(-1);
  const recent = last ? pieces[last[0]].variants[last[1]].offsets.map(d => d + last[2]) : [];
  game.board.forEach((color, cell) => {
    const square = board.children[cell];
    square.className = color === null ? 'square' : 'square tile ' + colors[color];
    if (recent.includes(cell)) square.classList.add('recent');
    square.disabled = !active;
    square.tabIndex = cell === cursor ? 0 : -1;
    square.setAttribute('aria-label', coord(cell) + (color === null ? '' : ', ' + labels[color]));
  });
}

function preview(placement) {
  for (const cell of board.querySelectorAll('.ghost')) cell.classList.remove('ghost');
  if (active && placement) {
    for (const cell of placement.cells) board.children[cell].classList.add('ghost');
  }
}

function preferred(cell) {
  const choices = options.get(cell);
  return choices?.find(p => p.orientation === orientation) ?? choices?.[0];
}

function pointAt(cell) {
  board.children[cursor].tabIndex = -1;
  cursor = cell;
  board.children[cursor].tabIndex = 0;
}

function choose(cell) {
  if (!active) return;
  const choices = options.get(cell);
  const index = cell === cursor && choices ? choices.indexOf(selected) : -1;
  pointAt(cell);
  selected = index >= 0 ? choices[(index + 1) % choices.length] : preferred(cell);
  if (selected) orientation = selected.orientation;
  refresh();
  if (!selected) $('instruction').textContent = piece === null ?
    'Сначала выберите фигуру.' : 'Сюда фигура не помещается. Выберите клетку с точкой.';
}

function select(id) {
  piece = id;
  selected = null;
  orientation = 0;
  options.clear();
  if (id !== null) {
    for (const p of placements(room.game, id)) {
      for (const cell of p.cells) {
        if (!options.has(cell)) options.set(cell, []);
        options.get(cell).push(p);
      }
    }
    if (options.size) {
      const corner = corners.find(cell => options.has(cell));
      pointAt(corner ?? options.keys().next().value);
    }
  }
  refresh();
}

function turn(flip) {
  if (piece === null) return;
  orientation = transform(piece, orientation, flip);
  if (selected) selected = options.get(cursor).find(p => p.orientation === orientation);
  refresh();
}

function shape(parent, id, index) {
  const {width, height, offsets} = pieces[id].variants[index];
  const grid = add(parent, 'span', '', 'shape');
  grid.style.gridTemplateColumns = 'repeat(' + width + ', 1fr)';
  grid.style.gridTemplateRows = 'repeat(' + height + ', 1fr)';
  grid.style.width = width * 19 + '%';
  grid.style.aspectRatio = width + '/' + height;
  for (const d of offsets) {
    const tile = add(grid, 'i', '', 'tile');
    tile.style.gridArea = (1 + Math.floor(d / size)) + ' / ' + (1 + d % size);
  }
}

function refresh() {
  const first = hands(room.game)[currentColor(room.game)].left.length === pieces.length;
  for (const [i, square] of Array.from(board.children).entries()) {
    const possible = options.has(i);
    square.classList.toggle('possible', possible);
    square.classList.toggle('corner', first && corners.includes(i) && room.game.board[i] === null);
    square.setAttribute('aria-disabled', !possible);
  }
  preview(selected);
  for (const item of $('tray').children) {
    const id = Number(item.dataset.piece);
    const chosen = id === piece;
    item.setAttribute('aria-pressed', chosen);
    const index = chosen ? orientation : 0;
    if (item.dataset.orientation !== String(index)) {
      item.dataset.orientation = index;
      item.replaceChildren();
      shape(item, id, index);
    }
  }
  $('rotate').disabled = $('flip').disabled = piece === null;
  $('confirm').disabled = !selected;
  const count = options.get(cursor)?.length;
  $('instruction').textContent = piece === null ? (first ? 'Выберите фигуру для свободного угла.' : 'Выберите фигуру.') :
    !options.size ? 'Для этой фигуры нет места. Выберите другую.' :
    !selected ? (first ? 'Накройте любой свободный угол.' : 'Нажмите на клетку с точкой.') :
    coord(cursor) + (count > 1 ? ' · Нажмите ещё раз, чтобы сменить положение.' : ' · Подтвердите ход.');
}

function drawControls(game, canPlay) {
  const panel = $('controls');
  panel.replaceChildren();
  if (game.phase === 'end') {
    const results = scores(game);
    const winners = results.filter(p => p.total === results[0].total);
    add(panel, 'h2', 'Победа · ' + winners.map(p => p.name).join(', '));
    const signed = n => (n > 0 ? '+' : '') + n;
    for (const p of results) {
      const line = add(panel, 'div', '', 'line');
      const info = add(line, 'div', p.name);
      add(info, 'small', p.parts.map(({color, points}) =>
        labels[color] + (p.parts.length > 1 ? ' ' + signed(points) : '')).join(' · '));
      add(line, 'b', signed(p.total));
    }
    return;
  }
  const player = game.players[game.turn];
  const color = currentColor(game);
  const heading = add(panel, 'div', '', 'line');
  add(heading, 'span', 'Ход ' + game.number + ' · ' + labels[color], 'kicker ' + colors[color]);
  add(heading, 'strong', player.name);
  const instruction = add(panel, 'p', 'Ждём хода игрока…');
  instruction.id = 'instruction';
  instruction.setAttribute('role', 'status');
  if (!canPlay) return;
  const bar = add(panel, 'div', '', 'actions');
  button(bar, '↻ Поворот', () => turn(false)).id = 'rotate';
  button(bar, '⇋ Отразить', () => turn(true)).id = 'flip';
  button(bar, 'Поставить', () => {
    const {piece, orientation, origin} = selected;
    return act({type:'place', piece, orientation, origin});
  }, 'primary').id = 'confirm';
  const tray = $('tray');
  tray.className = colors[color];
  tray.replaceChildren();
  for (const id of hands(game)[color].left) {
    const item = button(tray, '', () => {
      select(piece === id ? null : id);
      if (options.size && item.matches(':focus-visible')) board.children[cursor].focus();
    });
    item.dataset.piece = id;
    item.title = 'Фигура ' + pieces[id].name;
    item.setAttribute('aria-label', item.title);
  }
  refresh();
}

board.onkeydown = e => {
  const delta = {ArrowUp:-size, ArrowDown:size, ArrowRight:1, ArrowLeft:-1}[e.key];
  if (!active || !delta) return;
  e.preventDefault();
  const next = cursor + delta;
  if (!board.children[next] || Math.abs(next % size - cursor % size) > 1) return;
  pointAt(next);
  selected = null;
  refresh();
  board.children[next].focus();
  preview(preferred(next));
};

document.addEventListener('keydown', e => {
  if (!active || $('help').open || $('play').inert || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyR' || e.code === 'KeyF') turn(e.code === 'KeyF');
  if (e.key === 'Escape') select(null);
});

setup({
  id:'blokus', title:'Блокус', modes, defaultMode:'classic', joinType:'join-blokus',
  code, start, move, reset, drawPlayers, drawBoard, drawControls, readSave, exportSave
});
