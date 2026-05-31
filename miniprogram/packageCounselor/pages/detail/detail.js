const api = require('../../../utils/cloudbase');
const util = require('../../../utils/util');

Page({
  data: {
    counselor: {},
    activeTab: 0,
    packages: [
      { type: 'single', label: '单次咨询', price: 299, desc: '1小时专业咨询' },
      { type: 'package_5', label: '5次套餐', price: 1299, desc: '优惠¥196', originalPrice: 1495 },
      { type: 'package_10', label: '10次套餐', price: 2499, desc: '优惠¥491', originalPrice: 2990 }
    ],
    selectedPackage: 0,
    reviews: [],
    loading: true
  },

  onLoad(options) {
    if (options.id) this.loadDetail(options.id);
  },

  async loadDetail(id) {
    try {
      this.setData({ loading: true });
      const res = await api.get('counselors', id);
      const reviews = await api.query('reviews', { counselorId: id }, { limit: 10 });
      this.setData({
        counselor: res.data || {},
        reviews: reviews.data || [],
        loading: false
      });
      if (res.data) this.updatePackages(res.data);
    } catch (e) {
      this.setData({ loading: false });
      util.showToast('加载失败');
    }
  },

  updatePackages(data) {
    const price = data.price || 299;
    this.setData({
      packages: [
        { type: 'single', label: '单次咨询', price, desc: '1小时专业咨询' },
        { type: 'package_5', label: '5次套餐', price: Math.round(price * 5 * 0.85), desc: '85折优惠' },
        { type: 'package_10', label: '10次套餐', price: Math.round(price * 10 * 0.8), desc: '8折优惠' }
      ]
    });
  },

  onTabTap(e) {
    this.setData({ activeTab: Number(e.currentTarget.dataset.index) });
  },

  onPackageSelect(e) {
    this.setData({ selectedPackage: Number(e.currentTarget.dataset.index) });
  },

  onAppointment() {
    const { counselor, selectedPackage, packages } = this.data;
    const pkg = packages[selectedPackage];
    wx.navigateTo({
      url: `/packageCounselor/pages/appointment/appointment?id=${counselor._id}&package=${pkg.type}&price=${pkg.price}`
    });
  },

  onShare() {
    wx.showShareMenu({ withShareTicket: true });
  }
});
