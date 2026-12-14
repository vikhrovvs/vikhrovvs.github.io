// Old tables and files always seated the host first.
export function getHostSeat({hostSeat = 0, players}) {
  if (!Number.isInteger(hostSeat) || !players[hostSeat]) throw Error('Некорректное место ведущего.');
  return hostSeat;
}

export function reseat(room, players) {
  const seat = players.indexOf(room.players[getHostSeat(room)]);
  if (seat < 0) throw Error('Нельзя убрать ведущего.');
  return {...room, players, hostSeat:seat};
}

function shuffle(items) {
  const result = items.slice();
  if (items.length <= 2) return result.reverse();
  // Fisher–Yates, excluding the current order so each click changes the list.
  do {
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
  } while (result.every((item, i) => item === items[i]));
  return result;
}

export function shufflePlayers(room) {
  if (!room.game) return reseat(room, shuffle(room.players));
  // Keep the finished board, scores and reconnect slots in their original order.
  const order = room.rematchOrder ?? room.players.map((_, i) => i);
  return {...room, rematchOrder:shuffle(order)};
}

export function nextPlayers(room) {
  return room.rematchOrder ? room.rematchOrder.map(i => room.players[i]) : room.players;
}

export function startRound(room, start) {
  const {rematchOrder, ...current} = room;
  const players = nextPlayers(room);
  return {...reseat(current, players), game:start(players, current.mode)};
}
