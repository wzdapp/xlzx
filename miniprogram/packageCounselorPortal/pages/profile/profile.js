const api = require('../../../utils/cloudbase');
const util = require('../../../utils/util');

Page({
  data: {
    loading: true,
    profile: {
      name: '', title: '', avatar: '',
      phone: '', email: '',
      bio: '', tags: [], serviceTypes: ['线上视频', '线下面询'],
      price: 0, packages: []
    }
  },

  onShow() { this.loadProfile(); },

  async loadProfile() {
    this.setData({ loading: true });
    try {
      const app = getApp();
      const counselorId = app.globalData.counselorId;
      if (counselorId) {
        const res = await api.get('counselors', counselorId);
        if (res.code === 0 && res.data) {
          const c = res.data;
          this.setData({
            profile: {
              name: c.name || '',
              title: c.title || '',
              avatar: c.avatarUrl || '',
              phone: c.phone || '',
              email: c.email || '',
              bio: c.bio || '',
              tags: Array.isArray(c.tags) ? c.tags : [],
              serviceTypes: Array.isArray(c.serviceTypes) ? c.serviceTypes : ['线上视频'],
              price: c.price || 0,
              packages: Array.isArray(c.packages) ? c.packages : []
            },
            loading: false
          });
          return;
        }
      }
      this.setData({ loading: false });
    } catch (e) {
      console.error('Profile load error:', e);
      this.setData({ loading: false });
    }
  },

  onEdit() {
    const { profile } = this.data;
    const params = [
      `name=${encodeURIComponent(profile.name || '')}`,
      `title=${encodeURIComponent(profile.title || '')}`,
      `bio=${encodeURIComponent(profile.bio || '')}`,
      `price=${profile.price || 0}`
    ].join('&');
    wx.navigateTo({ url: `/packageCounselorPortal/pages/profileEdit/profileEdit?${params}` });
  }
});
