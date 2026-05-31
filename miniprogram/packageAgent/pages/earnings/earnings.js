const api = require('../../../utils/cloudbase');
const util = require('../../../utils/util');

Page({
  data: { loading: true, total: 0, monthly: 0, rate: '30%', commissionTotal: 0, records: [] },

  onShow() { this.loadEarnings(); },
  onPullDownRefresh() { this.loadEarnings().finally(() => wx.stopPullDownRefresh()); },

  async loadEarnings() {
    this.setData({ loading: true });
    try {
      const now = new Date();
      const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
      const app = getApp();
      const openid = app.globalData.openid || '';

      // 查询当前代理信息
      const agentsRes = await api.query('agents', openid ? { _openid: openid } : {}, { limit: 1 });
      const agentInfo = (agentsRes.data || [])[0] || {};
      const agentId = agentInfo._id || '';
      const commissionRate = agentInfo.commissionRate || 30;

      // 构建数据隔离条件
      const baseWhere = {
        status: api._.in(['paid', 'confirmed', 'completed']),
        ...(agentId ? { agentId } : {})
      };

      const [allOrdersRes, monthOrdersRes] = await Promise.all([
        api.query('orders', baseWhere, { limit: 1000 }),
        api.query('orders', { ...baseWhere, date: api._.gte(monthStart) }, { limit: 500 })
      ]);

      const allOrders = allOrdersRes.data || [];
      const monthOrders = monthOrdersRes.data || [];

      const total = allOrders.reduce((s, o) => s + (o.price || 0), 0);
      const monthly = monthOrders.reduce((s, o) => s + (o.price || 0), 0);
      const commissionTotal = Math.round(total * commissionRate / 100);

      // 按月汇总
      const monthMap = {};
      allOrders.forEach(o => {
        const m = (o.date || '').substring(0, 7);
        if (!m) return;
        if (!monthMap[m]) monthMap[m] = { date: m, revenue: 0, orders: 0, commission: 0 };
        monthMap[m].revenue += (o.price || 0);
        monthMap[m].orders++;
      });
      Object.values(monthMap).forEach(r => {
        r.commission = Math.round(r.revenue * commissionRate / 100);
      });
      const records = Object.values(monthMap).sort((a, b) => b.date.localeCompare(a.date));

      this.setData({
        total, monthly, rate: commissionRate + '%', commissionTotal,
        records, loading: false
      });
    } catch (e) {
      console.error('Agent earnings load error:', e);
      this.setData({ loading: false });
    }
  }
});
