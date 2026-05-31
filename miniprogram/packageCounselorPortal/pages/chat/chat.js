const api = require('../../../utils/cloudbase');
const util = require('../../../utils/util');

Page({
  data: {
    targetId: '',
    targetName: '来访者',
    targetAvatar: '',
    messages: [],
    inputText: '',
    loading: true,
    sending: false,
    scrollToView: ''
  },

  async onLoad(options) {
    if (options.id) this.setData({ targetId: options.id });
    if (options.name) this.setData({ targetName: options.name });
    if (options.avatar) this.setData({ targetAvatar: options.avatar });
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
      const counselorId = app.globalData.counselorId || '';
      if (!counselorId || !this.data.targetId) {
        this.setData({ loading: false });
        return;
      }

      const res = await api.query('chat_messages', {
        $or: [
          { from: counselorId, to: this.data.targetId },
          { from: this.data.targetId, to: counselorId }
        ]
      }, {
        limit: 100,
        orderBy: { field: 'createTime', direction: 'asc' }
      });

      const messages = (res.data || []).map(m => ({
        ...m,
        timeLabel: util.formatTime(m.createTime, 'HH:mm'),
        isSelf: m.from === counselorId
      }));

      this.setData({
        messages,
        loading: false,
        scrollToView: messages.length > 0 ? 'msg-' + (messages.length - 1) : ''
      });
    } catch (e) {
      console.error('Load chat error:', e);
      this.setData({ loading: false });
    }
  },

  onInputChange(e) {
    this.setData({ inputText: e.detail.value });
  },

  // 实时监听新消息
  startWatcher() {
    const app = getApp();
    const counselorId = app.globalData.counselorId || '';
    if (!counselorId || !this.data.targetId) return;

    this._watcher = api.watch('chat_messages', {
      $or: [
        { from: counselorId, to: this.data.targetId },
        { from: this.data.targetId, to: counselorId }
      ]
    }, (snapshot) => {
      if (!snapshot || !snapshot.docChanges) return;

      const currentCounselorId = getApp().globalData.counselorId;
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
          isSelf: doc.from === currentCounselorId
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
    const counselorId = app.globalData.counselorId;
    const counselorName = app.globalData.counselorName || '咨询师';

    this.setData({ sending: true });

    try {
      const msg = {
        from: counselorId,
        to: this.data.targetId,
        content: text,
        type: 'text',
        fromName: counselorName,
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

        // 给用户发送通知
        await api.add('messages', {
          _openid: this.data.targetId,
          type: 'chat',
          title: `${counselorName}发来新消息`,
          content: text.length > 50 ? text.substring(0, 50) + '...' : text,
          extra: this.data.targetId,
          read: false,
          createTime: new Date(),
          updateTime: new Date()
        }).catch((err) => {
          console.error('[chat] 消息通知写入失败:', err);
        });
      }
    } catch (e) {
      console.error('Send error:', e);
      this.setData({ sending: false });
      wx.showToast({ title: '发送失败', icon: 'none' });
    }
  },

  async onSendImage() {
    const app = getApp();
    const counselorId = app.globalData.counselorId;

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
        from: counselorId,
        to: this.data.targetId,
        content: uploadRes.data,
        type: 'image',
        createTime: new Date(),
        updateTime: new Date()
      };

      const res = await api.add('chat_messages', msg);
      util.hideLoading();

      if (res.code === 0) {
        const newMsg = { ...res.data, timeLabel: '刚刚', isSelf: true };
        const messages = [...this.data.messages, newMsg];
        this.setData({ messages, scrollToView: 'msg-' + (messages.length - 1) });
      }
    } catch (e) {
      util.hideLoading();
      if (e.errMsg && e.errMsg.includes('cancel')) return;
    }
  },

  onPreviewImage(e) {
    const { url } = e.currentTarget.dataset;
    if (url) wx.previewImage({ urls: [url], current: url });
  }
});
