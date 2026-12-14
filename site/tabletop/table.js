import {connect} from '../marrakech/network.js?v=1';
import {storage} from './storage.js?v=1';
import {getHostSeat, reseat, shufflePlayers, nextPlayers, startRound} from './seating.js?v=2';

let settings, save, saves, load;
const $ = id => document.getElementById(id);
let room, channel, network, busy = false;
let online = {}, connected = false, requests = {}, timer;
const host = () => !channel || channel.host === channel.uid;
const modeFor = table => settings.modes?.[table.mode ?? settings.defaultMode];
const capacity = () => modeFor(room)?.seats ?? 4;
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

function show(next) {
  if (!room || room.version !== next.version) {
    settings.reset();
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
    const snapshot = {...next, kind: settings.id, version: next.version + 1, updated: Date.now()};
    await save(snapshot);
    show(snapshot);
    if (channel) await channel.publish(snapshot);
  });
  writes = task.catch(() => {});
  return task;
}

function act(action) {
  if (!host()) return channel.send({...action, version: room.version});
  return commit({...room, game: settings.move(room.game, action)});
}

function drawRemove(row, index) {
  if (host() && index !== getHostSeat(room)) {
    button(row, 'Убрать', () => commit(reseat(room, room.players.filter((_, i) => i !== index))), 'link');
  }
}

function drawModes(panel) {
  if (!settings.modes) return;
  const selected = modeFor(room);
  const modes = Object.entries(settings.modes).filter(([, m]) => !room.game || m.seats === room.players.length);
  if (modes.length < 2) return;
  if (room.game) add(panel, 'small', 'Режим реванша');
  if (!host()) {
    add(panel, 'strong', selected.label);
    return;
  }
  const group = add(panel, 'div', '', 'modes');
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', room.game ? 'Режим реванша' : 'Режим партии');
  for (const [mode, option] of modes) {
    const choice = button(group, option.label, () => {
      if (option !== selected) return commit({...room, mode});
    });
    choice.setAttribute('aria-pressed', option === selected);
    choice.disabled = option.seats < room.players.length;
    add(choice, 'small', option.detail);
  }
}

function drawStart(panel) {
  if (room.game) drawModes(panel);
  if (room.rematchOrder) add(panel, 'p', 'Порядок реванша · ' + nextPlayers(room).map(p => p.name).join(' → '));
  if (!host()) return;
  if (room.players.length > 1) {
    button(panel, 'Перемешать игроков', () => commit(shufflePlayers(room)));
  }
  button(panel, room.game ? 'Реванш' : 'Начать партию', () =>
    commit(startRound(room, settings.start)), 'primary').disabled = room.players.length < (modeFor(room)?.seats ?? settings.minimum);
}

function drawLobby() {
  const panel = $('controls');
  panel.replaceChildren();
  add(panel, 'h2', 'За столом ' + room.players.length + ' из ' + capacity());
  drawModes(panel);
  if (!host()) {
    add(panel, 'p', room.players.some(p => p.uid === channel.uid) ? 'Ведущий начнёт партию.' : 'Ждём подтверждения ведущего.');
    return;
  }
  if (room.local && room.players.length < capacity()) {
    const input = add(panel, 'input', '');
    input.placeholder = 'Имя игрока';
    input.maxLength = 24;
    input.setAttribute('aria-label', input.placeholder);
    const append = button(panel, 'Добавить игрока', () => {
      const value = input.value.trim() || 'Игрок ' + (room.players.length + 1);
      return commit({...room, players:[...room.players, {name:value, uid:settings.code()}]});
    });
    input.onkeydown = e => { if (e.key === 'Enter') append.click(); };
  } else if (!room.local) add(panel, 'p', 'Отправьте ссылку друзьям. Держите вкладку открытой во время партии.');
  drawStart(panel);
}

