import { currentUserId, getCurrentUser } from "./cookie.js";
import {
  loadSampleStore,
  loadStore,
  STORE_STORAGE_KEY,
  updateStore,
} from "./store.js";
import { mountChrome, showNotice } from "./chrome.js";
import { formatEgp } from "./money.js";
import { removeLine, reviewedCart, setLineQuantity } from "./cart.js";

const customerId = currentUserId();
if (!customerId) window.location.href = "./auth.html";

const list = document.querySelector("[data-cart-lines]");
const empty = document.querySelector("[data-empty]");
const summary = document.querySelector("[data-summary]");
const total = document.querySelector("[data-total]");
const status = document.querySelector("[data-page-status]");
const retry = document.querySelector("[data-retry]");

let store = null;

function commit(update) {
  const result = updateStore(store, update);
  if (!result.ok) {
    if (result.error) {
      showNotice(
        `Could not save your changes. Your saved data is unchanged. Try again. (${result.error.message})`,
      );
      return null;
    }
    showNotice(result.result.message);
    return result.result;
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

function lineRow(line) {
  const row = document.createElement("article");
  row.className = "cart-line";

  const image = document.createElement("img");
  image.src = line.image ? `../${line.image}` : "../images/fallback.svg";
  image.alt = line.name;
  image.addEventListener("error", () => {
    image.src = "../images/fallback.svg";
  });

  const info = document.createElement("div");
  const title = document.createElement("h2");
  title.textContent = line.name;
  const unit = document.createElement("p");
  unit.className = "muted";
  unit.textContent = `${formatEgp(Math.round(line.unitPrice * 100))} each · ${line.stock} in stock`;
  info.append(title, unit);
  if (line.error) {
    const issue = document.createElement("p");
    issue.className = "field-error";
    issue.setAttribute("role", "status");
    issue.textContent = line.error;
    info.append(issue);
  }

  const quantityLabel = document.createElement("label");
  quantityLabel.className = "quantity";
  const quantityText = document.createElement("span");
  quantityText.textContent = "Quantity";
  const input = document.createElement("input");
  input.type = "number";
  input.min = "1";
  input.max = String(line.stock);
  input.step = "1";
  input.value = String(line.quantity);
  input.setAttribute("aria-label", `${line.name} quantity`);
  const error = document.createElement("span");
  error.className = "field-error";
  error.hidden = true;

  input.addEventListener("change", () => {
    const result = commit((nextStore) =>
      setLineQuantity(nextStore, customerId, line.productId, input.value),
    );
    if (!result) {
      input.value = String(line.quantity);
      return;
    }
    if (!result.ok) {
      input.value = String(result.quantity);
      error.hidden = false;
      error.textContent = result.message;
      showNotice(result.message);
      return;
    }
    showNotice(result.message);
    draw();
  });

  quantityLabel.append(quantityText, input, error);

  const subtotal = document.createElement("p");
  subtotal.className = "price";
  subtotal.textContent = formatEgp(line.linePiastres);

  const removeButton = document.createElement("button");
  removeButton.type = "button";
  removeButton.className = "btn-secondary";
  removeButton.textContent = "Remove";
  removeButton.addEventListener("click", () => {
    const result = commit((nextStore) => {
      removeLine(nextStore, customerId, line.productId);
      return { ok: true };
    });
    if (!result) return;
    showNotice(`${line.name} removed from the cart.`);
    draw();
  });

  row.append(image, info, quantityLabel, subtotal, removeButton);
  return row;
}

function draw() {
  mountChrome(store, customerId, getCurrentUser());
  const review = reviewedCart(store, customerId);
  list.replaceChildren(...review.lines.map(lineRow));
  const isEmpty = review.lines.length === 0;
  empty.hidden = !isEmpty;
  summary.hidden = isEmpty;
  total.textContent = review.totalLabel;
}

retry.addEventListener("click", async () => {
  try {
    store = await loadSampleStore();
    status.hidden = true;
    retry.hidden = true;
    draw();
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
    draw();
    reportStoreRecovery(saved);
    return;
  }
  status.hidden = false;
  retry.hidden = false;
  status.textContent =
    saved.state === "invalid"
      ? "Saved store data is unreadable. Load the sample catalog to continue."
      : saved.state === "unavailable"
        ? `Saved store could not be read. ${saved.error.message}`
        : "The catalog is not loaded yet. Open the shop page or load the sample catalog.";
}

window.addEventListener("storage", (event) => {
  if (event.key !== STORE_STORAGE_KEY && event.key !== null) return;
  const saved = loadStore();
  if (saved.state !== "ready") {
    showNotice("The saved catalog changed but could not be read. Restore it and reload.");
    return;
  }
  store = saved.store;
  draw();
  reportStoreRecovery(saved);
});

if (customerId && list) start();
