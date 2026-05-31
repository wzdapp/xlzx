const api = require('../../../utils/cloudbase');
const util = require('../../../utils/util');

Page({
  data: {
    messages: [],
    allMessages: [],   // 全部消息（未筛选）
    loading: true,
    activeTab: 0,
    tabs: ['全部', '系统', '订单', '会话'],
    typeMap: { 0: null, 1: 'system', 2: 'order', 3: 'chat' }
  },

  onShow() { this.loadMessages(); },

  async loadMessages() {
    this.setData({ loading: true });
    try {
      const app = getApp();
      const openid = app.globalData.openid || '';
      const res = await api.query('messages',
        openid ? { _openid: openid } : {},
        { limit: 50, orderBy: { field: 'createTime', direction: 'desc' } }
      );
      const msgs = (res.data || []).map(m => ({
        ...m,
        timeLabel: util.formatTime(m.createTime),
        typeLabel: { system: '系统通知', order: '订单消息', chat: '会话消息' }[m.type] || '系统通知'
      }));
      this.setData({ allMessages: msgs, loading: false }, () => this.filterMessages());
    } catch (e) {
      console.error('Messages load error:', e);
      this.setData({ loading: false });
      // 无数据时展示空状态
      this.setData({ messages: [] });
    }
  },

  onTabTap(e) {
    const index = Number(e.currentTarget.dataset.index);
    this.setData({ activeTab: index }, () => this.filterMessages());
  },

  // 按类型筛选消息
  filterMessages() {
    const { allMessages, activeTab, typeMap } = this.data;
    const filterType = typeMap[activeTab];
    const messages = filterType
      ? allMessages.filter(m => m.type === filterType)
      : allMessages;
    this.setData({ messages });
  },

  onMsgTap(e) {
    const { id } = e.currentTarget.dataset;
    // 标记已读
    api.update('messages', id, { read: true }).catch((err) => {
      console.error('[messages] 标记已读失败:', err);
    });
    wx.navigateTo({ url: `/packageUser/pages/messageDetail/messageDetail?id=${id}` });
  },

  onMarkAllRead() {
    const { messages } = this.data;
    const unread = messages.filter(m => !m.read);
    if (unread.length === 0) {
      wx.showToast({ title: '没有未读消息', icon: 'none' });
      return;
    }
    wx.showModal({
      title: '全部已读',
      content: `确定标记 ${unread.length} 条消息为已读？`,
      success: async (res) => {
        if (!res.confirm) return;
        util.showLoading('处理中...');
        try {
          await Promise.all(unread.map(m => api.update('messages', m._id, { read: true })));
          util.hideLoading();
          wx.showToast({ title: '已全部标记', icon: 'success' });
          this.loadMessages();
        } catch (e) {
          util.hideLoading();
        }
      }
    });
  }
});
