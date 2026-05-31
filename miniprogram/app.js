App({
  onLaunch() {
    wx.cloud.init({ env: 'workzs-2g4yygi69cd62f28', traceUser: true });
    this.autoLogin();
    this.checkUpdate();
    this.watchNetwork();
    this.initSystemInfo();
    this.initPrivacyHandler();
  },

  globalData: {
    openid: '',
    userInfo: null,
    userRole: 'user',
    counselorId: '',
    counselorName: '',
    agentId: '',
    isLoginReady: false,
    currentCity: { id: 'huizhou', name: '惠州' },
    cities: [
      { id: 'huizhou', name: '惠州' },
      { id: 'shenzhen', name: '深圳' },
      { id: 'guangzhou', name: '广州' }
    ],
    roles: {
      USER: 'user',
      COUNSELOR: 'counselor',
      AGENT: 'agent'
    },
    envId: 'workzs-2g4yygi69cd62f28',
    systemInfo: null,
    isOnline: true,
    updateReady: false
  },

  // 新版自动登录：wx.login + 云函数 getOpenId
  async autoLogin() {
    try {
      const loginRes = await new Promise((resolve, reject) => {
        wx.login({
          success: resolve,
          fail: reject
        });
      });

      if (!loginRes.code) {
        console.warn('[autoLogin] wx.login 未返回 code');
        this.loadLocalUser();
        return;
      }

      const res = await wx.cloud.callFunction({
        name: 'getOpenId',
        data: { action: 'login' }
      });

      if (res.result && res.result.code === 0) {
        const { openid, userInfo, isNewUser } = res.result.data;
        this.globalData.openid = openid;
        this.globalData.isLoginReady = true;

        if (userInfo) {
          this.setUserInfo(userInfo);
          this.globalData.userRole = userInfo.role || 'user';
          wx.setStorageSync('userRole', userInfo.role || 'user');
        }

        console.log(`[autoLogin] ${isNewUser ? '新用户' : '已有用户'}, openid: ${openid}`);
      } else {
        console.warn('[autoLogin] 云函数返回异常:', res.result);
        this.loadLocalUser();
      }
    } catch (e) {
      console.error('[autoLogin] 登录失败:', e);
      this.loadLocalUser();
    }
  },

  // 降级：从本地缓存恢复（云函数不可用时，wx.cloud.init() 已提供基础认证）
  loadLocalUser() {
    const userInfo = wx.getStorageSync('userInfo');
    const userRole = wx.getStorageSync('userRole') || 'user';
    const currentCity = wx.getStorageSync('currentCity') || this.globalData.currentCity;
    if (userInfo) {
      this.globalData.userInfo = userInfo;
      this.globalData.userRole = userRole;
      this.globalData.currentCity = currentCity;
      this.globalData.openid = userInfo._openid || '';
    }
    // wx.cloud.init() 已提供基础认证，标记登录就绪
    this.globalData.isLoginReady = true;
  },

  checkUpdate() {
    if (!wx.getUpdateManager) return;
    const updateManager = wx.getUpdateManager();
    updateManager.onCheckForUpdate(res => {
      if (res.hasUpdate) {
        updateManager.onUpdateReady(() => {
          this.globalData.updateReady = true;
          wx.showModal({
            title: '更新提示',
            content: '新版本已就绪，是否立即重启应用？',
            success: res => res.confirm && updateManager.applyUpdate()
          });
        });
        updateManager.onUpdateFailed(() => {
          wx.showToast({ title: '新版本下载失败', icon: 'none' });
        });
      }
    });
  },

  watchNetwork() {
    const updateNetwork = (res) => {
      this.globalData.isOnline = res.isConnected;
      if (!res.isConnected) {
        wx.showToast({ title: '网络连接已断开', icon: 'none' });
      }
    };
    wx.getNetworkType({ success: updateNetwork });
    wx.onNetworkStatusChange(updateNetwork);
  },

  initSystemInfo() {
    try {
      const info = wx.getSystemInfoSync();
      this.globalData.systemInfo = info;
      this.globalData.statusBarHeight = info.statusBarHeight || 44;
      this.globalData.navBarHeight = (info.statusBarHeight || 44) + 44;
      this.globalData.safeAreaBottom = info.screenHeight - (info.safeArea ? info.safeArea.bottom : info.screenHeight);
    } catch (e) { /* ignore */ }
  },

  // 微信隐私授权处理（基础库 2.32.3+ 必须实现）
  initPrivacyHandler() {
    if (typeof wx.onNeedPrivacyAuthorization === 'function') {
      wx.onNeedPrivacyAuthorization(resolve => {
        // 弹出隐私协议弹窗（复用 mine 页面的隐私弹窗逻辑）
        const privacyAgreed = wx.getStorageSync('privacyAgreed');
        if (privacyAgreed) {
          resolve({ event: 'agree', buttonId: 'agree' });
        } else {
          wx.showModal({
            title: '隐私政策提示',
            content: '在使用我们的服务前，需要您同意《隐私政策》和《用户服务协议》，以确保我们合法合规地处理您的个人信息。',
            confirmText: '同意',
            cancelText: '不同意',
            success: (res) => {
              if (res.confirm) {
                wx.setStorageSync('privacyAgreed', true);
                resolve({ event: 'agree', buttonId: 'agree' });
              } else {
                resolve({ event: 'disagree', buttonId: 'disagree' });
              }
            }
          });
        }
      });
    }
  },

  setUserInfo(info) {
    this.globalData.userInfo = info;
    wx.setStorageSync('userInfo', info);
  },

  switchRole(role) {
    this.globalData.userRole = role;
    wx.setStorageSync('userRole', role);
  },

  switchCity(city) {
    this.globalData.currentCity = city;
    wx.setStorageSync('currentCity', city);
  },

  getUserStats() {
    return {
      appointmentCount: wx.getStorageSync('appointmentCount') || 0,
      courseCount: wx.getStorageSync('courseCount') || 0,
      favoriteCount: wx.getStorageSync('favoriteCount') || 0
    };
  }
});
