const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { verifyToken, verifyAdmin } = require('../middleware/auth');
const { v4: uuidv4 } = require('uuid');

// 生成订单号
function generateOrderNo() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `CF${year}${month}${day}${random}`;
}

// 生成取餐码
function generatePickupCode() {
  return String(Math.floor(Math.random() * 9000) + 1000);
}

// 创建订单
router.post('/', verifyToken, async (req, res) => {
  const connection = await db.getConnection();
  
  try {
    await connection.beginTransaction();
    
    const { items, remark } = req.body;
    const userId = req.user.id;
    
    // 计算总金额
    let totalAmount = 0;
    for (let item of items) {
      const [products] = await connection.query('SELECT * FROM products WHERE id = ?', [item.product_id]);
      if (products.length === 0) {
        throw new Error(`商品ID ${item.product_id} 不存在`);
      }
      totalAmount += products[0].price * item.quantity;
    }
    
    const orderNo = generateOrderNo();
    const pickupCode = generatePickupCode();
    
    // 创建订单
    const [orderResult] = await connection.query(
      'INSERT INTO orders (order_no, user_id, total_amount, status, remark, pickup_code) VALUES (?, ?, ?, ?, ?, ?)',
      [orderNo, userId, totalAmount, 'paid', remark, pickupCode]
    );
    
    const orderId = orderResult.insertId;
    
    // 创建订单详情
    for (let item of items) {
      const [products] = await connection.query('SELECT * FROM products WHERE id = ?', [item.product_id]);
      const product = products[0];
      
      await connection.query(
        'INSERT INTO order_items (order_id, product_id, product_name, product_image, price, quantity, specs) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [orderId, item.product_id, product.name, product.image, product.price, item.quantity, JSON.stringify(item.specs || {})]
      );
      
      // 更新销量
      await connection.query('UPDATE products SET sales = sales + ? WHERE id = ?', [item.quantity, item.product_id]);
    }
    
    await connection.commit();
    
    res.json({
      code: 0,
      data: {
        order_id: orderId,
        order_no: orderNo,
        total_amount: totalAmount,
        pickup_code: pickupCode
      },
      message: '下单成功'
    });
  } catch (error) {
    await connection.rollback();
    console.error('创建订单失败:', error);
    res.status(500).json({ code: 500, message: '创建订单失败: ' + error.message });
  } finally {
    connection.release();
  }
});

// 获取订单列表
router.get('/', verifyToken, async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    const userId = req.user.id;
    const offset = (page - 1) * limit;
    
    let sql = 'SELECT * FROM orders WHERE user_id = ?';
    const params = [userId];
    
    if (status && status !== 'all') {
      sql += ' AND status = ?';
      params.push(status);
    }
    
    sql += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));
    
    const [orders] = await db.query(sql, params);
    
    // 获取订单详情
    for (let order of orders) {
      const [items] = await db.query('SELECT * FROM order_items WHERE order_id = ?', [order.id]);
      order.items = items;
    }
    
    // 获取总数
    let countSql = 'SELECT COUNT(*) as total FROM orders WHERE user_id = ?';
    const countParams = [userId];
    if (status && status !== 'all') {
      countSql += ' AND status = ?';
      countParams.push(status);
    }
    const [countResult] = await db.query(countSql, countParams);
    
    res.json({
      code: 0,
      data: {
        list: orders,
        total: countResult[0].total,
        page: parseInt(page),
        limit: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('获取订单列表失败:', error);
    res.status(500).json({ code: 500, message: '获取订单列表失败' });
  }
});

// 获取订单详情
router.get('/:id', verifyToken, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    
    const [orders] = await db.query('SELECT * FROM orders WHERE id = ? AND user_id = ?', [id, userId]);
    
    if (orders.length === 0) {
      return res.status(404).json({ code: 404, message: '订单不存在' });
    }
    
    const order = orders[0];
    const [items] = await db.query('SELECT * FROM order_items WHERE order_id = ?', [order.id]);
    order.items = items;
    
    res.json({
      code: 0,
      data: order
    });
  } catch (error) {
    console.error('获取订单详情失败:', error);
    res.status(500).json({ code: 500, message: '获取订单详情失败' });
  }
});

// 管理员获取所有订单
router.get('/admin/all', verifyToken, verifyAdmin, async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;
    
    let sql = 'SELECT o.*, u.nickname, u.phone FROM orders o LEFT JOIN users u ON o.user_id = u.id';
    const params = [];
    
    if (status && status !== 'all') {
      sql += ' WHERE o.status = ?';
      params.push(status);
    }
    
    sql += ' ORDER BY o.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));
    
    const [orders] = await db.query(sql, params);
    
    // 获取订单详情
    for (let order of orders) {
      const [items] = await db.query('SELECT * FROM order_items WHERE order_id = ?', [order.id]);
      order.items = items;
    }
    
    // 获取总数
    let countSql = 'SELECT COUNT(*) as total FROM orders';
    const countParams = [];
    if (status && status !== 'all') {
      countSql += ' WHERE status = ?';
      countParams.push(status);
    }
    const [countResult] = await db.query(countSql, countParams);
    
    res.json({
      code: 0,
      data: {
        list: orders,
        total: countResult[0].total,
        page: parseInt(page),
        limit: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('获取订单列表失败:', error);
    res.status(500).json({ code: 500, message: '获取订单列表失败' });
  }
});

// 更新订单状态（管理员）
router.put('/:id/status', verifyToken, verifyAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    
    await db.query('UPDATE orders SET status = ? WHERE id = ?', [status, id]);
    
    res.json({ code: 0, message: '更新成功' });
  } catch (error) {
    console.error('更新订单状态失败:', error);
    res.status(500).json({ code: 500, message: '更新订单状态失败' });
  }
});

// 取消订单
router.put('/:id/cancel', verifyToken, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    
    const [orders] = await db.query('SELECT * FROM orders WHERE id = ? AND user_id = ?', [id, userId]);
    
    if (orders.length === 0) {
      return res.status(404).json({ code: 404, message: '订单不存在' });
    }
    
    if (orders[0].status !== 'pending' && orders[0].status !== 'paid') {
      return res.status(400).json({ code: 400, message: '该订单无法取消' });
    }
    
    await db.query('UPDATE orders SET status = ? WHERE id = ?', ['cancelled', id]);
    
    res.json({ code: 0, message: '取消成功' });
  } catch (error) {
    console.error('取消订单失败:', error);
    res.status(500).json({ code: 500, message: '取消订单失败' });
  }
});

module.exports = router;
