const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const db = require('../config/database');
const { generateToken } = require('../middleware/auth');

/**
 * 小程序登录
 * 
 * Mock 模式（当前）：根据 code 生成固定 openid，无需真实微信接口
 * 生产模式：需要配置 WX_APPID / WX_SECRET，调用微信 code2session 接口
 */
router.post('/login', async (req, res) => {
  try {
    const { code } = req.body;
    let openid;

    if (process.env.WX_APPID && process.env.WX_SECRET) {
      // 生产模式：调用微信接口获取 openid
      const https = require('https');
      const wxUrl = `https://api.weixin.qq.com/sns/jscode2session?appid=${process.env.WX_APPID}&secret=${process.env.WX_SECRET}&js_code=${code}&grant_type=authorization_code`;
      
      const wxRes = await new Promise((resolve, reject) => {
        https.get(wxUrl, (response) => {
          let data = '';
          response.on('data', chunk => data += chunk);
          response.on('end', () => resolve(JSON.parse(data)));
        }).on('error', reject);
      });

      if (wxRes.errcode) {
        return res.status(400).json({ code: 400, message: '微信登录失败: ' + wxRes.errmsg });
      }
      openid = wxRes.openid;
    } else {
      // Mock 模式：使用固定 openid（同一个 code 前缀映射同一个用户）
      openid = 'mock_user_default';
    }

    // 查找或创建用户
    let [users] = await db.query('SELECT * FROM users WHERE openid = ?', [openid]);

    let user;
    if (users.length === 0) {
      const defaultAvatar = 'https://ui-avatars.com/api/?name=Coffee&background=8B4513&color=fff&size=140';
      const [result] = await db.query(
        'INSERT INTO users (openid, nickname, avatar) VALUES (?, ?, ?)',
        [openid, '咖啡爱好者', defaultAvatar]
      );
      user = { id: result.insertId, openid, nickname: '咖啡爱好者', avatar: defaultAvatar, role: 'user' };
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
          avatar: user.avatar || 'https://ui-avatars.com/api/?name=Coffee&background=8B4513&color=fff&size=140',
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
