import { ensureAdminStore, readAdminStore, updateAdminStore } from "./admin-store.js";
import { removeProductFromCustomerData } from "./customer-data.js";
import { getProductById } from "./product-store.js";

const productRows = document.getElementById("product-rows");
const productForm = document.getElementById("product-form");
const productModal = document.getElementById("product-modal");
const productError = document.getElementById("product-error");
const categorySelect = productForm.elements.namedItem("categoryId");
const imageInput = productForm.elements.namedItem("image");
const imagePreview = document.getElementById("product-image-preview");
const deleteModal = document.getElementById("delete-modal");
const MAX_IMAGE_SIZE = 750 * 1024;
let editingProductId = null;
let deletingProductId = null;
let editingImage = null;
let previewObjectUrl = null;

function readProducts() {
  try {
    return readAdminStore().products;
  } catch {
    return null;
  }
}

function readCategories() {
  try {
    return readAdminStore().categories;
  } catch {
    return [];
  }
}

function makeCell(className, text) {
  const cell = document.createElement("td");
  if (className) cell.className = className;
  cell.textContent = text;
  return cell;
}

function resolveImageSource(imagePath) {
  if (imagePath.startsWith("data:image/")) return imagePath;
  return new URL(`../${imagePath.replace(/^\/+/, "")}`, import.meta.url).href;
}

function populateCategoryOptions(selectedId = "") {
  categorySelect.replaceChildren(new Option("Choose category", ""));
  for (const category of readCategories()) {
    categorySelect.add(new Option(category.name, category.id));
  }
  categorySelect.value = selectedId;
}

function createProductId(products) {
  const largest = products.reduce((max, product) => {
    const match = /^P(\d+)$/i.exec(product.id);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
  return `P${String(largest + 1).padStart(2, "0")}`;
}

function clearPreview() {
  if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
  previewObjectUrl = null;
}

function closeProductModal() {
  productModal.close();
  productForm.reset();
  productError.hidden = true;
  productError.textContent = "";
  editingProductId = null;
  editingImage = null;
  clearPreview();
  imagePreview.hidden = true;
  imagePreview.removeAttribute("src");
}

function openProductForm(product = null) {
  editingProductId = product?.id ?? null;
  document.getElementById("product-modal-title").textContent = product ? "Edit Product" : "Add Product";
  productForm.querySelector('[type="submit"]').textContent = product ? "Save Changes" : "Save Product";
  productError.hidden = true;
  productForm.reset();
  clearPreview();
  editingImage = product?.image ?? null;
  imagePreview.hidden = !editingImage;
  if (editingImage) imagePreview.src = resolveImageSource(editingImage);
  populateCategoryOptions(product?.categoryId ?? "");
  if (product) {
    productForm.elements.namedItem("name").value = product.name;
    productForm.elements.namedItem("description").value = product.description;
    productForm.elements.namedItem("price").value = Number(product.price).toFixed(2);
    productForm.elements.namedItem("stock").value = product.stock;
  }
  productModal.showModal();
  productForm.elements.namedItem("name").focus();
}

function readImageAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(reader.result), { once: true });
    reader.addEventListener("error", () => reject(new Error("Image could not be read.")), { once: true });
    reader.readAsDataURL(file);
  });
}

imageInput.addEventListener("change", () => {
  const file = imageInput.files[0];
  clearPreview();
  if (!file) {
    imagePreview.hidden = !editingImage;
    if (editingImage) imagePreview.src = resolveImageSource(editingImage);
    return;
  }
  if (!file.type.startsWith("image/") || file.size > MAX_IMAGE_SIZE) {
    productError.textContent = "Choose an image file no larger than 750 KB.";
    productError.hidden = false;
    imageInput.value = "";
    return;
  }
  previewObjectUrl = URL.createObjectURL(file);
  imagePreview.src = previewObjectUrl;
  imagePreview.hidden = false;
  productError.hidden = true;
});

document.getElementById("add-product").addEventListener("click", () => openProductForm());

productForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = productForm.elements.namedItem("name").value.trim();
  const selectedImage = imageInput.files[0];
  const categoryId = categorySelect.value;
  const description = productForm.elements.namedItem("description").value.trim();
  const priceText = productForm.elements.namedItem("price").value.trim();
  const price = Number(priceText);
  const stock = productForm.elements.namedItem("stock").valueAsNumber;
  let image = editingImage;

  if (selectedImage) {
    if (!selectedImage.type.startsWith("image/") || selectedImage.size > MAX_IMAGE_SIZE) {
      productError.textContent = "Choose an image file no larger than 750 KB.";
      productError.hidden = false;
      return;
    }
    try {
      image = await readImageAsDataUrl(selectedImage);
    } catch {
      productError.textContent = "The selected image could not be read. Choose it again.";
      productError.hidden = false;
      return;
    }
  }

  const categories = readCategories();
  const errors = [];
  if (name.length < 2 || name.length > 60) errors.push("Name must contain 2 to 60 characters.");
  if (typeof image !== "string" || !image) errors.push("Choose a product image from your device.");
  if (!categoryId || !categories.some((category) => category.id === categoryId)) errors.push("Choose an existing category.");
  if (!/^\d+(?:\.\d{1,2})?$/.test(priceText) || !Number.isFinite(price) || price <= 0 || !Number.isSafeInteger(Math.round(price * 100))) {
    errors.push("Price must be greater than zero and have at most two decimal places.");
  }
  if (description.length < 5 || description.length > 250) errors.push("Description must contain 5 to 250 characters.");
  if (!Number.isInteger(stock) || stock < 0) errors.push("Stock must be a whole number greater than or equal to zero.");
  if (errors.length) {
    productError.textContent = errors.join(" ");
    productError.hidden = false;
    return;
  }

  const product = {
    id: editingProductId ?? createProductId(readProducts() || []),
    name,
    image,
    categoryId,
    price: Math.round(price * 100) / 100,
    description,
    stock,
  };
  const result = updateAdminStore((store) => {
    store.products = editingProductId
      ? store.products.map((item) => item.id === editingProductId ? product : item)
      : [...store.products, product];
    return { ok: true };
  });
  if (!result.ok) {
    productError.textContent = "Could not save product. Your previous data is unchanged.";
    productError.hidden = false;
    return;
  }
  closeProductModal();
  renderProducts();
});

