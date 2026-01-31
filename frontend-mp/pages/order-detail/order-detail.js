const app = getApp();

Page({
  data: {
    order: null,
    loading: true
  },

  onLoad(options) {
    const { id } = options;
    if (id) {
      this.loadOrder(id);
    }
  },

  async loadOrder(id) {
    this.setData({ loading: true });
    
    try {
      const res = await app.request({ url: `/orders/${id}` });
      this.setData({
        order: res.data,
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

  // 取消订单
  cancelOrder() {
    const { order } = this.data;
    
    wx.showModal({
      title: '提示',
      content: '确定要取消该订单吗？',
      success: async (res) => {
        if (res.confirm) {
          try {
            await app.request({
              url: `/orders/${order.id}/cancel`,
              method: 'PUT'
            });
            
            wx.showToast({
              title: '取消成功',
              icon: 'success'
            });
            
            this.loadOrder(order.id);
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
  reorder() {
    const { order } = this.data;
    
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

  // 复制订单号
  copyOrderNo() {
    wx.setClipboardData({
      data: this.data.order.order_no,
      success: () => {
        wx.showToast({
          title: '已复制',
          icon: 'success'
        });
      }
    });
  }
});
