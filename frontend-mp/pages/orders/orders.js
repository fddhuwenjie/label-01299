const app = getApp();

Page({
  data: {
    tabs: [
      { key: 'all', name: '全部' },
      { key: 'paid', name: '待制作' },
      { key: 'making', name: '制作中' },
      { key: 'ready', name: '待取餐' },
      { key: 'completed', name: '已完成' }
    ],
    currentTab: 'all',
    orders: [],
    loading: true,
    page: 1,
    hasMore: true
  },

  onLoad() {
    this.checkLogin();
  },

  onShow() {
    // 更新tabbar选中状态
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 2 });
    }
    
    if (app.globalData.token) {
      this.loadOrders(true);
    }
  },

  onPullDownRefresh() {
    this.loadOrders(true).then(() => {
      wx.stopPullDownRefresh();
    });
  },

  onReachBottom() {
    if (this.data.hasMore && !this.data.loading) {
      this.loadOrders();
    }
  },

  async checkLogin() {
    if (!app.globalData.token) {
      try {
        await app.login();
        this.loadOrders(true);
      } catch (error) {
        wx.showToast({
          title: '请先登录',
          icon: 'none'
        });
      }
    } else {
      this.loadOrders(true);
    }
  },

  async loadOrders(refresh = false) {
    if (refresh) {
      this.setData({ page: 1, hasMore: true, orders: [] });
    }
    
    if (!this.data.hasMore) return;
    
    this.setData({ loading: true });
    
    try {
      const res = await app.request({
        url: `/orders?status=${this.data.currentTab}&page=${this.data.page}&limit=10`
      });
      
      // 处理订单数据，解析 specs 字段
      const orderList = res.data.list.map(order => {
        if (order.items) {
          order.items = order.items.map(item => {
            if (item.specs && typeof item.specs === 'string') {
              try {
                item.specs = JSON.parse(item.specs);
              } catch (e) {
                item.specs = {};
              }
            }
            return item;
          });
        }
        return order;
      });
      
      const newOrders = refresh ? orderList : [...this.data.orders, ...orderList];
      const hasMore = res.data.list.length === 10;
      
      this.setData({
        orders: newOrders,
        hasMore: hasMore,
        page: this.data.page + 1,
        loading: false
      });
    } catch (error) {
      console.error('加载订单失败:', error);
      wx.showToast({
        title: '加载失败',
        icon: 'none'
      });
      this.setData({ loading: false });
    }
  },

  // 切换Tab
  switchTab(e) {
    const { key } = e.currentTarget.dataset;
    if (key === this.data.currentTab) return;
    
    this.setData({ currentTab: key });
    this.loadOrders(true);
  },

  // 查看订单详情
  goToDetail(e) {
    const { id } = e.currentTarget.dataset;
    wx.navigateTo({
      url: `/pages/order-detail/order-detail?id=${id}`
    });
  },

  // 支付订单
  async payOrder(e) {
    const { order } = e.currentTarget.dataset;
    
    try {
      const payRes = await app.payOrder(order.id);
      const isMock = payRes.data && payRes.data.mock;
      
      wx.showToast({
        title: isMock ? '模拟支付成功' : '支付成功',
        icon: 'success'
      });
      
      this.loadOrders(true);
    } catch (error) {
      if (error.message !== '用户取消支付') {
        wx.showToast({
          title: error.message || '支付失败',
          icon: 'none'
        });
      }
    }
  },

  // 取消订单
  cancelOrder(e) {
    const { id } = e.currentTarget.dataset;
    
    wx.showModal({
      title: '提示',
      content: '确定要取消该订单吗？',
      success: async (res) => {
        if (res.confirm) {
          try {
            await app.request({
              url: `/orders/${id}/cancel`,
              method: 'PUT'
            });
            
            wx.showToast({
              title: '取消成功',
              icon: 'success'
            });
            
            this.loadOrders(true);
          } catch (error) {
            wx.showToast({
              title: error.message || '取消失败',
              icon: 'none'
            });
          }
        }
      }
    });
  },

  // 再来一单
  reorder(e) {
    const { order } = e.currentTarget.dataset;
    
    // 将订单商品加入购物车
    order.items.forEach(item => {
      const product = {
        id: item.product_id,
        name: item.product_name,
        image: item.product_image,
        price: item.price
      };
      const specs = typeof item.specs === 'string' ? JSON.parse(item.specs) : item.specs;
      app.addToCart(product, specs, item.quantity);
    });
    
    wx.showToast({
      title: '已加入购物车',
      icon: 'success'
    });
    
    setTimeout(() => {
      wx.switchTab({
        url: '/pages/order/order'
      });
    }, 1000);
  },

  // 获取状态文字
  getStatusText(status) {
    const statusMap = {
      'pending': '待支付',
      'paid': '待制作',
      'making': '制作中',
      'ready': '待取餐',
      'completed': '已完成',
      'cancelled': '已取消'
    };
    return statusMap[status] || status;
  }
});
