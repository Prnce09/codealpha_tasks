import mongoose from 'mongoose';

const { Schema } = mongoose;
const options = { timestamps: true, versionKey: false };
const embedded = { _id: false };
const requiredText = { type: String, required: true, trim: true };
const ref = (model) => ({ type: Schema.Types.ObjectId, ref: model, required: true });
const amount = (min = 0) => ({ type: Number, required: true, min });
const integer = (min = 0) => ({ ...amount(min), validate: Number.isSafeInteger });

export const orderStatuses = ['pending', 'preparing', 'served', 'completed', 'cancelled'];

const ingredient = new Schema({
  inventoryItem: ref('Inventory'),
  quantity: amount(0.001)
}, embedded);

export const Inventory = mongoose.model('Inventory', new Schema({
  name: { ...requiredText, unique: true },
  unit: requiredText,
  quantity: amount(),
  minimumStock: amount()
}, options));

export const Menu = mongoose.model('Menu', new Schema({
  name: requiredText,
  description: requiredText,
  price: amount(0.01),
  category: { ...requiredText, lowercase: true, index: true },
  available: { type: Boolean, default: true },
  ingredients: [ingredient],
  archivedAt: { type: Date, default: null, select: false },
  revision: { type: Number, default: 0, select: false }
}, options));

export const Table = mongoose.model('Table', new Schema({
  tableNumber: { ...integer(1), unique: true },
  capacity: integer(1),
  available: { type: Boolean, default: true },
  revision: { type: Number, default: 0, select: false }
}, options));

const orderItem = new Schema({
  menuItem: ref('Menu'),
  name: requiredText,
  unitPrice: amount(0.01),
  quantity: integer(1)
}, embedded);

export const Order = mongoose.model('Order', new Schema({
  customerName: requiredText,
  items: { type: [orderItem], validate: (items) => items.length > 0 },
  ingredientsUsed: [ingredient],
  totalAmount: amount(0.01),
  status: { type: String, enum: orderStatuses, default: 'pending', index: true }
}, options));

const reservationSchema = new Schema({
  table: ref('Table'),
  customerName: requiredText,
  email: { ...requiredText, lowercase: true },
  phone: requiredText,
  guestCount: integer(1),
  reservationDate: requiredText,
  startTime: requiredText,
  endTime: requiredText,
  startsAt: { type: Date, required: true },
  endsAt: { type: Date, required: true },
  status: { type: String, enum: ['active', 'cancelled'], default: 'active' }
}, options);

reservationSchema.index({ table: 1, status: 1, startsAt: 1, endsAt: 1 });
export const Reservation = mongoose.model('Reservation', reservationSchema);
