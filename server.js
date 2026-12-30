require("dotenv").config();

const express = require("express");
const path = require("path");
const { MongoClient } = require("mongodb");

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
  if (!Array.isArray(items)) return false;
  return items.every(item =>
    Number.isInteger(item.id) &&
    typeof item.name === "string" &&
    typeof item.category === "string" &&
    Number.isFinite(item.price) &&
    typeof item.image === "string" &&
    Number.isInteger(item.quantity) &&
    item.quantity > 0
  );
}

async function start() {
  const client = new MongoClient(mongoUri);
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
      const result = await productCollection.find({}, { projection: { _id: 0 } }).toArray();
      response.json(result);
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
      if (!customer || !validateCart(items) || !items.length ||
          !["Cash on delivery", "Card", "Mobile payment"].includes(payment)) {
        return response.status(400).json({ error: "Invalid order data." });
      }
      const requiredFields = ["firstName", "lastName", "email", "address", "city", "postalCode"];
      if (!requiredFields.every(field => typeof customer[field] === "string" && customer[field].trim())) {
        return response.status(400).json({ error: "Customer details are incomplete." });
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
