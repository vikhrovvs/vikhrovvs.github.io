import {start, move, placements, scores, arrows, colors, labels, code} from './game.js?v=1';
import {save, saves, load, readSave} from './store.js?v=1';
import {connect} from './network.js?v=1';

const $ = id => document.getElementById(id);
let room, channel, network, busy = false, rotation = 0, selected = [];
let online = {}, connected = false, requests = {}, timer;
const host = () => !channel || channel.host === channel.uid;
const display = id => id.slice(0, 4) + '-' + id.slice(4);
const normalize = text => text.trim().toUpperCase().replace(/[- ]/g, '');
const name = () => $('name').value.trim().normalize('NFC').slice(0, 24);

function notify(message) {
  $('notice').textContent = message;
  $('notice').hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => $('notice').hidden = true, 6000);
}

function failure(e) {
  console.error(e);
  notify(e.code || e instanceof TypeError ? 'Ошибка подключения или данных. Обновите страницу и повторите попытку.' : e.message);
}

async function run(fn) {
  if (busy) return;
  busy = true;
  const pending = setTimeout(() => notify('Ждём ответа…'), 1200);
  try {
    const result = fn();
    if (result instanceof Promise) {
      $('home').inert = true;
      $('play').inert = true;
      await result;
    }
  }
  catch (e) { failure(e); }
  finally {
    clearTimeout(pending);
    if ($('notice').textContent === 'Ждём ответа…') $('notice').hidden = true;
    $('home').inert = false;
    $('play').inert = false;
    busy = false;
  }
}

function add(parent, tag, text, cls = '') {
  const node = document.createElement(tag);
  node.className = cls;
  node.textContent = text;
  parent.append(node);
  return node;
}

function button(parent, text, fn, cls) {
  const node = add(parent, 'button', text, cls);
  node.type = 'button';
  node.onclick = () => run(fn);
  return node;
}

function swatch(parent, color) {
  const el = add(parent, 'span', '', 'swatch ' + colors[color]);
  el.title = labels[color];
  el.setAttribute('aria-label', el.title);
}

function show(next) {
  if (!room || room.version !== next.version) {
    selected = [];
    rotation = 0;
  }
  room = next;
  $('home').hidden = true;
  $('table').hidden = false;
  $('title').textContent = room.local ? 'За одним экраном' : 'Стол ' + display(room.code);
  $('copy').hidden = !!room.local;
  $('export').hidden = !host() || !room.game;
  $('saved').textContent = host() ? 'Автосохранение на этом устройстве · ' +
    new Date(room.updated).toLocaleTimeString('ru', {hour:'2-digit', minute:'2-digit'}) : '';
  render();
}

let writes = Promise.resolve();
function commit(next) {
  const task = writes.then(async () => {
    if (room && next.version !== room.version) throw Error('Стол обновился. Повторите действие.');
    const snapshot = {...next, version: next.version + 1, updated: Date.now()};
    await save(snapshot);
    show(snapshot);
    if (channel) await channel.publish(snapshot);
  });
  writes = task.catch(() => {});
  return task;
}

