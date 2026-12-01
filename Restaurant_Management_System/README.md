# Restaurant Management System

A REST API for the **CodeAlpha Backend Development Internship, Task 3**. It manages menus, customer orders, tables, reservations, and ingredient stock, with a dashboard for restaurant operations.

**Stack:** Node.js 20+, Express 5, JavaScript ES modules, MongoDB Atlas, Mongoose, dotenv, CORS, Helmet, nodemon, Postman, and Node's built-in test runner.

## Features

- Create, filter, update, and archive menu items with ingredient recipes.
- Place multi-item orders, calculate totals on the server, and enforce order status transitions.
- Manage unique table numbers and seating capacity. Reject overlapping or oversized reservations.
- Deduct recipe ingredients with each order, block insufficient stock, and restore stock when eligible orders are cancelled.
- View operational totals and completed-order revenue from a single dashboard endpoint.

## Project structure

```text
Restaurant_Management_System/
├── .gitignore
├── README.md
├── backend/
│   ├── .env.example
│   ├── .gitignore
│   ├── package.json
│   ├── package-lock.json
│   ├── server.js
│   ├── scripts/
│   │   └── seed.js
│   ├── src/
│   │   ├── app.js
│   │   ├── config/
│   │   │   └── db.js
│   │   ├── controllers/
│   │   │   ├── dashboard.js
│   │   │   ├── inventory.js
│   │   │   ├── menu.js
│   │   │   ├── orders.js
│   │   │   ├── reservations.js
│   │   │   └── tables.js
│   │   ├── middlewares/
│   │   │   └── errors.js
│   │   ├── models/
│   │   │   └── index.js
│   │   ├── routes/
│   │   │   └── index.js
│   │   └── utils/
│   │       ├── http.js
│   │       └── validate.js
│   └── test/
│       └── api.test.js
└── postman/
    ├── Restaurant.local.postman_environment.json
    └── Restaurant.postman_collection.json
```

## Installation and MongoDB Atlas

```bash
cd backend
npm ci
cp .env.example .env
```

