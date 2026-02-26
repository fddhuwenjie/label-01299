App({
  globalData: {
    userInfo: null,
    token: null,
    baseUrl: 'http://localhost:3001/api',
    cart: [],
    // Mock 订单存储（纯前端模式）
    mockOrders: [],
    // 环境配置: development | staging | production
    env: 'development',
    // 是否使用模拟模式（登录）
    // true: 使用模拟登录（开发调试用，无需后端）
    // false: 使用真实微信登录（需要后端服务）
    useMockMode: true,
    // 是否使用模拟支付（独立于登录模式）
    // true: 使用模拟支付弹窗（无需配置微信支付）
    // false: 使用真实微信支付（需要配置商户号等）
    useMockPay: true,
    /**
     * 微信认证 OpenAPI 配置
     * 
     * 配置步骤：
     * 1. 登录微信公众平台 https://mp.weixin.qq.com
     * 2. 开发管理 -> 开发设置 -> 获取 AppID
     * 3. 开发管理 -> 开发设置 -> 生成 AppSecret（注意保密，仅服务端使用）
     * 4. 开发管理 -> 开发设置 -> 配置服务器域名
     * 
     * 后端需要配置的环境变量：
     * - WX_APPID: 小程序 AppID
     * - WX_SECRET: 小程序 AppSecret
     * - WX_TOKEN: 消息推送 Token（可选）
     * - WX_ENCODING_AES_KEY: 消息加密密钥（可选）
     * - WX_MCH_ID: 微信支付商户号（支付必填）
     * - WX_MCH_KEY: 微信支付商户密钥（支付必填）
     * - WX_NOTIFY_URL: 支付回调通知地址（支付必填）
     */
    wxAuthConfig: {
      appId: '',           // 小程序 AppID（前端可配置，用于某些场景）
      // appSecret 不应存储在前端，仅在服务端配置
      authServerUrl: '',   // 自定义认证服务地址（如有）
      scope: 'snsapi_userinfo',  // 授权范围
    },
    /**
     * 微信支付配置（生产环境必填）
     * 
     * 配置步骤：
     * 1. 登录微信支付商户平台 https://pay.weixin.qq.com
     * 2. 获取商户号（mchId）
     * 3. 设置 API 密钥
     * 4. 关联小程序 AppID
     * 5. 配置支付回调通知地址
     * 
     * 注意：支付相关敏感信息仅在服务端配置
     */
    wxPayConfig: {
      // 前端无需配置支付敏感信息，所有支付参数由服务端返回
    }
  },

  onLaunch() {
    // 初始化环境配置
    this.initEnvConfig();
    
    // 获取本地存储的token
    const token = wx.getStorageSync('token');
    const userInfo = wx.getStorageSync('userInfo');
    const cart = wx.getStorageSync('cart') || [];
    const mockOrders = wx.getStorageSync('mockOrders') || [];
    
    if (token) {
      this.globalData.token = token;
      this.globalData.userInfo = userInfo;
    }
    this.globalData.cart = cart;
    this.globalData.mockOrders = mockOrders;
  },

  // 初始化环境配置
  initEnvConfig() {
    // 可通过 wx.getAccountInfoSync() 获取小程序版本信息来判断环境
    // envVersion: develop(开发版) | trial(体验版) | release(正式版)
    try {
      const accountInfo = wx.getAccountInfoSync();
      const envVersion = accountInfo.miniProgram.envVersion;
      
      switch (envVersion) {
        case 'release':
          this.globalData.env = 'production';
          this.globalData.baseUrl = 'https://api.example.com/api'; // 生产环境 API
          break;
        case 'trial':
          this.globalData.env = 'staging';
          this.globalData.baseUrl = 'https://staging-api.example.com/api'; // 预发布环境 API
          break;
        case 'develop':
        default:
          this.globalData.env = 'development';
          this.globalData.baseUrl = 'http://localhost:3001/api'; // 开发环境 API
          break;
      }
      
      console.log(`[App] 当前环境: ${this.globalData.env}, API: ${this.globalData.baseUrl}`);
    } catch (e) {
      console.warn('[App] 获取环境信息失败，使用默认开发环境');
      this.globalData.env = 'development';
    }
  },

  // 判断是否使用 Mock 数据
  useMock() {
    return this.globalData.useMockMode === true;
  },

  // 登录
  login() {
    return new Promise((resolve, reject) => {
      // 根据 useMockMode 决定使用模拟登录还是真实微信登录
      if (this.useMock()) {
        console.log('[App] Mock 模式，使用模拟登录');
        this.mockLogin().then(resolve).catch(reject);
        return;
      }
      
      // 真实微信登录
      console.log('[App] 生产模式，使用真实微信登录');
      this.wxLogin().then(resolve).catch(reject);
    });
  },

  // Mock 登录（纯前端模拟，不依赖后端）
  mockLogin() {
    return new Promise((resolve) => {
      // 模拟网络延迟
      setTimeout(() => {
        const mockUserInfo = {
          id: 1,
          openid: 'mock_openid_' + Date.now(),
          nickname: '咖啡爱好者',
          avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=140&h=140&fit=crop',
          phone: '138****8000'
        };
        const mockToken = 'mock_token_' + Date.now();
        
        this.globalData.token = mockToken;
        this.globalData.userInfo = mockUserInfo;
        wx.setStorageSync('token', mockToken);
        wx.setStorageSync('userInfo', mockUserInfo);
        
        console.log('[App] Mock 登录成功（纯前端模拟）', { token: mockToken, userInfo: mockUserInfo });
        resolve({ token: mockToken, userInfo: mockUserInfo });
      }, 500);
    });
  },

  /**
   * 微信真实登录（生产环境）
   * 
   * 【生产环境配置说明】
   * 1. 微信公众平台配置：
   *    - 登录 https://mp.weixin.qq.com
   *    - 获取 AppID 和 AppSecret，填入 wxAuthConfig
   *    - 配置服务器域名（request合法域名）
   * 
   * 2. 后端配置：
   *    - 配置 WX_APPID 和 WX_SECRET 环境变量
   *    - 实现 code2Session 接口调用微信 API：
   *      https://api.weixin.qq.com/sns/jscode2session
   *    - 用 openid 作为用户唯一标识
   * 
   * 3. 获取手机号（可选）：
   *    - 需要企业认证的小程序
   *    - 使用 button 组件 open-type="getPhoneNumber"
   *    - 后端解密获取真实手机号
   */
  wxLogin() {
    return new Promise((resolve, reject) => {
      wx.login({
        success: (res) => {
          if (res.code) {
            // 将 code 发送到服务端换取 openid 和 session_key
            this.request({
              url: '/auth/login',
              method: 'POST',
              data: { 
                code: res.code
              }
            }).then(result => {
              this.globalData.token = result.data.token;
              this.globalData.userInfo = result.data.userInfo;
              wx.setStorageSync('token', result.data.token);
              wx.setStorageSync('userInfo', result.data.userInfo);
              resolve(result.data);
            }).catch(reject);
          } else {
            reject(new Error('微信登录失败：获取 code 失败'));
          }
        },
        fail: (err) => {
          reject(new Error('微信登录失败：' + (err.errMsg || '未知错误')));
        }
      });
    });
  },

  // 获取用户手机号（需要用户授权）
  getPhoneNumber(e) {
    return new Promise((resolve, reject) => {
      if (e.detail.errMsg !== 'getPhoneNumber:ok') {
        reject(new Error('用户拒绝授权手机号'));
        return;
      }
      
      // 将加密数据发送到服务端解密
      this.request({
        url: '/auth/decrypt-phone',
        method: 'POST',
        data: {
          encryptedData: e.detail.encryptedData,
          iv: e.detail.iv,
          cloudID: e.detail.cloudID  // 如果使用云开发
        }
      }).then(result => {
        // 更新用户信息中的手机号
        if (this.globalData.userInfo) {
          this.globalData.userInfo.phone = result.data.phoneNumber;
          wx.setStorageSync('userInfo', this.globalData.userInfo);
        }
        resolve(result.data);
      }).catch(reject);
    });
  },

  // 封装请求
  request(options) {
    // 开发环境使用 Mock 数据
    if (this.useMock()) {
      return this.mockRequest(options);
    }
    
    return new Promise((resolve, reject) => {
      const header = options.header || {};
      if (this.globalData.token) {
        header['Authorization'] = `Bearer ${this.globalData.token}`;
      }
      
      wx.request({
        url: this.globalData.baseUrl + options.url,
        method: options.method || 'GET',
        data: options.data,
        header: header,
        success: (res) => {
          if (res.data.code === 0) {
            resolve(res.data);
          } else if (res.data.code === 401) {
            // token过期，重新登录
            this.login().then(() => {
              this.request(options).then(resolve).catch(reject);
            }).catch(reject);
          } else {
            reject(new Error(res.data.message || '请求失败'));
          }
        },
        fail: (err) => {
          reject(err);
        }
      });
    });
  },

  // Mock 请求（开发环境）
  mockRequest(options) {
    return new Promise((resolve) => {
      console.log('[Mock] 请求:', options.url);
      
      // 模拟网络延迟
      setTimeout(() => {
        const mockData = this.getMockData(options.url, options.method, options.data);
        console.log('[Mock] 响应:', mockData);
        resolve(mockData);
      }, 300);
    });
  },

  // 获取 Mock 数据
  getMockData(url, method, data) {
    // 分类列表
    if (url === '/categories' || url.startsWith('/categories?')) {
      return {
        code: 0,
        data: [
          { id: 1, name: '经典咖啡', icon: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=96&h=96&fit=crop' },
          { id: 2, name: '特调饮品', icon: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=96&h=96&fit=crop' },
          { id: 3, name: '茶饮系列', icon: 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?w=96&h=96&fit=crop' },
          { id: 4, name: '甜点小食', icon: 'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?w=96&h=96&fit=crop' }
        ]
      };
    }
    
    // 商品详情（必须在商品列表之前匹配）
    if (url.match(/^\/products\/\d+$/)) {
      const id = parseInt(url.split('/').pop());
      const products = {
        1: { id: 1, name: '美式咖啡', price: 22, description: '经典美式，醇香浓郁，选用优质阿拉比卡咖啡豆', image: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=480&h=480&fit=crop', specs: '{"size":["中杯","大杯"],"temperature":["热","冰"]}' },
        2: { id: 2, name: '拿铁咖啡', price: 28, description: '丝滑拿铁，奶香四溢，牛奶与咖啡的完美比例', image: 'https://images.unsplash.com/photo-1497935586351-b67a49e012bf?w=480&h=480&fit=crop', specs: '{"size":["中杯","大杯"],"temperature":["热","冰"]}' },
        3: { id: 3, name: '卡布奇诺', price: 30, description: '绵密奶泡，层次分明', image: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=480&h=480&fit=crop', specs: '{"size":["中杯","大杯"],"temperature":["热"]}' },
        4: { id: 4, name: '摩卡咖啡', price: 32, description: '巧克力与咖啡的完美融合', image: 'https://images.unsplash.com/photo-1485808191679-5f86510681a2?w=480&h=480&fit=crop', specs: '{"size":["中杯","大杯"],"temperature":["热","冰"]}' },
        5: { id: 5, name: '焦糖玛奇朵', price: 35, description: '焦糖与咖啡的甜蜜邂逅', image: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=480&h=480&fit=crop', specs: '{"size":["中杯","大杯"],"temperature":["热","冰"]}' },
        6: { id: 6, name: '伯爵红茶', price: 18, description: '经典伯爵，茶香悠长', image: 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?w=480&h=480&fit=crop', specs: '{"size":["中杯","大杯"],"temperature":["热","冰"]}' },
        7: { id: 7, name: '提拉米苏', price: 28, description: '意式经典，入口即化', image: 'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?w=480&h=480&fit=crop', specs: '{}' }
      };
      return { code: 0, data: products[id] || products[1] };
    }
    
    // 商品列表
    if (url === '/products' || url.startsWith('/products?')) {
      return {
        code: 0,
        data: {
          list: [
            { id: 1, name: '美式咖啡', price: 22, description: '经典美式，醇香浓郁', image: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=240&h=240&fit=crop', specs: '{"size":["中杯","大杯"],"temperature":["热","冰"]}' },
            { id: 2, name: '拿铁咖啡', price: 28, description: '丝滑拿铁，奶香四溢', image: 'https://images.unsplash.com/photo-1497935586351-b67a49e012bf?w=240&h=240&fit=crop', specs: '{"size":["中杯","大杯"],"temperature":["热","冰"]}' },
            { id: 3, name: '卡布奇诺', price: 30, description: '绵密奶泡，层次分明', image: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=240&h=240&fit=crop', specs: '{"size":["中杯","大杯"],"temperature":["热"]}' },
            { id: 4, name: '摩卡咖啡', price: 32, description: '巧克力与咖啡的完美融合', image: 'https://images.unsplash.com/photo-1485808191679-5f86510681a2?w=240&h=240&fit=crop', specs: '{"size":["中杯","大杯"],"temperature":["热","冰"]}' }
          ],
          total: 4
        }
      };
    }
    
    // 分类及商品
    if (url === '/categories/with-products') {
      return {
        code: 0,
        data: [
          { 
            id: 1, name: '经典咖啡', icon: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=96&h=96&fit=crop',
            products: [
              { id: 1, name: '美式咖啡', price: 22, description: '经典美式，醇香浓郁', image: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=240&h=240&fit=crop', specs: '{"size":["中杯","大杯"],"temperature":["热","冰"]}' },
              { id: 2, name: '拿铁咖啡', price: 28, description: '丝滑拿铁，奶香四溢', image: 'https://images.unsplash.com/photo-1497935586351-b67a49e012bf?w=240&h=240&fit=crop', specs: '{"size":["中杯","大杯"],"temperature":["热","冰"]}' },
              { id: 3, name: '卡布奇诺', price: 30, description: '绵密奶泡，层次分明', image: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=240&h=240&fit=crop', specs: '{"size":["中杯","大杯"],"temperature":["热"]}' }
            ]
          },
          { 
            id: 2, name: '特调饮品', icon: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=96&h=96&fit=crop',
            products: [
              { id: 4, name: '摩卡咖啡', price: 32, description: '巧克力与咖啡的完美融合', image: 'https://images.unsplash.com/photo-1485808191679-5f86510681a2?w=240&h=240&fit=crop', specs: '{"size":["中杯","大杯"],"temperature":["热","冰"]}' },
              { id: 5, name: '焦糖玛奇朵', price: 35, description: '焦糖与咖啡的甜蜜邂逅', image: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=240&h=240&fit=crop', specs: '{"size":["中杯","大杯"],"temperature":["热","冰"]}' }
            ]
          },
          { 
            id: 3, name: '茶饮系列', icon: 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?w=96&h=96&fit=crop',
            products: [
              { id: 6, name: '伯爵红茶', price: 18, description: '经典伯爵，茶香悠长', image: 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?w=240&h=240&fit=crop', specs: '{"size":["中杯","大杯"],"temperature":["热","冰"]}' }
            ]
          },
          { 
            id: 4, name: '甜点小食', icon: 'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?w=96&h=96&fit=crop',
            products: [
              { id: 7, name: '提拉米苏', price: 28, description: '意式经典，入口即化', image: 'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?w=240&h=240&fit=crop', specs: '{}' }
            ]
          }
        ]
      };
    }
    
    // 创建订单
    if (url === '/orders' && method === 'POST') {
      // 根据购物车计算实际金额
      const totalAmount = this.getCartTotal();
      const cart = this.globalData.cart;
      const orderNo = 'CF' + new Date().toISOString().slice(0,10).replace(/-/g,'') + Math.random().toString(36).substring(2, 8).toUpperCase();
      const pickupCode = String(Math.floor(1000 + Math.random() * 9000));
      const orderId = Date.now();
      
      // 创建订单项
      const items = cart.map((item, index) => ({
        id: orderId * 100 + index,
        product_id: item.product.id,
        product_name: item.product.name,
        product_image: item.product.image,
        price: item.product.price.toFixed(2),
        quantity: item.quantity,
        specs: JSON.stringify(item.specs || {})
      }));
      
      // 创建新订单
      const newOrder = {
        id: orderId,
        order_no: orderNo,
        pickup_code: pickupCode,
        status: 'pending',
        total_amount: totalAmount,
        created_at: new Date().toISOString(),
        items: items
      };
      
      // 保存到 Mock 订单列表
      this.globalData.mockOrders.unshift(newOrder);
      wx.setStorageSync('mockOrders', this.globalData.mockOrders);
      
      return {
        code: 0,
        data: {
          id: orderId,
          order_no: orderNo,
          pickup_code: pickupCode,
          status: 'pending',
          total_amount: totalAmount,
          created_at: newOrder.created_at
        }
      };
    }
    
    // 订单列表
    if (url === '/orders' || url.startsWith('/orders?')) {
      // 合并 Mock 创建的订单和默认示例订单
      const mockOrders = this.globalData.mockOrders || [];
      const defaultOrders = [
        { 
          id: 1, 
          order_no: 'CF20260225ABC123',
          pickup_code: '1234', 
          status: 'completed', 
          total_amount: '58.00', 
          created_at: '2026-02-11T10:00:00Z', 
          items: [
            { 
              id: 1,
              product_id: 1,
              product_name: '美式咖啡', 
              product_image: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=240&h=240&fit=crop',
              price: '22.00',
              quantity: 2,
              specs: '{"size":"中杯","temperature":"热"}'
            }
          ] 
        },
        { 
          id: 2, 
          order_no: 'CF20260225DEF456',
          pickup_code: '5678', 
          status: 'pending', 
          total_amount: '28.00', 
          created_at: '2026-02-11T09:30:00Z', 
          items: [
            { 
              id: 2,
              product_id: 2,
              product_name: '拿铁咖啡', 
              product_image: 'https://images.unsplash.com/photo-1497935586351-b67a49e012bf?w=240&h=240&fit=crop',
              price: '28.00',
              quantity: 1,
              specs: '{"size":"大杯","temperature":"冰"}'
            }
          ] 
        }
      ];
      
      // 合并订单列表（Mock 订单在前）
      const allOrders = [...mockOrders, ...defaultOrders];
      
      // 根据状态筛选
      const statusMatch = url.match(/status=([^&]+)/);
      const statusFilter = statusMatch ? statusMatch[1] : 'all';
      
      let filteredOrders = allOrders;
      if (statusFilter && statusFilter !== 'all') {
        filteredOrders = allOrders.filter(o => o.status === statusFilter);
      }
      
      return {
        code: 0,
        data: {
          list: filteredOrders,
          total: filteredOrders.length
        }
      };
    }
    
    // 取消订单
    if (url.match(/^\/orders\/\d+\/cancel$/) && method === 'PUT') {
      const orderId = parseInt(url.split('/')[2]);
      const orderIndex = this.globalData.mockOrders.findIndex(o => o.id === orderId);
      if (orderIndex > -1) {
        this.globalData.mockOrders[orderIndex].status = 'cancelled';
        wx.setStorageSync('mockOrders', this.globalData.mockOrders);
      }
      return { code: 0, message: '取消成功' };
    }
    
    // 支付订单（Mock 模式纯前端处理）
    if (url.match(/^\/orders\/\d+\/pay$/) && method === 'PUT') {
      const orderId = parseInt(url.split('/')[2]);
      const orderIndex = this.globalData.mockOrders.findIndex(o => o.id === orderId);
      if (orderIndex > -1) {
        this.globalData.mockOrders[orderIndex].status = 'paid';
        wx.setStorageSync('mockOrders', this.globalData.mockOrders);
      }
      return { 
        code: 0, 
        data: { order_id: orderId, status: 'paid' },
        message: '支付成功' 
      };
    }
    
    // 用户统计
    if (url === '/users/stats') {
      const mockOrders = this.globalData.mockOrders || [];
      const completedOrders = mockOrders.filter(o => o.status === 'completed');
      const totalSpent = completedOrders.reduce((sum, o) => sum + parseFloat(o.total_amount), 0);
      
      return {
        code: 0,
        data: {
          total_orders: mockOrders.length,
          completed_orders: completedOrders.length,
          total_spent: totalSpent.toFixed(2)
        }
      };
    }
    
    // 用户资料
    if (url === '/users/profile' && (!method || method === 'GET')) {
      const userInfo = this.globalData.userInfo;
      return {
        code: 0,
        data: userInfo || {
          id: 1,
          nickname: '咖啡爱好者',
          avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=140&h=140&fit=crop',
          phone: '138****8000'
        }
      };
    }
    
    // 更新用户资料
    if (url === '/users/profile' && method === 'PUT') {
      if (data && this.globalData.userInfo) {
        Object.assign(this.globalData.userInfo, data);
        wx.setStorageSync('userInfo', this.globalData.userInfo);
      }
      return { code: 0, message: '更新成功' };
    }
    
    // 默认返回
    return { code: 0, data: {} };
  },

  // 添加到购物车
  addToCart(product, specs, quantity = 1) {
    const cart = this.globalData.cart;
    const existIndex = cart.findIndex(item => 
      item.product.id === product.id && 
      JSON.stringify(item.specs) === JSON.stringify(specs)
    );
    
    if (existIndex > -1) {
      cart[existIndex].quantity += quantity;
    } else {
      cart.push({ product, specs, quantity });
    }
    
    this.globalData.cart = cart;
    wx.setStorageSync('cart', cart);
    return cart;
  },

  // 从购物车移除
  removeFromCart(index) {
    const cart = this.globalData.cart;
    cart.splice(index, 1);
    this.globalData.cart = cart;
    wx.setStorageSync('cart', cart);
    return cart;
  },

  // 更新购物车数量
  updateCartQuantity(index, quantity) {
    const cart = this.globalData.cart;
    if (quantity <= 0) {
      return this.removeFromCart(index);
    }
    cart[index].quantity = quantity;
    this.globalData.cart = cart;
    wx.setStorageSync('cart', cart);
    return cart;
  },

  // 清空购物车
  clearCart() {
    this.globalData.cart = [];
    wx.setStorageSync('cart', []);
    return [];
  },

  // 获取购物车总数量
  getCartCount() {
    return this.globalData.cart.reduce((sum, item) => sum + item.quantity, 0);
  },

  // 获取购物车总金额
  getCartTotal() {
    return this.globalData.cart.reduce((sum, item) => 
      sum + item.product.price * item.quantity, 0
    ).toFixed(2);
  },

  /**
   * 发起支付
   * @param {string} orderId - 订单ID
   * @param {number} amount - 支付金额
   * @returns {Promise} 支付结果
   */
  pay(orderId, amount) {
    return new Promise((resolve, reject) => {
      // 根据 useMockPay 决定使用模拟支付还是真实微信支付
      if (this.globalData.useMockPay) {
        console.log('[App] 使用模拟支付');
        this.mockPay(orderId, amount).then(resolve).catch(reject);
        return;
      }
      
      // 真实微信支付
      console.log('[App] 使用真实微信支付');
      this.wxPay(orderId, amount).then(resolve).catch(reject);
    });
  },

  /**
   * 模拟支付（开发调试用）
   * 支持两种模式：
   * 1. Mock 模式：纯前端更新订单状态
   * 2. 真实登录模式：调用后端接口更新订单状态
   */
  mockPay(orderId, amount) {
    return new Promise((resolve, reject) => {
      wx.showModal({
        title: '模拟支付',
        content: `确认支付 ¥${amount} 吗？\n（模拟支付模式，无需微信支付配置）`,
        confirmText: '确认支付',
        cancelText: '取消',
        success: async (res) => {
          if (res.confirm) {
            try {
              // 如果是 Mock 模式，纯前端更新
              if (this.useMock()) {
                const orderIndex = this.globalData.mockOrders.findIndex(o => o.id === orderId);
                if (orderIndex > -1) {
                  this.globalData.mockOrders[orderIndex].status = 'paid';
                  wx.setStorageSync('mockOrders', this.globalData.mockOrders);
                }
              } else {
                // 真实登录模式，调用后端接口更新订单状态
                await this.request({
                  url: `/orders/${orderId}/pay`,
                  method: 'PUT'
                });
              }
              
              console.log('[App] 模拟支付成功', { orderId, amount });
              resolve({ 
                success: true, 
                order_id: orderId,
                status: 'paid'
              });
            } catch (error) {
              console.error('[App] 更新订单状态失败', error);
              reject(error);
            }
          } else {
            reject(new Error('用户取消支付'));
          }
        },
        fail: reject
      });
    });
  },

  /**
   * 真实微信支付
   * 
   * 【生产环境配置说明】
   * 1. 微信支付商户平台配置：
   *    - 登录 https://pay.weixin.qq.com
   *    - 获取商户号（mchId）
   *    - 设置 API 密钥
   *    - 关联小程序 AppID
   * 
   * 2. 后端配置环境变量：
   *    - WX_MCH_ID: 商户号
   *    - WX_MCH_KEY: 商户密钥
   *    - WX_NOTIFY_URL: 支付回调通知地址
   * 
   * 3. 支付流程：
   *    - 前端调用后端接口获取支付参数
   *    - 后端调用微信统一下单接口
   *    - 前端使用返回的参数调起微信支付
   *    - 支付完成后微信通知后端
   */
  wxPay(orderId, amount) {
    return new Promise((resolve, reject) => {
      // 1. 调用后端接口获取支付参数
      this.request({
        url: `/orders/${orderId}/prepay`,
        method: 'POST',
        data: { amount }
      }).then(result => {
        const payParams = result.data;
        
        // 2. 调起微信支付
        wx.requestPayment({
          timeStamp: payParams.timeStamp,
          nonceStr: payParams.nonceStr,
          package: payParams.package,
          signType: payParams.signType || 'MD5',
          paySign: payParams.paySign,
          success: (res) => {
            console.log('[App] 微信支付成功', res);
            resolve({ success: true, orderId });
          },
          fail: (err) => {
            console.error('[App] 微信支付失败', err);
            if (err.errMsg.includes('cancel')) {
              reject(new Error('用户取消支付'));
            } else {
              reject(new Error('支付失败：' + (err.errMsg || '未知错误')));
            }
          }
        });
      }).catch(reject);
    });
  }
});
