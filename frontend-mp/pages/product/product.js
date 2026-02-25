const app = getApp();

Page({
  data: {
    product: null,
    specs: {},
    sizeOptions: [],
    temperatureOptions: [],
    selectedSpecs: {},
    quantity: 1,
    loading: true
  },

  onLoad(options) {
    const { id } = options;
    if (id) {
      this.loadProduct(id);
    }
  },

  async loadProduct(id) {
    this.setData({ loading: true });
    
    try {
      const res = await app.request({ url: `/products/${id}` });
      const product = res.data;
      
      // 解析规格
      let specs = {};
      let selectedSpecs = {};
      let sizeOptions = [];
      let temperatureOptions = [];
      
      if (product.specs) {
        specs = typeof product.specs === 'string' ? JSON.parse(product.specs) : product.specs;
        
        // 设置默认选中
        if (specs.size && Array.isArray(specs.size) && specs.size.length > 0) {
          sizeOptions = specs.size;
          selectedSpecs.size = specs.size[0];
        }
        if (specs.temperature && Array.isArray(specs.temperature) && specs.temperature.length > 0) {
          temperatureOptions = specs.temperature;
          selectedSpecs.temperature = specs.temperature[0];
        }
      }
      
      this.setData({
        product,
        specs,
        sizeOptions,
        temperatureOptions,
        selectedSpecs,
        loading: false
      });
    } catch (error) {
      console.error('加载商品失败:', error);
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      });
      this.setData({ loading: false });
    }
  },

  // 选择规格
  selectSpec(e) {
    const { type, value } = e.currentTarget.dataset;
    this.setData({
      [`selectedSpecs.${type}`]: value
    });
  },

  // 减少数量
  decreaseQuantity() {
    if (this.data.quantity > 1) {
      this.setData({ quantity: this.data.quantity - 1 });
    }
  },

  // 增加数量
  increaseQuantity() {
    this.setData({ quantity: this.data.quantity + 1 });
  },

  // 加入购物车
  async addToCart() {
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
    
    const { product, selectedSpecs, quantity } = this.data;
    
    app.addToCart(product, selectedSpecs, quantity);
    
    wx.showToast({
      title: '已加入购物车',
      icon: 'success'
    });
  },

  // 立即购买
  async buyNow() {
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
    
    const { product, selectedSpecs, quantity } = this.data;
    
    app.addToCart(product, selectedSpecs, quantity);
    
    wx.switchTab({
      url: '/pages/order/order'
    });
  }
});
