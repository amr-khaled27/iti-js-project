import { formatEgp, linePiastres } from "./money.js";

function itemsFor(store, customerId) {
  if (!store.carts[customerId]) store.carts[customerId] = [];
  return store.carts[customerId];
}

export function getProductById(store, productId) {
  return store.products.find((product) => product.id === productId) || null;
}

export function cartItems(store, customerId) {
  return [...(store.carts[customerId] || [])];
}

export function cartCount(store, customerId) {
  return cartItems(store, customerId).reduce(
    (sum, item) => sum + item.quantity,
    0,
  );
}

export function addOneToCart(store, customerId, productId) {
  const product = getProductById(store, productId);
  if (!product) return { ok: false, message: "That product is no longer in the catalog." };
  if (product.stock < 1) {
    return { ok: false, message: `${product.name} is sold out.` };
  }

  const items = itemsFor(store, customerId);
  const line = items.find((item) => item.productId === productId);

  if (line) {
    if (line.quantity + 1 > product.stock) {
      return {
        ok: false,
        message: `Only ${product.stock} ${product.name} in stock.`,
      };
    }
    line.quantity += 1;
  } else {
    items.push({ productId, quantity: 1 });
  }

  return { ok: true, message: `Added one ${product.name}.` };
}

export function setLineQuantity(store, customerId, productId, rawValue) {
  const product = getProductById(store, productId);
  const items = itemsFor(store, customerId);
  const line = items.find((item) => item.productId === productId);
  if (!product || !line) {
    return { ok: false, message: "That cart line is no longer available.", quantity: 1 };
  }

  const quantity = Number(rawValue);
  const whole = Number.isInteger(quantity);
  if (!whole || quantity < 1 || quantity > product.stock) {
    return {
      ok: false,
      message: `Enter a whole number from 1 to ${product.stock}.`,
      quantity: line.quantity,
    };
  }

  line.quantity = quantity;
  return { ok: true, quantity, message: `${product.name} quantity is ${quantity}.` };
}

export function removeLine(store, customerId, productId) {
  store.carts[customerId] = cartItems(store, customerId).filter(
    (item) => item.productId !== productId,
  );
}

export function removeProductFromCarts(store, productId) {
  let removedLines = 0;
  Object.keys(store.carts || {}).forEach((customerId) => {
    const items = store.carts[customerId];
    const remaining = items.filter((item) => item.productId !== productId);
    removedLines += items.length - remaining.length;
    store.carts[customerId] = remaining;
  });
  return removedLines;
}

export function reviewedCart(store, customerId) {
  const issues = [];
  const lines = cartItems(store, customerId).map((item) => {
    const product = getProductById(store, item.productId);
    if (!product) {
      const message = "This product is no longer in the catalog.";
      issues.push({ productId: item.productId, message });
      return {
        productId: item.productId,
        name: "Unavailable product",
        unitPrice: 0,
        quantity: item.quantity,
        stock: 0,
        image: "",
        linePiastres: 0,
        available: false,
        error: message,
      };
    }

    const price = product.price;
    const quantityIsValid =
      Number.isInteger(item.quantity) &&
      item.quantity >= 1 &&
      item.quantity <= product.stock;
    const message = quantityIsValid
      ? ""
      : product.stock < 1
        ? `${product.name} is sold out. Remove it or wait for stock.`
        : `Update ${product.name} to a whole quantity from 1 to ${product.stock}.`;
    if (!quantityIsValid) {
      issues.push({ productId: item.productId, message });
    }

    return {
      productId: item.productId,
      name: product.name,
      unitPrice: price,
      quantity: item.quantity,
      stock: product.stock,
      image: product.image,
      linePiastres:
        Number.isInteger(item.quantity) && item.quantity > 0
          ? linePiastres(price, item.quantity)
          : 0,
      available: quantityIsValid,
      error: message,
    };
  });

  const totalPiastres = lines.reduce((sum, line) => sum + line.linePiastres, 0);
  return {
    lines,
    totalPiastres,
    totalLabel: formatEgp(totalPiastres),
    issues,
    canCheckout: issues.length === 0,
  };
}
