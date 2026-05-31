const api = require('../../../utils/cloudbase');
const util = require('../../../utils/util');
const { PACKAGE_LABEL, ORDER_STATUS } = require('../../../utils/constants');

Page({
  data: {
    step: 1,
    steps: ['选择时间', '选择场地', '确认预约'],
    counselorId: '',
    packageType: 'single',
    price: 299,
    counselor: {},
    // 日期
    selectedDate: '',
    weekDays: [],
    dates: [],
    // 时间段
    timeSlots: [],
    selectedTime: null,
    loadingTimeSlots: false,
    // 场地
    serviceType: 'online',
    venues: [],
    selectedVenue: null,
    loadingVenues: false,
    // 录音
    showRecordingModal: false,
    recordingAgreed: true,
    signaturePath: '',
    // 订单
    orderInfo: {},
    submitting: false,
    // 城市
    currentCity: {}
  },

  onLoad(options) {
    const app = getApp();
    this.setData({ currentCity: app.globalData.currentCity || { id: 'huizhou', name: '惠州' } });
    if (options.id) {
      this.setData({ counselorId: options.id });
      if (options.price) this.setData({ price: Number(options.price) });
      if (options.package) this.setData({ packageType: options.package });
      this.loadCounselor(options.id);
    }
    this.generateDates();
  },

  async loadCounselor(id) {
    const res = await api.get('counselors', id);
    if (res.code === 0 && res.data) {
      this.setData({ counselor: res.data });
      this.loadTimeSlotsFromDB();
    }
  },

  generateDates() {
    const weekDays = ['日', '一', '二', '三', '四', '五', '六'];
    const dates = [];
    const today = new Date();
    for (let i = 1; i <= 14; i++) {
      const d = new Date(today);
      d.setDate(d.getDate() + i);
      const dateStr = util.formatDate(d);
      dates.push({
        date: dateStr,
        day: d.getDate(),
        week: weekDays[d.getDay()],
        isWeekend: d.getDay() === 0 || d.getDay() === 6,
        full: d
      });
    }
    this.setData({ dates, selectedDate: dates[0].date });
    this.generateTimeSlots();
  },

  // 默认时间段（DB无数据时使用，全部默认可选）
  generateTimeSlots() {
    const times = ['09:00', '10:00', '11:00', '14:00', '15:00', '16:00', '17:00', '19:00', '20:00'];
    const slots = times.map(t => ({
      time: t,
      available: true,
      period: parseInt(t) < 12 ? '上午' : (parseInt(t) < 18 ? '下午' : '晚上')
    }));
    this.setData({ timeSlots: slots });
  },

  async loadTimeSlotsFromDB() {
    if (!this.data.counselorId || !this.data.selectedDate) return;
    this.setData({ loadingTimeSlots: true });
    try {
      const res = await api.query('time_slots', {
        counselorId: this.data.counselorId,
        date: this.data.selectedDate
      }, { limit: 50 });
      if (res.code === 0 && res.data.length > 0) {
        const booked = new Set(res.data.map(s => s.time));
        const slots = ['09:00', '10:00', '11:00', '14:00', '15:00', '16:00', '17:00', '19:00', '20:00'].map(t => ({
          time: t, available: !booked.has(t),
          period: parseInt(t) < 12 ? '上午' : (parseInt(t) < 18 ? '下午' : '晚上')
        }));
        this.setData({ timeSlots: slots, loadingTimeSlots: false });
      } else {
        this.generateTimeSlots();
        this.setData({ loadingTimeSlots: false });
      }
    } catch (e) {
      this.setData({ loadingTimeSlots: false });
      this.generateTimeSlots();
    }
  },

  onDateSelect(e) {
    const date = e.currentTarget.dataset.date;
    this.setData({ selectedDate: date, selectedTime: null });
    this.loadTimeSlotsFromDB();
  },

  onTimeSelect(e) {
    const { time, available } = e.currentTarget.dataset;
    if (!available) return;
    this.setData({ selectedTime: time });
  },

  onServiceTypeChange(e) {
    const type = e.currentTarget.dataset.type;
    this.setData({ serviceType: type, selectedVenue: null });
    if (type === 'offline') {
      this.loadVenues();
    }
  },

  async loadVenues() {
    this.setData({ loadingVenues: true });
    try {
      const where = {};
      const city = this.data.currentCity;
      if (city && city.id) where.city = city.id;
      const res = await api.query('venues', where, { limit: 20 });
      this.setData({ venues: res.data || [], loadingVenues: false });
    } catch (e) {
      this.setData({ loadingVenues: false });
    }
  },

  onVenueSelect(e) {
    this.setData({ selectedVenue: e.currentTarget.dataset.venue });
  },

  onNextStep() {
    const { step, selectedDate, selectedTime, serviceType, selectedVenue } = this.data;
    if (step === 1) {
      if (!selectedDate) return util.showToast('请选择日期');
      if (!selectedTime) return util.showToast('请选择时间');
      this.setData({ step: 2 });
    } else if (step === 2) {
      if (serviceType === 'offline' && !selectedVenue) {
        return util.showToast('请选择线下场地');
      }
      this.setData({ step: 3 });
      this.buildOrderInfo();
    }
  },

  onPrevStep() {
    const { step } = this.data;
    if (step > 1) {
      this.setData({ step: step - 1 });
    }
  },

  buildOrderInfo() {
    const { selectedDate, selectedTime, price, counselor, serviceType, selectedVenue, packageType } = this.data;
    this.setData({
      orderInfo: {
        counselorName: counselor.name || '咨询师',
        date: selectedDate,
        time: selectedTime,
        price: price,
        packageLabel: PACKAGE_LABEL[packageType] || '单次咨询',
        serviceType: serviceType === 'online' ? '线上视频咨询' : '线下面询',
        venue: selectedVenue ? selectedVenue.name : '线上'
      }
    });
  },

  onRecordingModalClose() {
    this.setData({ showRecordingModal: false });
  },

  onRecordingAgree() {
    this.setData({ recordingAgreed: true });
  },

  onRecordingDisagree() {
    this.setData({ recordingAgreed: false });
  },

  onSignatureConfirm() {
    if (!this.data.signaturePath) return util.showToast('请签名确认');
    this.setData({ showRecordingModal: false });
  },

  // 提交预约 → 跳转到录音授权弹窗
  onSubmit() {
    const { recordingAgreed } = this.data;
    if (!recordingAgreed) {
      return util.showConfirm('您未同意录音授权，无法完成预约。是否继续？', '提示').then(confirm => {
        if (!confirm) return;
        this.setData({ showRecordingModal: true });
      });
    }
    this.setData({ showRecordingModal: true });
  },

  // 确认支付（真实微信支付流程）
  async confirmPayment() {
    if (this.data.submitting) return;
    this.setData({ submitting: true });

    const app = getApp();
    const openid = app.globalData.openid;

    if (!openid) {
      this.setData({ submitting: false });
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }

    util.showLoading('创建订单...');

    try {
      // 1. 先生成订单号
      const outTradeNo = `XLYY${Date.now()}${Math.random().toString(36).substr(2, 8)}`;

      // 2. 创建本地订单（状态：待支付）
      const order = {
        outTradeNo,
        counselorId: this.data.counselorId,
        counselorName: this.data.counselor.name || '',
        date: this.data.selectedDate,
        time: this.data.selectedTime,
        price: this.data.price,
        totalFee: this.data.price,
        packageType: this.data.packageType,
        serviceType: this.data.serviceType,
        venueId: this.data.selectedVenue ? this.data.selectedVenue._id : '',
        recordingAgreed: this.data.recordingAgreed,
        status: ORDER_STATUS.UNPAID,
        city: this.data.currentCity.id || 'huizhou',
        createTime: new Date(),
        updateTime: new Date()
      };

      const orderRes = await api.add('orders', order);
      if (orderRes.code !== 0) {
        throw new Error('创建订单失败');
      }

      util.showLoading('拉起支付...');

      // 3. 调用云函数统一下单
      const payRes = await api.callFunction('wxPay', {
        action: 'unifiedOrder',
        orderId: outTradeNo,
        totalFee: this.data.price,
        body: `心理咨询-${this.data.counselor.name || '咨询师'}`,
        attach: JSON.stringify({
          counselorId: this.data.counselorId,
          date: this.data.selectedDate,
          time: this.data.selectedTime
        })
      });

      if (payRes.code !== 0 || !payRes.data) {
        throw new Error(payRes.msg || '拉起支付失败');
      }

      util.hideLoading();

      // 4. 调起微信支付
      const paymentData = payRes.data.payment;
      wx.requestPayment({
        timeStamp: paymentData.timeStamp || '',
        nonceStr: paymentData.nonceStr || '',
        package: paymentData.package || '',
        signType: paymentData.signType || 'MD5',
        paySign: paymentData.paySign || '',
        success: async () => {
          // 支付成功 → 先更新本地订单状态
          try {
            await api.update('orders', orderRes.data._id, {
              status: ORDER_STATUS.PAID,
              paidTime: new Date()
            });
          } catch (updateErr) {
            console.error('支付后更新订单状态失败:', updateErr);
          }
          // 异步通知服务端
          api.callFunction('wxPay', {
            action: 'payCallback',
            outTradeNo,
            totalFee: this.data.price
          }).catch(callbackErr => {
            console.error('支付回调通知失败:', callbackErr);
          });

          this.setData({ showRecordingModal: false, submitting: false });
          wx.showToast({ title: '预约成功!', icon: 'success' });
          setTimeout(() => wx.navigateBack(), 1500);
        },
        fail: (err) => {
          console.error('支付失败:', err);
          this.setData({ submitting: false });

          if (err.errMsg && err.errMsg.includes('cancel')) {
            wx.showToast({ title: '已取消支付', icon: 'none' });
          } else {
            wx.showModal({
              title: '支付失败',
              content: '支付未能完成，订单已保留，可在"我的预约"中继续支付',
              showCancel: false,
              confirmText: '知道了'
            });
          }
        }
      });
    } catch (e) {
      util.hideLoading();
      this.setData({ submitting: false });
      console.error('支付流程异常:', e);
      wx.showToast({ title: e.message || '操作失败，请重试', icon: 'none' });
    }
  }
});
