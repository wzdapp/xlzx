const api = require('../../../utils/cloudbase');
const util = require('../../../utils/util');

Page({
  data: { loading: true, counselors: [] },

  onShow() { this.loadTeam(); },
  onPullDownRefresh() { this.loadTeam().finally(() => wx.stopPullDownRefresh()); },

  async loadTeam() {
    this.setData({ loading: true });
    try {
      const app = getApp();
      const openid = app.globalData.openid || '';

      // 查询当前代理信息
      const agentsRes = await api.query('agents', openid ? { _openid: openid } : {}, { limit: 1 });
      const agentInfo = (agentsRes.data || [])[0] || {};
      const agentId = agentInfo._id || '';

      // 按 agentId 过滤咨询师
      const counselorWhere = agentId ? { agentId } : {};
      const res = await api.query('counselors', counselorWhere, { limit: 50 });
      const counselors = res.data || [];

      if (!agentId) {
        console.warn('[agent-team] 未找到代理记录，显示全量数据');
      }

      // 加载每个咨询师的订单统计
      const enriched = await Promise.all(counselors.map(async (c) => {
        const ordersRes = await api.query('orders', {
          counselorId: c._id,
          status: api._.in(['paid', 'confirmed', 'completed'])
        }, { limit: 200 });
        const orders = ordersRes.data || [];
        const revenue = orders.reduce((s, o) => s + (o.price || 0), 0);
        return {
          _id: c._id,
          name: c.name || '未命名',
          city: c.city || '未知',
          orders: orders.length,
          revenue,
          rating: c.rating || '4.8',
          avatarUrl: c.avatarUrl || ''
        };
      }));

      this.setData({ counselors: enriched, loading: false });
    } catch (e) {
      console.error('Team load error:', e);
      this.setData({ loading: false });
    }
  },

  onViewDetail(e) {
    const { id } = e.currentTarget.dataset;
    wx.navigateTo({ url: `/packageCounselor/pages/detail/detail?id=${id}` });
  }
});