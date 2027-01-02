import { loadSampleStore, loadStore, updateStore } from "./store.js";

let initialization;

export function ensureAdminStore() {
  if (!initialization) {
    initialization = (async () => {
      const loaded = loadStore();
      if (loaded.state === "ready") return loaded.store;
      if (loaded.state === "missing") return loadSampleStore();
      throw new Error("The shared store is unavailable or invalid.");
    })();
  }
  return initialization;
}

export function readAdminStore() {
  const loaded = loadStore();
  if (loaded.state !== "ready") {
    throw new Error("The shared store could not be read.");
  }
  return loaded.store;
}

export function updateAdminStore(update) {
  return updateStore(readAdminStore(), update);
}