function pendingOrdersForProduct(store, productId) {
  return (store.orders || []).filter((order) =>
    String(order.status).toLowerCase() === "pending" &&
    Array.isArray(order.lines) &&
    order.lines.some((line) => line.productId === productId),
  );
}

function openDeleteProduct(product) {
  deletingProductId = product.id;
  const confirmButton = document.getElementById("confirm-delete");
  document.getElementById("delete-title").textContent = "Delete Product?";
  try {
    const pending = pendingOrdersForProduct(readAdminStore(), product.id);
    if (pending.length) {
      document.getElementById("delete-message").textContent =
        `Cannot delete “${product.name}” because it appears in ${pending.length} pending order${pending.length === 1 ? "" : "s"}. Resolve those orders first.`;
      confirmButton.disabled = true;
      deletingProductId = null;
    } else {
      document.getElementById("delete-message").textContent = `Delete “${product.name}”? This action cannot be undone.`;
      confirmButton.disabled = false;
    }
  } catch {
    document.getElementById("delete-message").textContent = "Orders could not be checked, so this product cannot be deleted right now.";
    confirmButton.disabled = true;
    deletingProductId = null;
  }
  deleteModal.showModal();
}

document.getElementById("confirm-delete").addEventListener("click", () => {
  if (!deletingProductId) return;
  const result = updateAdminStore((store) => {
    if (pendingOrdersForProduct(store, deletingProductId).length) {
      return { ok: false, message: "This product is used by a pending order." };
    }
    store.products = store.products.filter((product) => product.id !== deletingProductId);
    removeProductFromCustomerData(store, deletingProductId);
    return { ok: true };
  });
  if (!result.ok) {
    document.getElementById("delete-message").textContent = "Cannot delete this product while a pending order uses it.";
    document.getElementById("confirm-delete").disabled = true;
    return;
  }
  deleteModal.close();
  deletingProductId = null;
  renderProducts();
});

function renderProducts() {
  productRows.replaceChildren();
  const products = readProducts();
  if (products === null || products.length === 0) {
    const row = document.createElement("tr");
    const message = makeCell("muted", products === null ? "Products could not be loaded. Check browser storage and reload." : "No products yet.");
    message.colSpan = 7;
    row.append(message);
    productRows.append(row);
    return;
  }

  for (const product of products) {
    const row = document.createElement("tr");
    row.append(makeCell("mono", product.id));

    const productCell = document.createElement("td");
    const image = document.createElement("img");
    image.className = "product-thumbnail";
    image.src = resolveImageSource(product.image);
    image.alt = product.name;
    image.addEventListener("error", () => {
      image.src = "../images/fallback.svg";
      image.alt = `${product.name} image unavailable`;
    }, { once: true });
    const name = document.createElement("strong");
    name.textContent = product.name;
    const imageValue = document.createElement("span");
    imageValue.className = "mono muted block";
    imageValue.textContent = product.image.startsWith("data:image/") ? "Selected image from device" : product.image;
    productCell.append(image, name, imageValue);
    row.append(
      productCell,
      makeCell("mono muted", product.categoryId),
      makeCell("description", product.description),
      makeCell("price", `EGP ${Number(product.price).toFixed(2)}`),
    );

    const stockCell = document.createElement("td");
    const stockBadge = document.createElement("span");
    stockBadge.className = product.stock > 0 ? "badge in-stock" : "badge sold-out";
    stockBadge.textContent = product.stock > 0 ? `In Stock: ${product.stock}` : "Sold Out";
    stockCell.append(stockBadge);
    row.append(stockCell);

    const actionsCell = document.createElement("td");
    const actions = document.createElement("div");
    actions.className = "actions";
    const edit = document.createElement("button");
    edit.className = "button small";
    edit.type = "button";
    edit.textContent = "Edit";
    edit.addEventListener("click", () => {
      const currentProduct = getProductById(readAdminStore(), product.id);
      if (currentProduct) openProductForm(currentProduct);
    });
    const remove = document.createElement("button");
    remove.className = "button small danger";
    remove.type = "button";
    remove.textContent = "Delete";
    remove.addEventListener("click", () => openDeleteProduct(product));
    actions.append(edit, remove);
    actionsCell.append(actions);
    row.append(actionsCell);
    productRows.append(row);
  }
}

document.querySelectorAll('[data-close="product-modal"]').forEach((button) => button.addEventListener("click", closeProductModal));
document.querySelectorAll('[data-close="delete-modal"]').forEach((button) => button.addEventListener("click", () => deleteModal.close()));
productModal.addEventListener("close", () => {
  productForm.reset();
  productError.hidden = true;
  editingProductId = null;
  editingImage = null;
  clearPreview();
  imagePreview.hidden = true;
  imagePreview.removeAttribute("src");
});
deleteModal.addEventListener("close", () => { deletingProductId = null; });

await ensureAdminStore();
renderProducts();
