import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import { Inventory, Menu, Table } from '../src/models/index.js';

try {
  await connectDB();
  await mongoose.connection.transaction(async (session) => {
    const pantry = [
      { name: 'Pizza dough', unit: 'kg', quantity: 25, minimumStock: 5 },
      { name: 'Mozzarella', unit: 'kg', quantity: 12, minimumStock: 3 },
      { name: 'Basil', unit: 'kg', quantity: 0.5, minimumStock: 0.5 }
    ];
    const inventory = [];

    for (const item of pantry) {
      const existing = await Inventory.findOne({ name: item.name }).session(session);
      const [record] = existing ? [existing] : await Inventory.create([item], { session });
      inventory.push(record);
    }

    const menu = [
      {
        name: 'Margherita Pizza', description: 'Pizza with mozzarella and fresh basil.',
        price: 349, category: 'mains', ingredients: [
          { inventoryItem: inventory[0]._id, quantity: 0.25 },
          { inventoryItem: inventory[1]._id, quantity: 0.15 },
          { inventoryItem: inventory[2]._id, quantity: 0.01 }
        ]
      },
      {
        name: 'Mozzarella Flatbread', description: 'Oven-baked flatbread topped with mozzarella.',
        price: 229, category: 'starters', ingredients: [
          { inventoryItem: inventory[0]._id, quantity: 0.15 },
          { inventoryItem: inventory[1]._id, quantity: 0.1 }
        ]
      }
    ];

    for (const item of menu) {
      if (!await Menu.exists({ name: item.name }).session(session)) await Menu.create([item], { session });
    }
    for (const [tableNumber, capacity] of [[1, 2], [2, 4], [3, 6]]) {
      if (!await Table.exists({ tableNumber }).session(session)) {
        await Table.create([{ tableNumber, capacity }], { session });
      }
    }
  });
  console.log('Sample menu, tables, and inventory are ready.');
} catch (error) {
  console.error(error.message.startsWith('Set MONGODB_URI') ? error.message : `Seed failed (${error.name}).`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
