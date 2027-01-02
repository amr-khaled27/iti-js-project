import { currentUserId, getCurrentUser } from "./cookie.js";
import {
  loadSampleStore,
  loadStore,
  STORE_STORAGE_KEY,
  updateStore,
} from "./store.js";
import { mountChrome, showNotice } from "./chrome.js";
import { formatEgp } from "./money.js";
import { addOneToCart, reviewedCart } from "./cart.js";
import { addFavorite, isFavorite } from "./wishlist.js";

const customerId = currentUserId();
if (!customerId) window.location.href = "./auth.html";

const grid = document.querySelector("[data-product-grid]");
const filter = document.querySelector("[data-category-filter]");
const empty = document.querySelector("[data-empty]");
const status = document.querySelector("[data-page-status]");
const retry = document.querySelector("[data-retry]");

let store = null;

function commit(update) {
  const result = updateStore(store, update);
  if (!result.ok) {
    const message = result.error
      ? `Could not save your changes. Your saved data is unchanged. Try again. (${result.error.message})`
      : result.result.message;
    showNotice(message);
    return null;
  }

  store = result.store;
  return result.result;
}

function reportStoreRecovery(result) {
  if (result.warning) {
    showNotice(
      `Could not clean deleted products from saved carts and wishlists. Existing data was kept. (${result.warning.message})`,
    );
  } else if (result.cleanup) {
    showNotice("Products removed from the catalog were cleared from carts and wishlists.");
  }
}

function categoryName(categoryId) {
  const category = store.categories.find((item) => item.id === categoryId);
  return category ? category.name : "Uncategorised";
}

function visibleProducts() {
  const categoryId = filter.value;
  if (categoryId === "all") return store.products;
  return store.products.filter((product) => product.categoryId === categoryId);
}

function fillFilter() {
  const current = filter.value || "all";
  filter.replaceChildren();

  const all = document.createElement("option");
  all.value = "all";
  all.textContent = "All categories";
  filter.append(all);

  store.categories.forEach((category) => {
    const option = document.createElement("option");
    option.value = category.id;
    option.textContent = category.name;
    filter.append(option);
  });

  filter.value = [...filter.options].some((option) => option.value === current)
    ? current
    : "all";
}

function productCard(product) {
  const saved = isFavorite(store, customerId, product.id);
  const soldOut = product.stock < 1;
  const article = document.createElement("article");
  article.className = "product-card";

  const image = document.createElement("img");
  image.src = `../${product.image}`;
  image.alt = product.name;
  image.addEventListener("error", () => {
    image.src = "../images/fallback.svg";
    image.alt = `${product.name} image is unavailable`;
  });

  const body = document.createElement("div");
  body.className = "product-body";

  const category = document.createElement("p");
  category.className = "eyebrow";
  category.textContent = categoryName(product.categoryId);

  const title = document.createElement("h2");
  title.textContent = product.name;

  const description = document.createElement("p");
  description.className = "muted";
  description.textContent = product.description;

  const price = document.createElement("p");
  price.className = "price";
  price.textContent = formatEgp(Math.round(product.price * 100));

  const stock = document.createElement("p");
  stock.className = soldOut ? "stock sold-out" : "stock";
  stock.textContent = soldOut ? "Sold out" : `${product.stock} in stock`;

  const actions = document.createElement("div");
  actions.className = "card-actions";

  const addButton = document.createElement("button");
  addButton.type = "button";
  addButton.className = "btn-primary";
  addButton.textContent = "Add to cart";
  addButton.disabled = soldOut;
  addButton.addEventListener("click", () => {
    const result = commit((nextStore) =>
      addOneToCart(nextStore, customerId, product.id),
    );
    if (!result) return;
    const total = reviewedCart(store, customerId).totalLabel;
    showNotice(`${result.message} Cart total is ${total}.`);
    draw();
  });

  const saveButton = document.createElement("button");
  saveButton.type = "button";
  saveButton.className = "btn-secondary";
  saveButton.textContent = saved ? "Saved" : "Save";
  saveButton.addEventListener("click", () => {
    const result = commit((nextStore) =>
      addFavorite(nextStore, customerId, product.id),
    );
    if (!result) return;
    if (result.alreadySaved) {
      showNotice(`${product.name} is already in your wishlist.`);
      return;
    }
    showNotice(`${product.name} saved to wishlist.`);
    draw();
  });

  actions.append(addButton, saveButton);
  body.append(category, title, description, price, stock, actions);
  article.append(image, body);
  return article;
}

function draw() {
  mountChrome(store, customerId, getCurrentUser());
  const products = visibleProducts();
  grid.replaceChildren(...products.map(productCard));
  empty.hidden = products.length !== 0;
  if (products.length === 0) {
    empty.textContent = "No products match this category.";
  }
}

filter.addEventListener("change", () => {
  if (!store) return;
  draw();
});

retry.addEventListener("click", async () => {
  status.textContent = "Loading the sample catalog…";
  try {
    store = await loadSampleStore();
    status.hidden = true;
    retry.hidden = true;
    fillFilter();
    draw();
    showNotice("Sample catalog loaded.");
  } catch (error) {
    status.hidden = false;
    status.textContent = error.message;
  }
});

async function start() {
  const saved = loadStore();
  if (saved.state === "ready") {
    store = saved.store;
    status.hidden = true;
    retry.hidden = true;
    fillFilter();
    draw();
    reportStoreRecovery(saved);
    return;
  }

  if (saved.state === "invalid") {
    status.hidden = false;
    retry.hidden = false;
    status.textContent =
      "Saved store data is unreadable. Existing data was kept. Load the sample catalog to continue.";
    return;
  }

  if (saved.state === "unavailable") {
    status.hidden = false;
    retry.hidden = false;
    status.textContent = `Saved store could not be read. ${saved.error.message}`;
    return;
  }

  status.textContent = "Loading the sample catalog…";
  try {
    store = await loadSampleStore();
    status.hidden = true;
    retry.hidden = true;
    fillFilter();
    draw();
  } catch (error) {
    status.hidden = false;
    retry.hidden = false;
    status.textContent = error.message;
  }
}

window.addEventListener("storage", (event) => {
  if (event.key !== STORE_STORAGE_KEY && event.key !== null) return;
  const saved = loadStore();
  if (saved.state !== "ready") {
    showNotice("The saved catalog changed but could not be read. Restore it and reload.");
    return;
  }

  store = saved.store;
  fillFilter();
  draw();
  reportStoreRecovery(saved);
});

if (customerId && grid) start();
