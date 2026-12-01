import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import mongoose from 'mongoose';
import { app } from '../src/app.js';
import { connectDB } from '../src/config/db.js';

const uri = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/?replicaSet=rs0';
const database = `restaurant_test_${randomUUID().replaceAll('-', '')}`;
let server;
let baseUrl;

before(async () => {
  // Always isolate test data, even when a URI includes a database name.
  await connectDB(uri, { dbName: database });
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
  if (server?.listening) await new Promise((resolve) => server.close(resolve));
  if (mongoose.connection.readyState === 1 && mongoose.connection.name === database) {
    await mongoose.connection.dropDatabase();
  }
  await mongoose.disconnect();
});

async function request(method, path, expected, body) {
  const response = await fetch(baseUrl + path, {
    method,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const json = await response.json();
  assert.equal(response.status, expected, JSON.stringify(json));
  assert.equal(json.success, expected < 400);
  assert.equal(typeof json.message, 'string');
  if (expected >= 400) assert.equal(json.data, null);
  return json.data;
}

const createInventory = (name, quantity, minimumStock = 0) =>
  request('POST', '/inventory', 201, { name, unit: 'kg', quantity, minimumStock });

const createMenu = (name, ingredients, price = 10.25) =>
  request('POST', '/menu', 201, { name, ingredients, price, description: 'Test dish', category: 'Mains' });

const orderBody = (items) => ({ customerName: 'Test Customer', items });
const stock = async (item) => (await request('GET', '/inventory', 200))
  .find((record) => record._id === item._id).quantity;

test('validates IDs, input, malformed JSON, and missing routes', async () => {
  await request('GET', '/menu/bad-id', 400);
  await request('GET', '/orders/000000000000000000000000', 404);
  await request('POST', '/tables', 400, { tableNumber: '1', capacity: 4 });
  await request('POST', '/orders', 400, orderBody([{ menuItem: '000000000000000000000000', quantity: 0 }]));
  await request('PATCH', '/inventory/000000000000000000000000', 400, { quantity: -1 });
  await request('GET', '/menu?available=yes', 400);
  await request('GET', '/missing', 404);

  const malformed = await fetch(baseUrl + '/menu', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{'
  });
  assert.equal(malformed.status, 400);
  assert.equal((await malformed.json()).message, 'Malformed JSON body');
});

test('filters and archives menu items while retaining order history', async () => {
  const menu = await createMenu('Archive example', []);
  const filters = await request('GET', '/menu?category=MAINS&available=true', 200);
  assert.ok(filters.some((item) => item._id === menu._id));
  await request('PATCH', `/menu/${menu._id}`, 200, { available: false });
  await request('POST', '/orders', 409, orderBody([{ menuItem: menu._id, quantity: 1 }]));
  await request('PATCH', `/menu/${menu._id}`, 200, { available: true });
  const order = await request('POST', '/orders', 201, orderBody([{ menuItem: menu._id, quantity: 1 }]));
  await request('DELETE', `/menu/${menu._id}`, 200);
  await request('GET', `/menu/${menu._id}`, 404);
  await request('POST', '/orders', 404, orderBody([{ menuItem: menu._id, quantity: 1 }]));
  const saved = await request('GET', `/orders/${order._id}`, 200);
  assert.equal(saved.items[0].name, menu.name);
});

test('rejects duplicate table numbers and handles reservation capacity and concurrent overlaps', async () => {
  const table = await request('POST', '/tables', 201, { tableNumber: 20, capacity: 4 });
  await request('POST', '/tables', 409, { tableNumber: 20, capacity: 2 });
  const second = await request('POST', '/tables', 201, { tableNumber: 21, capacity: 2 });
  await request('PATCH', `/tables/${second._id}`, 409, { tableNumber: 20 });
  const reservationDate = new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 10);
  const booking = {
    table: table._id, customerName: 'Test Customer', email: 'test@example.com',
    phone: '+919876543210', guestCount: 4, reservationDate, startTime: '18:00', endTime: '19:00'
  };
  await request('POST', '/reservations', 409, { ...booking, guestCount: 5 });
  await request('POST', '/reservations', 400, { ...booking, reservationDate: '2099-02-30' });
  const responses = await Promise.all([booking, { ...booking, startTime: '18:30' }].map((body) =>
    fetch(baseUrl + '/reservations', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    })
  ));
  assert.deepEqual(responses.map((response) => response.status).sort(), [201, 409]);
  const { data: first } = await responses.find((response) => response.status === 201).json();
  await request('PATCH', `/tables/${table._id}`, 409, { capacity: 3 });
  await request('POST', '/reservations', 201, { ...booking, startTime: '19:00', endTime: '20:00' });
  await request('POST', '/reservations', 409, booking);
  await request('PATCH', `/reservations/${first._id}/cancel`, 200);
  await request('PATCH', `/reservations/${first._id}/cancel`, 409);
  await request('POST', '/reservations', 201, booking);
  await request('GET', '/reservations', 200);
  await request('GET', '/tables', 200);
});

