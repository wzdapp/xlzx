const api = require('../../../utils/cloudbase');
const util = require('../../../utils/util');
const appConfig = require('../../../config/index');

Page({
  data: {
    settings: { notify: true, sound: true, privacy: false },
    cacheSize: '0 KB'
  },

  onLoad() {
    const saved = wx.getStorageSync('appSettings');
    if (saved) this.setData({ settings: { ...this.data.settings, ...saved } });
    this.calcCacheSize();
  },

  calcCacheSize() {
    try {
      const res = wx.getStorageInfoSync();
      let size = res.currentSize;
      if (size < 1024) {
        this.setData({ cacheSize: size + ' KB' });
      } else {
        this.setData({ cacheSize: (size / 1024).toFixed(1) + ' MB' });
      }
    } catch (_) {
      this.setData({ cacheSize: '未知' });
    }
  },

  onToggle(e) {
    const key = e.currentTarget.dataset.key;
    const newSettings = { ...this.data.settings, [key]: !this.data.settings[key] };
    this.setData({ settings: newSettings });
    wx.setStorageSync('appSettings', newSettings);
  },

  // 清理缓存
  onClearCache() {
    wx.showModal({
      title: '清理缓存',
      content: `当前缓存大小约 ${this.data.cacheSize}，确定要清理吗？（会保留登录信息）`,
      success: (res) => {
        if (res.confirm) {
          const userInfo = wx.getStorageSync('userInfo');
          const userRole = wx.getStorageSync('userRole');
          const privacyAgreed = wx.getStorageSync('privacyAgreed');
          wx.clearStorageSync();
          if (userInfo) wx.setStorageSync('userInfo', userInfo);
          if (userRole) wx.setStorageSync('userRole', userRole);
          if (privacyAgreed) wx.setStorageSync('privacyAgreed', privacyAgreed);
          this.setData({ settings: { notify: true, sound: true, privacy: false }, cacheSize: '0 KB' });
          wx.showToast({ title: '清理成功', icon: 'success' });
        }
      }
    });
  },

  // 修改密码 - 通过手机号验证修改
  onChangePassword() {
    const app = getApp();
    const userInfo = app.globalData.userInfo || {};
    if (!userInfo.phone) {
      wx.showModal({
        title: '绑定手机号',
        content: '修改密码需要先绑定手机号，是否前往绑定？',
        success: (res) => {
          if (res.confirm) {
            wx.navigateTo({ url: '/packageUser/pages/profile/profile' });
          }
        }
      });
      return;
    }
    // 发送手机验证码
    wx.showModal({
      title: '修改密码',
      content: `验证码将发送至 ${userInfo.phone}，确认发送？`,
      success: (res) => {
        if (res.confirm) {
          util.showLoading('发送中...');
          api.callFunction('getOpenId', {
            action: 'sendSmsCode',
            phone: userInfo.phone
          }).then(() => {
            util.hideLoading();
            wx.showToast({ title: '验证码已发送', icon: 'success' });
          }).catch(() => {
            util.hideLoading();
            wx.showToast({ title: '发送失败，请重试', icon: 'none' });
          });
        }
      }
    });
  },

  // 账户安全
  onAccountSecurity() {
    const app = getApp();
    const userInfo = app.globalData.userInfo || {};
    const items = [];
    if (userInfo.phone) items.push('手机号已绑定');
    else items.push('手机号未绑定');
    items.push('登录设备：微信小程序');
    items.push('数据加密传输');

    wx.showModal({
      title: '账户安全',
      content: items.join('\n'),
      showCancel: false,
      confirmText: '知道了'
    });
  },

  // 隐私设置
  onPrivacy() {
    wx.openSetting();
  },

  // 意见反馈
  onFeedback() {
    wx.navigateTo({ url: '/packageUser/pages/feedback/feedback' });
  },

  onAbout() {
    wx.showModal({
      title: '心灵驿站',
      content: '版本 v1.0.0\n\n专业心理咨询服务平台\n让每一个心灵都被温柔以待\n\n客服电话：' + appConfig.SERVICE_PHONE + '\n联系邮箱：support@xinlizixun.cn',
      showCancel: false,
      confirmText: '我知道了'
    });
  }
});
