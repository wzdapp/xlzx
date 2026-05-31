Page({
  data: {
    loadingText: '正在加载...'
  },
  onLoad() {
    // 显示启动画面后跳转到首页
    setTimeout(() => {
      wx.switchTab({ url: '/pages/tabBar/home/home' });
    }, 1500);
  }
});
