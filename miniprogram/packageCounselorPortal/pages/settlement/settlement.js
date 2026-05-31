const api = require('../../../utils/cloudbase');
const util = require('../../../utils/util');
const appConfig = require('../../../config/index');

Page({
  data: {
    loading: true,
    // 账户信息
    balance: 0,
    pendingBalance: 0,
    totalEarnings: 0,
    // 结算记录
    settlements: [],
    activeTab: 0,
    tabs: ['全部', '待处理', '已到账'],
    // 提现弹窗
    showWithdraw: false,
    withdrawAmount: '',
    bankInfo: { bank: '请先绑定银行卡', cardNo: '****', cardName: '' },
    withdrawing: false
  },

  onShow() { this.loadData(); },

  onPullDownRefresh() { this.loadData().finally(() => wx.stopPullDownRefresh()); },

  async loadData() {
    this.setData({ loading: true });
    try {
      const app = getApp();
      const counselorId = app.globalData.counselorId || '';
      const baseWhere = counselorId ? { counselorId } : {};

      const [settleRes, ordersRes] = await Promise.all([
        api.query('settlements', baseWhere, { limit: 50, orderBy: { field: 'createTime', direction: 'desc' } }),
        api.query('orders', { ...baseWhere, status: api._.in(['paid', 'confirmed', 'completed']) }, { limit: 500 })
      ]);

      const orders = ordersRes.data || [];
      const totalEarnings = orders.reduce((s, o) => s + (o.price || 0), 0);
      const pendingOrders = orders.filter(o => o.status === 'confirmed');
      const pendingBalance = pendingOrders.reduce((s, o) => s + (o.price || 0), 0);
      const settledRes = settleRes.data || [];
      const settledTotal = settledRes.filter(s => s.status === 'completed').reduce((s, item) => s + (item.amount || 0), 0);
      const balance = totalEarnings - pendingBalance - settledTotal;

      const settlements = settledRes.map(s => ({
        ...s,
        timeLabel: util.formatTime(s.createTime, 'YYYY-MM-DD'),
        statusLabel: { pending: '处理中', completed: '已到账', rejected: '已拒绝' }[s.status] || '未知',
        statusColor: { pending: '#F59E0B', completed: '#10B981', rejected: '#EF4444' }[s.status] || '#94A3B8'
      }));

      // 读取银行信息
      const bankInfo = wx.getStorageSync('bankInfo') || { bank: '请先绑定银行卡', cardNo: '****' };

      this.setData({
        balance: Math.max(0, balance),
        pendingBalance,
        totalEarnings,
        settlements,
        bankInfo,
        loading: false
      });
      this.filterSettlements();
    } catch (e) {
      console.error('Load settlement error:', e);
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

  // 打开提现弹窗
  onWithdrawTap() {
    if (this.data.balance <= 0) {
      wx.showToast({ title: '暂无可提现余额', icon: 'none' });
      return;
    }
    if (!this.data.bankInfo.cardNo || this.data.bankInfo.cardNo === '****') {
      wx.showModal({
        title: '提示',
        content: '请先绑定银行卡后再提现。\n\n请联系平台客服进行银行卡绑定。\n客服电话：' + appConfig.SERVICE_PHONE,
        showCancel: false,
        confirmText: '我知道了'
      });
      return;
    }
    this.setData({ showWithdraw: true, withdrawAmount: '' });
  },

  onCloseWithdraw() {
    this.setData({ showWithdraw: false });
  },

  onAmountInput(e) {
    this.setData({ withdrawAmount: e.detail.value });
  },

  // 全部提现
  onWithdrawAll() {
    this.setData({ withdrawAmount: String(this.data.balance) });
  },

  // 确认提现
  async onConfirmWithdraw() {
    const amount = parseFloat(this.data.withdrawAmount);
    if (isNaN(amount) || amount <= 0) {
      wx.showToast({ title: '请输入有效金额', icon: 'none' });
      return;
    }
    if (amount < 10) {
      wx.showToast({ title: '最低提现金额为¥10', icon: 'none' });
      return;
    }
    if (amount > this.data.balance) {
      wx.showToast({ title: '提现金额超过可提现余额', icon: 'none' });
      return;
    }

    wx.showModal({
      title: '确认提现',
      content: `提现金额：¥${amount}\n到账银行：${this.data.bankInfo.bank}\n预计1-3个工作日到账`,
      success: async (res) => {
        if (!res.confirm) return;
        this.setData({ withdrawing: true });
        util.showLoading('提交中...');

        try {
          const app = getApp();
          const counselorId = app.globalData.counselorId || '';

          await api.add('settlements', {
            counselorId,
            amount,
            bankInfo: this.data.bankInfo,
            status: 'pending',
            type: 'withdraw',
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

  // 查看结算详情
  onSettlementTap(e) {
    const { id } = e.currentTarget.dataset;
    const s = this.data.settlements.find(item => item._id === id);
    if (!s) return;

    wx.showModal({
      title: '结算详情',
      content: [
        `金额：¥${s.amount || 0}`,
        `状态：${s.statusLabel}`,
        `银行：${s.bankInfo ? s.bankInfo.bank : '未知'}`,
        `卡号：${s.bankInfo ? s.bankInfo.cardNo : '****'}`,
        `申请时间：${s.timeLabel}`,
        s.note ? `备注：${s.note}` : ''
      ].filter(Boolean).join('\n'),
      showCancel: false,
      confirmText: '关闭'
    });
  },

  // 绑定银行卡
  onBindBank() {
    wx.showModal({
      title: '银行卡管理',
      content: '请联系平台客服进行银行卡绑定和变更。\n\n客服电话：' + appConfig.SERVICE_PHONE + '\n工作时间：周一至周五 9:00-18:00',
      showCancel: false,
      confirmText: '我已知晓'
    });
  }
});
