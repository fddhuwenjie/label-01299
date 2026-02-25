const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

async function initDatabase() {
  let connection;
  
  try {
    // 先连接MySQL（不指定数据库）
    connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'mysql',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || 'coffee123'
    });

    // 创建数据库
    await connection.query(`CREATE DATABASE IF NOT EXISTS ${process.env.DB_NAME || 'coffee_shop'}`);
    await connection.query(`USE ${process.env.DB_NAME || 'coffee_shop'}`);

    // 创建用户表
    await connection.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        openid VARCHAR(100) UNIQUE,
        phone VARCHAR(20),
        nickname VARCHAR(100) DEFAULT '咖啡爱好者',
        avatar VARCHAR(500) DEFAULT 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=140&h=140&fit=crop',
        password VARCHAR(255),
        role ENUM('user', 'admin') DEFAULT 'user',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    // 创建分类表
    await connection.query(`
      CREATE TABLE IF NOT EXISTS categories (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(50) NOT NULL,
        icon VARCHAR(200),
        sort_order INT DEFAULT 0,
        status TINYINT DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 创建商品表
    await connection.query(`
      CREATE TABLE IF NOT EXISTS products (
        id INT AUTO_INCREMENT PRIMARY KEY,
        category_id INT,
        name VARCHAR(100) NOT NULL,
        description TEXT,
        price DECIMAL(10, 2) NOT NULL,
        image VARCHAR(500),
        specs JSON,
        status TINYINT DEFAULT 1,
        sales INT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (category_id) REFERENCES categories(id)
      )
    `);

    // 创建订单表
    await connection.query(`
      CREATE TABLE IF NOT EXISTS orders (
        id INT AUTO_INCREMENT PRIMARY KEY,
        order_no VARCHAR(50) UNIQUE NOT NULL,
        user_id INT,
        total_amount DECIMAL(10, 2) NOT NULL,
        status ENUM('pending', 'paid', 'making', 'ready', 'completed', 'cancelled') DEFAULT 'pending',
        remark TEXT,
        pickup_code VARCHAR(10),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id)
      )
    `);

    // 创建订单详情表
    await connection.query(`
      CREATE TABLE IF NOT EXISTS order_items (
        id INT AUTO_INCREMENT PRIMARY KEY,
        order_id INT,
        product_id INT,
        product_name VARCHAR(100),
        product_image VARCHAR(500),
        price DECIMAL(10, 2),
        quantity INT DEFAULT 1,
        specs JSON,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (order_id) REFERENCES orders(id),
        FOREIGN KEY (product_id) REFERENCES products(id)
      )
    `);

    // 检查是否需要插入初始数据
    const [categories] = await connection.query('SELECT COUNT(*) as count FROM categories');
    
    if (categories[0].count === 0) {
      // 插入默认分类
      await connection.query(`
        INSERT INTO categories (name, icon, sort_order) VALUES
        ('经典咖啡', 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=96&h=96&fit=crop', 1),
        ('特调饮品', 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=96&h=96&fit=crop', 2),
        ('轻食简餐', 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=96&h=96&fit=crop', 3),
        ('甜点蛋糕', 'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?w=96&h=96&fit=crop', 4)
      `);

      // 插入默认商品
      await connection.query(`
        INSERT INTO products (category_id, name, description, price, image, specs) VALUES
        (1, '美式咖啡', '采用优质阿拉比卡咖啡豆，口感醇厚', 22.00, 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=240&h=240&fit=crop', '{"size": ["中杯", "大杯", "超大杯"], "temperature": ["热", "冰", "温"]}'),
        (1, '拿铁咖啡', '意式浓缩搭配细腻奶泡，丝滑香醇', 28.00, 'https://images.unsplash.com/photo-1570968915860-54d5c301fa9f?w=240&h=240&fit=crop', '{"size": ["中杯", "大杯", "超大杯"], "temperature": ["热", "冰", "温"]}'),
        (1, '卡布奇诺', '经典意式风味，绵密奶泡与咖啡完美融合', 28.00, 'https://images.unsplash.com/photo-1572442388796-11668a67e53d?w=240&h=240&fit=crop', '{"size": ["中杯", "大杯", "超大杯"], "temperature": ["热", "冰"]}'),
        (1, '摩卡咖啡', '浓郁巧克力与咖啡的完美邂逅', 32.00, 'https://images.unsplash.com/photo-1578314675249-a6910f80cc4e?w=240&h=240&fit=crop', '{"size": ["中杯", "大杯", "超大杯"], "temperature": ["热", "冰"]}'),
        (2, '焦糖玛奇朵', '香甜焦糖配上丝滑牛奶和浓缩咖啡', 30.00, 'https://images.unsplash.com/photo-1485808191679-5f86510681a2?w=240&h=240&fit=crop', '{"size": ["中杯", "大杯"], "temperature": ["热", "冰"]}'),
        (2, '抹茶拿铁', '日式抹茶与牛奶的清新搭配', 32.00, 'https://images.unsplash.com/photo-1515823064-d6e0c04616a7?w=240&h=240&fit=crop', '{"size": ["中杯", "大杯"], "temperature": ["热", "冰"]}'),
        (2, '生椰拿铁', '清新椰浆与咖啡的热带风情', 35.00, 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=240&h=240&fit=crop', '{"size": ["中杯", "大杯"], "temperature": ["冰"]}'),
        (3, '牛角可颂', '法式经典，外酥里嫩，层层酥脆', 18.00, 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=240&h=240&fit=crop', '{}'),
        (3, '三明治', '新鲜蔬菜搭配优质火腿和芝士', 25.00, 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?w=240&h=240&fit=crop', '{}'),
        (4, '提拉米苏', '意式经典甜品，浓郁咖啡风味', 28.00, 'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?w=240&h=240&fit=crop', '{}'),
        (4, '芝士蛋糕', '浓郁芝士配以酥脆饼干底', 26.00, 'https://images.unsplash.com/photo-1524351199678-941a58a3df50?w=240&h=240&fit=crop', '{}')
      `);
    }

    // 检查是否需要创建管理员账号
    const [admins] = await connection.query("SELECT COUNT(*) as count FROM users WHERE role = 'admin'");
    
    if (admins[0].count === 0) {
      const hashedPassword = await bcrypt.hash('admin123', 10);
      await connection.query(`
        INSERT INTO users (phone, nickname, password, role) VALUES
        ('13800138000', '管理员', ?, 'admin')
      `, [hashedPassword]);
    }

    console.log('数据库初始化完成');
  } catch (error) {
    console.error('数据库初始化失败:', error);
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

module.exports = initDatabase;
