// 隐私协议弹窗组件
Component({
  properties: {
    show: {
      type: Boolean,
      value: false
    }
  },

  data: {
    agreed: false
  },

  methods: {
    onCheckboxChange() {
      this.setData({ agreed: !this.data.agreed });
    },

    onAgree() {
      if (!this.data.agreed) {
        wx.showToast({ title: '请先阅读并同意隐私协议', icon: 'none' });
        return;
      }
      this.triggerEvent('agree');
    },

    onDisagree() {
      wx.showModal({
        title: '提示',
        content: '不同意隐私协议将无法使用本小程序。确定要退出吗？',
        confirmText: '退出',
        cancelText: '再想想',
        success: (res) => {
          if (res.confirm) {
            this.triggerEvent('disagree');
          }
        }
      });
    },

    onViewPrivacy() {
      wx.navigateTo({ url: '/packageUser/pages/privacy/privacy' });
    },

    onViewUserAgreement() {
      wx.navigateTo({ url: '/packageUser/pages/privacy/privacy?type=agreement' });
    }
  }
});
