const api = require('../../../utils/cloudbase');
const util = require('../../../utils/util');
const appConfig = require('../../../config/index');

Page({
  data: {
    messageId: '',
    message: null,
    loading: true,
    // 订单跳转
    orderId: '',
    // 回复
    showReplyInput: false,
    replyContent: '',
    replyList: []
  },

  onLoad(options) {
    if (options.id) {
      this.setData({ messageId: options.id });
      this.loadMessage(options.id);
    }
  },

  async loadMessage(id) {
    this.setData({ loading: true });
    try {
      const res = await api.get('messages', id);

      if (res.code === 0 && res.data) {
        const msg = res.data;
        // 标记已读
        if (!msg.read) {
          api.update('messages', id, { read: true }).catch((err) => {
            console.error('[messageDetail] 标记已读失败:', err);
          });
        }

        const message = {
          ...msg,
          timeLabel: util.formatTime(msg.createTime, 'YYYY-MM-DD HH:mm:ss'),
          typeLabel: { system: '系统通知', order: '订单消息', chat: '会话消息' }[msg.type] || '系统通知',
          typeIcon: { system: '🔔', order: '📋', chat: '💬' }[msg.type] || '🔔',
          isExpanded: false
        };

        this.setData({ message, loading: false, orderId: msg.orderId || '' });
        // 加载消息回复
        if (msg.type === 'chat') {
          this.loadReplies(id);
        }
      } else {
        this.setData({ loading: false });
        wx.showToast({ title: '消息不存在', icon: 'none' });
      }
    } catch (e) {
      console.error('Load message error:', e);
      this.setData({ loading: false });
    }
  },

  async loadReplies(msgId) {
    try {
      const res = await api.query('messages', { replyTo: msgId }, {
        limit: 50,
        orderBy: { field: 'createTime', direction: 'asc' }
      });
      const replyList = (res.data || []).map(r => ({
        ...r,
        timeLabel: util.formatTime(r.createTime, 'MM-DD HH:mm')
      }));
      this.setData({ replyList });
    } catch (e) {
      console.error('Load replies error:', e);
    }
  },

  // 展开/折叠内容
  onToggleContent() {
    this.setData({ 'message.isExpanded': !this.data.message.isExpanded });
  },

  // 跳转到相关订单
  onGoToOrder() {
    const { orderId } = this.data;
    if (orderId) {
      wx.navigateTo({ url: `/packageUser/pages/orderDetail/orderDetail?id=${orderId}` });
    } else {
      wx.showToast({ title: '暂无关联订单', icon: 'none' });
    }
  },

  // 回复输入
  onShowReplyInput() {
    this.setData({ showReplyInput: true });
  },

  onReplyInput(e) {
    this.setData({ replyContent: e.detail.value });
  },

  // 发送回复
  async onSendReply() {
    const content = this.data.replyContent.trim();
    if (!content) {
      wx.showToast({ title: '请输入回复内容', icon: 'none' });
      return;
    }

    util.showLoading('发送中...');
    try {
      await api.add('messages', {
        replyTo: this.data.messageId,
        type: 'chat',
        title: '回复',
        content,
        read: true,
        createTime: new Date(),
        updateTime: new Date()
      });

      util.hideLoading();
      this.setData({ replyContent: '', showReplyInput: false });
      wx.showToast({ title: '已发送', icon: 'success' });
      this.loadReplies(this.data.messageId);
    } catch (e) {
      util.hideLoading();
      console.error('Send reply error:', e);
      wx.showToast({ title: '发送失败', icon: 'none' });
    }
  },

  // 联系客服
  onContactService() {
    wx.showModal({
      title: '联系客服',
      content: '客服电话：' + appConfig.SERVICE_PHONE + '\n工作时间：周一至周五 9:00-18:00',
      showCancel: true,
      cancelText: '关闭',
      confirmText: '拨打电话',
      success: (res) => {
        if (res.confirm) {
          util.makePhoneCall(appConfig.SERVICE_PHONE);
        }
      }
    });
  },

  // 删除消息
  onDelete() {
    wx.showModal({
      title: '删除消息',
      content: '确定要删除这条消息吗？',
      success: async (res) => {
        if (!res.confirm) return;
        util.showLoading('删除中...');
        try {
          await api.remove('messages', this.data.messageId);
          util.hideLoading();
          wx.showToast({ title: '已删除', icon: 'success' });
          setTimeout(() => wx.navigateBack(), 1500);
        } catch (e) {
          util.hideLoading();
          wx.showToast({ title: '删除失败', icon: 'none' });
        }
      }
    });
  }
});
