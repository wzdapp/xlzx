const api = require('../../../utils/cloudbase');
const util = require('../../../utils/util');

Page({
  data: {
    city: { id: 'huizhou', name: '惠州' },
    cityList: [
      { id: 'huizhou', name: '惠州' },
      { id: 'shenzhen', name: '深圳' },
      { id: 'guangzhou', name: '广州' }
    ],
    showCityPicker: false,
    banners: [
      { id: 1, title: '心灵成长之旅', subtitle: '专业咨询师陪伴你走过每一步', color: '#6366F1' },
      { id: 2, title: '放下焦虑', subtitle: '学会与自己和解，从心开始', color: '#8B5CF6' },
      { id: 3, title: '倾听你的故事', subtitle: '安全、私密、专业的一对一咨询服务', color: '#A78BFA' }
    ],
    currentBanner: 0,
    searchKeyword: '',
    counselors: [],
    courses: [],
    videoCourses: [],
    loading: true,
    refreshing: false,
    showGuide: false,
    hasError: false
  },

  onLoad() {
    const app = getApp();
    if (app.globalData.currentCity) {
      this.setData({ city: app.globalData.currentCity });
    }
    this.loadData();
    this.checkGuide();
    this.checkErrorState();
  },

  onShow() {
    const app = getApp();
    if (app.globalData.currentCity) {
      const city = app.globalData.currentCity;
      if (city.id !== this.data.city.id) {
        this.setData({ city });
        this.loadData();
      }
    }
  },

  onPullDownRefresh() {
    this.setData({ refreshing: true });
    this.loadData().finally(() => {
      this.setData({ refreshing: false });
      wx.stopPullDownRefresh();
    });
  },

  onShareAppMessage() {
    return {
      title: '心灵驿站 - 专业心理咨询平台',
      path: '/pages/tabBar/home/home'
    };
  },

  checkGuide() {
    const shown = wx.getStorageSync('guide_shown');
    if (!shown) {
      this.setData({ showGuide: true });
    }
  },

  checkErrorState() {
    const app = getApp();
    if (!app.globalData.isOnline) {
      this.setData({ hasError: true, loading: false });
    }
  },

  async loadData() {
    const { city } = this.data;
    if (!getApp().globalData.isOnline) {
      this.setData({ loading: false, hasError: true });
      return;
    }
    try {
      this.setData({ loading: true, hasError: false });
      const [counselors, courses, videoCourses] = await Promise.all([
        api.query('counselors', { status: api._.neq('offline') }, { limit: 6, orderBy: { field: 'rating', direction: 'desc' } }),
        api.query('courses', { city: api._.or(api._.eq(city.id), api._.exists(false)) }, { limit: 4, orderBy: { field: 'createTime', direction: 'desc' } }),
        api.query('video_courses', {}, { limit: 6, orderBy: { field: 'sales', direction: 'desc' } })
      ]);
      this.setData({
        counselors: counselors.data || [],
        courses: courses.data || [],
        videoCourses: videoCourses.data || [],
        loading: false,
        hasError: false
      });
    } catch (e) {
      console.error('首页加载失败:', e);
      this.setData({ loading: false, hasError: true });
    }
  },

  onSearchInput(e) {
    this.setData({ searchKeyword: e.detail.value });
  },

  onSearchConfirm() {
    this.onSearch();
  },

  onCityTap() {
    this.setData({ showCityPicker: true });
  },

  onCitySelect(e) {
    const city = e.currentTarget.dataset.city;
    this.setData({ city, showCityPicker: false });
    getApp().switchCity(city);
    this.loadData();
  },

  onCloseCityPicker() {
    this.setData({ showCityPicker: false });
  },

  onBannerChange(e) {
    this.setData({ currentBanner: e.detail.current });
  },

  onBannerTap(e) {
    const idx = this.data.currentBanner;
    const routes = {
      0: '/pages/tabBar/counselor/counselor',
      1: '/pages/tabBar/courses/courses',
      2: '/pages/tabBar/courses/courses?tab=1'
    };
    const url = routes[idx];
    if (url) {
      if (url.startsWith('/pages/tabBar/')) {
        wx.switchTab({ url });
      } else {
        wx.navigateTo({ url });
      }
    }
  },

  onCounselorTap(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: `/packageCounselor/pages/detail/detail?id=${id}` });
  },

  onCourseTap(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: `/packageUser/pages/courseDetail/courseDetail?id=${id}&type=public` });
  },

  onVideoTap(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: `/packageUser/pages/courseDetail/courseDetail?id=${id}&type=video` });
  },

  onSearch() {
    const keyword = this.data.searchKeyword.trim();
    if (!keyword) {
      return util.showToast('请输入搜索内容');
    }
    wx.navigateTo({ url: `/pages/tabBar/counselor/counselor?keyword=${encodeURIComponent(keyword)}` });
  },

  onQuickAction(e) {
    const type = e.currentTarget.dataset.type;
    const routes = {
      counselor: '/pages/tabBar/counselor/counselor',
      courses: '/pages/tabBar/courses/courses',
      video: '/pages/tabBar/courses/courses?tab=1',
      orders: '/packageUser/pages/orders/orders'
    };
    const url = routes[type];
    if (url) {
      if (url.startsWith('/pages/tabBar/')) {
        wx.switchTab({ url });
      } else {
        wx.navigateTo({ url });
      }
    }
  },

  onViewAllCounselors() {
    wx.switchTab({ url: '/pages/tabBar/counselor/counselor' });
  },

  onViewAllCourses() {
    wx.switchTab({ url: '/pages/tabBar/courses/courses' });
  },

  onCloseGuide() {
    this.setData({ showGuide: false });
    wx.setStorageSync('guide_shown', true);
  },

  onRetry() {
    this.loadData();
  }
});
