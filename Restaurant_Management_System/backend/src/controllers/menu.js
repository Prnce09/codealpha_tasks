import { Inventory, Menu } from '../models/index.js';
import { HttpError, reply, requireFound } from '../utils/http.js';
import { boolean, id, list, number, object, string, uniqueEntries } from '../utils/validate.js';

const active = { archivedAt: null };
const fields = {
  name: string(120),
  description: string(1000),
  category: string(60),
  price: number(0.01, 1000000, 2),
  available: boolean,
  ingredients: list(object({
    inventoryItem: id,
    quantity: number(0.001, 1000000, 3)
  }, ['inventoryItem', 'quantity']))
};
const createBody = object(fields, ['name', 'description', 'category', 'price']);
const updateBody = object(fields, [], true);
const filters = object({
  category: (value, field) => string(60)(value, field).toLowerCase(),
  available: (value, field) => {
    if (!['true', 'false'].includes(value)) throw new HttpError(400, `${field} must be true or false`);
    return value === 'true';
  }
});

async function checkIngredients(ingredients = []) {
  uniqueEntries(ingredients, 'inventoryItem');
  const count = await Inventory.countDocuments({ _id: { $in: ingredients.map((item) => item.inventoryItem) } });
  if (count !== ingredients.length) throw new HttpError(404, 'An inventory item in the recipe was not found');
}

export async function createMenu(req, res) {
  const data = createBody(req.body);
  await checkIngredients(data.ingredients);
  const { archivedAt, revision, ...item } = (await Menu.create(data)).toObject();
  reply(res, 'Menu item created', item, 201);
}

export async function listMenu(req, res) {
  const items = await Menu.find({ ...active, ...filters(req.query, 'query') }).sort({ name: 1 });
  reply(res, 'Menu items retrieved', items);
}

export async function getMenu(req, res) {
  const item = requireFound(await Menu.findOne({ ...active, _id: id(req.params.id) }), 'Menu item');
  reply(res, 'Menu item retrieved', item);
}

export async function updateMenu(req, res) {
  const itemId = id(req.params.id);
  const data = updateBody(req.body);
  await checkIngredients(data.ingredients);
  const item = requireFound(await Menu.findOneAndUpdate(
    { ...active, _id: itemId }, data, { new: true, runValidators: true }
  ), 'Menu item');
  reply(res, 'Menu item updated', item);
}

export async function deleteMenu(req, res) {
  // Preserve references from existing orders while hiding the item from the live menu.
  const item = requireFound(await Menu.findOneAndUpdate(
    { ...active, _id: id(req.params.id) }, { archivedAt: new Date(), available: false }, { new: true }
  ), 'Menu item');
  reply(res, 'Menu item archived', item);
}
