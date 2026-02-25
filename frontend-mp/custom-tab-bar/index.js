Component({
  data: {
    selected: 0,
    color: "#999999",
    selectedColor: "#8B4513",
    list: [
      {
        pagePath: "/pages/home/home",
        icon: "🏠",
        text: "首页"
      },
      {
        pagePath: "/pages/order/order",
        icon: "☕",
        text: "点单"
      },
      {
        pagePath: "/pages/orders/orders",
        icon: "📋",
        text: "订单"
      },
      {
        pagePath: "/pages/mine/mine",
        icon: "👤",
        text: "我的"
      }
    ]
  },
  methods: {
    switchTab(e) {
      const data = e.currentTarget.dataset;
      const url = data.path;
      wx.switchTab({ url });
    }
  }
});
