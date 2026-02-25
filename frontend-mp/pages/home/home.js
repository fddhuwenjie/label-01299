const app = getApp();

Page({
  data: {
    banners: [
      { id: 1, image: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=750&h=360&fit=crop', url: '' },
      { id: 2, image: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=750&h=360&fit=crop', url: '' },
      { id: 3, image: 'https://images.unsplash.com/photo-1497935586351-b67a49e012bf?w=750&h=360&fit=crop', url: '' }
    ],
    categories: [],
    hotProducts: [],
    newProducts: [],
    loading: true,
    // 购物车
    cartCount: 0,
    cartTotal: '0.00',
    // 门店列表
    stores: [
      { id: 1, name: 'COFFEE HOUSE 国贸店', address: '北京市朝阳区建国门外大街1号国贸商城B1层', distance: '500m' },
      { id: 2, name: 'COFFEE HOUSE 三里屯店', address: '北京市朝阳区三里屯路19号三里屯太古里南区', distance: '1.2km' },
      { id: 3, name: 'COFFEE HOUSE 望京店', address: '北京市朝阳区望京街9号望京SOHO T1', distance: '3.5km' }
    ],
    currentStore: { id: 1, name: 'COFFEE HOUSE 国贸店', address: '北京市朝阳区建国门外大街1号国贸商城B1层' },
    showStorePopup: false
  },

  onLoad() {
    this.loadData();
  },

  onShow() {
    // 更新tabbar选中状态
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 0 });
    }
    // 更新购物车数据
    this.updateCart();
  },

  // 更新购物车数据
  updateCart() {
    const cartCount = app.getCartCount();
    const cartTotal = app.getCartTotal();
    this.setData({ cartCount, cartTotal });
  },

  // 显示门店选择弹窗
  selectStore() {
    this.setData({ showStorePopup: true });
  },

  // 隐藏门店选择弹窗
  hideStorePopup() {
    this.setData({ showStorePopup: false });
  },

  // 选择门店
  chooseStore(e) {
    const store = e.currentTarget.dataset.store;
    this.setData({ 
      currentStore: store,
      showStorePopup: false
    });
    wx.showToast({ title: '已切换门店', icon: 'success' });
  },

  // 阻止事件冒泡
  stopPropagation() {},

  onPullDownRefresh() {
    this.loadData().then(() => {
      wx.stopPullDownRefresh();
    });
  },

  async loadData() {
    this.setData({ loading: true });
    
    try {
      // 并行加载数据
      const [categoriesRes, productsRes] = await Promise.all([
        app.request({ url: '/categories' }),
        app.request({ url: '/products?limit=10' })
      ]);
      
      this.setData({
        categories: categoriesRes.data.slice(0, 4),
        hotProducts: productsRes.data.list.slice(0, 4),
        newProducts: productsRes.data.list.slice(0, 3),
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

  // 跳转到点单页
  goToOrder() {
    wx.switchTab({
      url: '/pages/order/order'
    });
  },

  // 跳转到分类点单
  goToCategory(e) {
    const { id } = e.currentTarget.dataset;
    // 先设置分类ID，再跳转
    app.globalData.selectedCategoryId = id;
    wx.switchTab({
      url: '/pages/order/order'
    });
  },

  // 跳转到商品详情
  goToProduct(e) {
    const { id } = e.currentTarget.dataset;
    wx.navigateTo({
      url: `/pages/product/product?id=${id}`
    });
  },

  // 快速加入购物车
  async quickAdd(e) {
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
    
    // 解析商品规格，设置默认值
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
      icon: 'success'
    });
  }
});
