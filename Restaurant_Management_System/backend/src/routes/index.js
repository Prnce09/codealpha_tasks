import { Router } from 'express';
import { createMenu, deleteMenu, getMenu, listMenu, updateMenu } from '../controllers/menu.js';
import { cancelOrder, createOrder, getOrder, listOrders, updateOrderStatus } from '../controllers/orders.js';
import { createTable, listTables, updateTable } from '../controllers/tables.js';
import { cancelReservation, createReservation, listReservations } from '../controllers/reservations.js';
import { createInventory, listInventory, listLowStock, updateStock } from '../controllers/inventory.js';
import { getDashboard } from '../controllers/dashboard.js';

export const router = Router();

router.route('/menu').get(listMenu).post(createMenu);
router.route('/menu/:id').get(getMenu).patch(updateMenu).delete(deleteMenu);

router.route('/orders').get(listOrders).post(createOrder);
router.get('/orders/:id', getOrder);
router.patch('/orders/:id/status', updateOrderStatus);
router.patch('/orders/:id/cancel', cancelOrder);

router.route('/tables').get(listTables).post(createTable);
router.patch('/tables/:id', updateTable);

router.route('/reservations').get(listReservations).post(createReservation);
router.patch('/reservations/:id/cancel', cancelReservation);

router.route('/inventory').get(listInventory).post(createInventory);
router.get('/inventory/low-stock', listLowStock);
router.patch('/inventory/:id', updateStock);

router.get('/dashboard', getDashboard);
