import { ensureAdminStore, readAdminStore, updateAdminStore } from "./admin-store.js";

const rows = document.getElementById("category-rows");
const form = document.getElementById("category-form");
const modal = document.getElementById("category-modal");
const deleteModal = document.getElementById("category-delete-modal");
const nameInput = form.elements.namedItem("name");
const error = document.getElementById("category-error");
let editingId = null;
let deletingId = null;

function showError(message) {
  error.textContent = message;
  error.hidden = false;
}

function closeCategoryModal() {
  modal.close();
  form.reset();
  error.hidden = true;
  error.textContent = "";
  editingId = null;
}

function renderCategories() {
  rows.replaceChildren();
  let categories;
  try {
    categories = readAdminStore().categories;
  } catch {
    const item = document.createElement("li");
    item.className = "muted";
    item.textContent = "The shared store could not be loaded.";
    rows.append(item);
    return;
  }

  if (categories.length === 0) {
    const empty = document.createElement("li");
    empty.className = "muted";
    empty.textContent = "No categories yet. Add one to get started.";
    rows.append(empty);
    return;
  }

  for (const category of categories) {
    const item = document.createElement("li");
    const details = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = category.name;
    const identifier = document.createElement("span");
    identifier.className = "mono muted block";
    identifier.textContent = category.id;
    details.append(title, identifier);

    const actions = document.createElement("div");
    actions.className = "actions";
    const rename = document.createElement("button");
    rename.className = "button small";
    rename.type = "button";
    rename.textContent = "Rename";
    rename.addEventListener("click", () => openRename(category));
    const remove = document.createElement("button");
    remove.className = "button small danger";
    remove.type = "button";
    remove.textContent = "Delete";
    remove.addEventListener("click", () => openDelete(category));
    actions.append(rename, remove);
    item.append(details, actions);
    rows.append(item);
  }
}

function openRename(category) {
  editingId = category.id;
  document.getElementById("category-modal-title").textContent = "Rename Category";
  form.querySelector('[type="submit"]').textContent = "Save Name";
  nameInput.value = category.name;
  error.hidden = true;
  modal.showModal();
  nameInput.focus();
}

document.getElementById("add-category").addEventListener("click", () => {
  editingId = null;
  document.getElementById("category-modal-title").textContent = "Add Category";
  form.querySelector('[type="submit"]').textContent = "Save Category";
  form.reset();
  error.hidden = true;
  modal.showModal();
  nameInput.focus();
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = nameInput.value.trim();
  if (name.length < 2 || name.length > 30) {
    showError("Category name must contain 2 to 30 characters.");
    return;
  }

  const result = updateAdminStore((store) => {
    const duplicate = store.categories.some(
      (category) => category.id !== editingId && category.name.trim().toLowerCase() === name.toLowerCase(),
    );
    if (duplicate) return { ok: false, message: "A category with this name already exists." };

    if (editingId) {
      store.categories = store.categories.map((category) =>
        category.id === editingId ? { ...category, name } : category,
      );
    } else {
      store.categories.push({ id: crypto.randomUUID(), name });
    }
    return { ok: true };
  });

  if (!result.ok) {
    showError(result.result?.message || "Could not save this category.");
    return;
  }
  closeCategoryModal();
  renderCategories();
});

function openDelete(category) {
  let products;
  try {
    products = readAdminStore().products.filter((product) => product.categoryId === category.id);
  } catch {
    document.getElementById("category-delete-message").textContent =
      "Products could not be checked, so this category cannot be deleted right now.";
    document.getElementById("confirm-category-delete").disabled = true;
    deletingId = null;
    deleteModal.showModal();
    return;
  }

  const confirmButton = document.getElementById("confirm-category-delete");
  if (products.length > 0) {
    document.getElementById("category-delete-message").textContent =
      `Cannot delete “${category.name}” because ${products.length} product${products.length === 1 ? " uses" : "s use"} this category. Move or delete ${products.length === 1 ? "the product" : "these products"} first.`;
    confirmButton.disabled = true;
    deletingId = null;
  } else {
    document.getElementById("category-delete-message").textContent =
      `Delete “${category.name}”? This action cannot be undone.`;
    confirmButton.disabled = false;
    deletingId = category.id;
  }
  deleteModal.showModal();
}

document.getElementById("confirm-category-delete").addEventListener("click", () => {
  if (!deletingId) return;
  const result = updateAdminStore((store) => {
    if (store.products.some((product) => product.categoryId === deletingId)) {
      return { ok: false, message: "This category is still used by a product." };
    }
    store.categories = store.categories.filter((category) => category.id !== deletingId);
    return { ok: true };
  });
  if (!result.ok) {
    let isUsed = false;
    try {
      isUsed = readAdminStore().products.some((product) => product.categoryId === deletingId);
    } catch {
      // Keep the delete action blocked when category usage cannot be checked.
      isUsed = true;
    }
    document.getElementById("category-delete-message").textContent = isUsed
      ? "This category is now used by a product and cannot be deleted."
      : "Could not delete this category. Please try again.";
    document.getElementById("confirm-category-delete").disabled = true;
    return;
  }
  deleteModal.close();
  deletingId = null;
  renderCategories();
});

document.querySelectorAll("[data-close]").forEach((button) => {
  button.addEventListener("click", () => {
    const target = document.getElementById(button.dataset.close);
    target.close();
    if (target === modal) closeCategoryModal();
    if (target === deleteModal) {
      deletingId = null;
      document.getElementById("confirm-category-delete").disabled = false;
    }
  });
});

modal.addEventListener("close", () => {
  form.reset();
  error.hidden = true;
  editingId = null;
});

await ensureAdminStore();
renderCategories();
