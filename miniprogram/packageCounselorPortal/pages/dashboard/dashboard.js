const api = require('../../../utils/cloudbase');
const util = require('../../../utils/util');

Page({
  data: {
    loading: true,
    greeting: '早上好',
    counselorName: '咨询师',
    stats: [
      { icon: '📋', label: '今日预约', value: '0', color: '#EEF2FF' },
      { icon: '💰', label: '本月收入', value: '¥0', color: '#ECFDF5' },
      { icon: '⭐', label: '好评率', value: '--', color: '#FFFBEB' },
      { icon: '👥', label: '服务人次', value: '0', color: '#FCE7F3' }
    ],
    todayOrders: [],
    todayOrderCount: 0,
    quickActions: [
      { icon: '📅', label: '排班设置', url: '/packageCounselorPortal/pages/schedule/schedule' },
      { icon: '📋', label: '预约管理', url: '/packageCounselorPortal/pages/orderManage/orderManage' },
      { icon: '💰', label: '收益管理', url: '/packageCounselorPortal/pages/earnings/earnings' },
      { icon: '👤', label: '个人资料', url: '/packageCounselorPortal/pages/profile/profile' }
    ]
  },

  onLoad() {
    this.setGreeting();
  },

  onShow() {
    this.loadDashboard();
  },

  onPullDownRefresh() {
    this.loadDashboard().finally(() => wx.stopPullDownRefresh());
  },

  setGreeting() {
    const hour = new Date().getHours();
    let g = '早上好';
    if (hour >= 12 && hour < 18) g = '下午好';
    if (hour >= 18 || hour < 6) g = '晚上好';
    this.setData({ greeting: g });
  },

  async loadDashboard() {
    this.setData({ loading: true });
    try {
      const app = getApp();
      const counselorId = app.globalData.counselorId || '';
      const counselorName = app.globalData.counselorName || '咨询师';
      this.setData({ counselorName });

      const today = util.formatDate(new Date());
      const now = new Date();
      const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
      const counselorFilter = counselorId ? { counselorId } : {};

      const [todayOrdersRes, monthRevenueRes, totalClientsRes, ratingRes] = await Promise.all([
        api.query('orders', { ...counselorFilter, date: today, status: api._.in(['paid', 'confirmed']) }, { limit: 20 }),
        api.query('orders', { ...counselorFilter, date: api._.gte(monthStart), status: api._.in(['paid', 'completed']) }, { limit: 200 }),
        api.query('orders', { ...counselorFilter, status: 'completed' }, { limit: 200, orderBy: { field: 'createTime', direction: 'desc' } }),
        api.query('reviews', counselorFilter, { limit: 200 })
      ]);

      const todayOrders = todayOrdersRes.data || [];
      const monthOrders = monthRevenueRes.data || [];
      const allOrders = totalClientsRes.data || [];
      const reviews = ratingRes.data || [];

      const monthRevenue = monthOrders.reduce((s, o) => s + (o.price || 0), 0);
      const totalClients = new Set(allOrders.map(o => o._openid)).size;
      const avgRating = reviews.length > 0
        ? (reviews.reduce((s, r) => s + (r.rating || 5), 0) / reviews.length).toFixed(1)
        : '--';

      this.setData({
        stats: [
          { icon: '📋', label: '今日预约', value: String(todayOrders.length), color: '#EEF2FF' },
          { icon: '💰', label: '本月收入', value: '¥' + monthRevenue.toLocaleString(), color: '#ECFDF5' },
          { icon: '⭐', label: '好评率', value: reviews.length > 0 ? avgRating + '%' : '--', color: '#FFFBEB' },
          { icon: '👥', label: '服务人次', value: String(totalClients), color: '#FCE7F3' }
        ],
        todayOrders,
        todayOrderCount: todayOrders.length,
        loading: false
      });
    } catch (e) {
      console.error('Dashboard load error:', e);
      this.setData({ loading: false });
    }
  },

  onMenuTap(e) {
    const { url } = e.currentTarget.dataset;
    if (url) wx.navigateTo({ url });
  }
});
