import db from "./config/database.js";

const products = [
  {
    id: 1,
    name: "Lenovo ThinkPad E14",
    category: "Laptops",
    price: 8499,
    image: "https://placehold.co/600x400?text=ThinkPad+E14",
    description: "Reliable 14-inch business laptop with Intel Core i5, 16GB RAM and 512GB SSD."
  },
  {
    id: 2,
    name: "Samsung Galaxy A55",
    category: "Smartphones",
    price: 4299,
    image: "https://placehold.co/600x400?text=Galaxy+A55",
    description: "5G smartphone with a 6.6-inch AMOLED display and 128GB storage."
  },
  {
    id: 3,
    name: "Sony WH-1000XM5",
    category: "Audio",
    price: 3499,
    image: "https://placehold.co/600x400?text=Sony+Headphones",
    description: "Wireless noise-cancelling headphones with premium sound."
  },
  {
    id: 4,
    name: "Logitech MX Master 3S",
    category: "Accessories",
    price: 1199,
    image: "https://placehold.co/600x400?text=MX+Master+3S",
    description: "Ergonomic wireless mouse designed for productivity."
  },
  {
    id: 5,
    name: "Dell UltraSharp 27",
    category: "Monitors",
    price: 3999,
    image: "https://placehold.co/600x400?text=Dell+Monitor",
    description: "27-inch QHD monitor with excellent color accuracy."
  },
  {
    id: 6,
    name: "Apple iPad Air",
    category: "Tablets",
    price: 7299,
    image: "https://placehold.co/600x400?text=iPad+Air",
    description: "Powerful and lightweight tablet for work and entertainment."
  }
];

const upsertProduct = db.prepare(`
  INSERT INTO products (id, name, category, price, image, description)
  VALUES (?, ?, ?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET
    name = excluded.name,
    category = excluded.category,
    price = excluded.price,
    image = excluded.image,
    description = excluded.description
`);

try {
  db.exec("BEGIN IMMEDIATE");

  for (const product of products) {
    upsertProduct.run(
      product.id,
      product.name,
      product.category,
      product.price,
      product.image,
      product.description
    );
  }

  db.exec("COMMIT");
  console.log(`Catalog seed completed: ${products.length} products inserted/updated.`);
} catch (error) {
  db.exec("ROLLBACK");
  console.error("Catalog seed failed:", error);
  process.exitCode = 1;
} finally {
  db.close();
}