1. In MongoDB Atlas, create a cluster and a database user with read/write access to your restaurant database.
2. Add your client IP address to the project's IP access list.
3. Open **Connect → Drivers** and copy the Node.js connection string. Fill in your database username and password and use `restaurant_management` as the database name. Percent-encode reserved characters in URI credentials.
4. Set `MONGODB_URI` in your local `backend/.env`. Keep the URI and password private. [Atlas driver connection guide](https://www.mongodb.com/docs/atlas/driver-connection/)

| Variable | Purpose | Default or example |
| --- | --- | --- |
| `PORT` | HTTP port | `3000` |
| `NODE_ENV` | Express environment | `development` |
| `MONGODB_URI` | Required connection string for Atlas or a MongoDB replica set | `mongodb+srv://<user>:<password>@<cluster>/restaurant_management` |
| `TEST_MONGODB_URI` | Test-only connection string, set in the shell | `mongodb://127.0.0.1:27017/?replicaSet=rs0` |

From `backend/`, run the seed optionally and then start the server.

```bash
npm run seed
npm run dev
```

Use `npm start` to run without nodemon. The seed adds pizza, flatbread, their ingredients, and three tables. Subsequent runs reuse matching records and preserve existing stock and table settings.

## API reference

Every route uses the `/api` prefix. IDs are 24-character MongoDB ObjectIds. A successful request returns 200, or 201 when creating a record. Errors return 400 for invalid input, 404 for missing records or routes, and 409 for business conflicts or duplicate values.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/api/menu` | Create a menu item, optionally with a recipe |
| GET | `/api/menu` | List menu items, optionally using `?category=mains&available=true` |
| GET | `/api/menu/:id` | Get one menu item |
| PATCH | `/api/menu/:id` | Update an item's details, availability, or recipe |
| DELETE | `/api/menu/:id` | Archive an item while preserving order history |
| POST | `/api/orders` | Place a customer order and deduct ingredients |
| GET | `/api/orders` | List orders |
| GET | `/api/orders/:id` | Get one order |
| PATCH | `/api/orders/:id/status` | Change the order status using `{"status":"preparing"}` |
| PATCH | `/api/orders/:id/cancel` | Cancel an eligible order and restore stock |
| POST | `/api/tables` | Create a table with a unique `tableNumber` and `capacity` |
| GET | `/api/tables` | List tables |
| PATCH | `/api/tables/:id` | Update `tableNumber`, `capacity`, or `available` |
| POST | `/api/reservations` | Book an available table for a future time slot |
| GET | `/api/reservations` | List reservations, including cancelled bookings |
| PATCH | `/api/reservations/:id/cancel` | Cancel an active booking that has yet to end |
| POST | `/api/inventory` | Create an ingredient with `name`, `unit`, `quantity`, and `minimumStock` |
| GET | `/api/inventory` | List ingredient stock |
| GET | `/api/inventory/low-stock` | List ingredients at or below their thresholds |
| PATCH | `/api/inventory/:id` | Set absolute `quantity` or `minimumStock` |
| GET | `/api/dashboard` | Get menu, order, revenue, table, reservation, and low-stock counts |

### Example requests

Send JSON bodies with `Content-Type: application/json`. Replace the illustrative IDs with IDs returned by your own instance.

Create an ingredient using `POST /api/inventory`.

```json
{ "name": "Mozzarella", "unit": "kg", "quantity": 12, "minimumStock": 3 }
```

Create a dish using `POST /api/menu`.

```json
{
  "name": "Margherita Pizza",
  "description": "Pizza with mozzarella and fresh basil.",
  "price": 349,
  "category": "mains",
  "available": true,
  "ingredients": [{ "inventoryItem": "64b000000000000000000001", "quantity": 0.15 }]
}
```

Create an order using `POST /api/orders`.

```json
{
  "customerName": "Asha Rao",
  "items": [
    { "menuItem": "64b000000000000000000002", "quantity": 2 },
    { "menuItem": "64b000000000000000000003", "quantity": 1 }
  ]
}
```

Create a reservation using `POST /api/reservations`. Use a future date and UTC times.

```json
{
  "table": "64b000000000000000000004",
  "customerName": "Asha Rao",
  "email": "asha@example.com",
  "phone": "+919876543210",
  "guestCount": 3,
  "reservationDate": "2030-05-18",
  "startTime": "18:00",
  "endTime": "19:30"
}
```

### Example responses

A seeded database before any activity returns the following from `GET /api/dashboard`.

```json
{
  "success": true,
  "message": "Dashboard retrieved",
  "data": {
    "totalMenuItems": 2,
    "totalOrders": 0,
    "pendingOrders": 0,
    "completedOrders": 0,
    "totalRevenue": 0,
    "availableTables": 3,
    "activeReservations": 0,
    "lowStockInventoryItems": 1
  }
}
```

A conflicting reservation returns HTTP 409.

```json
{
  "success": false,
  "message": "Table already has an overlapping reservation",
  "data": null
}
```

## Business rules

- Orders progress from `pending` to `preparing`, then `served`, then `completed`. Cancellation is allowed from `pending` and `preparing`. Completed and cancelled orders are terminal.
- An order snapshots each item's name and unit price and records the exact ingredient amounts used. The transaction combines recipe requirements across the order and commits the stock deductions together with the order. Cancellation restores the snapshot in the same transaction as the status change.
- Prices use a single currency with two decimal places, and stock quantities support three decimal places. Recipe quantities use the ingredient's recorded unit per serving. An empty recipe consumes no tracked stock.
- Reservations use same-day UTC time windows. Back-to-back reservations are allowed. Writing to the table record in the booking transaction serializes overlapping booking checks and capacity updates. Marking a table unavailable blocks new reservations while existing bookings remain active.
- The dashboard counts tables marked available, active reservations whose end time is in the future, and stock at or below its minimum. Revenue includes completed orders only. Menu counts exclude archived items.

## Postman and automated tests

1. Import both JSON files from `postman/` into Postman.
2. Select **Restaurant Local** and set `baseUrl` if the server is running on a different port.
3. Open the collection runner and run the entire collection from the first folder. Requests create their own records and save IDs in the selected environment. The workflow asserts expected success responses and conflicts, then checks that cancellation restored stock.
4. Use a development database for collection runs. The collection archives its menu item and cancels its order and reservation. Demo records remain for inspection.

Run the automated API suite from `backend/` with a local MongoDB replica set. The default assumes replica set `rs0` on port 27017. Set `TEST_MONGODB_URI` in your shell to use a different replica set. Each test run creates a randomly named scratch database and drops it during teardown, so the test account must have permissions to create and drop databases.

```bash
npm test
# Example for a replica set on another port
TEST_MONGODB_URI='mongodb://127.0.0.1:27946/?replicaSet=restaurantTest' npm test
```

The suite exercises malformed requests, invalid IDs, duplicate table numbers, reservation overlaps under concurrency, capacity, insufficient-stock rollback, concurrent stock deductions, cancellation and restoration, menu archival, status transitions, and completed-order revenue.

## Production access and known limitations

This internship API is designed for local demonstrations. Helmet sets security headers and validation limits payloads and rejects malformed inputs. Before production deployment, apply the following access rules.

| Endpoint group | Production access |
| --- | --- |
| Menu reads | Public if the menu is intended to be published |
| Menu writes and all table and inventory endpoints | Authenticated staff with appropriate roles |
| Order and reservation lists | Authenticated staff only |
| Order and reservation creation, order detail, and cancellation | Authenticated users with record ownership checks, or authorized staff |
| Order status changes and dashboard | Authorized staff only |

The demo uses permissive CORS, unpaginated lists, and a single location and currency. It has no payment processing or automated expiration workflow. Expired reservations cease to count in the dashboard while their records remain in the list. Transactions require Atlas or a MongoDB replica set. The dashboard reports separate live reads and can reflect intervening writes during requests.

The intended GitHub repository name is `CodeAlpha_RestaurantManagementSystem`.
