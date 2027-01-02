import assert from "node:assert/strict";
import test from "node:test";
import {
  addOneToCart,
  getProductById,
  reviewedCart,
  setLineQuantity,
} from "../js/cart.js";
import { removeProductFromCustomerData } from "../js/customer-data.js";
import { addFavorite } from "../js/wishlist.js";
import { loadStore, updateStore } from "../js/store.js";

function makeStore() {
  return {
    categories: [{ id: "C01", name: "Stationery" }],
    products: [
      {
        id: "P01",
        name: "Notebook",
        image: "images/notebook.svg",
        categoryId: "C01",
        price: 35,
        description: "Notebook for notes.",
        stock: 3,
      },
      {
        id: "P02",
        name: "Pen",
        image: "images/pen.svg",
        categoryId: "C01",
        price: 10,
        description: "Pen for writing.",
        stock: 5,
      },
    ],
    wishlists: {},
    carts: {},
    orders: [
      {
        id: "O01",
        status: "Confirmed",
        lines: [{ productId: "P01", productName: "Notebook" }],
      },
    ],
  };
}

function withLocalStorage(storage, callback) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: storage,
  });

  try {
    callback();
  } finally {
    if (descriptor === undefined) {
      delete globalThis.localStorage;
    } else {
      Object.defineProperty(globalThis, "localStorage", descriptor);
    }
  }
}

test("cart additions merge, enforce stock, and calculate piastres", () => {
  const store = makeStore();

  assert.equal(addOneToCart(store, "U01", "P01").ok, true);
  assert.equal(addOneToCart(store, "U01", "P01").ok, true);
  assert.equal(addOneToCart(store, "U01", "P02").ok, true);
  assert.equal(addOneToCart(store, "U01", "P01").ok, true);
  assert.equal(addOneToCart(store, "U01", "P01").ok, false);

  const review = reviewedCart(store, "U01");
  assert.deepEqual(
    review.lines.map(({ productId, quantity }) => ({ productId, quantity })),
    [
      { productId: "P01", quantity: 3 },
      { productId: "P02", quantity: 1 },
    ],
  );
  assert.equal(review.totalPiastres, 11_500);
  assert.equal(review.canCheckout, true);
});

test("a stock edit invalidates checkout until the cart quantity is corrected", () => {
  const store = makeStore();
  store.carts.U01 = [{ productId: "P01", quantity: 2 }];
  store.products[0].stock = 1;

  const review = reviewedCart(store, "U01");
  assert.equal(review.canCheckout, false);
  assert.equal(review.issues[0].productId, "P01");
  assert.equal(setLineQuantity(store, "U01", "P01", "1").ok, true);
  assert.equal(reviewedCart(store, "U01").canCheckout, true);
});

test("product deletion cleanup removes all cart and wishlist references only", () => {
  const store = makeStore();
  store.carts.U01 = [
    { productId: "P01", quantity: 1 },
    { productId: "P02", quantity: 2 },
  ];
  store.carts.U02 = [{ productId: "P01", quantity: 1 }];
  store.wishlists.U01 = ["P01", "P02"];
  store.wishlists.U02 = ["P01"];

  assert.deepEqual(removeProductFromCustomerData(store, "P01"), {
    cartLines: 2,
    favorites: 2,
  });
  assert.deepEqual(store.carts.U01, [{ productId: "P02", quantity: 2 }]);
  assert.deepEqual(store.carts.U02, []);
  assert.deepEqual(store.wishlists.U01, ["P02"]);
  assert.deepEqual(store.wishlists.U02, []);
  assert.equal(store.orders[0].lines[0].productId, "P01");
});

test("favorites reject deleted products and avoid duplicate IDs", () => {
  const store = makeStore();

  assert.equal(addFavorite(store, "U01", "P01").alreadySaved, false);
  assert.equal(addFavorite(store, "U01", "P01").alreadySaved, true);
  assert.equal(addFavorite(store, "U01", "deleted").ok, false);
  assert.deepEqual(store.wishlists.U01, ["P01"]);
  assert.equal(getProductById(store, "deleted"), null);
});

test("loading a store removes deleted products from every customer's cart and wishlist", () => {
  const store = makeStore();
  store.products = store.products.filter((product) => product.id !== "P01");
  store.carts.U01 = [{ productId: "P01", quantity: 1 }];
  store.wishlists.U02 = ["P01"];
  let persisted = JSON.stringify(store);

  withLocalStorage(
    {
      getItem: () => persisted,
      setItem: (_key, value) => {
        persisted = value;
      },
    },
    () => {
      const result = loadStore();
      assert.equal(result.state, "ready");
      assert.deepEqual(result.store.carts.U01, []);
      assert.deepEqual(result.store.wishlists.U02, []);
      assert.equal(result.cleanup.cartLines, 1);
      assert.equal(result.cleanup.favorites, 1);
      assert.equal(result.store.orders[0].lines[0].productId, "P01");
      assert.deepEqual(JSON.parse(persisted).carts.U01, []);
    },
  );
});

test("failed persistence leaves the original cart unchanged", () => {
  const store = makeStore();
  withLocalStorage(
    {
      setItem() {
        throw new Error("storage full");
      },
    },
    () => {
      const result = updateStore(store, (nextStore) =>
        addOneToCart(nextStore, "U01", "P01"),
      );
      assert.equal(result.ok, false);
      assert.match(result.error.message, /storage full/);
      assert.deepEqual(store.carts, {});
    },
  );
});
