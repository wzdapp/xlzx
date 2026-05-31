const api = require('../../../utils/cloudbase');
const util = require('../../../utils/util');
const { RECORDING_STATUS } = require('../../../utils/constants');

Page({
  data: {
    records: [],
    loading: true,
    stats: { total: 0, agreed: 0, disagreed: 0 },
    showFilter: false,
    activeTab: 0,
    tabs: ['全部', '已授权', '未授权']
  },

  onShow() { this.loadRecords(); },

  onPullDownRefresh() { this.loadRecords().finally(() => wx.stopPullDownRefresh()); },

  async loadRecords() {
    this.setData({ loading: true });
    try {
      const app = getApp();
      const openid = app.globalData.openid || '';
      const where = openid ? { _openid: openid } : {};
      const res = await api.query('recordings', where, {
        limit: 100,
        orderBy: { field: 'createTime', direction: 'desc' }
      });

      const records = (res.data || []).map(r => ({
        ...r,
        timeLabel: util.formatTime(r.createTime, 'YYYY-MM-DD HH:mm'),
        statusLabel: r.status === RECORDING_STATUS.AGREED ? '已授权' : '未授权',
        statusColor: r.status === RECORDING_STATUS.AGREED ? '#10B981' : '#EF4444',
        statusIcon: r.status === RECORDING_STATUS.AGREED ? '✅' : '⚠️',
        serviceLabel: { online: '线上视频咨询', offline: '线下面询' }[r.serviceType] || '咨询服务'
      }));

      const agreed = records.filter(r => r.status === RECORDING_STATUS.AGREED).length;
      const disagreed = records.filter(r => r.status === RECORDING_STATUS.DISAGREED).length;

      this.setData({
        records,
        stats: { total: records.length, agreed, disagreed },
        loading: false
      });
      this.filterRecords();
    } catch (e) {
      console.error('Load recordings error:', e);
      this.setData({ loading: false });
    }
  },

  filterRecords() {
    const { activeTab, records } = this.data;
    let filtered = records;
    if (activeTab === 1) filtered = records.filter(r => r.status === RECORDING_STATUS.AGREED);
    if (activeTab === 2) filtered = records.filter(r => r.status === RECORDING_STATUS.DISAGREED);
    this.setData({ filteredRecords: filtered });
  },

  onTabTap(e) {
    const index = Number(e.currentTarget.dataset.index);
    this.setData({ activeTab: index }, () => this.filterRecords());
  },

  onViewDetail(e) {
    const { id } = e.currentTarget.dataset;
    const record = this.data.records.find(r => r._id === id);
    if (!record) return;

    const statusText = record.status === RECORDING_STATUS.AGREED ? '已授权' : '未授权';
    const items = [
      `咨询师：${record.counselorName || '未知'}`,
      `预约日期：${record.date || '未知'}`,
      `服务类型：${record.serviceLabel}`,
      `授权状态：${statusText}`,
      `授权时间：${record.timeLabel}`,
      record.note ? `备注：${record.note}` : ''
    ].filter(Boolean);

    wx.showModal({
      title: '录音授权详情',
      content: items.join('\n'),
      showCancel: false,
      confirmText: '关闭'
    });
  }
});
