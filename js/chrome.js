import { clearCookie } from "./cookie.js";
import { cartCount } from "./cart.js";
import { wishlistIds } from "./wishlist.js";

export function mountChrome(store, customerId, user) {
  const name = document.querySelector("[data-customer-name]");
  if (name) name.textContent = user?.name || "Customer";

  const wishlistCount = document.querySelector("[data-wishlist-count]");
  if (wishlistCount) wishlistCount.textContent = String(wishlistIds(store, customerId).length);

  const count = document.querySelector("[data-cart-count]");
  if (count) count.textContent = String(cartCount(store, customerId));

  const signOut = document.querySelector("[data-sign-out]");
  if (signOut && !signOut.dataset.bound) {
    signOut.dataset.bound = "true";
    signOut.addEventListener("click", () => {
      clearCookie("user");
      window.location.href = "./auth.html";
    });
  }
}

export function showNotice(text) {
  const notice = document.querySelector("[data-notice]");
  if (!notice) return;
  notice.textContent = text || "";
}

/// as a kind of using modlules
