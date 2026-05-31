const api = require('../../../utils/cloudbase');
const util = require('../../../utils/util');

Page({
  data: {
    targetId: '',       // 咨询师ID
    targetName: '咨询师',
    targetAvatar: '',
    messages: [],
    inputText: '',
    loading: true,
    sending: false,
    scrollToView: '',
    showActions: false,
    // 订单关联
    orderId: ''
  },

  async onLoad(options) {
    if (options.id) this.setData({ targetId: options.id });
    if (options.name) this.setData({ targetName: options.name });
    if (options.avatar) this.setData({ targetAvatar: options.avatar });
    if (options.orderId) this.setData({ orderId: options.orderId });
    await this.loadMessages();
    this.startWatcher();
  },

  onShow() {
    // 页面显示时重启监听（处理后台切回场景）
    if (this.data.targetId) {
      this.loadMessages();
      this.stopWatcher();
      this.startWatcher();
    }
  },

  async loadMessages() {
    this.setData({ loading: true });
    try {
      const app = getApp();
      const openid = app.globalData.openid || '';
      if (!openid || !this.data.targetId) {
        this.setData({ loading: false });
        return;
      }

      const res = await api.query('chat_messages', {
        $or: [
          { from: openid, to: this.data.targetId },
          { from: this.data.targetId, to: openid }
        ]
      }, {
        limit: 100,
        orderBy: { field: 'createTime', direction: 'asc' }
      });

      const messages = (res.data || []).map(m => ({
        ...m,
        timeLabel: util.formatTime(m.createTime, 'HH:mm'),
        isSelf: m.from === openid
      }));

      this.setData({
        messages,
        loading: false,
        scrollToView: messages.length > 0 ? 'msg-' + (messages.length - 1) : ''
      });
    } catch (e) {
      console.error('Load chat messages error:', e);
      this.setData({ loading: false });
    }
  },

  onInputChange(e) {
    this.setData({ inputText: e.detail.value });
  },

  // 实时监听新消息
  startWatcher() {
    const app = getApp();
    const openid = app.globalData.openid || '';
    if (!openid || !this.data.targetId) return;

    this._watcher = api.watch('chat_messages', {
      $or: [
        { from: openid, to: this.data.targetId },
        { from: this.data.targetId, to: openid }
      ]
    }, (snapshot) => {
      if (!snapshot || !snapshot.docChanges) return;

      const currentOpenid = getApp().globalData.openid;
      const messages = [...this.data.messages];
      let hasNew = false;

      snapshot.docChanges.forEach(change => {
        if (change.queueType !== 'enqueue') return;
        const doc = change.doc;
        if (!doc || !doc._id) return;
        if (messages.find(m => m._id === doc._id)) return;

        messages.push({
          ...doc,
          timeLabel: '刚刚',
          isSelf: doc.from === currentOpenid
        });
        hasNew = true;
      });

      if (hasNew) {
        this.setData({
          messages,
          scrollToView: 'msg-' + (messages.length - 1)
        });
      }
    });
  },

  // 停止实时监听
  stopWatcher() {
    if (this._watcher) {
      this._watcher.close();
      this._watcher = null;
    }
  },

  onUnload() {
    this.stopWatcher();
  },

  onBack() {
    wx.navigateBack({ delta: 1 });
  },
  async onSend() {
    const text = this.data.inputText.trim();
    if (!text || this.data.sending) return;

    const app = getApp();
    const openid = app.globalData.openid;
    if (!openid) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }

    this.setData({ sending: true });

    try {
      const msg = {
        from: openid,
        to: this.data.targetId,
        content: text,
        type: 'text',
        orderId: this.data.orderId || '',
        createTime: new Date(),
        updateTime: new Date()
      };

      const res = await api.add('chat_messages', msg);
      if (res.code === 0) {
        const newMsg = {
          ...res.data,
          timeLabel: '刚刚',
          isSelf: true
        };
        const messages = [...this.data.messages, newMsg];
        this.setData({
          messages,
          inputText: '',
          sending: false,
          scrollToView: 'msg-' + (messages.length - 1)
        });
      } else {
        throw new Error('发送失败');
      }
    } catch (e) {
      console.error('Send message error:', e);
      this.setData({ sending: false });
      wx.showToast({ title: '发送失败，请重试', icon: 'none' });
    }
  },

  // 发送图片
  async onSendImage() {
    const app = getApp();
    const openid = app.globalData.openid;

    try {
      const chooseRes = await new Promise((resolve, reject) => {
        wx.chooseMedia({
          count: 1,
          mediaType: ['image'],
          sourceType: ['album', 'camera'],
          success: resolve,
          fail: reject
        });
      });

      if (!chooseRes.tempFiles || chooseRes.tempFiles.length === 0) return;

      const tempPath = chooseRes.tempFiles[0].tempFilePath;
      util.showLoading('发送中...');

      const uploadRes = await api.uploadFile(tempPath, `chat/${Date.now()}.jpg`);
      if (uploadRes.code !== 0) throw new Error('上传失败');

      const msg = {
        from: openid,
        to: this.data.targetId,
        content: uploadRes.data,
        type: 'image',
        orderId: this.data.orderId || '',
        createTime: new Date(),
        updateTime: new Date()
      };

      const res = await api.add('chat_messages', msg);
      util.hideLoading();

      if (res.code === 0) {
        const newMsg = {
          ...res.data,
          timeLabel: '刚刚',
          isSelf: true
        };
        const messages = [...this.data.messages, newMsg];
        this.setData({
          messages,
          scrollToView: 'msg-' + (messages.length - 1)
        });
      }
    } catch (e) {
      util.hideLoading();
      if (e.errMsg && e.errMsg.includes('cancel')) return;
      console.error('Send image error:', e);
    }
  },

  onShowActions() {
    this.setData({ showActions: !this.data.showActions });
  },

  // 关联订单
  onLinkOrder() {
    wx.navigateTo({ url: `/packageUser/pages/orders/orders?selectMode=1&targetId=${this.data.targetId}` });
  },

  // 预览图片
  onPreviewImage(e) {
    const { url } = e.currentTarget.dataset;
    if (url) {
      wx.previewImage({ urls: [url], current: url });
    }
  },

  // 举报
  onReport() {
    wx.showModal({
      title: '举报',
      content: '确定要举报此对话吗？平台将尽快处理。',
      success: (res) => {
        if (res.confirm) {
          wx.showToast({ title: '已提交举报', icon: 'success' });
        }
      }
    });
  },

  onShareAppMessage() {
    return {
      title: `与${this.data.targetName}的咨询对话`,
      path: '/pages/tabBar/counselor/counselor'
    };
  }
});
