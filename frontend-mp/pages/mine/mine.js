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
    menuList: [
      { icon: '📋', title: '全部订单', action: 'orders' }
    ],
    // 默认头像
    defaultAvatar: 'https://ui-avatars.com/api/?name=Coffee&background=8B4513&color=fff&size=140',
    avatarUrl: 'https://ui-avatars.com/api/?name=Coffee&background=8B4513&color=fff&size=140',
    // 临时昵称（用于输入）
    tempNickname: ''
  },

  onLoad() {
    this.checkLogin();
  },

  onShow() {
    // 更新tabbar选中状态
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
        avatarUrl: this.getValidAvatarUrl(userInfo.avatar)
      });
      this.loadStats();
    }
  },

  // 获取有效的头像URL
  getValidAvatarUrl(avatar) {
    // 如果头像是本地路径或无效，返回默认头像
    if (!avatar || avatar.startsWith('/images/') || avatar.startsWith('/')) {
      return this.data.defaultAvatar;
    }
    return avatar;
  },

  // 头像加载失败时使用默认头像
  onAvatarError() {
    this.setData({ avatarUrl: this.data.defaultAvatar });
  },

  // 选择头像回调（微信新API）
  async onChooseAvatar(e) {
    const { avatarUrl } = e.detail;
    
    // 更新本地显示
    this.setData({ avatarUrl });
    
    // 更新到服务器
    try {
      await app.request({
        url: '/users/profile',
        method: 'PUT',
        data: { avatar: avatarUrl }
      });
      
      // 更新全局用户信息
      if (app.globalData.userInfo) {
        app.globalData.userInfo.avatar = avatarUrl;
        wx.setStorageSync('userInfo', app.globalData.userInfo);
      }
      
      wx.showToast({ title: '头像已更新', icon: 'success' });
    } catch (error) {
      console.error('更新头像失败:', error);
    }
  },

  // 昵称输入
  onNicknameInput(e) {
    this.setData({ tempNickname: e.detail.value });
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
      
      // 更新全局用户信息
      if (app.globalData.userInfo) {
        app.globalData.userInfo.nickname = nickname;
        wx.setStorageSync('userInfo', app.globalData.userInfo);
      }
      
      this.setData({
        'userInfo.nickname': nickname
      });
      
      wx.showToast({ title: '昵称已更新', icon: 'success' });
    } catch (error) {
      console.error('更新昵称失败:', error);
    }
  },

  async loadUserInfo() {
    try {
      const res = await app.request({ url: '/users/profile' });
      this.setData({
        userInfo: res.data,
        isLogin: true,
        avatarUrl: this.getValidAvatarUrl(res.data.avatar)
      });
      app.globalData.userInfo = res.data;
      wx.setStorageSync('userInfo', res.data);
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

  // 登录
  async handleLogin() {
    // 判断是否是模拟登录模式
    const isMockMode = app.useMock();
    
    if (isMockMode) {
      // 模拟登录模式，先提示用户
      wx.showModal({
        title: '开发模式',
        content: '当前为模拟登录模式，用于开发调试。\n\n如需使用真实微信登录，请在 app.js 中设置：\nuseMockMode: false',
        confirmText: '继续登录',
        cancelText: '取消',
        success: async (res) => {
          if (res.confirm) {
            await this.doLogin();
          }
        }
      });
    } else {
      // 真实微信登录
      await this.doLogin();
    }
  },

  // 执行登录
  async doLogin() {
    wx.showLoading({ title: '登录中...' });
    
    try {
      const data = await app.login();
      this.setData({
        isLogin: true,
        userInfo: data.userInfo,
        avatarUrl: this.getValidAvatarUrl(data.userInfo.avatar)
      });
      this.loadStats();
      wx.hideLoading();
      wx.showToast({
        title: '登录成功',
        icon: 'success'
      });
    } catch (error) {
      wx.hideLoading();
      wx.showToast({
        title: '登录失败',
        icon: 'none'
      });
    }
  },

  // 跳转到订单列表
  goToOrders(e) {
    const { status } = e.currentTarget.dataset;
    wx.switchTab({
      url: '/pages/orders/orders'
    });
  },

  // 菜单点击
  handleMenuClick(e) {
    const { action } = e.currentTarget.dataset;
    if (action === 'orders') {
      wx.switchTab({ url: '/pages/orders/orders' });
    }
  },

  // 退出登录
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
          
          // 清空购物车
          app.clearCart();
          
          this.setData({
            isLogin: false,
            userInfo: null,
            avatarUrl: this.data.defaultAvatar,
            stats: {
              total_orders: 0,
              completed_orders: 0,
              total_spent: 0
            }
          });
          
          wx.showToast({
            title: '已退出登录',
            icon: 'success'
          });
        }
      }
    });
  }
});
