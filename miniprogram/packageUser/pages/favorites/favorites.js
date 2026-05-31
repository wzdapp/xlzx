const api = require('../../../utils/cloudbase');
const util = require('../../../utils/util');

Page({
  data: {
    loading: true,
    favorites: [],
    activeTab: 0,
    tabs: ['全部', '咨询师', '课程']
  },

  onShow() { this.loadFavorites(); },

  onPullDownRefresh() { this.loadFavorites().finally(() => wx.stopPullDownRefresh()); },

  async loadFavorites() {
    this.setData({ loading: true });
    try {
      const app = getApp();
      const openid = app.globalData.openid || '';
      if (!openid) {
        this.setData({ loading: false, favorites: [] });
        wx.showToast({ title: '请先登录', icon: 'none' });
        return;
      }

      const res = await api.query('favorites', { _openid: openid }, {
        limit: 100,
        orderBy: { field: 'createTime', direction: 'desc' }
      });

      const favorites = (res.data || []).map(f => ({
        ...f,
        timeLabel: util.formatTime(f.createTime, 'MM-DD'),
        typeLabel: { counselor: '咨询师', course: '课程', video_course: '视频课' }[f.targetType] || '其他',
        typeIcon: { counselor: '👨‍⚕️', course: '📚', video_course: '🎬' }[f.targetType] || '📌'
      }));

      this.setData({ favorites, loading: false });
      this.filterFavorites();
    } catch (e) {
      console.error('Load favorites error:', e);
      this.setData({ loading: false });
    }
  },

  filterFavorites() {
    const { activeTab, favorites } = this.data;
    let filtered = favorites;
    if (activeTab === 1) filtered = favorites.filter(f => f.targetType === 'counselor');
    if (activeTab === 2) filtered = favorites.filter(f => f.targetType === 'course' || f.targetType === 'video_course');
    this.setData({ filteredFavorites: filtered });
  },

  onTabTap(e) {
    const index = Number(e.currentTarget.dataset.index);
    this.setData({ activeTab: index }, () => this.filterFavorites());
  },

  onItemTap(e) {
    const { id, type, targetid } = e.currentTarget.dataset;

    if (type === 'counselor') {
      wx.navigateTo({ url: `/packageCounselor/pages/detail/detail?id=${targetid}` });
    } else {
      const courseType = type === 'video_course' ? 'video' : 'public';
      wx.navigateTo({ url: `/packageUser/pages/courseDetail/courseDetail?id=${targetid}&type=${courseType}` });
    }
  },

  async onRemove(e) {
    const { id } = e.currentTarget.dataset;
    wx.showModal({
      title: '取消收藏',
      content: '确定要取消收藏吗？',
      success: async (res) => {
        if (!res.confirm) return;
        try {
          await api.remove('favorites', id);
          wx.showToast({ title: '已取消收藏', icon: 'success' });
          this.loadFavorites();
        } catch (e) {
          wx.showToast({ title: '操作失败', icon: 'none' });
        }
      }
    });
  },

  // 批量管理
  onToggleManage() {
    const manageMode = !this.data.manageMode;
    this.setData({ manageMode, selectedIds: [] });
  },

  onToggleSelect(e) {
    const { id } = e.currentTarget.dataset;
    let selectedIds = [...(this.data.selectedIds || [])];
    const idx = selectedIds.indexOf(id);
    if (idx > -1) selectedIds.splice(idx, 1);
    else selectedIds.push(id);
    this.setData({ selectedIds });
  },

  async onBatchRemove() {
    const { selectedIds } = this.data;
    if (!selectedIds || selectedIds.length === 0) {
      wx.showToast({ title: '请选择要删除的收藏', icon: 'none' });
      return;
    }

    wx.showModal({
      title: '批量删除',
      content: `确定要删除${selectedIds.length}条收藏吗？`,
      success: async (res) => {
        if (!res.confirm) return;
        util.showLoading('删除中...');
        try {
          await Promise.all(selectedIds.map(id => api.remove('favorites', id)));
          util.hideLoading();
          wx.showToast({ title: '已删除', icon: 'success' });
          this.setData({ manageMode: false, selectedIds: [] });
          this.loadFavorites();
        } catch (e) {
          util.hideLoading();
          wx.showToast({ title: '操作失败', icon: 'none' });
        }
      }
    });
  }
});
