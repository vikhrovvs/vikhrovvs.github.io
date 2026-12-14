export function storage(name) {
  function store(mode, operation) {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open(name, 1);
      open.onupgradeneeded = () => open.result.createObjectStore('games', {keyPath: 'code'});
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const tx = db.transaction('games', mode);
        const request = operation(tx.objectStore('games'));
        tx.oncomplete = () => resolve(request.result);
        tx.onabort = () => reject(tx.error);
        db.close();
      };
    });
  }
  return {
    saves: () => store('readonly', s => s.getAll()),
    load: id => store('readonly', s => s.get(id)),
    save: room => store('readwrite', s => s.put(room))
  };
}