function render() {
  if (room.waiting) {
    settings.drawBoard(null, false);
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
  const active = !!game && game.phase !== 'end' && (room.local || (connected && online[channel.host] && players[game.turn].uid === channel.uid));
  $('status').textContent = !channel ? '' : !connected ? 'Восстанавливаем соединение…' :
    !online[channel.host] ? 'Ждём ведущего…' : '';
  settings.drawBoard(game, active);
  settings.drawPlayers(players, game);
  if (game) {
    settings.drawControls(game, active);
    if (game.phase === 'end') drawStart($('controls'));
  } else drawLobby();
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
    if (request?.type !== settings.joinType || typeof request.name !== 'string' || !online[uid] ||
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
    if (!room.game && room.players.length < capacity()) button(panel, 'Принять', () => seat(), 'primary');
    if (room.game) room.players.forEach((p,i) => {
      if (i !== getHostSeat(room) && !online[p.uid]) button(panel, 'Вернуть место · ' + p.name, () => seat(i));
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
    if (action?.type === settings.joinType) continue;
    processing = processing.then(async () => {
      if (requests[uid] !== raw) return;
      const game = room.game;
      if (game && game.phase !== 'end' && game.players[game.turn].uid === uid && action?.version === room.version) {
        let next;
        try { next = settings.move(game, action); } catch { /* Stale or illegal guest command. */ }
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
      const seat = getHostSeat(next);
      next.players[seat].uid = next.game.players[seat].uid = channel.uid;
    }
    await new Promise((resolve, reject) => {
      navigator.locks.request(settings.id + '-' + id, {ifAvailable:true}, lock => {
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
    update(next) {
      if ((next.kind ?? 'marrakech') !== settings.id) {
        notify('Это стол другой игры. Проверьте ссылку.');
        return;
      }
      show(next);
    },
    waiting() {
      const firstVisit = !room;
      show({waiting:true, code:id});
      if (firstVisit) requestSeat().catch(failure);
    }
  });
}

function requestSeat() {
  return channel.send({type:settings.joinType, name:name() || 'Гость'});
}

$('enter').onsubmit = e => {
  e.preventDefault();
  run(async () => {
    if (!name()) throw Error('Укажите имя.');
    localStorage.setItem(settings.id + '.name', name());
    const join = e.submitter === $('join');
    const id = join ? normalize($('code').value) : settings.code();
    if (!/^[A-HJ-NP-Z2-9]{8}$/.test(id)) throw Error('Введите восемь символов кода стола.');
    await openRoom(id, !join);
  });
};
$('local').onclick = () => run(() => {
  const id = settings.code();
  channel = null;
  return openRoom(id, true, {code:id, format:1, version:0, local:true,
    players:[{uid:settings.code(), name:name() || 'Игрок 1'}]});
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
  const data = JSON.stringify(settings.exportSave(room));
  link.href = URL.createObjectURL(new Blob([data], {type:'application/json'}));
  link.download = settings.id + '-' + display(room.code) + '.json';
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
    next = settings.readSave(await file.text());
  } catch { throw Error('Проверьте файл. Нужна сохранённая партия игры «' + settings.title + '».'); }
  await openRoom(next.code, true, next);
});

async function home() {
  $('name').value = localStorage.getItem(settings.id + '.name') || '';
  const id = normalize(location.hash.slice(1));
  const historyList = (await saves()).sort((a,b) => b.updated - a.updated);
  if (!historyList.length) add($('list'), 'p', 'Здесь появятся партии, которые вы ведёте на этом устройстве.');
  for (const item of historyList) {
    const title = (item.local ? 'За одним экраном' : display(item.code)) + ' · ' +
      item.players.map(p => p.name).join(', ');
    const entry = button($('list'), title, () => openRoom(item.code));
    const stage = !item.game ? 'Лобби' : item.game.phase === 'end' ? 'Итоги' : 'Ход ' + item.game.number;
    const mode = modeFor(item.game ?? item);
    add(entry, 'small', mode ? mode.label + ' · ' + stage : stage);
  }
  if (id) {
    $('code').value = display(id);
    $('enter').prepend($('name').parentElement, $('join').parentElement);
    if (historyList.some(s => s.code === id) || (name() && /^[A-HJ-NP-Z2-9]{8}$/.test(id))) await openRoom(id);
    else $('name').focus();
  }
}

export function setup(options) {
  settings = options;
  ({save, saves, load} = storage(settings.id));
  home().catch(failure);
}

export { $, add, button, room, channel, online, drawRemove, act, render };
