const api = require('../../../utils/cloudbase');
const util = require('../../../utils/util');

Page({
  data: {
    loading: true,
    list: [],
    activeTab: 0,
    tabs: ['待审核', '已通过', '已拒绝'],
    // 审核详情弹窗
    showDetail: false,
    currentItem: null,
    reviewNote: ''
  },

  onShow() { this.loadList(); },

  onPullDownRefresh() { this.loadList().finally(() => wx.stopPullDownRefresh()); },

  async loadList() {
    this.setData({ loading: true });
    try {
      let where = {};
      if (this.data.activeTab === 0) where = { status: 'pending' };
      else if (this.data.activeTab === 1) where = { status: 'approved' };
      else where = { status: 'rejected' };

      const res = await api.query('counselors', where, {
        limit: 50,
        orderBy: { field: 'createTime', direction: 'desc' }
      });

      const list = (res.data || []).map(c => ({
        ...c,
        timeLabel: util.formatTime(c.createTime, 'MM-DD HH:mm'),
        statusLabel: { pending: '待审核', approved: '已通过', rejected: '已拒绝' }[c.status] || '未知',
        statusColor: { pending: '#F59E0B', approved: '#10B981', rejected: '#EF4444' }[c.status] || '#94A3B8',
        certLabel: c.certType === 'national' ? '国家二级/三级心理咨询师' : (c.certType === 'registered' ? '注册系统心理师' : c.certType || '其他')
      }));

      this.setData({ list, loading: false });
    } catch (e) {
      console.error('Load review list error:', e);
      this.setData({ loading: false });
    }
  },

  onTabTap(e) {
    const index = Number(e.currentTarget.dataset.index);
    this.setData({ activeTab: index }, () => this.loadList());
  },

  // 打开审核详情
  onViewDetail(e) {
    const { id } = e.currentTarget.dataset;
    const item = this.data.list.find(c => c._id === id);
    if (item) {
      this.setData({ showDetail: true, currentItem: item, reviewNote: '' });
    }
  },

  onCloseDetail() {
    this.setData({ showDetail: false, currentItem: null });
  },

  onNoteInput(e) {
    this.setData({ reviewNote: e.detail.value });
  },

  // 审核通过
  async onApprove() {
    const item = this.data.currentItem;
    if (!item) return;

    wx.showModal({
      title: '审核通过',
      content: `确定通过「${item.name || '咨询师'}」的入驻申请吗？`,
      success: async (res) => {
        if (!res.confirm) return;
        util.showLoading('处理中...');
        try {
          await api.update('counselors', item._id, {
            status: 'approved',
            reviewTime: new Date(),
            reviewNote: this.data.reviewNote || '审核通过'
          });

          // 发送审核结果消息给咨询师
          const app = getApp();
          await api.add('messages', {
            _openid: item._openid || '',
            type: 'system',
            title: '入驻审核通过',
            content: `恭喜！您的咨询师入驻申请已通过审核。${this.data.reviewNote ? '审核备注：' + this.data.reviewNote : ''}现在您可以开始接收咨询预约了。`,
            read: false,
            createTime: new Date(),
            updateTime: new Date()
          });

          util.hideLoading();
          this.setData({ showDetail: false });
          wx.showToast({ title: '已通过', icon: 'success' });
          this.loadList();
        } catch (e) {
          util.hideLoading();
          wx.showToast({ title: '操作失败', icon: 'none' });
        }
      }
    });
  },

  // 审核拒绝
  async onReject() {
    const item = this.data.currentItem;
    if (!item) return;
    if (!this.data.reviewNote.trim()) {
      wx.showToast({ title: '请填写拒绝原因', icon: 'none' });
      return;
    }

    wx.showModal({
      title: '审核拒绝',
      content: `确定拒绝「${item.name || '咨询师'}」的入驻申请吗？`,
      success: async (res) => {
        if (!res.confirm) return;
        util.showLoading('处理中...');
        try {
          await api.update('counselors', item._id, {
            status: 'rejected',
            reviewTime: new Date(),
            reviewNote: this.data.reviewNote
          });

          // 发送拒绝消息
          await api.add('messages', {
            _openid: item._openid || '',
            type: 'system',
            title: '入驻审核未通过',
            content: `很遗憾，您的咨询师入驻申请未通过审核。原因：${this.data.reviewNote}。您可以在完善资料后重新提交申请。`,
            read: false,
            createTime: new Date(),
            updateTime: new Date()
          });

          util.hideLoading();
          this.setData({ showDetail: false });
          wx.showToast({ title: '已拒绝', icon: 'none' });
          this.loadList();
        } catch (e) {
          util.hideLoading();
          wx.showToast({ title: '操作失败', icon: 'none' });
        }
      }
    });
  }
});
