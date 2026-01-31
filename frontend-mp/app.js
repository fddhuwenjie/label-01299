App({
  globalData: {
    userInfo: null,
    token: null,
    baseUrl: 'http://localhost:3000/api',
    cart: []
  },

  onLaunch() {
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

  // 登录
  login() {
    return new Promise((resolve, reject) => {
      wx.login({
        success: (res) => {
          if (res.code) {
            this.request({
              url: '/auth/login',
              method: 'POST',
              data: { code: res.code }
            }).then(result => {
              this.globalData.token = result.data.token;
              this.globalData.userInfo = result.data.userInfo;
              wx.setStorageSync('token', result.data.token);
              wx.setStorageSync('userInfo', result.data.userInfo);
              resolve(result.data);
            }).catch(reject);
          } else {
            reject(new Error('登录失败'));
          }
        },
        fail: reject
      });
    });
  },

  // 封装请求
  request(options) {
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
