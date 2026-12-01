import mongoose from 'mongoose';
import { Inventory, Menu, Order, orderStatuses } from '../models/index.js';
import { HttpError, reply, requireFound } from '../utils/http.js';
import { choice, id, list, number, object, string, uniqueEntries } from '../utils/validate.js';

const createBody = object({
  customerName: string(120),
  items: list(object({
    menuItem: id, quantity: number(1, 100)
  }, ['menuItem', 'quantity']), 1)
}, ['customerName', 'items']);

const statusBody = object({ status: choice(orderStatuses) }, ['status']);
const nextStatuses = {
  pending: ['preparing', 'cancelled'],
  preparing: ['served', 'cancelled'],
  served: ['completed'],
  completed: [],
  cancelled: []
};

async function changeStock(ingredients, direction, session) {
  for (const { inventoryItem, quantity } of ingredients) {
    const item = requireFound(await Inventory.findById(inventoryItem).session(session), 'Inventory item');
    // Calculate in thousandths to avoid floating-point rounding errors in stock.
    const stock = Math.round(item.quantity * 1000) + direction * Math.round(quantity * 1000);
    if (stock < 0) throw new HttpError(409, `Insufficient stock for ${item.name}`);
    item.quantity = stock / 1000;
    await item.save({ session });
  }
}

export async function createOrder(req, res) {
  const { customerName, items } = createBody(req.body);
  uniqueEntries(items, 'menuItem');

  const order = await mongoose.connection.transaction(async (session) => {
    const orderedItems = [];
    const requirements = new Map();
    let totalCents = 0;

    for (const { menuItem, quantity } of items.sort((a, b) => a.menuItem.localeCompare(b.menuItem))) {
      // Write to the menu record so concurrent edits or archival cause a transaction retry.
      const item = requireFound(await Menu.findOneAndUpdate(
        { _id: menuItem, archivedAt: null }, { $inc: { revision: 1 } },
        { session, timestamps: false }
      ), 'Menu item');
      if (!item.available) throw new HttpError(409, `${item.name} is unavailable`);
      orderedItems.push({ menuItem, quantity, name: item.name, unitPrice: item.price });
      totalCents += Math.round(item.price * 100) * quantity;

      for (const ingredient of item.ingredients) {
        const key = ingredient.inventoryItem.toString();
        const units = Math.round(ingredient.quantity * 1000) * quantity;
        requirements.set(key, (requirements.get(key) ?? 0) + units);
      }
    }

    const ingredientsUsed = [...requirements.keys()].sort().map((inventoryItem) => ({
      inventoryItem, quantity: requirements.get(inventoryItem) / 1000
    }));
    await changeStock(ingredientsUsed, -1, session);
    const [created] = await Order.create([{
      customerName, items: orderedItems, ingredientsUsed, totalAmount: totalCents / 100
    }], { session });
    return created;
  });

  reply(res, 'Order created', order, 201);
}

export async function listOrders(req, res) {
  reply(res, 'Orders retrieved', await Order.find().sort({ createdAt: -1 }));
}

export async function getOrder(req, res) {
  const order = requireFound(await Order.findById(id(req.params.id)), 'Order');
  reply(res, 'Order retrieved', order);
}

async function transition(orderId, status) {
  return mongoose.connection.transaction(async (session) => {
    const order = requireFound(await Order.findById(orderId).session(session), 'Order');
    if (!nextStatuses[order.status].includes(status)) {
      throw new HttpError(409, `Order cannot move from ${order.status} to ${status}`);
    }

    order.status = status;
    await order.save({ session });
    // Restore the original snapshot even if the recipe has since been edited.
    if (status === 'cancelled') await changeStock(order.ingredientsUsed, 1, session);
    return order;
  });
}

export async function updateOrderStatus(req, res) {
  const orderId = id(req.params.id);
  const { status } = statusBody(req.body);
  reply(res, 'Order status updated', await transition(orderId, status));
}

export async function cancelOrder(req, res) {
  reply(res, 'Order cancelled', await transition(id(req.params.id), 'cancelled'));
}
