import {start, move, placements, scores, arrows, colors, labels, code} from './game.js?v=1';
import {readSave} from './store.js?v=2';
import {$, add, button, room, channel, online, host, commit, act, render, setup} from '../tabletop/table.js?v=1';

let rotation = 0, selected = [];

function swatch(parent, color) {
  const el = add(parent, 'span', '', 'swatch ' + colors[color]);
  el.title = labels[color];
  el.setAttribute('aria-label', el.title);
}

function drawBoard(game, active) {
  const board = $('board');
  board.replaceChildren();
  const options = active && game.phase === 'place' ? placements(game) : [];
  const allowed = new Set(options.map(([a]) => a));
  if (selected.length) {
    for (const [a, b] of options) if (a === selected[0]) allowed.add(b);
  }
  const tiles = game?.board || Array(49).fill(null);
  tiles.forEach((tile, cell) => {
    const preview = selected.includes(cell);
    const color = preview ? game.color : tile?.color;
    const square = button(board, '', () => {
      if (options.some(([a, b]) => a === selected[0] && b === cell)) selected = [selected[0], cell];
      else selected = cell === selected[0] ? [] : [cell];
      render();
      if (selected.length === 2) $('confirm').focus({preventScroll:true});
      else board.children[cell].focus({preventScroll:true});
    }, 'tile');
    square.disabled = !allowed.has(cell);
    square.setAttribute('aria-label', String.fromCharCode(65 + cell % 7) + (1 + Math.floor(cell / 7)) +
      (color === undefined ? '' : ', ' + labels[color]) + (cell === game?.pawn ? ', Ассам' : ''));
    if (color !== undefined) {
      const rug = add(square, 'span', '', 'rug ' + colors[color]);
      for (const [i, offset] of [-7,1,7,-1].entries()) {
        const other = cell + offset;
        if (Math.abs(cell % 7 - other % 7) > 1) continue;
        if (preview ? selected.includes(other) : tiles[other]?.id === tile.id && !selected.includes(other)) {
          rug.classList.add(['up','right','down','left'][i]);
        }
      }
    }
    if (preview) square.classList.add('preview');
    if (game?.phase === 'place' && game.last.area.includes(cell)) square.classList.add('paid');
    if (game?.phase === 'place' && game.last.path.includes(cell) && game.pawn !== cell && !preview) {
      add(square, 'span', game.last.path.indexOf(cell) + 1, 'footstep');
    }
    if (cell === (game?.pawn ?? 24)) {
      add(square, 'span', arrows[((game?.direction ?? 2) + rotation + 4) % 4], 'pawn');
    }
  });
  for (let side = 0; side < 4; side++) {
    const edge = add(board, 'span', '', 'loops');
    edge.style.transform = 'rotate(' + side * 90 + 'deg)';
    if (side % 2) add(edge, 'span', '');
    for (let i = 0; i < 3; i++) add(edge, 'i', '');
    if (!(side % 2)) add(edge, 'i', '', 'corner');
  }
}

const dirhamForms = new Intl.PluralRules('ru');

function addCoins(parent, amount) {
  const unit = {one:'дирхам', few:'дирхама', many:'дирхамов'}[dirhamForms.select(amount)];
  const money = add(parent, 'span', amount, 'money');
  const coin = add(money, 'span', '', 'coin');
  coin.setAttribute('role', 'img');
  coin.setAttribute('aria-label', unit);
  money.title = amount + ' ' + unit;
}

function drawPlayers(players, game) {
  const panel = $('players');
  panel.replaceChildren();
  players.forEach((p, index) => {
    const row = add(panel, 'div', '', game?.turn === index && game.phase !== 'end' ? 'row active' : 'row');
    swatch(row, index);
    if (players.length === 2 && game) swatch(row, index + 2);
    add(row, 'strong', p.name + (channel && channel.uid === p.uid ? ' · вы' : ''));
    if (channel && !online[p.uid]) add(row, 'small', 'вне сети');
    if (game) {
      const balance = add(row, 'span', '');
      addCoins(balance, p.coins);
      balance.append(' · ковров ' + p.left);
    } else if (index && host()) button(row, 'Убрать', () =>
      commit({...room, players: players.filter(x => x.uid !== p.uid)}), 'link');
  });
}

function drawControls(game, active) {
  const panel = $('controls');
  panel.replaceChildren();
  if (game.phase === 'end') {
    const ranking = scores(game);
    const winners = ranking.filter(p => p.total === ranking[0].total && p.coins === ranking[0].coins);
    add(panel, 'h2', 'Победа · ' + winners.map(p => p.name).join(', '));
    for (const p of ranking) {
      const result = add(panel, 'div', p.name + ' · ' + p.tiles + ' клеток + ');
      addCoins(result, p.coins);
      result.append(' = ' + p.total);
    }
    if (host()) button(panel, 'Реванш', () => commit({...room, game:start(room.players)}), 'primary');
    return;
  }
  const player = game.players[game.turn];
  add(panel, 'h2', 'Ход ' + game.number + ' · ' + player.name);
  const info = add(panel, 'div', '', 'row');
  swatch(info, game.color);
  add(info, 'span', labels[game.color] + ' ковёр');
  if (game.last) {
    const {steps, amount, owner, by} = game.last;
    const report = add(panel, 'small', game.players[by].name + ' · на кубике ' + steps + ' · ');
    if (amount) {
      addCoins(report, amount);
      report.append(' → ' + game.players[owner].name);
    } else report.append('без оплаты');
  }
  if (!active) {
    add(panel, 'p', game.phase === 'roll' ? 'Выбор направления…' : 'Выкладка ковра…');
    return;
  }
  if (game.phase === 'roll') {
    const buttons = add(panel, 'div', '', 'buttons');
    for (const r of [-1,0,1]) {
      const arrow = button(buttons, arrows[(game.direction + r + 4) % 4], () => {
        rotation = r;
        render();
        $('controls').querySelector('.chosen').focus({preventScroll:true});
      }, rotation === r ? 'chosen' : '');
      arrow.setAttribute('aria-label', ['Повернуть налево','Прямо','Повернуть направо'][r + 1]);
      arrow.setAttribute('aria-pressed', rotation === r);
    }
    button(panel, 'Бросить кубик', () => act({type:'roll', rotation}), 'primary');
  } else {
    add(panel, 'p', ['Выберите клетку рядом с Ассамом.', 'Выберите вторую половину ковра.', 'Подтвердите выкладку.'][selected.length]);
    const confirm = button(panel, 'Положить ковёр', () => act({type:'place', a:selected[0], b:selected[1]}), 'primary');
    confirm.id = 'confirm';
    confirm.disabled = selected.length !== 2;
    if (selected.length) button(panel, 'Сбросить выбор', () => { selected = []; render(); }, 'link');
  }
}


setup({
  id: 'marrakech', title: 'Марракеш', minimum: 2, joinType: 'join',
  start, move, code, readSave, drawPlayers, drawBoard, drawControls,
  reset() { selected = []; rotation = 0; },
  exportSave: ({game, local}) => ({format: 1, game, local})
});
