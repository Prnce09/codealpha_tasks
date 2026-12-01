import mongoose from 'mongoose';
import { Reservation, Table } from '../models/index.js';
import { HttpError, reply, requireFound } from '../utils/http.js';
import { boolean, id, number, object } from '../utils/validate.js';

const fields = { tableNumber: number(1, 100000), capacity: number(1, 1000), available: boolean };
const createBody = object(fields, ['tableNumber', 'capacity']);
const updateBody = object(fields, [], true);

export async function lockTable(tableId, session) {
  // Reservation checks need a shared write because conflicting reservations have different IDs.
  return requireFound(await Table.findByIdAndUpdate(
    tableId, { $inc: { revision: 1 } }, { session, timestamps: false }
  ), 'Table');
}

export async function createTable(req, res) {
  const { revision, ...table } = (await Table.create(createBody(req.body))).toObject();
  reply(res, 'Table created', table, 201);
}

export async function listTables(req, res) {
  reply(res, 'Tables retrieved', await Table.find().sort({ tableNumber: 1 }));
}

export async function updateTable(req, res) {
  const tableId = id(req.params.id);
  const updates = updateBody(req.body);
  const table = await mongoose.connection.transaction(async (session) => {
    const current = await lockTable(tableId, session);
    if (updates.capacity < current.capacity && await Reservation.exists({
      table: tableId, status: 'active', endsAt: { $gt: new Date() }, guestCount: { $gt: updates.capacity }
    }).session(session)) {
      throw new HttpError(409, 'New capacity is too small for an active reservation');
    }

    return Table.findByIdAndUpdate(tableId, updates, { new: true, runValidators: true, session });
  });
  reply(res, 'Table updated', table);
}
