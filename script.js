if (typeof window === "undefined") {
  require("dotenv").config();

  const express = require("express");
  const path = require("path");
  const MongoClient = process.env.USE_MONGO_MOCK === "true"
    ? require("mongo-mock").MongoClient
    : require("mongodb").MongoClient;
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const mongoUri = process.env.MONGODB_URI;
  const dbName = process.env.DB_NAME || "freshly";

  if (!mongoUri) {
    throw new Error("MONGODB_URI is required. Copy .env.example to .env and configure it.");
  }

  const products = [
    { id: 1, name: "Sweet Oranges", category: "Fruits", price: 3.50, image: "assets/oranges.jpg" },
    { id: 2, name: "Red Apples", category: "Fruits", price: 4.20, image: "assets/apples.jpg" },
    { id: 3, name: "Fresh Avocado", category: "Vegetables", price: 5.80, image: "assets/avocado.jpg" },
    { id: 4, name: "Garden Tomatoes", category: "Vegetables", price: 3.90, image: "assets/tomatoes.jpg" },
    { id: 5, name: "Organic Milk", category: "Dairy", price: 2.75, image: "assets/milk.jpg" },
    { id: 6, name: "Farm Eggs", category: "Dairy", price: 4.50, image: "assets/eggs.jpg" },
    { id: 7, name: "Wholegrain Bread", category: "Bakery", price: 3.25, image: "assets/bread.jpg" },
    { id: 8, name: "Fresh Broccoli", category: "Vegetables", price: 3.15, image: "assets/broccoli.jpg" },
    { id: 9, name: "Seasonal Bananas", category: "Fruits", price: 2.90, image: "assets/bananas.jpg" },
    { id: 10, name: "Mixed Berry Pack", category: "Fruits", price: 6.40, image: "assets/berries.jpg" },
    { id: 11, name: "Baby Spinach", category: "Vegetables", price: 3.60, image: "assets/spinach.jpg" },
    { id: 12, name: "Fresh Cucumbers", category: "Vegetables", price: 2.80, image: "assets/cucumbers.jpg" },
    { id: 13, name: "Natural Yogurt", category: "Dairy", price: 3.75, image: "assets/yogurt.jpg" },
    { id: 14, name: "Cheddar Cheese", category: "Dairy", price: 5.25, image: "assets/cheese.jpg" },
    { id: 15, name: "Butter Croissant", category: "Bakery", price: 2.40, image: "assets/croissant.jpg" },
    { id: 16, name: "Sourdough Loaf", category: "Bakery", price: 4.80, image: "assets/sourdough.jpg" }
  ];

  app.use(express.json({ limit: "100kb" }));

  function validateSessionId(value) {
    return typeof value === "string" && /^[a-zA-Z0-9_-]{16,128}$/.test(value);
  }

  function validateCart(items) {
    return Array.isArray(items) && items.every(item =>
      Number.isInteger(item.id) &&
      typeof item.name === "string" &&
      typeof item.category === "string" &&
      Number.isFinite(item.price) &&
      typeof item.image === "string" &&
      Number.isInteger(item.quantity) &&
      item.quantity > 0
    );
  }

  function createMongoClient() {
    if (process.env.USE_MONGO_MOCK !== "true") {
      return new MongoClient(mongoUri);
    }
    return {
      connect() {
        return new Promise((resolve, reject) => {
          MongoClient.connect(mongoUri, {}, (error, client) => {
            if (error) reject(error);
            else {
              this.mockClient = client;
              resolve(this);
            }
          });
        });
      },
      db(name) {
        return this.mockClient.db(name);
      },
      close() {
        return Promise.resolve();
      }
    };
  }

  async function start() {
    const client = createMongoClient();
    await client.connect();
    const db = client.db(dbName);
    const productCollection = db.collection("products");

    if (await productCollection.countDocuments() === 0) {
      await productCollection.insertMany(products);
    }

    app.get("/api/health", (_request, response) => {
      response.json({ status: "ok", database: dbName });
    });

    app.get("/api/products", async (_request, response, next) => {
      try {
        response.json(await productCollection.find({}, { projection: { _id: 0 } }).toArray());
      } catch (error) {
        next(error);
      }
    });

    app.get("/api/cart/:sessionId", async (request, response, next) => {
      try {
        if (!validateSessionId(request.params.sessionId)) {
          return response.status(400).json({ error: "Invalid session ID." });
        }
        const cart = await db.collection("carts").findOne(
          { sessionId: request.params.sessionId },
          { projection: { _id: 0, items: 1 } }
        );
        response.json({ items: cart?.items || [] });
      } catch (error) {
        next(error);
      }
    });

    app.put("/api/cart/:sessionId", async (request, response, next) => {
      try {
        if (!validateSessionId(request.params.sessionId)) {
          return response.status(400).json({ error: "Invalid session ID." });
        }
        if (!validateCart(request.body.items)) {
          return response.status(400).json({ error: "Invalid cart data." });
        }
        await db.collection("carts").updateOne(
          { sessionId: request.params.sessionId },
          { $set: { items: request.body.items, updatedAt: new Date() } },
          { upsert: true }
        );
        response.json({ saved: true });
      } catch (error) {
        next(error);
      }
    });

    app.post("/api/orders", async (request, response, next) => {
      try {
        const { customer, items, payment } = request.body;
        const requiredFields = ["firstName", "lastName", "email", "address", "city", "postalCode"];
        if (!customer || !validateCart(items) || !items.length ||
            !requiredFields.every(field => typeof customer[field] === "string" && customer[field].trim()) ||
            !["Cash on delivery", "Card", "Mobile payment"].includes(payment)) {
          return response.status(400).json({ error: "Invalid order data." });
        }
        const order = {
          customer,
          items,
          payment,
          subtotal: items.reduce((sum, item) => sum + item.price * item.quantity, 0),
          status: "placed",
          createdAt: new Date()
        };
        const result = await db.collection("orders").insertOne(order);
        response.status(201).json({ orderId: result.insertedId.toString() });
      } catch (error) {
        next(error);
      }
    });

    app.post("/api/contact", async (request, response, next) => {
      try {
        const { name, email, message } = request.body;
        if (![name, email, message].every(value => typeof value === "string" && value.trim())) {
          return response.status(400).json({ error: "All contact fields are required." });
        }
        await db.collection("messages").insertOne({ name, email, message, createdAt: new Date() });
        response.status(201).json({ saved: true });
      } catch (error) {
        next(error);
      }
    });

    app.post("/api/applications", async (request, response, next) => {
      try {
        const { name, email, message } = request.body;
        if (![name, email, message].every(value => typeof value === "string" && value.trim())) {
          return response.status(400).json({ error: "All application fields are required." });
        }
        await db.collection("applications").insertOne({ name, email, message, createdAt: new Date() });
        response.status(201).json({ saved: true });
      } catch (error) {
        next(error);
      }
    });

    app.use(express.static(path.join(__dirname)));
    app.use((error, _request, response, _next) => {
      console.error(error);
      response.status(500).json({ error: "Database operation failed." });
    });

    const server = app.listen(port, () => {
      console.log(`Freshly is running at http://localhost:${port}`);
    });

    function shutdown() {
      server.close(async () => {
        await client.close();
        process.exit(0);
      });
    }
    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
  }

  start().catch(error => {
    console.error("Unable to start Freshly:", error.message);
    process.exit(1);
  });
}

