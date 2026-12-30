# 🛒 Freshly — Grocery Shopping Mall

A modern and responsive grocery shopping website designed to provide customers with a simple, convenient, and enjoyable online shopping experience.

Freshly allows users to explore fresh grocery products, manage their shopping cart, proceed to checkout, and place orders. The project uses MongoDB to store product information, shopping carts, orders, and customer messages.

## ✨ Features

- 🥑 **Product Catalog** — Browse fresh groceries across different categories.
- 🔍 **Product Search** — Search for products by name.
- 🛍️ **Shopping Cart** — Add products, manage quantities, and calculate totals.
- 💳 **Checkout System** — Enter customer details and select a payment method.
- 📦 **Order Management** — Save customer orders in MongoDB.
- 💾 **Database Integration** — Store products, carts, orders, and messages.
- 📱 **Responsive Design** — User-friendly interface for different screen sizes.
- 📬 **Contact Form** — Submit messages through the website.
- 🌿 **Fresh and Modern UI** — Clean design focused on grocery shopping.

## 🛠️ Technologies Used

| Technology | Purpose |
|---|---|
| HTML5 | Website structure |
| CSS3 | Styling and responsive design |
| JavaScript | Frontend functionality |
| Node.js | Backend runtime |
| Express.js | Web server and API |
| MongoDB | Database |
| MongoDB Node.js Driver | Database connection |
| dotenv | Environment configuration |

## 📂 Project Structure

```text
Grocery-Shopping-Mall-/
│
├── index.html
├── shop.html
├── product.html
├── cart.html
├── checkout.html
├── orders.html
├── order-details.html
├── account.html
├── account-details.html
├── addresses.html
├── wishlist.html
├── about.html
├── contact.html
├── delivery.html
├── faq.html
├── careers.html
├── journal.html
├── recipes.html
│
├── script.js
├── server.js
├── styles.css
├── package.json
├── package-lock.json
├── README.md
│
└── assets/
    └── Product images and website assets
```

## 🚀 Installation and Setup

### Prerequisites

Make sure you have installed:

- [Node.js](https://nodejs.org/)
- [MongoDB Atlas](https://www.mongodb.com/atlas) or a local MongoDB server
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/ayoubdarouich95-sys/Grocery-Shopping-Mall-.git
```

### 2. Navigate to the Project

```bash
cd Grocery-Shopping-Mall-
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment Variables

Create a `.env` file in the project root directory.

```env
PORT=3000
MONGODB_URI=your_mongodb_connection_string
DB_NAME=freshly
```

Replace `your_mongodb_connection_string` with your actual MongoDB connection string.

**Important:** Never upload your database credentials or `.env` file to GitHub.

### 5. Start the Application

```bash
npm start
```

For development:

```bash
npm run dev
```

### 6. Open the Website

Visit:

```text
http://localhost:3000
```

## 🗄️ Database Collections

The application uses MongoDB with the following collections:

- **products** — Stores grocery product information.
- **carts** — Stores shopping cart items linked to a session ID.
- **orders** — Stores customer orders, payment methods, and order details.
- **messages** — Stores contact form submissions.
- **applications** — Stores career application submissions.

## 🔌 API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Check server and database status |
| GET | `/api/products` | Retrieve all products |
| GET | `/api/cart/:sessionId` | Retrieve a shopping cart |
| PUT | `/api/cart/:sessionId` | Save shopping cart items |
| POST | `/api/orders` | Create a new order |
| POST | `/api/contact` | Submit a contact message |
| POST | `/api/applications` | Submit a career application |

## 🎯 Project Objectives

- Develop a modern online grocery shopping platform.
- Practice frontend and backend web development.
- Integrate a database using MongoDB.
- Implement REST API endpoints using Express.js.
- Improve user experience through responsive web design.
- Understand how an e-commerce shopping cart and checkout system work.

## 👨‍💻 Author

**Ayoub Darouich**

GitHub: [@ayoubdarouich95-sys](https://github.com/ayoubdarouich95-sys)

## 📄 License

This project was developed for educational and personal development purposes.
