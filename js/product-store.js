import { getProductById as findProductById } from "./cart.js";

export function getAllProducts(store) {
  return [...store.products];
}

export function getProductById(store, productId) {
  if (typeof productId !== "string" || productId.trim() === "") return null;
  return findProductById(store, productId);
}
