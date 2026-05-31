const api = require('../../../utils/cloudbase');
const util = require('../../../utils/util');
const { ORDER_STATUS_LABEL, SERVICE_TYPE_LABEL } = require('../../../utils/constants');

Page({
  data: { type: '', id: '', detail: {}, loading: true, statusLabel: '', serviceLabel: '' },

  onLoad(options) {
    this.setData({ type: options.type, id: options.id });
    if (options.type === 'course') this.loadCourseDetail(options.id);
    else if (options.type === 'video') this.loadVideoDetail(options.id);
    else this.loadOrderDetail(options.id);
  },

  async loadCourseDetail(id) {
    const res = await api.get('courses', id);
    const detail = res.data || {};
    this.setData({ detail, loading: false });
  },

  async loadVideoDetail(id) {
    const res = await api.get('video_courses', id);
    const detail = res.data || {};
    this.setData({ detail, loading: false });
  },

  async loadOrderDetail(id) {
    this.setData({ loading: true });
    const res = await api.get('orders', id);
    const detail = res.data || {};
    this.setData({
      detail,
      statusLabel: ORDER_STATUS_LABEL[detail.status] || detail.status,
      serviceLabel: SERVICE_TYPE_LABEL[detail.serviceType] || '线上视频',
      loading: false
    });
  },

  async onCancel() {
    wx.showModal({
      title: '取消预约',
      content: '确定要取消该预约吗？',
      success: async (res) => {
        if (!res.confirm) return;
        util.showLoading('处理中...');
        try {
          await api.update('orders', this.data.id, { status: 'cancelled', cancelTime: new Date() });
          util.hideLoading();
          wx.showToast({ title: '已取消', icon: 'success' });
          this.loadOrderDetail(this.data.id);
        } catch (e) {
          util.hideLoading();
          wx.showToast({ title: '取消失败', icon: 'none' });
        }
      }
    });
  },

  onContact() {
    const { detail } = this.data;
    const phone = detail.counselorPhone || '';
    if (phone) {
      wx.showModal({
        title: '联系咨询师',
        content: `拨打电话：${phone}`,
        confirmText: '拨打',
        success: (res) => {
          if (res.confirm) {
            wx.makePhoneCall({ phoneNumber: phone });
          }
        }
      });
    } else {
      wx.showToast({ title: '暂无可用的联系方式', icon: 'none' });
    }
  },

  onBack() { wx.navigateBack(); }
});
