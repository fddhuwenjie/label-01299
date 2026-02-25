App({
  globalData: {
    userInfo: null,
    token: null,
    baseUrl: 'http://localhost:3001/api',
    cart: [],
    // 环境配置: development | staging | production
    env: 'development',
    // 是否强制使用 Mock（仅开发调试用，默认 false）
    forceMock: false,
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
     */
    wxAuthConfig: {
      appId: '',           // 小程序 AppID（前端可配置，用于某些场景）
      // appSecret 不应存储在前端，仅在服务端配置
      authServerUrl: '',   // 自定义认证服务地址（如有）
      scope: 'snsapi_userinfo',  // 授权范围
      // 以下配置用于后端，前端仅作参考
      // 后端环境变量配置示例：
      // WX_APPID=wxxxxxxxxxxx
      // WX_SECRET=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
      // WX_TOKEN=your_token（用于消息推送验证）
      // WX_ENCODING_AES_KEY=your_aes_key（用于消息加解密）
    }
  },

  onLaunch() {
    // 初始化环境配置
    this.initEnvConfig();
    
    // 获取本地存储的token
    const token = wx.getStorageSync('token');
    const userInfo = wx.getStorageSync('userInfo');
    const cart = wx.getStorageSync('cart') || [];
    
    if (token) {
      this.globalData.token = token;
      this.globalData.userInfo = userInfo;
    }
    this.globalData.cart = cart;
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
    // 仅在 forceMock 为 true 时使用 Mock（用于后端不可用时的调试）
    return this.globalData.forceMock === true;
  },

  // 登录
  login() {
    return new Promise((resolve, reject) => {
      // 仅在强制 Mock 模式下使用 Mock 登录
      if (this.useMock()) {
        console.log('[App] 强制 Mock 模式，使用 Mock 登录');
        this.mockLogin().then(resolve).catch(reject);
        return;
      }
      
      // 所有环境默认使用真实微信登录（后端处理 code 换取 openid）
      this.wxLogin().then(resolve).catch(reject);
    });
  },

  // Mock 登录（开发环境）
  mockLogin() {
    return new Promise((resolve, reject) => {
      // 调用后端模拟登录接口
      wx.login({
        success: (res) => {
          // 即使是 mock，也走后端接口保持数据一致性
          wx.request({
            url: this.globalData.baseUrl + '/auth/login',
            method: 'POST',
            data: { code: res.code || 'mock_code' },
            success: (response) => {
              if (response.data.code === 0) {
                this.globalData.token = response.data.data.token;
                this.globalData.userInfo = response.data.data.userInfo;
                wx.setStorageSync('token', response.data.data.token);
                wx.setStorageSync('userInfo', response.data.data.userInfo);
                console.log('[App] Mock 登录成功', response.data.data);
                resolve(response.data.data);
              } else {
                reject(new Error(response.data.message || '登录失败'));
              }
            },
            fail: reject
          });
        },
        fail: reject
      });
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
          { id: 1, name: '经典咖啡', icon: 'https://img.icons8.com/color/96/coffee-beans.png' },
          { id: 2, name: '特调饮品', icon: 'https://img.icons8.com/color/96/iced-coffee.png' },
          { id: 3, name: '茶饮系列', icon: 'https://img.icons8.com/color/96/green-tea.png' },
          { id: 4, name: '甜点小食', icon: 'https://img.icons8.com/color/96/cake.png' }
        ]
      };
    }
    
    // 商品列表
    if (url.startsWith('/products')) {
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
            id: 1, name: '经典咖啡', icon: 'https://img.icons8.com/color/96/coffee-beans.png',
            products: [
              { id: 1, name: '美式咖啡', price: 22, description: '经典美式，醇香浓郁', image: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=240&h=240&fit=crop', specs: '{"size":["中杯","大杯"],"temperature":["热","冰"]}' },
              { id: 2, name: '拿铁咖啡', price: 28, description: '丝滑拿铁，奶香四溢', image: 'https://images.unsplash.com/photo-1497935586351-b67a49e012bf?w=240&h=240&fit=crop', specs: '{"size":["中杯","大杯"],"temperature":["热","冰"]}' },
              { id: 3, name: '卡布奇诺', price: 30, description: '绵密奶泡，层次分明', image: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=240&h=240&fit=crop', specs: '{"size":["中杯","大杯"],"temperature":["热"]}' }
            ]
          },
          { 
            id: 2, name: '特调饮品', icon: 'https://img.icons8.com/color/96/iced-coffee.png',
            products: [
              { id: 4, name: '摩卡咖啡', price: 32, description: '巧克力与咖啡的完美融合', image: 'https://images.unsplash.com/photo-1485808191679-5f86510681a2?w=240&h=240&fit=crop', specs: '{"size":["中杯","大杯"],"temperature":["热","冰"]}' },
              { id: 5, name: '焦糖玛奇朵', price: 35, description: '焦糖与咖啡的甜蜜邂逅', image: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=240&h=240&fit=crop', specs: '{"size":["中杯","大杯"],"temperature":["热","冰"]}' }
            ]
          },
          { 
            id: 3, name: '茶饮系列', icon: 'https://img.icons8.com/color/96/green-tea.png',
            products: [
              { id: 6, name: '伯爵红茶', price: 18, description: '经典伯爵，茶香悠长', image: 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?w=240&h=240&fit=crop', specs: '{"size":["中杯","大杯"],"temperature":["热","冰"]}' }
            ]
          },
          { 
            id: 4, name: '甜点小食', icon: 'https://img.icons8.com/color/96/cake.png',
            products: [
              { id: 7, name: '提拉米苏', price: 28, description: '意式经典，入口即化', image: 'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?w=240&h=240&fit=crop', specs: '{}' }
            ]
          }
        ]
      };
    }
    
    // 商品详情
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
    
    // 创建订单
    if (url === '/orders' && method === 'POST') {
      return {
        code: 0,
        data: {
          id: Date.now(),
          pickup_code: String(Math.floor(1000 + Math.random() * 9000)),
          status: 'pending',
          total_amount: '88.00',
          created_at: new Date().toISOString()
        }
      };
    }
    
    // 订单列表
    if (url === '/orders' || url.startsWith('/orders?')) {
      return {
        code: 0,
        data: {
          list: [
            { id: 1, pickup_code: '1234', status: 'completed', total_amount: '58.00', created_at: '2026-02-11T10:00:00Z', items: [{ product_name: '美式咖啡', quantity: 2 }] },
            { id: 2, pickup_code: '5678', status: 'pending', total_amount: '32.00', created_at: '2026-02-11T09:30:00Z', items: [{ product_name: '拿铁咖啡', quantity: 1 }] }
          ],
          total: 2
        }
      };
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
  }
});
