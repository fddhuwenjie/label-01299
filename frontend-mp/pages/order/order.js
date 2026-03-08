const app = getApp();

Page({
  data: {
    categories: [],
    currentCategory: 0,
    products: [],
    cart: [],
    cartTotal: '0.00',
    cartCount: 0,
    showCart: false,
    loading: true
  },

  onLoad() {
    this.loadData();
  },

  onShow() {
    // 更新tabbar选中状态
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 1 });
    }
    
    // 检查是否有预选分类
    const selectedCategoryId = app.globalData.selectedCategoryId;
    if (selectedCategoryId && this.data.categories.length > 0) {
      // 根据分类ID找到对应的索引
      const index = this.data.categories.findIndex(c => c.id === selectedCategoryId);
      if (index > -1) {
        const category = this.data.categories[index];
        this.setData({ 
          currentCategory: index,
          products: category.products || []
        });
      }
      app.globalData.selectedCategoryId = null;
    }
    
    // 更新购物车数据
    this.updateCart();
  },

  async loadData() {
    this.setData({ loading: true });
    
    try {
      const res = await app.request({ url: '/categories/with-products' });
      const categories = res.data;
      
      // 检查是否有预选分类
      let currentCategory = 0;
      let products = categories.length > 0 ? categories[0].products : [];
      
      const selectedCategoryId = app.globalData.selectedCategoryId;
      if (selectedCategoryId) {
        const index = categories.findIndex(c => c.id === selectedCategoryId);
        if (index > -1) {
          currentCategory = index;
          products = categories[index].products || [];
        }
        app.globalData.selectedCategoryId = null;
      }
      
      this.setData({
        categories: categories,
        currentCategory: currentCategory,
        products: products,
        loading: false
      });
    } catch (error) {
      console.error('加载数据失败:', error);
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      });
      this.setData({ loading: false });
    }
  },

  // 切换分类
  switchCategory(e) {
    const index = e.currentTarget.dataset.index;
    const category = this.data.categories[index];
    
    this.setData({
      currentCategory: index,
      products: category.products || []
    });
  },

  // 跳转到商品详情
  goToProduct(e) {
    const { id } = e.currentTarget.dataset;
    wx.navigateTo({
      url: `/pages/product/product?id=${id}`
    });
  },

  // 添加到购物车（使用默认规格）
  async addToCart(e) {
    // 检查登录状态
    if (!app.globalData.token) {
      wx.showToast({
        title: '请先登录',
        icon: 'none'
      });
      setTimeout(() => {
        wx.switchTab({
          url: '/pages/mine/mine'
        });
      }, 1000);
      return;
    }
    
    const { product } = e.currentTarget.dataset;
    const defaultSpecs = {};
    
    if (product.specs) {
      const specs = typeof product.specs === 'string' ? JSON.parse(product.specs) : product.specs;
      if (specs.size && specs.size.length > 0) {
        defaultSpecs.size = specs.size[0];
      }
      if (specs.temperature && specs.temperature.length > 0) {
        defaultSpecs.temperature = specs.temperature[0];
      }
    }
    
    app.addToCart(product, defaultSpecs, 1);
    this.updateCart();
    
    wx.showToast({
      title: '已加入购物车',
      icon: 'success',
      duration: 1000
    });
  },

  // 更新购物车数据
  updateCart() {
    const cart = app.globalData.cart;
    const cartTotal = app.getCartTotal();
    const cartCount = app.getCartCount();
    
    this.setData({ cart, cartTotal, cartCount });
  },

  // 显示/隐藏购物车
  toggleCart() {
    if (this.data.cartCount === 0) {
      return;
    }
    this.setData({ showCart: !this.data.showCart });
  },

  // 隐藏购物车
  hideCart() {
    this.setData({ showCart: false });
  },

  // 减少数量
  decreaseQuantity(e) {
    const { index } = e.currentTarget.dataset;
    const cart = this.data.cart;
    
    if (cart[index].quantity > 1) {
      app.updateCartQuantity(index, cart[index].quantity - 1);
    } else {
      app.removeFromCart(index);
    }
    
    this.updateCart();
  },

  // 增加数量
  increaseQuantity(e) {
    const { index } = e.currentTarget.dataset;
    const cart = this.data.cart;
    
    app.updateCartQuantity(index, cart[index].quantity + 1);
    this.updateCart();
  },

  // 清空购物车
  clearCart() {
    wx.showModal({
      title: '提示',
      content: '确定要清空购物车吗？',
      success: (res) => {
        if (res.confirm) {
          app.clearCart();
          this.updateCart();
          this.setData({ showCart: false });
        }
      }
    });
  },

  // 提交订单
  async submitOrder() {
    if (this.data.cartCount === 0) {
      return;
    }
    
    // 检查登录状态
    if (!app.globalData.token) {
      try {
        await app.login();
      } catch (error) {
        wx.showToast({
          title: '请先登录',
          icon: 'none'
        });
        return;
      }
    }
    
    wx.showLoading({ title: '提交中...' });
    
    try {
      const items = this.data.cart.map(item => ({
        product_id: item.product.id,
        quantity: item.quantity,
        specs: item.specs
      }));
      
      const res = await app.request({
        url: '/orders',
        method: 'POST',
        data: { items }
      });
      
      wx.hideLoading();
      
      const orderId = res.data.id;
      const totalAmount = res.data.total_amount;
      
      // 发起支付
      try {
        const payRes = await app.payOrder(orderId);
        const isMock = payRes.data && payRes.data.mock;
        
        // 支付成功，清空购物车
        app.clearCart();
        this.updateCart();
        this.setData({ showCart: false });
        
        // 跳转到订单列表
        wx.showModal({
          title: isMock ? '模拟支付成功' : '支付成功',
          content: `取餐码：${res.data.pickup_code}${isMock ? '\n（当前为模拟支付环境）' : ''}`,
          showCancel: false,
          success: () => {
            wx.switchTab({
              url: '/pages/orders/orders'
            });
          }
        });
      } catch (payError) {
        // 支付失败或取消
        wx.showModal({
          title: '支付未完成',
          content: payError.message || '订单已创建，请在订单列表中完成支付',
          confirmText: '去支付',
          cancelText: '稍后支付',
          success: (modalRes) => {
            if (modalRes.confirm) {
              wx.switchTab({
                url: '/pages/orders/orders'
              });
            }
          }
        });
      }
    } catch (error) {
      wx.hideLoading();
      wx.showToast({
        title: error.message || '下单失败',
        icon: 'none'
      });
    }
  },

  // 阻止事件冒泡
  stopPropagation() {}
});
