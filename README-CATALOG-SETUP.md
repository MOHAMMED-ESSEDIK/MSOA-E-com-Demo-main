# Catalog microservice — setup

This patch implements the Catalog service using the SQLite database included with the TP.

## Requirements

- Node.js 22.13.0 or newer (`node:sqlite` is built into Node 22.13+).
- npm.

## Files to copy

1. Replace your project's `catalog-service/` folder with the `catalog-service/` folder in this patch.
2. Replace `src/config/backend.js` with the file under `src/config/`.
3. Do not replace or edit any React page or component.

## Install and run

Terminal 1:

```bash
cd catalog-service
rm -rf node_modules package-lock.json
cp .env.example .env
npm install
npm run test:db
npm run dev
```

The Catalog API listens on `http://localhost:8082`.

## Test the API

Open another terminal and run:

```bash
curl -i http://localhost:8082/products
curl -i http://localhost:8082/products/1
curl -i http://localhost:8082/products/999
curl -i http://localhost:8082/products/abc
```

Expected results:

- `/products`: HTTP 200 and a JSON array of products.
- `/products/1`: HTTP 200 and one product.
- `/products/999`: HTTP 404 and `{ "message": "Product not found: 999", "status": 404 }`.
- `/products/abc`: HTTP 400 and a JSON error containing `message` and `status`.

The list and detail payloads contain exactly these fields:
`id`, `name`, `category`, `price`, `image`, `description`.

## Optional reseed

The bundled `data/catalog.db` is already populated. To insert/update the six products so they match the React mock catalog:

```bash
npm run seed
```

This seed operation updates rows by `id`; it does not create duplicate product IDs.

## Frontend integration

After starting Catalog, start the React app from the project root in another terminal:

```bash
npm install
npm run dev
```

The supplied `src/config/backend.js` switches only `CATALOG` to `rest`; Auth, Inventory, Orders, Payments, and Shipping remain in `mock` mode.

## Important

- Catalog has only `GET /products` and `GET /products/:id`; there is no `/api` prefix.
- Catalog owns product names and prices. Inventory separately owns stock.
- Product IDs 1–6 are kept aligned with the existing React demo data so the mock Inventory IDs still refer to the same products.
- Node's built-in `node:sqlite` API is marked experimental in Node 22, but is available without the `--experimental-sqlite` flag from Node 22.13.0.

## Security note

The original uploaded project archive contained a `.env` file with MongoDB credentials. This SQLite patch does not include those credentials. Delete the old `.env` file, replace it with `.env.example`, and rotate/revoke the exposed MongoDB database-user password in MongoDB Atlas. Do not commit `.env` to Git.
