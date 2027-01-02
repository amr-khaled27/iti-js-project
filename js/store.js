import { removeProductFromCustomerData } from "./customer-data.js";

export const STORE_STORAGE_KEY = "nile-store";

function hasValidCustomerData(store) {
  return (
    Object.values(store.carts || {}).every(
      (items) =>
        Array.isArray(items) &&
        items.every(
          (item) =>
            item &&
            typeof item.productId === "string" &&
            Number.isInteger(item.quantity),
        ),
    ) &&
    Object.values(store.wishlists || {}).every(
      (productIds) =>
        Array.isArray(productIds) &&
        productIds.every((productId) => typeof productId === "string"),
    )
  );
}

function unavailableProductIds(store) {
  const productIds = new Set(store.products.map((product) => product.id));
  const referencedIds = new Set();

  Object.values(store.carts).forEach((items) => {
    items.forEach((item) => referencedIds.add(item.productId));
  });
  Object.values(store.wishlists).forEach((productIdsForCustomer) => {
    productIdsForCustomer.forEach((productId) => referencedIds.add(productId));
  });

  return [...referencedIds].filter((productId) => !productIds.has(productId));
}

export function loadStore() {
  let raw;
  try {
    raw = localStorage.getItem(STORE_STORAGE_KEY);
  } catch (error) {
    return { state: "unavailable", error };
  }
  if (raw === null) return { state: "missing" };

  let store;
  try {
    store = JSON.parse(raw);
  } catch {
    return { state: "invalid" };
  }

  if (
    !store ||
    !Array.isArray(store.products) ||
    !Array.isArray(store.categories) ||
    (store.wishlists !== undefined &&
      (typeof store.wishlists !== "object" ||
        store.wishlists === null ||
        Array.isArray(store.wishlists))) ||
    (store.carts !== undefined &&
      (typeof store.carts !== "object" ||
        store.carts === null ||
        Array.isArray(store.carts))) ||
    !hasValidCustomerData(store)
  ) {
    return { state: "invalid" };
  }

  store.wishlists = store.wishlists || {};
  store.carts = store.carts || {};

  const removedProductIds = unavailableProductIds(store);
  if (removedProductIds.length === 0) return { state: "ready", store };

  const cleanup = updateStore(store, (nextStore) => {
    const totals = { cartLines: 0, favorites: 0 };
    removedProductIds.forEach((productId) => {
      const removed = removeProductFromCustomerData(nextStore, productId);
      totals.cartLines += removed.cartLines;
      totals.favorites += removed.favorites;
    });
    return { ok: true, ...totals };
  });

  return cleanup.ok
    ? { state: "ready", store: cleanup.store, cleanup: cleanup.result }
    : { state: "ready", store, warning: cleanup.error };
}

export function saveStore(store) {
  localStorage.setItem(STORE_STORAGE_KEY, JSON.stringify(store));
}

export function updateStore(store, update) {
  const nextStore = JSON.parse(JSON.stringify(store));
  const result = update(nextStore);
  if (result && result.ok === false) {
    return { ok: false, result };
  }

  try {
    saveStore(nextStore);
  } catch (error) {
    return { ok: false, error };
  }

  return { ok: true, store: nextStore, result };
}

export async function loadSampleStore() {
  const response = await fetch("../data/store.json");
  if (!response.ok) {
    throw new Error(
      "The catalog file could not be loaded. Start the local server, then try again.",
    );
  }

  const store = await response.json();
  if (
    !store ||
    !Array.isArray(store.products) ||
    !Array.isArray(store.categories)
  ) {
    throw new Error("The sample catalog has an invalid data format.");
  }
  saveStore(store);
  return store;
}
