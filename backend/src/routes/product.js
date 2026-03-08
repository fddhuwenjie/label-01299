const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { verifyToken, verifyAdmin } = require('../middleware/auth');
const { resolveProductImages, resolveImageUrl, normalizeImagePath } = require('../utils/image');

// 获取商品列表
router.get('/', async (req, res) => {
  try {
    const { category_id, keyword, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;
    
    let sql = 'SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE p.status = 1';
    const params = [];
    
    if (category_id) {
      sql += ' AND p.category_id = ?';
      params.push(category_id);
    }
    
    if (keyword) {
      sql += ' AND p.name LIKE ?';
      params.push(`%${keyword}%`);
    }
    
    sql += ' ORDER BY p.sales DESC, p.id ASC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));
    
    const [products] = await db.query(sql, params);
    
    // 获取总数
    let countSql = 'SELECT COUNT(*) as total FROM products WHERE status = 1';
    const countParams = [];
    if (category_id) {
      countSql += ' AND category_id = ?';
      countParams.push(category_id);
    }
    if (keyword) {
      countSql += ' AND name LIKE ?';
      countParams.push(`%${keyword}%`);
    }
    
    const [countResult] = await db.query(countSql, countParams);
    
    res.json({
      code: 0,
      data: {
        list: resolveProductImages(products),
        total: countResult[0].total,
        page: parseInt(page),
        limit: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('获取商品列表失败:', error);
    res.status(500).json({ code: 500, message: '获取商品列表失败' });
  }
});

// 获取商品详情
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const [products] = await db.query(
      'SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE p.id = ?',
      [id]
    );
    
    if (products.length === 0) {
      return res.status(404).json({ code: 404, message: '商品不存在' });
    }
    
    const product = { ...products[0], image: resolveImageUrl(products[0].image) };
    res.json({
      code: 0,
      data: product
    });
  } catch (error) {
    console.error('获取商品详情失败:', error);
    res.status(500).json({ code: 500, message: '获取商品详情失败' });
  }
});

// 添加商品（管理员）
router.post('/', verifyToken, verifyAdmin, async (req, res) => {
  try {
    const { category_id, name, description, price, image, specs } = req.body;
    
    const [result] = await db.query(
      'INSERT INTO products (category_id, name, description, price, image, specs) VALUES (?, ?, ?, ?, ?, ?)',
      [category_id, name, description, price, normalizeImagePath(image), JSON.stringify(specs || {})]
    );
    
    res.json({
      code: 0,
      data: { id: result.insertId },
      message: '添加成功'
    });
  } catch (error) {
    console.error('添加商品失败:', error);
    res.status(500).json({ code: 500, message: '添加商品失败' });
  }
});

// 更新商品（管理员）
router.put('/:id', verifyToken, verifyAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { category_id, name, description, price, image, specs, status } = req.body;
    
    await db.query(
      'UPDATE products SET category_id = ?, name = ?, description = ?, price = ?, image = ?, specs = ?, status = ? WHERE id = ?',
      [category_id, name, description, price, normalizeImagePath(image), JSON.stringify(specs || {}), status, id]
    );
    
    res.json({ code: 0, message: '更新成功' });
  } catch (error) {
    console.error('更新商品失败:', error);
    res.status(500).json({ code: 500, message: '更新商品失败' });
  }
});

// 删除商品（管理员）
router.delete('/:id', verifyToken, verifyAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    await db.query('UPDATE products SET status = 0 WHERE id = ?', [id]);
    res.json({ code: 0, message: '删除成功' });
  } catch (error) {
    console.error('删除商品失败:', error);
    res.status(500).json({ code: 500, message: '删除商品失败' });
  }
});

module.exports = router;
