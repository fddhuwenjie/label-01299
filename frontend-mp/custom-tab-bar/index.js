Component({
  data: {
    selected: 0,
    color: "#999999",
    selectedColor: "#8B4513",
    list: [
      {
        pagePath: "/pages/home/home",
        icon: "https://img.icons8.com/material-outlined/48/999999/home--v2.png",
        selectedIcon: "https://img.icons8.com/material/48/8B4513/home--v2.png",
        text: "首页"
      },
      {
        pagePath: "/pages/order/order",
        icon: "https://img.icons8.com/material-outlined/48/999999/coffee-to-go.png",
        selectedIcon: "https://img.icons8.com/material/48/8B4513/coffee-to-go.png",
        text: "点单"
      },
      {
        pagePath: "/pages/orders/orders",
        icon: "https://img.icons8.com/material-outlined/48/999999/receipt-approved.png",
        selectedIcon: "https://img.icons8.com/material/48/8B4513/receipt-approved.png",
        text: "订单"
      },
      {
        pagePath: "/pages/mine/mine",
        icon: "https://img.icons8.com/material-outlined/48/999999/user.png",
        selectedIcon: "https://img.icons8.com/material/48/8B4513/user.png",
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
