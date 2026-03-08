const express = require('express');
const router = express.Router();
const db = require('../config/database');
const { verifyToken, verifyAdmin } = require('../middleware/auth');
const { resolveCategoryIcons, resolveProductImages, normalizeImagePath } = require('../utils/image');

// 获取分类列表
router.get('/', async (req, res) => {
  try {
    const [categories] = await db.query(
      'SELECT * FROM categories WHERE status = 1 ORDER BY sort_order ASC'
    );
    
    res.json({
      code: 0,
      data: resolveCategoryIcons(categories)
    });
  } catch (error) {
    console.error('获取分类列表失败:', error);
    res.status(500).json({ code: 500, message: '获取分类列表失败' });
  }
});

// 获取分类及其商品
router.get('/with-products', async (req, res) => {
  try {
    const [categories] = await db.query(
      'SELECT * FROM categories WHERE status = 1 ORDER BY sort_order ASC'
    );
    
    for (let category of categories) {
      const [products] = await db.query(
        'SELECT * FROM products WHERE category_id = ? AND status = 1 ORDER BY sales DESC',
        [category.id]
      );
      category.products = resolveProductImages(products);
    }
    
    res.json({
      code: 0,
      data: resolveCategoryIcons(categories)
    });
  } catch (error) {
    console.error('获取分类商品失败:', error);
    res.status(500).json({ code: 500, message: '获取分类商品失败' });
  }
});

// 添加分类（管理员）
router.post('/', verifyToken, verifyAdmin, async (req, res) => {
  try {
    const { name, icon, sort_order } = req.body;
    
    const [result] = await db.query(
      'INSERT INTO categories (name, icon, sort_order) VALUES (?, ?, ?)',
      [name, normalizeImagePath(icon), sort_order || 0]
    );
    
    res.json({
      code: 0,
      data: { id: result.insertId },
      message: '添加成功'
    });
  } catch (error) {
    console.error('添加分类失败:', error);
    res.status(500).json({ code: 500, message: '添加分类失败' });
  }
});

// 更新分类（管理员）
router.put('/:id', verifyToken, verifyAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, icon, sort_order, status } = req.body;
    
    await db.query(
      'UPDATE categories SET name = ?, icon = ?, sort_order = ?, status = ? WHERE id = ?',
      [name, normalizeImagePath(icon), sort_order, status, id]
    );
    
    res.json({ code: 0, message: '更新成功' });
  } catch (error) {
    console.error('更新分类失败:', error);
    res.status(500).json({ code: 500, message: '更新分类失败' });
  }
});

// 删除分类（管理员）
router.delete('/:id', verifyToken, verifyAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    await db.query('UPDATE categories SET status = 0 WHERE id = ?', [id]);
    res.json({ code: 0, message: '删除成功' });
  } catch (error) {
    console.error('删除分类失败:', error);
    res.status(500).json({ code: 500, message: '删除分类失败' });
  }
});

module.exports = router;
