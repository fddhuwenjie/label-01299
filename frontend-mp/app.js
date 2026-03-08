App({
  globalData: {
    userInfo: null,
    token: null,
    baseUrl: 'http://localhost:3001/api',
    cart: []
  },

  onLaunch() {
    const token = wx.getStorageSync('token');
    const userInfo = wx.getStorageSync('userInfo');
    const cart = wx.getStorageSync('cart') || [];

    if (token) {
      this.globalData.token = token;
      this.globalData.userInfo = userInfo;
    }
    this.globalData.cart = cart;
  },

  // 登录 - 调用后端接口，后端处理 Mock/真实微信登录
  login() {
    return new Promise((resolve, reject) => {
      wx.login({
        success: (loginRes) => {
          this.request({
            url: '/auth/login',
            method: 'POST',
            data: { code: loginRes.code || '' },
            noAuth: true
          }).then(res => {
            this.globalData.token = res.data.token;
            this.globalData.userInfo = res.data.userInfo;
            wx.setStorageSync('token', res.data.token);
            wx.setStorageSync('userInfo', res.data.userInfo);
            resolve(res.data);
          }).catch(reject);
        },
        fail: (err) => {
          // wx.login 失败时（如开发者工具），直接请求后端 mock 登录
          this.request({
            url: '/auth/login',
            method: 'POST',
            data: { code: 'dev_' + Date.now() },
            noAuth: true
          }).then(res => {
            this.globalData.token = res.data.token;
            this.globalData.userInfo = res.data.userInfo;
            wx.setStorageSync('token', res.data.token);
            wx.setStorageSync('userInfo', res.data.userInfo);
            resolve(res.data);
          }).catch(reject);
        }
      });
    });
  },

  // 统一请求方法 - 所有数据从后端获取
  request({ url, method = 'GET', data = {}, noAuth = false }) {
    return new Promise((resolve, reject) => {
      const header = { 'Content-Type': 'application/json' };
      if (!noAuth && this.globalData.token) {
        header['Authorization'] = `Bearer ${this.globalData.token}`;
      }

      wx.request({
        url: this.globalData.baseUrl + url,
        method,
        data,
        header,
        success: (res) => {
          if (res.statusCode === 401) {
            this.globalData.token = null;
            this.globalData.userInfo = null;
            wx.removeStorageSync('token');
            wx.removeStorageSync('userInfo');
            reject(new Error('登录已过期'));
            return;
          }
          if (res.statusCode >= 400) {
            reject(new Error(res.data.message || '请求失败'));
            return;
          }
          if (res.data.code !== 0) {
            reject(new Error(res.data.message || '请求失败'));
            return;
          }
          resolve(res.data);
        },
        fail: (err) => {
          reject(new Error('网络请求失败'));
        }
      });
    });
  },

  // 支付 - 调用后端支付接口
  payOrder(orderId) {
    return this.request({
      url: `/orders/${orderId}/pay`,
      method: 'PUT'
    }).then(res => {
      // 后端返回 mock=true 时提示模拟支付
      if (res.data && res.data.mock) {
        wx.showToast({
          title: '模拟支付成功',
          icon: 'success',
          duration: 1500
        });
      }
      return res;
    });
  },

  // ========== 购物车方法（纯本地存储） ==========

  addToCart(product, specs, quantity) {
    const cart = this.globalData.cart;
    const existIndex = cart.findIndex(item =>
      item.product.id === product.id &&
      JSON.stringify(item.specs) === JSON.stringify(specs)
    );

    if (existIndex > -1) {
      cart[existIndex].quantity += quantity;
    } else {
      cart.push({ product, specs: specs || {}, quantity });
    }

    this.globalData.cart = cart;
    wx.setStorageSync('cart', cart);
  },

  updateCartQuantity(index, quantity) {
    const cart = this.globalData.cart;
    if (cart[index]) {
      cart[index].quantity = quantity;
      this.globalData.cart = cart;
      wx.setStorageSync('cart', cart);
    }
  },

  removeFromCart(index) {
    const cart = this.globalData.cart;
    cart.splice(index, 1);
    this.globalData.cart = cart;
    wx.setStorageSync('cart', cart);
  },

  clearCart() {
    this.globalData.cart = [];
    wx.setStorageSync('cart', []);
  },

  getCartTotal() {
    return this.globalData.cart.reduce((total, item) => {
      return total + item.product.price * item.quantity;
    }, 0).toFixed(2);
  },

  getCartCount() {
    return this.globalData.cart.reduce((count, item) => {
      return count + item.quantity;
    }, 0);
  }
});
