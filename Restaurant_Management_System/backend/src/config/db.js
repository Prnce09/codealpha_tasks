import mongoose from 'mongoose';
import { Inventory, Menu, Order, Reservation, Table } from '../models/index.js';

export async function connectDB(uri = process.env.MONGODB_URI, options = {}) {
  if (!uri || uri === 'your_mongodb_connection_string') {
    throw new Error('Set MONGODB_URI in backend/.env before starting the server');
  }

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000, ...options });
  // Ensure collections and unique indexes exist before accepting requests.
  await Promise.all([Inventory, Menu, Order, Reservation, Table].map((model) => model.init()));
}
