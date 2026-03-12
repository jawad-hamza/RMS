(function () {
  var STORAGE_KEY = "rms-touch-prototype-v1";
  var memoryState = null;

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function getStorage() {
    try {
      if (window.localStorage) {
        return window.localStorage;
      }
    } catch (error) {
      return null;
    }
    return null;
  }

  function seed() {
    var seeded = clone(window.RMS_SEED_STATE);
    write(seeded);
    return clone(seeded);
  }

  function read() {
    var storage = getStorage();
    try {
      if (!storage) {
        if (!memoryState) {
          memoryState = clone(window.RMS_SEED_STATE);
        }
        return clone(memoryState);
      }

      var raw = storage.getItem(STORAGE_KEY);
      if (!raw) {
        return seed();
      }
      return JSON.parse(raw);
    } catch (error) {
      return seed();
    }
  }

  function write(state) {
    var next = clone(state);
    var storage = getStorage();

    if (storage) {
      storage.setItem(STORAGE_KEY, JSON.stringify(next));
    } else {
      memoryState = next;
    }

    return clone(next);
  }

  function mutate(mutator) {
    var current = read();
    mutator(current);
    return write(current);
  }

  function reset() {
    return seed();
  }

  window.RMSStore = {
    key: STORAGE_KEY,
    clone: clone,
    read: read,
    write: write,
    mutate: mutate,
    reset: reset
  };
})();
