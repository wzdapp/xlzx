const api = require('../../../utils/cloudbase');
const util = require('../../../utils/util');
const appConfig = require('../../../config/index');

Page({
  data: {
    loading: true,
    // 账户
    commissionBalance: 0,
    pendingCommission: 0,
    totalCommission: 0,
    commissionRate: 30,
    // 结算记录
    settlements: [],
    activeTab: 0,
    tabs: ['全部', '待处理', '已到账'],
    // 提现
    showWithdraw: false,
    withdrawAmount: '',
    bankInfo: { bank: '请先绑定银行卡', cardNo: '****' },
    withdrawing: false,
    // 银行卡绑定表单
    showBankBind: false,
    bankFormName: '',
    bankFormCard: '',
    bankFormHolder: ''
  },

  onShow() { this.loadData(); },
  onPullDownRefresh() { this.loadData().finally(() => wx.stopPullDownRefresh()); },

  async loadData() {
    this.setData({ loading: true });
    try {
      const app = getApp();
      const openid = app.globalData.openid || '';

      // 查询当前代理信息
      const res = await api.query('agents', openid ? { _openid: openid } : {}, { limit: 1 });
      const agentInfo = (res.data || [])[0] || {};
      const agentId = agentInfo._id || '';
      const commissionRate = agentInfo.commissionRate || 30;

      // 按 agentId 过滤订单
      const orderWhere = {
        status: api._.in(['paid', 'confirmed', 'completed']),
        ...(agentId ? { agentId } : {})
      };

      const [ordersRes, settleRes] = await Promise.all([
        api.query('orders', orderWhere, { limit: 1000 }),
        api.query('settlements', { type: 'agent_withdraw', agentId: agentId || '' }, { limit: 50, orderBy: { field: 'createTime', direction: 'desc' } })
      ]);

      const orders = ordersRes.data || [];
      const totalRevenue = orders.reduce((s, o) => s + (o.price || 0), 0);
      const paidOrders = orders.filter(o => o.status !== 'completed');
      const pendingRevenue = paidOrders.reduce((s, o) => s + (o.price || 0), 0);
      const completedRevenue = orders.filter(o => o.status === 'completed').reduce((s, o) => s + (o.price || 0), 0);

      const totalCommission = Math.round(totalRevenue * commissionRate / 100);
      const pendingCommission = Math.round(pendingRevenue * commissionRate / 100);

      const settledRes = settleRes.data || [];
      const settledTotal = settledRes.filter(s => s.status === 'completed').reduce((s, item) => s + (item.amount || 0), 0);
      const commissionBalance = totalCommission - settledTotal;

      const settlements = settledRes.map(s => ({
        ...s,
        timeLabel: util.formatTime(s.createTime, 'YYYY-MM-DD'),
        statusLabel: { pending: '处理中', completed: '已到账', rejected: '已拒绝' }[s.status] || '未知',
        statusColor: { pending: '#F59E0B', completed: '#10B981', rejected: '#EF4444' }[s.status] || '#94A3B8'
      }));

      const bankInfo = wx.getStorageSync('agentBankInfo') || { bank: '请先绑定银行卡', cardNo: '****' };

      this.setData({
        commissionBalance: Math.max(0, commissionBalance),
        pendingCommission,
        totalCommission,
        commissionRate,
        settlements,
        bankInfo,
        loading: false
      });
      this.filterSettlements();
    } catch (e) {
      console.error('Load agent settlement error:', e);
      this.setData({ loading: false });
    }
  },

  filterSettlements() {
    const { activeTab, settlements } = this.data;
    let filtered = settlements;
    if (activeTab === 1) filtered = settlements.filter(s => s.status === 'pending');
    if (activeTab === 2) filtered = settlements.filter(s => s.status === 'completed');
    this.setData({ filteredSettlements: filtered });
  },

  onTabTap(e) {
    const index = Number(e.currentTarget.dataset.index);
    this.setData({ activeTab: index }, () => this.filterSettlements());
  },

  onWithdrawTap() {
    if (this.data.commissionBalance <= 0) {
      wx.showToast({ title: '暂无可提现佣金', icon: 'none' });
      return;
    }
    if (!this.data.bankInfo.cardNo || this.data.bankInfo.cardNo === '****') {
      wx.showModal({
        title: '提示',
        content: '请先绑定银行卡后再提现，请联系平台客服：' + appConfig.SERVICE_PHONE,
        showCancel: false,
        confirmText: '我知道了'
      });
      return;
    }
    this.setData({ showWithdraw: true, withdrawAmount: '' });
  },

  onCloseWithdraw() { this.setData({ showWithdraw: false }); },
  onAmountInput(e) { this.setData({ withdrawAmount: e.detail.value }); },
  onWithdrawAll() { this.setData({ withdrawAmount: String(this.data.commissionBalance) }); },

  async onConfirmWithdraw() {
    const amount = parseFloat(this.data.withdrawAmount);
    if (isNaN(amount) || amount <= 0) {
      wx.showToast({ title: '请输入有效金额', icon: 'none' });
      return;
    }
    if (amount < 100) {
      wx.showToast({ title: '最低提现金额为¥100', icon: 'none' });
      return;
    }
    if (amount > this.data.commissionBalance) {
      wx.showToast({ title: '超过可提现佣金', icon: 'none' });
      return;
    }

    wx.showModal({
      title: '确认提现',
      content: `提现金额：¥${amount}\n预计3-5个工作日到账`,
      success: async (res) => {
        if (!res.confirm) return;
        this.setData({ withdrawing: true });
        util.showLoading('提交中...');

        try {
          const app = getApp();
          const agentId = app.globalData.agentId || '';

          await api.add('settlements', {
            agentId,
            amount,
            bankInfo: this.data.bankInfo,
            status: 'pending',
            type: 'agent_withdraw',
            createTime: new Date(),
            updateTime: new Date()
          });

          util.hideLoading();
          this.setData({ showWithdraw: false, withdrawing: false });
          wx.showToast({ title: '提现申请已提交', icon: 'success' });
          this.loadData();
        } catch (e) {
          util.hideLoading();
          this.setData({ withdrawing: false });
          wx.showToast({ title: '提交失败', icon: 'none' });
        }
      }
    });
  },

  onSettlementTap(e) {
    const { id } = e.currentTarget.dataset;
    const s = this.data.settlements.find(item => item._id === id);
    if (!s) return;
    wx.showModal({
      title: '结算详情',
      content: `金额：¥${s.amount || 0}\n状态：${s.statusLabel}\n时间：${s.timeLabel}`,
      showCancel: false,
      confirmText: '关闭'
    });
  },

  onBindBank() {
    this.setData({ showBankBind: true });
  },

  onCloseBankBind() {
    this.setData({ showBankBind: false });
  },

  onBankNameInput(e) { this.setData({ bankFormName: e.detail.value }); },
  onBankCardInput(e) { this.setData({ bankFormCard: e.detail.value }); },
  onBankHolderInput(e) { this.setData({ bankFormHolder: e.detail.value }); },

  onConfirmBankBind() {
    const { bankFormName, bankFormCard, bankFormHolder } = this.data;
    if (!bankFormName || !bankFormCard || !bankFormHolder) {
      wx.showToast({ title: '请填写完整信息', icon: 'none' });
      return;
    }
    if (!/^\d{16,19}$/.test(bankFormCard)) {
      wx.showToast({ title: '银行卡号格式不正确', icon: 'none' });
      return;
    }
    const bankInfo = {
      bank: bankFormName,
      cardNo: bankFormCard.slice(-4).padStart(bankFormCard.length, '*'),
      cardFull: bankFormCard,
      holder: bankFormHolder
    };
    wx.setStorageSync('agentBankInfo', bankInfo);
    this.setData({ showBankBind: false, bankInfo });
    wx.showToast({ title: '银行卡绑定成功', icon: 'success' });
  }
});
