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
      [orderNo, userId, totalAmount, 'pending', remark, pickupCode]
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
        id: orderId,
        order_no: orderNo,
        total_amount: totalAmount.toFixed(2),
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

// 模拟支付（开发环境）
router.put('/:id/pay', verifyToken, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const { mock } = req.body;
    
    const [orders] = await db.query('SELECT * FROM orders WHERE id = ? AND user_id = ?', [id, userId]);
    
    if (orders.length === 0) {
      return res.status(404).json({ code: 404, message: '订单不存在' });
    }
    
    if (orders[0].status !== 'pending') {
      return res.status(400).json({ code: 400, message: '该订单状态无法支付' });
    }
    
    // 更新订单状态为已支付
    await db.query('UPDATE orders SET status = ? WHERE id = ?', ['paid', id]);
    
    console.log(`[订单支付] 订单 ${id} 支付成功 (mock: ${mock})`);
    
    res.json({ 
      code: 0, 
      data: { 
        order_id: id,
        status: 'paid'
      },
      message: '支付成功' 
    });
  } catch (error) {
    console.error('支付失败:', error);
    res.status(500).json({ code: 500, message: '支付失败' });
  }
});

/**
 * 预支付接口（生产环境微信支付）
 * 
 * 此接口用于获取微信支付参数
 * 需要配置以下环境变量：
 * - WX_APPID: 小程序 AppID
 * - WX_MCH_ID: 微信支付商户号
 * - WX_MCH_KEY: 微信支付商户密钥
 * - WX_NOTIFY_URL: 支付回调通知地址
 */
router.post('/:id/prepay', verifyToken, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    
    const [orders] = await db.query('SELECT * FROM orders WHERE id = ? AND user_id = ?', [id, userId]);
    
    if (orders.length === 0) {
      return res.status(404).json({ code: 404, message: '订单不存在' });
    }
    
    if (orders[0].status !== 'pending') {
      return res.status(400).json({ code: 400, message: '该订单状态无法支付' });
    }
    
    const order = orders[0];
    
    // TODO: 生产环境需要调用微信支付统一下单接口
    // 参考文档: https://pay.weixin.qq.com/wiki/doc/api/wxa/wxa_api.php?chapter=9_1
    
    // 检查是否配置了微信支付
    if (!process.env.WX_MCH_ID || !process.env.WX_MCH_KEY) {
      return res.status(500).json({ 
        code: 500, 
        message: '微信支付未配置，请在后端配置 WX_MCH_ID 和 WX_MCH_KEY 环境变量' 
      });
    }
    
    // 这里应该调用微信支付统一下单接口
    // 返回前端需要的支付参数
    // 示例返回（实际需要从微信接口获取）：
    res.json({
      code: 0,
      data: {
        timeStamp: String(Math.floor(Date.now() / 1000)),
        nonceStr: Math.random().toString(36).substring(2, 15),
        package: `prepay_id=wx${Date.now()}`,
        signType: 'MD5',
        paySign: 'PLACEHOLDER_SIGN'  // 实际需要计算签名
      }
    });
  } catch (error) {
    console.error('预支付失败:', error);
    res.status(500).json({ code: 500, message: '预支付失败' });
  }
});

/**
 * 微信支付回调通知
 * 
 * 微信支付成功后会调用此接口通知支付结果
 * 需要在微信支付商户平台配置回调地址
 */
router.post('/notify/wechat', async (req, res) => {
  try {
    // TODO: 验证签名，解析支付结果
    // 参考文档: https://pay.weixin.qq.com/wiki/doc/api/wxa/wxa_api.php?chapter=9_7
    
    const { out_trade_no, result_code } = req.body;
    
    if (result_code === 'SUCCESS') {
      // 根据订单号更新订单状态
      await db.query('UPDATE orders SET status = ? WHERE order_no = ?', ['paid', out_trade_no]);
      console.log(`[微信支付回调] 订单 ${out_trade_no} 支付成功`);
    }
    
    // 返回成功响应给微信
    res.send('<xml><return_code><![CDATA[SUCCESS]]></return_code><return_msg><![CDATA[OK]]></return_msg></xml>');
  } catch (error) {
    console.error('支付回调处理失败:', error);
    res.send('<xml><return_code><![CDATA[FAIL]]></return_code><return_msg><![CDATA[处理失败]]></return_msg></xml>');
  }
});

module.exports = router;
