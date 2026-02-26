const app = getApp();

Page({
  data: {
    userInfo: null,
    isLogin: false,
    hasAvatar: false,
    hasNickname: false,
    stats: {
      total_orders: 0,
      completed_orders: 0,
      total_spent: 0
    },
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
        avatarUrl: userInfo.avatar || this.data.defaultAvatar,
        hasAvatar: this.isValidAvatar(userInfo.avatar),
        hasNickname: this.isValidNickname(userInfo.nickname)
      });
      this.loadStats();
    }
  },

  isValidAvatar(avatar) {
    if (!avatar) return false;
    if (avatar.includes('mmbiz.qpic.cn/mmbiz/icTdbqWNOwNRna42')) return false;
    return true;
  },

  isValidNickname(nickname) {
    if (!nickname) return false;
    if (nickname === '咖啡爱好者' || nickname === '微信用户') return false;
    return true;
  },

  // 点击获取用户头像和昵称
  onGetUserProfile() {
    wx.getUserProfile({
      desc: '用于完善会员资料',
      success: async (res) => {
        const { nickName, avatarUrl } = res.userInfo;
        
        this.setData({
          avatarUrl: avatarUrl,
          'userInfo.nickname': nickName,
          hasAvatar: true,
          hasNickname: true
        });
        
        // 保存到服务器
        try {
          await app.request({
            url: '/users/profile',
            method: 'PUT',
            data: { 
              nickname: nickName,
              avatar: avatarUrl 
            }
          });
          
          if (app.globalData.userInfo) {
            app.globalData.userInfo.nickname = nickName;
            app.globalData.userInfo.avatar = avatarUrl;
            wx.setStorageSync('userInfo', app.globalData.userInfo);
          }
          
          wx.showToast({ title: '获取成功', icon: 'success' });
        } catch (error) {
          console.error('保存用户信息失败:', error);
        }
      },
      fail: (err) => {
        console.log('用户拒绝授权', err);
        wx.showToast({ title: '已取消', icon: 'none' });
      }
    });
  },

  async loadUserInfo() {
    try {
      const res = await app.request({ url: '/users/profile' });
      const userInfo = res.data;
      
      this.setData({
        userInfo: userInfo,
        isLogin: true,
        avatarUrl: userInfo.avatar || this.data.defaultAvatar,
        hasAvatar: this.isValidAvatar(userInfo.avatar),
        hasNickname: this.isValidNickname(userInfo.nickname)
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
        avatarUrl: data.userInfo.avatar || this.data.defaultAvatar,
        hasAvatar: this.isValidAvatar(data.userInfo.avatar),
        hasNickname: this.isValidNickname(data.userInfo.nickname)
      });
      this.loadStats();
      wx.hideLoading();
      wx.showToast({ title: '登录成功', icon: 'success' });
    } catch (error) {
      wx.hideLoading();
      wx.showToast({ title: '登录失败', icon: 'none' });
    }
  },

  goToOrders() {
    wx.switchTab({ url: '/pages/orders/orders' });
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
            avatarUrl: '',
            hasAvatar: false,
            hasNickname: false,
            stats: { total_orders: 0, completed_orders: 0, total_spent: 0 }
          });
          
          wx.showToast({ title: '已退出登录', icon: 'success' });
        }
      }
    });
  }
});