function act(action) {
  if (!host()) return channel.send({...action, version: room.version});
  return commit({...room, game: move(room.game, action)});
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
  if (!game) {
    add(panel, 'h2', 'За столом ' + room.players.length + ' из 4');
    if (!host()) {
      add(panel, 'p', room.players.some(p => p.uid === channel.uid) ? 'Ведущий начнёт партию.' : 'Ждём подтверждения ведущего.');
      return;
    }
    if (room.local && room.players.length < 4) {
      const input = add(panel, 'input', '');
      input.placeholder = 'Имя игрока';
      input.maxLength = 24;
      input.setAttribute('aria-label', input.placeholder);
      const append = button(panel, 'Добавить игрока', () => {
        const value = input.value.trim() || 'Игрок ' + (room.players.length + 1);
        return commit({...room, players:[...room.players, {name:value, uid:code()}]});
      });
      input.onkeydown = e => { if (e.key === 'Enter') append.click(); };
    } else if (!room.local) add(panel, 'p', 'Отправьте ссылку друзьям. Держите вкладку открытой во время партии.');
    button(panel, 'Начать партию', () => commit({...room, game:start(room.players)}), 'primary').disabled = room.players.length < 2;
    return;
  }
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

function render() {
  if (room.waiting) {
    drawBoard(null, false);
    $('players').replaceChildren();
    const panel = $('controls');
    panel.replaceChildren();
    add(panel, 'h2', 'Заявка на вход отправлена');
    add(panel, 'p', online[channel.host] ? 'Ведущий подтвердит ваше место.' : 'Ждём ведущего…');
    button(panel, 'Отправить ещё раз', requestSeat);
    return;
  }
  const game = room.game;
  const players = game?.players || room.players;
  const active = !!game && (room.local || (connected && online[channel.host] && players[game.turn].uid === channel.uid));
  $('status').textContent = !channel ? '' : !connected ? 'Восстанавливаем соединение…' :
    !online[channel.host] ? 'Ждём ведущего…' : '';
  drawBoard(game, active);
  drawPlayers(players, game);
  drawControls(game, active);
  drawRequests();
}

function parse(raw) {
  try { return JSON.parse(raw); } catch { return null; }
}

function drawRequests() {
  const panel = $('requests');
  panel.replaceChildren();
  if (!channel || !host()) return;
  for (const [uid, raw] of Object.entries(requests)) {
    const request = parse(raw);
    if (request?.type !== 'join' || typeof request.name !== 'string' || !online[uid] ||
        room.players.some(p => p.uid === uid)) continue;
    const guest = {uid, name:request.name.trim().slice(0, 24)};
    if (!guest.name) continue;
    add(panel, 'strong', guest.name + ' просит место');
    async function seat(index) {
      const next = structuredClone(room);
      if (next.game) {
        next.players[index].uid = uid;
        next.game.players[index].uid = uid;
      } else next.players.push(guest);
      await commit(next);
      await channel.clear(uid, raw);
    }
    if (!room.game && room.players.length < 4) button(panel, 'Принять', () => seat(), 'primary');
    if (room.game) room.players.forEach((p,i) => {
      if (i && !online[p.uid]) button(panel, 'Вернуть место · ' + p.name, () => seat(i));
    });
    button(panel, 'Отклонить', () => channel.clear(uid, raw), 'link');
  }
}

let processing = Promise.resolve();
function handleRequests(values) {
  requests = values;
  drawRequests();
  for (const [uid, raw] of Object.entries(values)) {
    const action = parse(raw);
    if (action?.type === 'join') continue;
    processing = processing.then(async () => {
      if (requests[uid] !== raw) return;
      const game = room.game;
      if (game && game.players[game.turn].uid === uid && action?.version === room.version) {
        let next;
        try { next = move(game, action); } catch { /* Stale or illegal guest command. */ }
        if (next) await commit({...room, game:next});
      }
      await channel.clear(uid, raw);
    }).catch(failure);
  }
}

async function openRoom(id, create = false, imported = null) {
  const previous = imported || await load(id);
  channel = null;
  if (!previous?.local) {
    network ??= await connect();
    channel = await network(id, create);
    if (previous && !host()) throw Error('Профиль ведущего изменился. Откройте скачанный файл партии.');
  }
  if (host()) {
    if (!create && !previous) throw Error('На этом устройстве нет сохранения ведущего. Откройте файл партии.');
    const next = previous || {format:1, version:0, code:id, players:[{uid:channel.uid, name:name()}]};
    if (imported && channel) {
      next.players[0].uid = next.game.players[0].uid = channel.uid;
    }
    await new Promise((resolve, reject) => {
      navigator.locks.request('marrakech-' + id, {ifAvailable:true}, lock => {
        if (!lock) return reject(Error('Стол уже открыт в другой вкладке.'));
        resolve();
        return new Promise(() => {});
      }).catch(reject);
    });
    if (channel) history.replaceState(null, '', '#' + display(id));
    if (create) await commit(next);
    else {
      show(next);
      if (channel) await channel.publish(next);
    }
  }
  if (!channel) return;
  if (!host()) history.replaceState(null, '', '#' + display(id));
  channel.listen({
    presence: value => { online = value; if (room) render(); },
    connection: value => { connected = value; if (room) render(); },
    requests:handleRequests, error:failure,
    update:show,
    waiting() {
      const firstVisit = !room;
      show({waiting:true, code:id});
      if (firstVisit) requestSeat().catch(failure);
    }
  });
}

function requestSeat() {
  return channel.send({type:'join', name:name() || 'Гость'});
}

$('enter').onsubmit = e => {
  e.preventDefault();
  run(async () => {
    if (!name()) throw Error('Укажите имя.');
    localStorage.setItem('marrakech.name', name());
    const join = e.submitter === $('join');
    const id = join ? normalize($('code').value) : code();
    if (!/^[A-HJ-NP-Z2-9]{8}$/.test(id)) throw Error('Введите восемь символов кода стола.');
    await openRoom(id, !join);
  });
};
$('local').onclick = () => run(() => {
  const id = code();
  channel = null;
  return openRoom(id, true, {code:id, format:1, version:0, local:true,
    players:[{uid:code(), name:name() || 'Игрок 1'}]});
});
$('leave').onclick = () => {
  history.replaceState(null, '', location.pathname);
  location.reload();
};
$('rules').onclick = () => $('help').showModal();
$('copy').onclick = () => run(async () => {
  await navigator.clipboard.writeText(location.href);
  notify('Ссылка скопирована');
});
$('export').onclick = () => {
  const link = document.createElement('a');
  const data = JSON.stringify({format:1, game:room.game, local:room.local});
  link.href = URL.createObjectURL(new Blob([data], {type:'application/json'}));
  link.download = 'marrakech-' + display(room.code) + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
};
$('import').onclick = () => $('file').click();
$('file').onchange = () => run(async () => {
  const file = $('file').files[0];
  $('file').value = '';
  if (!file) return;
  let next;
  try {
    if (file.size > 50000) throw Error();
    next = readSave(await file.text());
  } catch { throw Error('Файл не похож на сохранение Марракеша.'); }
  await openRoom(next.code, true, next);
});

async function home() {
  $('name').value = localStorage.getItem('marrakech.name') || '';
  const id = normalize(location.hash.slice(1));
  const historyList = (await saves()).sort((a,b) => b.updated - a.updated);
  if (!historyList.length) add($('list'), 'p', 'Здесь появятся партии, которые вы ведёте на этом устройстве.');
  for (const item of historyList) {
    const title = (item.local ? 'За одним экраном' : display(item.code)) + ' · ' +
      item.players.map(p => p.name).join(', ');
    const entry = button($('list'), title, () => openRoom(item.code));
    add(entry, 'small', !item.game ? 'Лобби' : item.game.phase === 'end' ? 'Итоги' : 'Ход ' + item.game.number);
  }
  if (id) {
    $('code').value = display(id);
    $('enter').prepend($('name').parentElement, $('join').parentElement);
    if (historyList.some(s => s.code === id) || (name() && /^[A-HJ-NP-Z2-9]{8}$/.test(id))) await openRoom(id);
    else $('name').focus();
  }
}
home().catch(failure);
