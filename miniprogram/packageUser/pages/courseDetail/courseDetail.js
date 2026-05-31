const api = require('../../../utils/cloudbase');
const util = require('../../../utils/util');
const { ORDER_STATUS } = require('../../../utils/constants');

Page({
  data: {
    courseId: '',
    courseType: '', // 'public' 公开课 | 'video' 视频课
    course: null,
    loading: true,
    // 购买相关
    showBuyPanel: false,
    selectedPackage: 'single',
    price: 0,
    submitting: false,
    // 章节
    chaptersExpanded: false,
    // 评价
    reviews: [],
    reviewTotal: 0
  },

  onLoad(options) {
    if (options.id) {
      this.setData({
        courseId: options.id,
        courseType: options.type || 'public'
      });
      this.loadCourse(options.id);
    }
  },

  async loadCourse(id) {
    this.setData({ loading: true });
    try {
      const collection = this.data.courseType === 'video' ? 'video_courses' : 'courses';
      const res = await api.get(collection, id);

      if (res.code === 0 && res.data) {
        const course = res.data;
        // 处理价格显示
        const packages = course.packages || [
          { type: 'single', label: '单次购买', price: course.price || 99, originalPrice: course.originalPrice || 129 }
        ];

        this.setData({
          course: {
            ...course,
            packages,
            coverLabel: course.tags ? course.tags[0] : '热门',
            durationLabel: this.formatDuration(course.duration || 0),
            studentLabel: util.formatCount(course.students || 0),
            ratingText: (course.rating || 4.8).toFixed(1),
            chapters: course.chapters || this.generateDefaultChapters()
          },
          price: packages[0].price || course.price || 99,
          selectedPackage: packages[0].type || 'single',
          loading: false
        });

        this.loadReviews(id);
      } else {
        this.setData({ loading: false });
        wx.showToast({ title: '课程不存在', icon: 'none' });
      }
    } catch (e) {
      console.error('Load course error:', e);
      this.setData({ loading: false });
      wx.showToast({ title: '加载失败', icon: 'none' });
    }
  },

  formatDuration(seconds) {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    if (h > 0) return `${h}小时${m}分钟`;
    return `${m}分钟`;
  },

  generateDefaultChapters() {
    return [
      { title: '第一章：理论基础', duration: '18:30', free: true },
      { title: '第二章：核心方法', duration: '22:15', free: false },
      { title: '第三章：实战案例', duration: '25:40', free: false },
      { title: '第四章：进阶技巧', duration: '19:20', free: false },
      { title: '第五章：总结与答疑', duration: '15:00', free: false }
    ];
  },

  async loadReviews(courseId) {
    try {
      const res = await api.query('reviews', {
        targetId: courseId,
        targetType: 'course'
      }, { limit: 20, orderBy: { field: 'createTime', direction: 'desc' } });

      const reviews = (res.data || []).map(r => ({
        ...r,
        timeLabel: util.getRelativeTime(r.createTime),
        stars: util.getStarsArray(r.rating || 5)
      }));

      this.setData({ reviews, reviewTotal: reviews.length });
    } catch (e) {
      console.error('Load reviews error:', e);
    }
  },

  // 切换章节展开
  onToggleChapters() {
    this.setData({ chaptersExpanded: !this.data.chaptersExpanded });
  },

  // 试看章节
  onPreviewChapter(e) {
    const { index } = e.currentTarget.dataset;
    const chapter = this.data.course.chapters[index];
    if (chapter && chapter.free) {
      // 免费试看：弹出章节预览
      wx.showModal({
        title: `试看：${chapter.title}`,
        content: `📺 ${chapter.title}\n\n⏱ 时长：${chapter.duration || '--:--'}\n\n🔓 这是免费试看章节，购买后可观看完整内容。\n\n请在购买后于「我的课程」中观看完整视频。`,
        showCancel: false,
        confirmText: '我知道了'
      });
    } else {
      this.setData({ showBuyPanel: true });
    }
  },

  // 收藏/取消收藏
  async onToggleFavorite() {
    const app = getApp();
    const openid = app.globalData.openid;
    if (!openid) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }

    try {
      const { courseId, courseType } = this.data;
      const favRes = await api.query('favorites', {
        _openid: openid,
        targetId: courseId,
        targetType: courseType === 'video' ? 'video_course' : 'course'
      }, { limit: 1 });

      if (favRes.data && favRes.data.length > 0) {
        await api.remove('favorites', favRes.data[0]._id);
        this.setData({ 'course.isFavorited': false });
        wx.showToast({ title: '已取消收藏', icon: 'none' });
      } else {
        await api.add('favorites', {
          targetId: courseId,
          targetType: courseType === 'video' ? 'video_course' : 'course',
          targetName: this.data.course.title || this.data.course.name || '',
          targetCover: this.data.course.cover || this.data.course.thumb || '',
          targetPrice: this.data.course.price || 0
        });
        this.setData({ 'course.isFavorited': true });
        wx.showToast({ title: '已加入收藏', icon: 'success' });
      }
    } catch (e) {
      console.error('Toggle favorite error:', e);
      wx.showToast({ title: '操作失败', icon: 'none' });
    }
  },

  // 打开购买面板
  onBuyTap() {
    this.setData({ showBuyPanel: true });
  },

  onCloseBuyPanel() {
    this.setData({ showBuyPanel: false });
  },

  onSelectPackage(e) {
    const { type, price } = e.currentTarget.dataset;
    this.setData({ selectedPackage: type, price: Number(price) });
  },

  // 提交订单 → 支付
  async onSubmitOrder() {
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
      const outTradeNo = `KC${Date.now()}${Math.random().toString(36).substr(2, 8)}`;
      const course = this.data.course;

      const order = {
        outTradeNo,
        targetId: this.data.courseId,
        targetType: this.data.courseType === 'video' ? 'video_course' : 'course',
        targetName: course.title || course.name || '',
        targetCover: course.cover || course.thumb || '',
        price: this.data.price,
        totalFee: this.data.price,
        packageType: this.data.selectedPackage,
        status: ORDER_STATUS.UNPAID,
        createTime: new Date(),
        updateTime: new Date()
      };

      const orderRes = await api.add('orders', order);
      if (orderRes.code !== 0) throw new Error('创建订单失败');

      util.showLoading('拉起支付...');

      const payRes = await api.callFunction('wxPay', {
        action: 'unifiedOrder',
        orderId: outTradeNo,
        totalFee: this.data.price,
        body: `课程-${course.title || course.name || '在线课程'}`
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
          // 支付成功 → 先更新本地订单状态
          try {
            await api.update('orders', orderRes.data._id, {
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
            outTradeNo,
            totalFee: this.data.price
          }).catch(callbackErr => {
            console.error('支付回调通知失败:', callbackErr);
          });
          this.setData({ showBuyPanel: false, submitting: false });
          wx.showToast({ title: '购买成功!', icon: 'success' });
        },
        fail: (err) => {
          this.setData({ submitting: false });
          if (err.errMsg && err.errMsg.includes('cancel')) {
            wx.showToast({ title: '已取消支付', icon: 'none' });
          } else {
            wx.showToast({ title: '支付失败', icon: 'none' });
          }
        }
      });
    } catch (e) {
      util.hideLoading();
      this.setData({ submitting: false });
      console.error('购买流程异常:', e);
      wx.showToast({ title: e.message || '操作失败', icon: 'none' });
    }
  },

  // 返回上一页
  onBack() {
    wx.navigateBack({ delta: 1 });
  },

  // 分享
  onShareAppMessage() {
    const { course } = this.data;
    return {
      title: course ? (course.title || course.name || '精彩课程') : '精彩课程推荐',
      path: `/packageUser/pages/courseDetail/courseDetail?id=${this.data.courseId}&type=${this.data.courseType}`
    };
  }
});
