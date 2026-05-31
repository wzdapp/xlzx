const api = require('../../../utils/cloudbase');
const util = require('../../../utils/util');
const { ORDER_STATUS, ORDER_STATUS_LABEL, SERVICE_TYPE_LABEL } = require('../../../utils/constants');

// tab索引映射到订单状态
const TAB_MAP = [null, ORDER_STATUS.UNPAID, ORDER_STATUS.PAID, ORDER_STATUS.CONFIRMED, ORDER_STATUS.COMPLETED];

Page({
  data: {
    activeTab: 0,
    tabs: ['全部', '待支付', '待确认', '已确认', '已完成'],
    orders: [],
    allOrders: [],
    loading: true
  },

  onLoad(options) {
    if (options.tab) this.setData({ activeTab: Number(options.tab) });
  },

  onShow() { this.loadOrders(); },

  onPullDownRefresh() { this.loadOrders().finally(() => wx.stopPullDownRefresh()); },

  async loadOrders() {
    this.setData({ loading: true });
    try {
      const app = getApp();
      const openid = app.globalData.openid || '';
      const res = await api.query('orders', openid ? { _openid: openid } : {}, {
        limit: 100,
        orderBy: { field: 'createTime', direction: 'desc' }
      });
      const allOrders = (res.data || []).map(o => ({
        ...o,
        statusLabel: ORDER_STATUS_LABEL[o.status] || o.status,
        serviceLabel: SERVICE_TYPE_LABEL[o.serviceType] || '线上视频'
      }));
      this.setData({ allOrders, loading: false });
      this.filterOrders();
    } catch (e) {
      console.error('Orders load error:', e);
      this.setData({ loading: false });
    }
  },

  filterOrders() {
    const { activeTab, allOrders } = this.data;
    const status = TAB_MAP[activeTab];
    const orders = status ? allOrders.filter(o => o.status === status) : allOrders;
    this.setData({ orders });
  },

  onTabTap(e) {
    const index = Number(e.currentTarget.dataset.index);
    this.setData({ activeTab: index }, () => this.filterOrders());
  },

  onOrderTap(e) {
    const { id } = e.currentTarget.dataset;
    wx.navigateTo({ url: `/packageUser/pages/orderDetail/orderDetail?id=${id}` });
  },

  // 继续支付（针对待支付订单）
  async onPayOrder(e) {
    const id = e.currentTarget.dataset.id;
    const orders = this.data.allOrders;
    const order = orders.find(o => o._id === id || o.outTradeNo === id);

    if (!order) {
      wx.showToast({ title: '订单不存在', icon: 'none' });
      return;
    }

    if (order.status !== ORDER_STATUS.UNPAID) {
      wx.showToast({ title: '订单状态异常', icon: 'none' });
      return;
    }

    util.showLoading('正在拉起支付...');

    try {
      const payRes = await api.callFunction('wxPay', {
        action: 'unifiedOrder',
        orderId: order.outTradeNo,
        totalFee: order.price || order.totalFee,
        body: `心理咨询-${order.counselorName || '咨询师'}`
      });

      if (payRes.code !== 0 || !payRes.data) {
        throw new Error(payRes.msg || '拉起支付失败');
      }

      util.hideLoading();

      const paymentData = payRes.data.payment;
      wx.requestPayment({
        timeStamp: paymentData.timeStamp || '',
        nonceStr: paymentData.nonceStr || '',
        package: paymentData.package || '',
        signType: paymentData.signType || 'MD5',
        paySign: paymentData.paySign || '',
        success: async () => {
          // 支付成功 → 先更新本地状态，再异步通知服务端
          try {
            await api.update('orders', order._id, {
              status: ORDER_STATUS.PAID,
              paidTime: new Date()
            });
          } catch (updateErr) {
            console.error('支付后更新订单状态失败:', updateErr);
            wx.showToast({ title: '支付成功，订单状态同步中', icon: 'none', duration: 3000 });
          }
          // 异步通知服务端（不阻塞UI）
          api.callFunction('wxPay', {
            action: 'payCallback',
            outTradeNo: order.outTradeNo
          }).catch(callbackErr => {
            console.error('支付回调通知失败:', callbackErr);
          });
          wx.showToast({ title: '支付成功', icon: 'success' });
          this.loadOrders();
        },
        fail: (err) => {
          if (err.errMsg && err.errMsg.includes('cancel')) {
            wx.showToast({ title: '已取消支付', icon: 'none' });
          } else {
            wx.showToast({ title: '支付失败', icon: 'none' });
          }
        }
      });
    } catch (e) {
      util.hideLoading();
      console.error('支付失败:', e);
      wx.showToast({ title: e.message || '支付失败', icon: 'none' });
    }
  },

  // 取消订单
  onCancelOrder(e) {
    const id = e.currentTarget.dataset.id;
    const order = this.data.allOrders.find(o => o._id === id);
    const isUnpaid = order && order.status === ORDER_STATUS.UNPAID;

    wx.showModal({
      title: isUnpaid ? '取消订单' : '取消预约',
      content: isUnpaid ? '确定要取消该订单吗？' : '确定要取消该预约吗？（已支付订单取消将进入退款流程）',
      success: async (res) => {
        if (!res.confirm) return;
        util.showLoading('处理中...');
        try {
          const newStatus = isUnpaid ? ORDER_STATUS.CANCELLED : ORDER_STATUS.REFUNDING;
          await api.update('orders', id, {
            status: newStatus,
            cancelTime: new Date()
          });
          util.hideLoading();
          wx.showToast({ title: isUnpaid ? '已取消' : '已申请退款', icon: 'success' });
          this.loadOrders();
        } catch (e) {
          util.hideLoading();
          wx.showToast({ title: '操作失败', icon: 'none' });
        }
      }
    });
    return false;
  }
});
