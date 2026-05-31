const api = require('../../../utils/cloudbase');
const util = require('../../../utils/util');

Page({
  data: {
    loading: true,
    totalEarnings: 0,
    monthlyEarnings: 0,
    pendingEarnings: 0,
    transactions: []
  },

  onShow() { this.loadEarnings(); },

  onPullDownRefresh() { this.loadEarnings().finally(() => wx.stopPullDownRefresh()); },

  async loadEarnings() {
    this.setData({ loading: true });
    try {
      const now = new Date();
      const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
      const app = getApp();
      const counselorId = app.globalData.counselorId || '';

      const baseWhere = counselorId ? { counselorId } : {};
      const [allRes, monthRes, pendingRes] = await Promise.all([
        api.query('orders', { ...baseWhere, status: api._.in(['paid', 'confirmed', 'completed']) }, { limit: 500 }),
        api.query('orders', { ...baseWhere, status: api._.in(['paid', 'confirmed', 'completed']), date: api._.gte(monthStart) }, { limit: 200 }),
        api.query('orders', { ...baseWhere, status: 'confirmed' }, { limit: 200 })
      ]);

      const allOrders = allRes.data || [];
      const monthOrders = monthRes.data || [];
      const pendingOrders = pendingRes.data || [];

      const total = allOrders.reduce((s, o) => s + (o.price || 0), 0);
      const monthly = monthOrders.reduce((s, o) => s + (o.price || 0), 0);
      const pending = pendingOrders.reduce((s, o) => s + (o.price || 0), 0);

      const transactions = allOrders.slice(0, 20).map(o => ({
        _id: o._id,
        user: (o.counselorName || '用户').charAt(0) + '**',
        date: o.date || '',
        price: o.price || 0,
        status: o.status === 'completed' ? '已结算' : '待结算'
      }));

      this.setData({
        totalEarnings: total,
        monthlyEarnings: monthly,
        pendingEarnings: pending,
        transactions,
        loading: false
      });
    } catch (e) {
      console.error('Earnings load error:', e);
      this.setData({ loading: false });
    }
  }
});
