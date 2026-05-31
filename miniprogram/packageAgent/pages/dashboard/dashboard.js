const api = require('../../../utils/cloudbase');
const util = require('../../../utils/util');

Page({
  data: {
    loading: true,
    totalRevenue: 0,
    agentLevel: '城市合伙人',
    agentRegion: '惠州',
    stats: [
      { icon: '👥', label: '团队咨询师', value: '0', color: '#EEF2FF' },
      { icon: '📋', label: '本月订单', value: '0', color: '#ECFDF5' },
      { icon: '💰', label: '本月收益', value: '¥0', color: '#FFFBEB' },
      { icon: '📈', label: '佣金比例', value: '--', color: '#FCE7F3' }
    ],
    regionStats: [],
    maxOrders: 1,
    recentOps: []
  },

  onShow() { this.loadDashboard(); },
  onPullDownRefresh() { this.loadDashboard().finally(() => wx.stopPullDownRefresh()); },

  async loadDashboard() {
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
      const counselorWhere = agentId ? { agentId } : {};
      const orderWhere = {
        status: api._.in(['paid', 'confirmed', 'completed']),
        ...(agentId ? { agentId } : {})
      };
      const monthOrderWhere = {
        ...orderWhere,
        date: api._.gte(monthStart)
      };

      const [counselorsRes, monthOrdersRes, allOrdersRes] = await Promise.all([
        api.query('counselors', counselorWhere, { limit: 100 }),
        api.query('orders', monthOrderWhere, { limit: 500 }),
        api.query('orders', orderWhere, { limit: 500 })
      ]);

      const counselors = counselorsRes.data || [];
      const monthOrders = monthOrdersRes.data || [];
      const allOrders = allOrdersRes.data || [];

      const monthRevenue = monthOrders.reduce((s, o) => s + (o.price || 0), 0);
      const totalRevenue = allOrders.reduce((s, o) => s + (o.price || 0), 0);

      // 各城市业绩统计
      const cityMap = {};
      monthOrders.forEach(o => {
        const city = o.city || '未知';
        if (!cityMap[city]) cityMap[city] = { city, orders: 0, revenue: 0 };
        cityMap[city].orders++;
        cityMap[city].revenue += (o.price || 0);
      });
      const regionStats = Object.values(cityMap);
      const maxOrders = Math.max(1, ...regionStats.map(r => r.orders));

      // 最近动态
      const recentOps = allOrders.slice(0, 5).map(o => ({
        desc: `订单完成 · ${o.counselorName || '咨询师'} · ¥${o.price}`,
        time: o.date || ''
      }));

      if (!agentId) {
        console.warn('[agent-dashboard] 未找到代理记录，显示全量数据');
      }

      this.setData({
        totalRevenue,
        agentLevel: agentInfo.level || '城市合伙人',
        agentRegion: agentInfo.region || '惠州',
        commissionRate,
        stats: [
          { icon: '👥', label: '团队咨询师', value: String(counselors.length), color: '#EEF2FF' },
          { icon: '📋', label: '本月订单', value: String(monthOrders.length), color: '#ECFDF5' },
          { icon: '💰', label: '本月营收', value: '¥' + monthRevenue.toLocaleString(), color: '#FFFBEB' },
          { icon: '📈', label: '佣金比例', value: commissionRate + '%', color: '#FCE7F3' }
        ],
        regionStats,
        maxOrders,
        recentOps,
        loading: false
      });
    } catch (e) {
      console.error('Agent dashboard load error:', e);
      this.setData({ loading: false });
    }
  }
});
