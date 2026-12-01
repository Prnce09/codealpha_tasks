import { Inventory, Menu, Order, Reservation, Table } from '../models/index.js';
import { reply } from '../utils/http.js';
import { lowStock } from './inventory.js';

export async function getDashboard(req, res) {
  const [totalMenuItems, orderGroups, availableTables, activeReservations, lowStockInventoryItems] =
    await Promise.all([
      Menu.countDocuments({ archivedAt: null }),
      Order.aggregate([{ $group: {
        _id: '$status',
        count: { $sum: 1 },
        revenueCents: { $sum: { $round: [{ $multiply: ['$totalAmount', 100] }, 0] } }
      } }]),
      Table.countDocuments({ available: true }),
      Reservation.countDocuments({ status: 'active', endsAt: { $gt: new Date() } }),
      Inventory.countDocuments(lowStock)
    ]);
  const completed = orderGroups.find((group) => group._id === 'completed');

  reply(res, 'Dashboard retrieved', {
    totalMenuItems,
    totalOrders: orderGroups.reduce((total, group) => total + group.count, 0),
    pendingOrders: orderGroups.find((group) => group._id === 'pending')?.count ?? 0,
    completedOrders: completed?.count ?? 0,
    totalRevenue: (completed?.revenueCents ?? 0) / 100,
    availableTables,
    activeReservations,
    lowStockInventoryItems
  });
}
