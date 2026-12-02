import "dotenv/config";
import express from "express";
import cors from "cors";

import { connectDB } from "./config/database.js";
import productRoutes from "./routes/productRoutes.js";

const app = express();
const PORT = Number(process.env.PORT) || 8082;

app.use(cors({
  origin: "http://localhost:5173"
}));

app.use(express.json());

// Simple service check
app.get("/", (req, res) => {
  res.status(200).json({
    service: "catalog",
    status: "running",
    port: PORT
  });
});

// Contract endpoints: no /api prefix on Catalog.
app.use("/products", productRoutes);

// Consistent JSON response for unknown routes.
app.use((req, res) => {
  res.status(404).json({
    message: `Route not found: ${req.method} ${req.originalUrl}`,
    status: 404
  });
});

// Consistent JSON response for malformed JSON and unexpected errors.
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);

  if (error.type === "entity.parse.failed") {
    return res.status(400).json({
      message: "Invalid JSON body.",
      status: 400
    });
  }

  console.error("Unhandled Catalog error:", error);
  return res.status(500).json({
    message: "Internal server error.",
    status: 500
  });
});

try {
  connectDB();

  app.listen(PORT, () => {
    console.log(`Catalog Service running at http://localhost:${PORT}`);
    console.log("Endpoints: GET /products, GET /products/:id");
  });
} catch (error) {
  console.error("Catalog startup failed:", error);
  process.exit(1);
}
