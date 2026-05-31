const api = require('../../../utils/cloudbase');
const util = require('../../../utils/util');
const { ROLES, ROLE_LABELS } = require('../../../utils/constants');
const appConfig = require('../../../config/index');

Page({
  data: {
    icpNumber: appConfig.ICP_NUMBER,
    userInfo: {},
    userRole: 'user',
    roleLabel: '用户端',
    showRoleSwitcher: false,
    loading: true,
    refreshing: false,
    // 登录状态
    isLoggedIn: false,
    isLoginReady: false,
    // 编辑态
    showProfileEdit: false,
    editNickName: '',
    tempAvatarUrl: '',
    stats: { appointment: 0, course: 0, favorite: 0 },
    // 隐私弹窗
    showPrivacyPopup: false,
    roles: [
      { key: 'user', label: '用户端', icon: '👤', desc: '预约咨询、参加课程' },
      { key: 'counselor', label: '咨询师端', icon: '👨‍⚕️', desc: '接单管理、收益查看' },
      { key: 'agent', label: '代理端', icon: '💼', desc: '数据看板、团队管理' }
    ],
    userMenus: [
      { icon: '📋', title: '我的预约', url: '/packageUser/pages/orders/orders' },
      { icon: '🎬', title: '我的课程', url: '/packageUser/pages/orders/orders?tab=1' },
      { icon: '💬', title: '消息中心', url: '/packageUser/pages/messages/messages', unreadCount: 0 },
      { icon: '❤️', title: '我的收藏', url: '/packageUser/pages/favorites/favorites' },
      { icon: '🎙️', title: '录音授权记录', url: '/packageUser/pages/recording/recording' }
    ],
    counselorMenus: [
      { icon: '📊', title: '工作台', url: '/packageCounselorPortal/pages/dashboard/dashboard' },
      { icon: '📋', title: '预约管理', url: '/packageCounselorPortal/pages/orderManage/orderManage' },
      { icon: '💰', title: '收益管理', url: '/packageCounselorPortal/pages/earnings/earnings' },
      { icon: '🏦', title: '结算提现', url: '/packageCounselorPortal/pages/settlement/settlement' },
      { icon: '📅', title: '排班设置', url: '/packageCounselorPortal/pages/schedule/schedule' },
      { icon: '✅', title: '审核管理', url: '/packageCounselorPortal/pages/review/review' }
    ],
    agentMenus: [
      { icon: '📈', title: '数据看板', url: '/packageAgent/pages/dashboard/dashboard' },
      { icon: '💰', title: '收益管理', url: '/packageAgent/pages/earnings/earnings' },
      { icon: '👥', title: '团队管理', url: '/packageAgent/pages/team/team' },
      { icon: '🏦', title: '佣金结算', url: '/packageAgent/pages/settlement/settlement' },
      { icon: '⚙️', title: '代理设置', url: '/packageAgent/pages/settings/settings' }
    ],
    bottomMenus: [
      { icon: '👤', title: '个人资料', url: '/packageUser/pages/profile/profile' },
      { icon: '⚙️', title: '设置', url: '/packageUser/pages/settings/settings' },
      { icon: '❓', title: '帮助与反馈', url: '/packageUser/pages/feedback/feedback' }
    ]
  },

  onLoad() {
    this.syncFromApp();
    this.loadStats();
    this.checkLoginReady();
    this.checkPrivacyAgreed();
  },

  onShow() {
    const app = getApp();
    const userRole = app.globalData.userRole || 'user';
    const changed = userRole !== this.data.userRole;
    this.setData({
      userRole,
      roleLabel: ROLE_LABELS[userRole] || '用户端'
    });
    this.syncFromApp();
    if (changed) this.loadStats();
    this.loadUnreadCount();
    this.checkPrivacyAgreed();
  },

  // 检查是否已同意隐私协议
  checkPrivacyAgreed() {
    const privacyAgreed = wx.getStorageSync('privacyAgreed');
    if (!privacyAgreed) {
      this.setData({ showPrivacyPopup: true });
    }
  },

  // 隐私协议 - 同意
  onPrivacyAgree() {
    wx.setStorageSync('privacyAgreed', true);
    this.setData({ showPrivacyPopup: false });
  },

  // 隐私协议 - 不同意（退出小程序）
  onPrivacyDisagree() {
    this.setData({ showPrivacyPopup: false });
    // 小程序不支持主动退出，提示用户
    wx.showModal({
      title: '提示',
      content: '您需要同意隐私协议才能继续使用。',
      showCancel: false,
      confirmText: '我知道了',
      success: () => {
        this.setData({ showPrivacyPopup: true });
      }
    });
  },

  onPullDownRefresh() {
    this.setData({ refreshing: true });
    this.loadStats().finally(() => {
      this.setData({ refreshing: false });
      wx.stopPullDownRefresh();
    });
  },

  // 从app.globalData同步用户信息
  syncFromApp() {
    const app = getApp();
    const userInfo = app.globalData.userInfo || {};
    const isLoginReady = app.globalData.isLoginReady || false;
    const isLoggedIn = !!app.globalData.openid;

    this.setData({
      userInfo,
      isLoginReady,
      isLoggedIn,
      userRole: app.globalData.userRole || 'user'
    });
  },

  // 等登录就绪后再加载数据
  checkLoginReady() {
    const app = getApp();
    if (app.globalData.isLoginReady) {
      this.loadStats();
      return;
    }
    // 轮询等待登录完成（最多等5秒）
    let retries = 0;
    const timer = setInterval(() => {
      retries++;
      if (app.globalData.isLoginReady || retries > 50) {
        clearInterval(timer);
        this.syncFromApp();
        this.loadStats();
      }
    }, 100);
  },

  // ========== 新版登录：头像昵称填写 ==========

  // 点击头像区域 → 弹出资料编辑
  onProfileTap() {
    const { userInfo } = this.data;
    this.setData({
      showProfileEdit: true,
      editNickName: userInfo.nickName || '',
      tempAvatarUrl: userInfo.avatarUrl || ''
    });
  },

  onProfileEditClose() {
    this.setData({ showProfileEdit: false });
  },

  // 选择头像（button open-type="chooseAvatar"）
  onChooseAvatar(e) {
    const { avatarUrl } = e.detail;
    this.setData({ tempAvatarUrl: avatarUrl });
  },

  // 昵称输入
  onNicknameInput(e) {
    this.setData({ editNickName: e.detail.value });
  },

  // 保存资料（头像 + 昵称）
  async onSaveProfile() {
    const { tempAvatarUrl, editNickName } = this.data;
    const app = getApp();

    if (!editNickName.trim()) {
      wx.showToast({ title: '请输入昵称', icon: 'none' });
      return;
    }

    util.showLoading('保存中...');

    try {
      let avatarUrl = tempAvatarUrl;

      // 如果头像是临时文件，上传到云存储
      if (tempAvatarUrl && tempAvatarUrl.startsWith('http://tmp')) {
        const uploadRes = await api.uploadFile(tempAvatarUrl, `avatars/${Date.now()}.jpg`);
        if (uploadRes.code === 0) {
          avatarUrl = uploadRes.data;
        }
      }

      // 调用云函数更新资料
      const updateRes = await api.callFunction('getOpenId', {
        action: 'updateProfile',
        nickName: editNickName.trim(),
        avatarUrl: avatarUrl
      });

      if (updateRes.code === 0) {
        const newUserInfo = {
          ...(app.globalData.userInfo || {}),
          nickName: editNickName.trim(),
          avatarUrl: avatarUrl,
          _openid: app.globalData.openid
        };

        if (updateRes.data) {
          Object.assign(newUserInfo, updateRes.data);
        }

        app.setUserInfo(newUserInfo);
        this.setData({
          userInfo: newUserInfo,
          isLoggedIn: true,
          showProfileEdit: false
        });

        util.hideLoading();
        wx.showToast({ title: '保存成功', icon: 'success' });
        this.loadStats();
      } else {
        util.hideLoading();
        wx.showToast({ title: updateRes.msg || '保存失败', icon: 'none' });
      }
    } catch (e) {
      util.hideLoading();
      console.error('保存资料失败:', e);
      wx.showToast({ title: '保存失败', icon: 'none' });
    }
  },

  // ========== 手机号授权 ==========
  async onGetPhoneNumber(e) {
    const app = getApp();
    const phoneCode = e.detail.code || e.detail.errMsg;

    // 用户拒绝授权
    if (!e.detail.code) {
      if (e.detail.errMsg && e.detail.errMsg.includes('deny')) {
        wx.showToast({ title: '您拒绝了手机号授权', icon: 'none' });
      }
      return;
    }

    util.showLoading('绑定中...');
    try {
      let res;

      // 新版code模式
      if (e.detail.code) {
        res = await api.callFunction('getOpenId', {
          action: 'bindPhone',
          phoneCode: e.detail.code
        });
      }
      // 旧版iv/encryptedData模式（兼容低版本）
      else if (e.detail.iv && e.detail.encryptedData) {
        const phoneRes = await api.callFunction('getOpenId', {
          action: 'getPhone',
          iv: e.detail.iv,
          encryptedData: e.detail.encryptedData
        });
        if (phoneRes.code === 0 && phoneRes.data && phoneRes.data.phoneNumber) {
          res = await api.callFunction('getOpenId', {
            action: 'bindPhone',
            phoneNumber: phoneRes.data.phoneNumber
          });
        }
      }

      util.hideLoading();

      if (res && res.code === 0) {
        const newUserInfo = {
          ...(app.globalData.userInfo || {}),
          phone: res.data ? res.data.phone : ''
        };
        app.setUserInfo(newUserInfo);
        this.setData({ userInfo: newUserInfo });
        wx.showToast({ title: '手机号绑定成功', icon: 'success' });
      } else {
        wx.showToast({ title: (res && res.msg) || '绑定失败', icon: 'none' });
      }
    } catch (e) {
      util.hideLoading();
      console.error('绑定手机号失败:', e);
      wx.showToast({ title: '绑定失败，请重试', icon: 'none' });
    }
  },

  // 加载未读消息数量
  async loadUnreadCount() {
    const app = getApp();
    const openid = app.globalData.openid || '';
    if (!openid) return;

    try {
      const res = await api.query('messages',
        { _openid: openid, read: false },
        { limit: 1 }
      );
      // 用 count 获取准确数量
      const countRes = await api.count('messages', { _openid: openid, read: false });
      const unreadCount = countRes.data || 0;

      const userMenus = this.data.userMenus.map(item => {
        if (item.title === '消息中心') {
          return { ...item, unreadCount };
        }
        return item;
      });
      this.setData({ userMenus });
    } catch (e) {
      // 静默失败，不影响主流程
    }
  },

  // ========== 数据统计 ==========
  async loadStats() {
    const { userRole } = this.data;
    const app = getApp();
    const openid = app.globalData.openid || '';
    try {
      this.setData({ loading: true });
      if (userRole === 'user') {
        const userWhere = openid ? { _openid: openid } : {};
        const [appointmentCount, courseCount] = await Promise.all([
          api.count('orders', userWhere),
          api.count('courses', userWhere)
        ]);
        this.setData({
          stats: {
            appointment: appointmentCount.data || 0,
            course: courseCount.data || 0,
            favorite: wx.getStorageSync('favoriteCount') || 0
          },
          loading: false
        });
      } else if (userRole === 'counselor') {
        const counselorId = app.globalData.counselorId || '';
        const baseWhere = counselorId ? { counselorId } : {};
        const [orderCount, paidOrders] = await Promise.all([
          api.count('orders', { ...baseWhere, status: api._.in(['paid', 'confirmed']) }),
          api.query('orders', { ...baseWhere, status: 'paid' }, { limit: 100 })
        ]);
        const revenue = (paidOrders.data || []).reduce((s, o) => s + (o.price || 0), 0);
        this.setData({
          stats: { appointment: orderCount.data || 0, course: revenue, favorite: 0 },
          loading: false
        });
      } else if (userRole === 'agent') {
        const agentId = app.globalData.agentId || '';
        const baseWhere = agentId ? { agentId } : {};
        const [agentTeamCount, agentOrders] = await Promise.all([
          api.count('agents', baseWhere),
          api.query('orders', { ...baseWhere, status: 'paid' }, { limit: 200 })
        ]);
        const revenue = (agentOrders.data || []).reduce((s, o) => s + (o.price || 0), 0);
        this.setData({
          stats: { appointment: agentTeamCount.data || 0, course: revenue, favorite: 0 },
          loading: false
        });
      } else {
        this.setData({ stats: { appointment: 0, course: 0, favorite: 0 }, loading: false });
      }
    } catch (e) {
      console.error('个人中心统计加载失败:', e);
      this.setData({ loading: false });
    }
  },

  // ========== 角色切换 ==========
  onRoleSwitcherToggle() {
    this.setData({ showRoleSwitcher: !this.data.showRoleSwitcher });
  },

  onRoleSelect(e) {
    const role = e.currentTarget.dataset.role;
    if (role === this.data.userRole) {
      this.setData({ showRoleSwitcher: false });
      return;
    }
    const app = getApp();
    app.switchRole(role);
    this.setData({
      userRole: role,
      roleLabel: ROLE_LABELS[role],
      showRoleSwitcher: false
    });
    this.loadStats();
    wx.showToast({ title: `已切换到${ROLE_LABELS[role]}`, icon: 'success' });
  },

  // 角色横幅点击 → 进入对应工作台首页
  onRoleBannerTap(e) {
    const role = e.currentTarget.dataset.role;
    const urls = {
      counselor: '/packageCounselorPortal/pages/dashboard/dashboard',
      agent: '/packageAgent/pages/dashboard/dashboard'
    };
    const url = urls[role];
    if (url) {
      wx.navigateTo({ url });
    }
  },

  // 统计数字点击 → 跳转对应列表
  onStatTap(e) {
    const { type } = e.currentTarget.dataset;
    const role = this.data.userRole;
    const urlMap = {
      user: {
        appointment: '/packageUser/pages/orders/orders',
        course: '/packageUser/pages/orders/orders?tab=1',
        favorite: ''
      },
      counselor: {
        appointment: '/packageCounselorPortal/pages/orderManage/orderManage',
        course: '/packageCounselorPortal/pages/earnings/earnings',
        favorite: ''
      },
      agent: {
        appointment: '/packageAgent/pages/team/team',
        course: '/packageAgent/pages/earnings/earnings',
        favorite: ''
      }
    };
    const url = (urlMap[role] || {})[type];
    if (url) {
      wx.navigateTo({ url });
    }
  },

  onMenuTap(e) {
    const { url } = e.currentTarget.dataset;
    if (!url) {
      wx.showToast({ title: '功能开发中', icon: 'none' });
      return;
    }
    wx.navigateTo({ url });
  },

  onLogout() {
    wx.showModal({
      title: '提示',
      content: '确定要退出登录吗？',
      success: async (res) => {
        if (res.confirm) {
          util.showLoading('退出中...');
          try {
            // 清除服务端 session
            await api.callFunction('getOpenId', { action: 'logout' });
          } catch (e) {
            console.warn('服务端登出异常:', e);
          }
          // 清除本地状态
          const app = getApp();
          app.globalData.userInfo = null;
          app.globalData.openid = '';
          app.globalData.isLoginReady = false;
          app.globalData.userRole = 'user';
          wx.removeStorageSync('userInfo');
          wx.removeStorageSync('userRole');
          this.setData({
            userInfo: {},
            isLoggedIn: false,
            userRole: 'user',
            roleLabel: '用户端',
            stats: { appointment: 0, course: 0, favorite: 0 }
          });
          util.hideLoading();
          wx.showToast({ title: '已退出登录', icon: 'success' });
        }
      }
    });
  },

  onShareAppMessage() {
    return {
      title: '心灵驿站 - 专业心理咨询平台',
      path: '/pages/tabBar/home/home'
    };
  }
});
