const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { verifyToken, verifyAdmin } = require('../middleware/auth');

// 获取用户信息
router.get('/profile', verifyToken, async (req, res) => {
  try {
    const userId = req.user.id;
    
    const [users] = await db.query(
      'SELECT id, openid, phone, nickname, avatar, role, created_at FROM users WHERE id = ?',
      [userId]
    );
    
    if (users.length === 0) {
      return res.status(404).json({ code: 404, message: '用户不存在' });
    }
    
    res.json({
      code: 0,
      data: users[0]
    });
  } catch (error) {
    console.error('获取用户信息失败:', error);
    res.status(500).json({ code: 500, message: '获取用户信息失败' });
  }
});

// 更新用户信息
router.put('/profile', verifyToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const { nickname, avatar, phone } = req.body;
    
    await db.query(
      'UPDATE users SET nickname = ?, avatar = ?, phone = ? WHERE id = ?',
      [nickname, avatar, phone, userId]
    );
    
    res.json({ code: 0, message: '更新成功' });
  } catch (error) {
    console.error('更新用户信息失败:', error);
    res.status(500).json({ code: 500, message: '更新用户信息失败' });
  }
});

// 管理员获取所有用户
router.get('/admin/all', verifyToken, verifyAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;
    
    const [users] = await db.query(
      'SELECT id, openid, phone, nickname, avatar, role, created_at FROM users ORDER BY created_at DESC LIMIT ? OFFSET ?',
      [parseInt(limit), parseInt(offset)]
    );
    
    const [countResult] = await db.query('SELECT COUNT(*) as total FROM users');
    
    res.json({
      code: 0,
      data: {
        list: users,
        total: countResult[0].total,
        page: parseInt(page),
        limit: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('获取用户列表失败:', error);
    res.status(500).json({ code: 500, message: '获取用户列表失败' });
  }
});

// 获取用户统计数据
router.get('/stats', verifyToken, async (req, res) => {
  try {
    const userId = req.user.id;
    
    // 获取订单统计
    const [orderStats] = await db.query(`
      SELECT 
        COUNT(*) as total_orders,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_orders,
        SUM(CASE WHEN status = 'completed' THEN total_amount ELSE 0 END) as total_spent
      FROM orders WHERE user_id = ?
    `, [userId]);
    
    res.json({
      code: 0,
      data: {
        total_orders: orderStats[0].total_orders || 0,
        completed_orders: orderStats[0].completed_orders || 0,
        total_spent: orderStats[0].total_spent || 0
      }
    });
  } catch (error) {
    console.error('获取用户统计失败:', error);
    res.status(500).json({ code: 500, message: '获取用户统计失败' });
  }
});

module.exports = router;
