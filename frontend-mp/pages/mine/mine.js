const app = getApp();

Page({
  data: {
    userInfo: null,
    isLogin: false,
    stats: {
      total_orders: 0,
      completed_orders: 0,
      total_spent: 0
    },
    // 默认头像
    defaultAvatar: 'https://mmbiz.qpic.cn/mmbiz/icTdbqWNOwNRna42FI9FhqmIJYcPYTpjnaLN4HFsOSYBhkPVYoVGvjpFQBCNnaIFSBw6dHtUfvA9bibwAGYtGjpg/0',
    avatarUrl: ''
  },

  onLoad() {
    this.checkLogin();
  },

  onShow() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 3 });
    }
    
    if (app.globalData.token) {
      this.loadUserInfo();
      this.loadStats();
    }
  },

  async checkLogin() {
    const token = app.globalData.token;
    const userInfo = app.globalData.userInfo;
    
    if (token && userInfo) {
      this.setData({
        isLogin: true,
        userInfo: userInfo,
        avatarUrl: userInfo.avatar || this.data.defaultAvatar
      });
      this.loadStats();
    }
  },

  onAvatarError() {
    this.setData({ avatarUrl: this.data.defaultAvatar });
  },

  // 选择头像
  async onChooseAvatar(e) {
    const { avatarUrl } = e.detail;
    
    this.setData({ avatarUrl });
    
    try {
      await app.request({
        url: '/users/profile',
        method: 'PUT',
        data: { avatar: avatarUrl }
      });
      
      if (app.globalData.userInfo) {
        app.globalData.userInfo.avatar = avatarUrl;
        wx.setStorageSync('userInfo', app.globalData.userInfo);
      }
      
      wx.showToast({ title: '头像已更新', icon: 'success' });
    } catch (error) {
      console.error('更新头像失败:', error);
    }
  },

  // 昵称输入完成
  async onNicknameBlur(e) {
    const nickname = e.detail.value;
    if (!nickname || nickname === this.data.userInfo?.nickname) return;
    
    try {
      await app.request({
        url: '/users/profile',
        method: 'PUT',
        data: { nickname }
      });
      
      if (app.globalData.userInfo) {
        app.globalData.userInfo.nickname = nickname;
        wx.setStorageSync('userInfo', app.globalData.userInfo);
      }
      
      this.setData({ 'userInfo.nickname': nickname });
      wx.showToast({ title: '昵称已更新', icon: 'success' });
    } catch (error) {
      console.error('更新昵称失败:', error);
    }
  },

  onNicknameInput(e) {},

  async loadUserInfo() {
    try {
      const res = await app.request({ url: '/users/profile' });
      const userInfo = res.data;
      
      this.setData({
        userInfo: userInfo,
        isLogin: true,
        avatarUrl: userInfo.avatar || this.data.defaultAvatar
      });
      app.globalData.userInfo = userInfo;
      wx.setStorageSync('userInfo', userInfo);
    } catch (error) {
      console.error('获取用户信息失败:', error);
    }
  },

  async loadStats() {
    try {
      const res = await app.request({ url: '/users/stats' });
      this.setData({ stats: res.data });
    } catch (error) {
      console.error('获取统计数据失败:', error);
    }
  },

  async handleLogin() {
    const isMockMode = app.useMock();
    
    if (isMockMode) {
      wx.showModal({
        title: '开发模式',
        content: '当前为模拟登录模式。\n\n真实微信登录请设置：\nuseMockMode: false',
        confirmText: '继续登录',
        cancelText: '取消',
        success: async (res) => {
          if (res.confirm) await this.doLogin();
        }
      });
    } else {
      await this.doLogin();
    }
  },

  async doLogin() {
    wx.showLoading({ title: '登录中...' });
    
    try {
      const data = await app.login();
      this.setData({
        isLogin: true,
        userInfo: data.userInfo,
        avatarUrl: data.userInfo.avatar || this.data.defaultAvatar
      });
      this.loadStats();
      wx.hideLoading();
      wx.showToast({ title: '登录成功', icon: 'success' });
    } catch (error) {
      wx.hideLoading();
      wx.showToast({ title: '登录失败', icon: 'none' });
    }
  },

  goToOrders(e) {
    wx.switchTab({ url: '/pages/orders/orders' });
  },

  handleMenuClick(e) {
    const { action } = e.currentTarget.dataset;
    if (action === 'orders') {
      wx.switchTab({ url: '/pages/orders/orders' });
    }
  },

  handleLogout() {
    wx.showModal({
      title: '提示',
      content: '确定要退出登录吗？',
      success: (res) => {
        if (res.confirm) {
          app.globalData.token = null;
          app.globalData.userInfo = null;
          wx.removeStorageSync('token');
          wx.removeStorageSync('userInfo');
          app.clearCart();
          
          this.setData({
            isLogin: false,
            userInfo: null,
            avatarUrl: this.data.defaultAvatar,
            stats: { total_orders: 0, completed_orders: 0, total_spent: 0 }
          });
          
          wx.showToast({ title: '已退出登录', icon: 'success' });
        }
      }
    });
  }
});
