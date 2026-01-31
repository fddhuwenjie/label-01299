const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const db = require('../config/database');
const { generateToken } = require('../middleware/auth');

// 小程序登录（模拟openid）
router.post('/login', async (req, res) => {
  try {
    const { code } = req.body;
    
    // 实际开发中需要调用微信接口获取openid
    // 这里模拟生成一个openid
    const openid = 'mock_openid_' + Date.now();
    
    // 查找或创建用户
    let [users] = await db.query('SELECT * FROM users WHERE openid = ?', [openid]);
    
    let user;
    if (users.length === 0) {
      const [result] = await db.query(
        'INSERT INTO users (openid, nickname) VALUES (?, ?)',
        [openid, '咖啡爱好者']
      );
      user = { id: result.insertId, openid, nickname: '咖啡爱好者', role: 'user' };
    } else {
      user = users[0];
    }
    
    const token = generateToken(user);
    
    res.json({
      code: 0,
      data: {
        token,
        userInfo: {
          id: user.id,
          nickname: user.nickname,
          avatar: user.avatar,
          phone: user.phone
        }
      },
      message: '登录成功'
    });
  } catch (error) {
    console.error('登录失败:', error);
    res.status(500).json({ code: 500, message: '登录失败' });
  }
});

// 管理员登录
router.post('/admin/login', async (req, res) => {
  try {
    const { phone, password } = req.body;
    
    const [users] = await db.query('SELECT * FROM users WHERE phone = ? AND role = ?', [phone, 'admin']);
    
    if (users.length === 0) {
      return res.status(401).json({ code: 401, message: '账号或密码错误' });
    }
    
    const user = users[0];
    const isValid = await bcrypt.compare(password, user.password);
    
    if (!isValid) {
      return res.status(401).json({ code: 401, message: '账号或密码错误' });
    }
    
    const token = generateToken(user);
    
    res.json({
      code: 0,
      data: {
        token,
        userInfo: {
          id: user.id,
          nickname: user.nickname,
          avatar: user.avatar,
          phone: user.phone,
          role: user.role
        }
      },
      message: '登录成功'
    });
  } catch (error) {
    console.error('管理员登录失败:', error);
    res.status(500).json({ code: 500, message: '登录失败' });
  }
});

module.exports = router;
