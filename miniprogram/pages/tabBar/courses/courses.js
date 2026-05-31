const api = require('../../../utils/cloudbase');
const util = require('../../../utils/util');

Page({
  data: {
    activeTab: 0,
    tabs: ['公开课', '视频课'],
    // 公开课
    courses: [],
    courseStatus: 'all',
    courseStatusOptions: [
      { value: 'all', label: '全部' },
      { value: 'upcoming', label: '即将开始' },
      { value: 'ongoing', label: '进行中' },
      { value: 'ended', label: '已结束' }
    ],
    // 视频课
    videoCourses: [],
    videoCategories: [],
    activeVideoCategory: 'all',
    loading: true,
    page: 1,
    hasMore: true,
    videoPage: 1,
    videoHasMore: true,
    refreshing: false
  },

  onLoad(options) {
    if (options.tab === '1') {
      this.setData({ activeTab: 1 });
    }
    this.loadData();
  },

  onShow() {
    // 仅刷新统计不重载全部
  },

  onPullDownRefresh() {
    this.setData({ refreshing: true });
    Promise.all([this.loadCourses(true), this.loadVideos(true)]).finally(() => {
      this.setData({ refreshing: false });
      wx.stopPullDownRefresh();
    });
  },

  async loadData() {
    this.setData({ loading: true });
    await Promise.all([this.loadCourses(true), this.loadVideos(true)]);
    this.setData({ loading: false });
  },

  onCourseStatusChange(e) {
    const status = e.currentTarget.dataset.status;
    this.setData({ courseStatus: status });
    this.loadCourses(true);
  },

  onVideoCategoryChange(e) {
    const cat = e.currentTarget.dataset.cat;
    this.setData({ activeVideoCategory: cat });
    this.loadVideos(true);
  },

  async loadCourses(reset = false) {
    const { courseStatus } = this.data;
    const where = {};
    if (courseStatus !== 'all') where.status = courseStatus;
    const page = reset ? 1 : this.data.page;
    const res = await api.query('courses', where, {
      limit: 20, skip: (page - 1) * 20,
      orderBy: { field: 'date', direction: 'asc' }
    });
    const list = reset ? (res.data || []) : [...this.data.courses, ...(res.data || [])];
    this.setData({
      courses: list, page,
      hasMore: (res.data || []).length >= 20
    });
  },

  onCoursesLoadMore() {
    if (!this.data.hasMore) return;
    this.setData({ page: this.data.page + 1 }, () => this.loadCourses());
  },

  async loadVideos(reset = false) {
    const where = {};
    if (this.data.activeVideoCategory !== 'all') {
      where.category = this.data.activeVideoCategory;
    }
    const page = reset ? 1 : this.data.videoPage;
    const res = await api.query('video_courses', where, {
      limit: 20, skip: (page - 1) * 20,
      orderBy: { field: 'sales', direction: 'desc' }
    });
    const list = reset ? (res.data || []) : [...this.data.videoCourses, ...(res.data || [])];
    // 提取分类
    const cats = new Set();
    list.forEach(v => v.category && cats.add(v.category));
    const videoCategories = ['all', ...Array.from(cats)];
    this.setData({
      videoCourses: list, videoPage: page,
      videoHasMore: (res.data || []).length >= 20,
      videoCategories: videoCategories.map(c => ({ value: c, label: c === 'all' ? '全部' : c }))
    });
  },

  onVideosLoadMore() {
    if (!this.data.videoHasMore) return;
    this.setData({ videoPage: this.data.videoPage + 1 }, () => this.loadVideos());
  },

  onTabTap(e) {
    this.setData({ activeTab: Number(e.currentTarget.dataset.index) });
  },

  onCourseTap(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: `/packageUser/pages/courseDetail/courseDetail?id=${id}&type=public` });
  },

  onVideoTap(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: `/packageUser/pages/courseDetail/courseDetail?id=${id}&type=video` });
  },

  onShareAppMessage() {
    return {
      title: '来心灵驿站，发现更多优质课程',
      path: '/pages/tabBar/courses/courses'
    };
  }
});
