const api = require('../../../utils/cloudbase');
const util = require('../../../utils/util');

Page({
  data: {
    userInfo: {},
    editNickName: '',
    tempAvatarUrl: '',
    saving: false
  },

  onLoad() {
    const app = getApp();
    const userInfo = app.globalData.userInfo || {};
    this.setData({
      userInfo,
      editNickName: userInfo.nickName || '',
      tempAvatarUrl: userInfo.avatarUrl || ''
    });
  },

  // 选择头像
  onChooseAvatar(e) {
    const { avatarUrl } = e.detail;
    this.setData({ tempAvatarUrl: avatarUrl });
  },

  // 昵称输入
  onNicknameInput(e) {
    this.setData({ editNickName: e.detail.value });
  },

  // 获取手机号
  async onGetPhoneNumber(e) {
    if (!e.detail.code) {
      if (e.detail.errMsg && e.detail.errMsg.includes('deny')) {
        wx.showToast({ title: '您拒绝了手机号授权', icon: 'none' });
      }
      return;
    }

    util.showLoading('绑定中...');
    try {
      const res = await api.callFunction('getOpenId', {
        action: 'bindPhone',
        phoneCode: e.detail.code
      });

      util.hideLoading();

      if (res.code === 0) {
        const newUserInfo = {
          ...this.data.userInfo,
          phone: res.data ? res.data.phone : ''
        };
        this.setData({ userInfo: newUserInfo });
        wx.showToast({ title: '手机号绑定成功', icon: 'success' });
      } else {
        wx.showToast({ title: res.msg || '绑定失败', icon: 'none' });
      }
    } catch (e) {
      util.hideLoading();
      console.error('绑定手机号失败:', e);
      wx.showToast({ title: '绑定失败，请重试', icon: 'none' });
    }
  },

  async onSave() {
    if (this.data.saving) return;

    const { editNickName, tempAvatarUrl } = this.data;
    if (!editNickName.trim()) {
      wx.showToast({ title: '请输入昵称', icon: 'none' });
      return;
    }

    this.setData({ saving: true });
    util.showLoading('保存中...');

    try {
      let avatarUrl = tempAvatarUrl;

      // 上传头像到云存储
      if (tempAvatarUrl && (tempAvatarUrl.startsWith('http://tmp') || tempAvatarUrl.startsWith('wxfile://'))) {
        const uploadRes = await api.uploadFile(tempAvatarUrl, `avatars/${Date.now()}.jpg`);
        if (uploadRes.code === 0) {
          avatarUrl = uploadRes.data;
        }
      }

      // 调用云函数更新
      const updateRes = await api.callFunction('getOpenId', {
        action: 'updateProfile',
        nickName: editNickName.trim(),
        avatarUrl: avatarUrl
      });

      util.hideLoading();
      this.setData({ saving: false });

      if (updateRes.code === 0) {
        const app = getApp();
        const newUserInfo = {
          ...(app.globalData.userInfo || {}),
          nickName: editNickName.trim(),
          avatarUrl: avatarUrl
        };
        if (updateRes.data) Object.assign(newUserInfo, updateRes.data);

        app.setUserInfo(newUserInfo);
        wx.showToast({ title: '保存成功', icon: 'success' });
        setTimeout(() => wx.navigateBack(), 1500);
      } else {
        wx.showToast({ title: updateRes.msg || '保存失败', icon: 'none' });
      }
    } catch (e) {
      util.hideLoading();
      this.setData({ saving: false });
      console.error('保存资料失败:', e);
      wx.showToast({ title: '保存失败', icon: 'none' });
    }
  }
});
