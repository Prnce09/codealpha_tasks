import mongoose from 'mongoose';
import { Reservation } from '../models/index.js';
import { HttpError, reply, requireFound } from '../utils/http.js';
import { id, number, object, string } from '../utils/validate.js';
import { lockTable } from './tables.js';

const time = string(5, /^(?:[01]\d|2[0-3]):[0-5]\d$/, 'a 24-hour time in HH:mm');
const fields = {
  table: id,
  customerName: string(120),
  email: string(254, /^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'an email address'),
  phone: string(30, /^\+?[\d(). -]+$/, 'a phone number'),
  guestCount: number(1, 1000),
  reservationDate: string(10, /^\d{4}-\d{2}-\d{2}$/, 'a date in YYYY-MM-DD'),
  startTime: time,
  endTime: time
};
const createBody = object(fields, Object.keys(fields));

export async function createReservation(req, res) {
  const data = createBody(req.body);
  const phoneDigits = data.phone.replace(/\D/g, '').length;
  if (phoneDigits < 7 || phoneDigits > 15) throw new HttpError(400, 'Phone must contain 7 to 15 digits');

  const startsAt = new Date(`${data.reservationDate}T${data.startTime}:00Z`);
  const endsAt = new Date(`${data.reservationDate}T${data.endTime}:00Z`);
  if (!Number.isFinite(+startsAt) || startsAt.toISOString().slice(0, 10) !== data.reservationDate) {
    throw new HttpError(400, 'Reservation date must be a valid calendar date');
  }
  if (startsAt >= endsAt) throw new HttpError(400, 'End time must be after start time on the same day');

  const reservation = await mongoose.connection.transaction(async (session) => {
    if (startsAt <= new Date()) throw new HttpError(400, 'Reservation must start in the future');
    const table = await lockTable(data.table, session);
    if (data.guestCount > table.capacity) throw new HttpError(409, 'Guest count exceeds table capacity');
    if (!table.available) throw new HttpError(409, 'Table is unavailable');

    // Half-open intervals permit one booking to start when another ends.
    const overlap = await Reservation.exists({
      table: data.table, status: 'active', startsAt: { $lt: endsAt }, endsAt: { $gt: startsAt }
    }).session(session);
    if (overlap) throw new HttpError(409, 'Table already has an overlapping reservation');

    const [created] = await Reservation.create([{ ...data, startsAt, endsAt }], { session });
    return created;
  });
  reply(res, 'Reservation created', reservation, 201);
}

export async function listReservations(req, res) {
  reply(res, 'Reservations retrieved', await Reservation.find().sort({ startsAt: 1 }));
}

export async function cancelReservation(req, res) {
  const reservationId = id(req.params.id);
  const reservation = await Reservation.findOneAndUpdate(
    { _id: reservationId, status: 'active', endsAt: { $gt: new Date() } },
    { status: 'cancelled' }, { new: true, runValidators: true }
  );
  if (!reservation) {
    requireFound(await Reservation.exists({ _id: reservationId }), 'Reservation');
    throw new HttpError(409, 'Only active reservations that have not ended can be cancelled');
  }
  reply(res, 'Reservation cancelled', reservation);
}
