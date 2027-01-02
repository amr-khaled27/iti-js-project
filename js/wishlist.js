import { getProductById } from "./cart.js";

function listFor(store, customerId) {
  if (!store.wishlists[customerId]) store.wishlists[customerId] = [];
  return store.wishlists[customerId];
}

export function wishlistIds(store, customerId) {
  return [...(store.wishlists[customerId] || [])];
}

export function isFavorite(store, customerId, productId) {
  return wishlistIds(store, customerId).includes(productId);
}

export function addFavorite(store, customerId, productId) {
  if (!getProductById(store, productId)) {
    return {
      ok: false,
      alreadySaved: false,
      message: "That product is no longer in the catalog.",
    };
  }

  const favorites = listFor(store, customerId);
  if (favorites.includes(productId)) {
    return { ok: true, alreadySaved: true };
  }
  favorites.push(productId);
  return { ok: true, alreadySaved: false };
}

export function removeFavorite(store, customerId, productId) {
  store.wishlists[customerId] = wishlistIds(store, customerId).filter(
    (id) => id !== productId,
  );
}

export function removeProductFromWishlists(store, productId) {
  let removedFavorites = 0;
  Object.keys(store.wishlists || {}).forEach((customerId) => {
    const favorites = store.wishlists[customerId];
    const remaining = favorites.filter((id) => id !== productId);
    removedFavorites += favorites.length - remaining.length;
    store.wishlists[customerId] = remaining;
  });
  return removedFavorites;
}
