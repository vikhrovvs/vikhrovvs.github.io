import {firebaseConfig} from './config.js?v=1';

export async function connect() {
  const base = 'https://www.gstatic.com/firebasejs/12.6.0/firebase-';
  const [{initializeApp}, auth, db] = await Promise.all([
    import(base + 'app.js'), import(base + 'auth.js'), import(base + 'database.js')
  ]);
  const app = initializeApp(firebaseConfig);
  const identity = auth.getAuth(app);
  const database = db.getDatabase(app);
  await identity.authStateReady();
  const user = identity.currentUser || (await auth.signInAnonymously(identity)).user;

  return async function open(id, create = false) {
    const path = key => db.ref(database, 'tables/' + id + '/' + key);
    const uid = user.uid;
    if (create) await db.set(path('host'), uid);
    const host = (await db.get(path('host'))).val();
    if (!host) throw Error('Стол не найден. Проверьте код.');
    const here = path('online/' + uid);
    const watch = (key, fn, error) => db.onValue(path(key), s => fn(s.val()), error);
    return {
      uid, host,
      publish(room) {
        const state = {...room};
        if (state.game) {
          const {decks, ...visible} = state.game;
          state.game = visible;
        }
        const members = Object.fromEntries(room.players.map(p => [p.uid, true]));
        return db.update(db.ref(database, 'tables/' + id), {members, state:JSON.stringify(state)});
      },
      send(action) {
        return db.set(path('requests/' + uid), JSON.stringify(action));
      },
      clear(sender, request) {
        return db.runTransaction(path('requests/' + sender), value =>
          value === request ? null : undefined);
      },
      listen({presence, update, requests, error, connection, waiting}) {
        db.onValue(db.ref(database, '.info/connected'), async snapshot => {
          connection(snapshot.val());
          if (!snapshot.val()) return;
          try {
            await db.onDisconnect(here).remove();
            await db.set(here, true);
          } catch (e) { error(e); }
        });
        watch('online', value => presence(value || {}), error);
        if (host === uid) {
          watch('requests', value => requests(value || {}), error);
          return;
        }
        let unsubscribe;
        watch('members/' + uid, admitted => {
          unsubscribe?.();
          if (!admitted) return waiting();
          unsubscribe = watch('state', value => {
            if (!value) return;
            try { update(JSON.parse(value)); }
            catch (e) { error(e); }
          }, error);
        }, error);
      }
    };
  };
}
