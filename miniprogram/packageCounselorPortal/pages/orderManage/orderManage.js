const api = require('../../../utils/cloudbase');
const util = require('../../../utils/util');
const { ORDER_STATUS, ORDER_STATUS_LABEL } = require('../../../utils/constants');

Page({
  data: {
    activeTab: 0,
    tabs: ['已支付', '已确认', '已完成', '已退款'],
    orders: [],
    allOrders: [],
    loading: true
  },
  tabMap: [ORDER_STATUS.PAID, ORDER_STATUS.CONFIRMED, ORDER_STATUS.COMPLETED, ORDER_STATUS.REFUNDED],

  onShow() { this.loadOrders(); },

  onPullDownRefresh() { this.loadOrders().finally(() => wx.stopPullDownRefresh()); },

  async loadOrders() {
    this.setData({ loading: true });
    try {
      const app = getApp();
      const counselorId = app.globalData.counselorId || '';
      const counselorFilter = counselorId ? { counselorId } : {};
      const res = await api.query('orders', counselorFilter, {
        limit: 100,
        orderBy: { field: 'createTime', direction: 'desc' }
      });
      const allOrders = (res.data || []).filter(o =>
        o.status === ORDER_STATUS.PAID ||
        o.status === ORDER_STATUS.CONFIRMED ||
        o.status === ORDER_STATUS.COMPLETED ||
        o.status === ORDER_STATUS.REFUNDED ||
        o.status === ORDER_STATUS.REFUNDING
      );
      this.setData({ allOrders, loading: false });
      this.filterOrders();
    } catch (e) {
      console.error('OrderManage load error:', e);
      this.setData({ loading: false });
    }
  },

  filterOrders() {
    const { activeTab, allOrders } = this.data;
    const status = this.tabMap[activeTab];
    const orders = allOrders.filter(o => o.status === status);
    this.setData({ orders });
  },

  onTabTap(e) {
    const index = Number(e.currentTarget.dataset.index);
    this.setData({ activeTab: index }, () => this.filterOrders());
  },

  // 确认预约（已支付→已确认）
  async onConfirm(e) {
    const { id } = e.currentTarget.dataset;
    wx.showModal({
      title: '确认预约',
      content: '确认接受该预约吗？',
      success: async (res) => {
        if (!res.confirm) return;
        util.showLoading('处理中...');
        try {
          await api.update('orders', id, {
            status: ORDER_STATUS.CONFIRMED,
            confirmTime: new Date()
          });
          util.hideLoading();
          wx.showToast({ title: '已确认', icon: 'success' });
          this.loadOrders();
        } catch (e) {
          util.hideLoading();
          wx.showToast({ title: '操作失败', icon: 'none' });
        }
      }
    });
  },

  // 拒绝预约
  async onReject(e) {
    const { id } = e.currentTarget.dataset;
    wx.showModal({
      title: '拒绝预约',
      content: '确定要拒绝该预约吗？',
      success: async (res) => {
        if (!res.confirm) return;
        util.showLoading('处理中...');
        try {
          await api.update('orders', id, {
            status: ORDER_STATUS.CANCELLED,
            cancelTime: new Date(),
            cancelReason: '咨询师拒绝'
          });
          util.hideLoading();
          wx.showToast({ title: '已拒绝', icon: 'none' });
          this.loadOrders();
        } catch (e) {
          util.hideLoading();
          wx.showToast({ title: '操作失败', icon: 'none' });
        }
      }
    });
  },

  // 完成服务
  async onComplete(e) {
    const { id } = e.currentTarget.dataset;
    wx.showModal({
      title: '完成服务',
      content: '确认该服务已完成？',
      success: async (res) => {
        if (!res.confirm) return;
        util.showLoading('处理中...');
        try {
          await api.update('orders', id, {
            status: ORDER_STATUS.COMPLETED,
            completeTime: new Date()
          });
          util.hideLoading();
          wx.showToast({ title: '已完成', icon: 'success' });
          this.loadOrders();
        } catch (e) {
          util.hideLoading();
          wx.showToast({ title: '操作失败', icon: 'none' });
        }
      }
    });
  }
});