test('rolls back insufficient inventory, calculates totals, and restores stock exactly once', async () => {
  const pantry = [
    await createInventory('Ingredient 1', 2),
    await createInventory('Ingredient 2', 0.2, 0.2)
  ].sort((a, b) => a._id.localeCompare(b._id));
  const [first, second] = pantry;
  await request('PATCH', `/inventory/${first._id}`, 200, { quantity: 2 });
  await request('PATCH', `/inventory/${second._id}`, 200, { quantity: 0.2, minimumStock: 0.2 });
  const dish = await createMenu('Stock dish', [
    { inventoryItem: first._id, quantity: 0.25 },
    { inventoryItem: second._id, quantity: 0.2 }
  ]);
  const side = await createMenu('Stock side', [{ inventoryItem: first._id, quantity: 0.1 }], 5.15);
  const previous = await request('GET', '/orders', 200);
  await request('POST', '/orders', 409, orderBody([{ menuItem: dish._id, quantity: 2 }]));
  assert.equal(await stock(first), 2);
  assert.equal(await stock(second), 0.2);
  assert.equal((await request('GET', '/orders', 200)).length, previous.length);

  const order = await request('POST', '/orders', 201, orderBody([
    { menuItem: dish._id, quantity: 1 }, { menuItem: side._id, quantity: 3 }
  ]));
  assert.equal(order.totalAmount, 25.7);
  assert.equal(await stock(first), 1.45);
  assert.equal(await stock(second), 0);
  assert.ok((await request('GET', '/inventory/low-stock', 200)).some((item) => item._id === second._id));

  await request('PATCH', `/orders/${order._id}/status`, 409, { status: 'completed' });
  await request('PATCH', `/orders/${order._id}/status`, 200, { status: 'preparing' });
  await request('PATCH', `/menu/${dish._id}`, 200, { ingredients: [] });
  await request('PATCH', `/orders/${order._id}/cancel`, 200);
  await request('PATCH', `/orders/${order._id}/cancel`, 409);
  assert.equal(await stock(first), 2);
  assert.equal(await stock(second), 0.2);
});

test('concurrent orders cannot oversell stock; dashboard counts completed revenue', async () => {
  const inventory = await createInventory('One remaining', 1);
  const dish = await createMenu('Last dish', [{ inventoryItem: inventory._id, quantity: 1 }], 9.99);
  const body = orderBody([{ menuItem: dish._id, quantity: 1 }]);
  const responses = await Promise.all([1, 2].map(() => fetch(baseUrl + '/orders', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  })));
  assert.deepEqual(responses.map((response) => response.status).sort(), [201, 409]);
  assert.equal(await stock(inventory), 0);
  const { data: order } = await responses.find((response) => response.status === 201).json();
  for (const status of ['preparing', 'served', 'completed']) {
    await request('PATCH', `/orders/${order._id}/status`, 200, { status });
  }
  await request('PATCH', `/orders/${order._id}/cancel`, 409);
  const dashboard = await request('GET', '/dashboard', 200);
  assert.deepEqual(dashboard, {
    totalMenuItems: 3, totalOrders: 3, pendingOrders: 1, completedOrders: 1, totalRevenue: 9.99,
    availableTables: 2, activeReservations: 2, lowStockInventoryItems: 2
  });
});
