import { removeProductFromCarts } from "./cart.js";
import { removeProductFromWishlists } from "./wishlist.js";

export function removeProductFromCustomerData(store, productId) {
  return {
    cartLines: removeProductFromCarts(store, productId),
    favorites: removeProductFromWishlists(store, productId),
  };
}
