import { Inventory } from '../models/index.js';
import { reply, requireFound } from '../utils/http.js';
import { id, number, object, string } from '../utils/validate.js';

export const lowStock = { $expr: { $lte: ['$quantity', '$minimumStock'] } };
const stockFields = { quantity: number(0, 1000000000000, 3), minimumStock: number(0, 1000000000000, 3) };
const createFields = { name: string(120), unit: string(30), ...stockFields };
const createBody = object(createFields, Object.keys(createFields));
const stockBody = object(stockFields, [], true);

export async function createInventory(req, res) {
  reply(res, 'Inventory item created', await Inventory.create(createBody(req.body)), 201);
}

export async function listInventory(req, res) {
  reply(res, 'Inventory retrieved', await Inventory.find().sort({ name: 1 }));
}

export async function listLowStock(req, res) {
  reply(res, 'Low-stock inventory retrieved', await Inventory.find(lowStock).sort({ name: 1 }));
}

export async function updateStock(req, res) {
  const item = requireFound(await Inventory.findByIdAndUpdate(
    id(req.params.id), stockBody(req.body), { new: true, runValidators: true }
  ), 'Inventory item');
  reply(res, 'Inventory stock updated', item);
}
