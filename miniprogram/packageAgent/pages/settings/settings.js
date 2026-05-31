const api = require('../../../utils/cloudbase');
const util = require('../../../utils/util');
const { AGENT_LEVEL_LABEL } = require('../../../utils/constants');
const appConfig = require('../../../config/index');

Page({
  data: {
    loading: true, level: '城市合伙人', region: '惠州', rate: '30%', fee: '¥50,000',
    showBankBind: false, bankFormName: '', bankFormCard: '', bankFormHolder: ''
  },

  onShow() { this.loadSettings(); },

  async loadSettings() {
    this.setData({ loading: true });
    try {
      const app = getApp();
      const openid = app.globalData.openid || '';
      let agent = null;

      // 按 openid 查询当前代理
      const res = await api.query('agents', openid ? { _openid: openid } : {}, { limit: 1 });
      agent = (res.data || [])[0];

      if (agent) {
        this.setData({
          level: AGENT_LEVEL_LABEL[agent.level] || agent.level || '城市合伙人',
          region: agent.region || '惠州',
          rate: (agent.commissionRate || 30) + '%',
          fee: agent.fee ? '¥' + agent.fee.toLocaleString() : '¥50,000',
          loading: false
        });
      } else {
        this.setData({ loading: false });
      }
    } catch (e) {
      console.error('Settings load error:', e);
      this.setData({ loading: false });
    }
  },

  onMenuTap(e) {
    const { action } = e.currentTarget.dataset;

    switch (action) {
      case '代理协议':
        wx.navigateTo({ url: '/packageUser/pages/privacy/privacy?type=agreement' });
        break;
      case '银行卡管理':
        this.onBindBank();
        break;
      case '联系平台':
        wx.showModal({
          title: '联系平台',
          content: '客服电话：' + appConfig.SERVICE_PHONE + '\n工作时间：周一至周五 9:00-18:00\n联系邮箱：support@xinlizixun.cn',
          showCancel: false,
          confirmText: '我知道了'
        });
        break;
      case '通知设置':
        wx.showToast({ title: '通知设置功能开发中', icon: 'none' });
        break;
      default:
        wx.showToast({ title: '功能开发中', icon: 'none' });
    }
  },

  // 银行卡绑定
  onBindBank() { this.setData({ showBankBind: true }); },
  onCloseBankBind() { this.setData({ showBankBind: false }); },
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
    this.setData({ showBankBind: false });
    wx.showToast({ title: '银行卡绑定成功', icon: 'success' });
  }
});