if (typeof window !== "undefined") {
let products = [
  { id: 1, name: "Sweet Oranges", category: "Fruits", price: 3.50, image: "assets/oranges.jpg" },
  { id: 2, name: "Red Apples", category: "Fruits", price: 4.20, image: "assets/apples.jpg" },
  { id: 3, name: "Fresh Avocado", category: "Vegetables", price: 5.80, image: "assets/avocado.jpg" },
  { id: 4, name: "Garden Tomatoes", category: "Vegetables", price: 3.90, image: "assets/tomatoes.jpg" },
  { id: 5, name: "Organic Milk", category: "Dairy", price: 2.75, image: "assets/milk.jpg" },
  { id: 6, name: "Farm Eggs", category: "Dairy", price: 4.50, image: "assets/eggs.jpg" },
  { id: 7, name: "Wholegrain Bread", category: "Bakery", price: 3.25, image: "assets/bread.jpg" },
  { id: 8, name: "Fresh Broccoli", category: "Vegetables", price: 3.15, image: "assets/broccoli.jpg" },
  { id: 9, name: "Seasonal Bananas", category: "Fruits", price: 2.90, image: "assets/bananas.jpg" },
  { id: 10, name: "Mixed Berry Pack", category: "Fruits", price: 6.40, image: "assets/berries.jpg" },
  { id: 11, name: "Baby Spinach", category: "Vegetables", price: 3.60, image: "assets/spinach.jpg" },
  { id: 12, name: "Fresh Cucumbers", category: "Vegetables", price: 2.80, image: "assets/cucumbers.jpg" },
  { id: 13, name: "Natural Yogurt", category: "Dairy", price: 3.75, image: "assets/yogurt.jpg" },
  { id: 14, name: "Cheddar Cheese", category: "Dairy", price: 5.25, image: "assets/cheese.jpg" },
  { id: 15, name: "Butter Croissant", category: "Bakery", price: 2.40, image: "assets/croissant.jpg" },
  { id: 16, name: "Sourdough Loaf", category: "Bakery", price: 4.80, image: "assets/sourdough.jpg" }
];

let cart = JSON.parse(localStorage.getItem("freshlyCart") || "[]");
let cartSessionId = localStorage.getItem("freshlySessionId");
if (!cartSessionId) {
  cartSessionId = (crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`).replace(/[^a-zA-Z0-9_-]/g, "");
  localStorage.setItem("freshlySessionId", cartSessionId);
}

async function apiRequest(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers }
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "The server request failed.");
  return data;
}

async function saveCartToMongoDB() {
  try {
    await apiRequest(`/api/cart/${encodeURIComponent(cartSessionId)}`, {
      method: "PUT",
      body: JSON.stringify({ items: cart })
    });
  } catch (error) {
    console.error("MongoDB cart sync failed:", error);
  }
}

async function loadCartFromMongoDB() {
  try {
    const data = await apiRequest(`/api/cart/${encodeURIComponent(cartSessionId)}`);
    cart = data.items;
    renderCart();
  } catch (error) {
    console.error("MongoDB cart load failed:", error);
  }
}

async function loadProductsFromMongoDB() {
  try {
    const result = await apiRequest("/api/products");
    products = result;
    const activeFilter = document.querySelector(".filter-tab.active")?.dataset.filter || "All";
    renderProducts(activeFilter);
  } catch (error) {
    console.error("MongoDB product load failed:", error);
  }
}
const productGrid = document.getElementById("productGrid");
const cartDrawer = document.getElementById("cartDrawer");
const overlay = document.getElementById("overlay");
const cartCount = document.getElementById("cartCount");
const cartItems = document.getElementById("cartItems");
const cartTotal = document.getElementById("cartTotal");

function renderProducts(filter = "All", query = "") {
  if (!productGrid) return;
  const filtered = products.filter(product =>
    (filter === "All" || product.category === filter) &&
    product.name.toLowerCase().includes(query.toLowerCase())
  );
  productGrid.innerHTML = filtered.length ? filtered.map(product => `
    <article class="product-card">
      <a class="product-card-link" href="product.html?id=${product.id}">
        <div class="product-image"><img src="${product.image}" alt="${product.name}" loading="lazy"></div>
      </a>
      <div class="product-info">
        <span class="product-category">${product.category}</span>
        <h3>${product.name}</h3>
        <div class="product-bottom">
          <span class="product-price">$${product.price.toFixed(2)}</span>
          <button class="add-button" data-id="${product.id}" aria-label="Add ${product.name} to basket">+</button>
        </div>
      </div>
    </article>
  `).join("") : "<p>No products found.</p>";
}

function openCart() {
  if (!cartDrawer) return;
  cartDrawer.classList.add("open");
  cartDrawer.setAttribute("aria-hidden", "false");
  overlay.classList.add("open");
}

function closePanels() {
  if (cartDrawer) {
    cartDrawer.classList.remove("open");
    cartDrawer.setAttribute("aria-hidden", "true");
  }
  if (overlay) overlay.classList.remove("open");
}

function renderCart() {
  localStorage.setItem("freshlyCart", JSON.stringify(cart));
  saveCartToMongoDB();
  if (!cartCount || !cartItems || !cartTotal) return;
  cartCount.textContent = cart.reduce((sum, item) => sum + item.quantity, 0);
  cartTotal.textContent = `$${cart.reduce((sum, item) => sum + item.price * item.quantity, 0).toFixed(2)}`;
  cartItems.innerHTML = cart.length ? cart.map(item => `
    <div class="cart-item">
      <div class="cart-item-icon"><img src="${item.image}" alt="" style="width:54px;height:54px;object-fit:cover;border-radius:6px"></div>
      <div><strong>${item.name}</strong><small>$${item.price.toFixed(2)} × ${item.quantity}</small></div>
      <button class="add-button remove-button" data-remove="${item.id}" aria-label="Remove ${item.name}">−</button>
    </div>
  `).join("") : '<p class="empty-cart">Your basket is empty.</p>';
}

if (productGrid) {
  productGrid.addEventListener("click", event => {
    const button = event.target.closest(".add-button");
    if (!button) return;
    const product = products.find(item => item.id === Number(button.dataset.id));
    const existing = cart.find(item => item.id === product.id);
    if (existing) existing.quantity += 1;
    else cart.push({ ...product, quantity: 1 });
    renderCart();
    loadCartFromMongoDB();
    loadProductsFromMongoDB();
    openCart();
  });
}

if (cartItems) {
  cartItems.addEventListener("click", event => {
    const button = event.target.closest(".remove-button");
    if (!button) return;
    const id = Number(button.dataset.remove);
    const item = cart.find(product => product.id === id);
    if (item.quantity > 1) item.quantity -= 1;
    else cart = cart.filter(product => product.id !== id);
    renderCart();
  });
}

document.querySelectorAll(".filter-tab").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".filter-tab").forEach(tab => tab.classList.remove("active"));
    button.classList.add("active");
    renderProducts(button.dataset.filter);
    const heading = document.querySelector(".inner-products h2");
    if (heading) heading.textContent = button.dataset.filter === "All" ? "All products" : button.dataset.filter;
  });
});

document.querySelectorAll(".category-card").forEach(button => {
  button.addEventListener("click", () => {
    const category = button.dataset.category;
    window.location.href = `shop.html?category=${encodeURIComponent(category)}`;
  });
});

document.getElementById("cartButton")?.addEventListener("click", openCart);
document.getElementById("closeCart")?.addEventListener("click", closePanels);
overlay?.addEventListener("click", closePanels);

document.getElementById("checkoutButton")?.addEventListener("click", () => {
  if (!cart.length) alert("Your basket is empty.");
  else window.location.href = "checkout.html";
});

const searchButton = document.getElementById("searchButton");
const searchPanel = document.getElementById("searchPanel");
const searchInput = document.getElementById("searchInput");
const closeSearch = document.getElementById("closeSearch");

searchButton?.addEventListener("click", () => {
  searchPanel?.classList.add("open");
  searchPanel?.setAttribute("aria-hidden", "false");
  searchInput?.focus();
});

closeSearch?.addEventListener("click", () => {
  searchPanel?.classList.remove("open");
  searchPanel?.setAttribute("aria-hidden", "true");
});

searchInput?.addEventListener("input", event => {
  renderProducts("All", event.target.value);
  document.getElementById("products")?.scrollIntoView({ behavior: "smooth" });
});

const revealObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add("revealed");
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.12 });

document.querySelectorAll(".category-card, .product-card, .trust-strip, .promise-grid article").forEach(element => {
  element.classList.add("reveal");
  revealObserver.observe(element);
});

const initialCategory = new URLSearchParams(window.location.search).get("category");
if (initialCategory && products.some(product => product.category === initialCategory)) {
  document.querySelectorAll(".filter-tab").forEach(tab => {
    tab.classList.toggle("active", tab.dataset.filter === initialCategory);
  });
  renderProducts(initialCategory);
  const heading = document.querySelector(".inner-products h2");
  if (heading) heading.textContent = initialCategory;
} else {
  renderProducts();
}
renderCart();

const detail = document.getElementById("productDetail");
if (detail) {
  const id = Number(new URLSearchParams(location.search).get("id")) || 1;
  const product = products.find(item => item.id === id) || products[0];
  detail.innerHTML = `
    <div class="detail-gallery"><img src="${product.image}" alt="${product.name}"></div>
    <div class="detail-info">
      <p class="eyebrow">${product.category}</p>
      <h1>${product.name}</h1>
      <span class="detail-price">$${product.price.toFixed(2)}</span>
      <p class="detail-description">Freshly selected for quality and flavor. Perfect for everyday cooking, easy meals, and fresh family dining.</p>
      <div class="detail-meta">
        <div><small>Origin</small><strong>Local farm</strong></div>
        <div><small>Delivery</small><strong>24 hours</strong></div>
        <div><small>Stock</small><strong>Available</strong></div>
      </div>
      <button class="primary-button" id="detailAdd">Add to basket <span>+</span></button>
    </div>
  `;
  document.getElementById("detailAdd").addEventListener("click", () => {
    const existing = cart.find(item => item.id === product.id);
    if (existing) existing.quantity += 1;
    else cart.push({ ...product, quantity: 1 });
    renderCart();
    openCart();
  });
}

const cartPage = document.getElementById("cartPage");
if (cartPage) {
  const renderCartPage = () => {
    const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    cartPage.innerHTML = `
      <div>
        <h1>Your basket</h1>
        ${cart.length ? cart.map(item => `
          <div class="cart-line">
            <img src="${item.image}" alt="${item.name}">
            <div><h3>${item.name}</h3><small>$${item.price.toFixed(2)} × ${item.quantity}</small></div>
            <strong>$${(item.price * item.quantity).toFixed(2)}</strong>
          </div>`).join("") : '<p class="empty-cart">Your basket is empty.</p>'}
      </div>
      <aside class="cart-summary">
        <h2>Order summary</h2>
        <div class="summary-row"><span>Subtotal</span><strong>$${subtotal.toFixed(2)}</strong></div>
        <div class="summary-row"><span>Delivery</span><strong>${subtotal >= 40 ? "Free" : "$5.00"}</strong></div>
        <div class="summary-row total"><span>Total</span><strong>$${(subtotal >= 40 ? subtotal : subtotal + (subtotal ? 5 : 0)).toFixed(2)}</strong></div>
        <a class="primary-button" href="checkout.html">Checkout <span>→</span></a>
      </aside>
    `;
  };
  renderCartPage();
}
}
