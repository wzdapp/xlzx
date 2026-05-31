const api = require('../../../utils/cloudbase');
const util = require('../../../utils/util');
const { ORDER_STATUS } = require('../../../utils/constants');

Page({
  data: {
    courseId: '',
    course: null,
    loading: true,
    // 播放器
    videoUrl: '',
    isPlaying: false,
    currentTime: 0,
    duration: 0,
    progress: 0,
    // 章节
    chapters: [],
    currentChapter: 0,
    // 已购检查
    hasPurchased: false,
    checkingPurchase: true
  },

  onLoad(options) {
    if (options.id) {
      this.setData({ courseId: options.id });
      this.checkPurchase(options.id);
    }
  },

  async checkPurchase(courseId) {
    try {
      const app = getApp();
      const openid = app.globalData.openid;
      if (!openid) {
        this.setData({ checkingPurchase: false, hasPurchased: false });
        return;
      }
      const res = await api.query('orders', {
        _openid: openid,
        targetId: courseId,
        status: api._.in(['paid', 'completed'])
      }, { limit: 1 });
      this.setData({
        hasPurchased: (res.data && res.data.length > 0),
        checkingPurchase: false
      });
      if (res.data && res.data.length > 0) {
        this.loadCourse(courseId);
      }
    } catch (e) {
      console.error('Check purchase error:', e);
      this.setData({ checkingPurchase: false });
    }
  },

  async loadCourse(id) {
    this.setData({ loading: true });
    try {
      const res = await api.get('video_courses', id);
      if (res.code === 0 && res.data) {
        const course = res.data;
        const chapters = (course.chapters || []).map((ch, i) => ({
          ...ch,
          index: i,
          durationLabel: this.formatDuration(ch.duration || 0)
        }));

        const currentChapter = chapters.length > 0 ? 0 : -1;

        this.setData({
          course: {
            ...course,
            title: course.title || course.name || '视频课程',
            cover: course.cover || course.thumb || '',
            teacherName: course.teacherName || '资深讲师',
            chapterCount: chapters.length
          },
          chapters,
          currentChapter,
          videoUrl: chapters.length > 0 ? (chapters[0].url || chapters[0].videoUrl || '') : '',
          loading: false
        });
      } else {
        wx.showToast({ title: '课程不存在', icon: 'none' });
        this.setData({ loading: false });
      }
    } catch (e) {
      console.error('Load video course error:', e);
      this.setData({ loading: false });
      wx.showToast({ title: '加载失败', icon: 'none' });
    }
  },

  // 切换章节
  onChapterTap(e) {
    const { index } = e.currentTarget.dataset;
    const chapter = this.data.chapters[index];
    if (!chapter) return;

    wx.showLoading({ title: '加载视频...' });
    this.setData({
      currentChapter: index,
      videoUrl: chapter.url || chapter.videoUrl || '',
      isPlaying: false,
      currentTime: 0,
      progress: 0
    });

    // 记录学习进度
    this.saveProgress(this.data.courseId, index);

    setTimeout(() => wx.hideLoading(), 500);
  },

  // 保存学习进度
  async saveProgress(courseId, chapterIndex) {
    try {
      const app = getApp();
      const openid = app.globalData.openid;
      if (!openid) return;
      // 记录到用户学习进度集合
      await api.add('user_progress', {
        _openid: openid,
        courseId,
        chapterIndex,
        timestamp: new Date()
      }).catch((err) => {
        console.error('[videoPlayer] 学习进度记录失败:', err);
      });
    } catch (progressErr) {
      console.error('[videoPlayer] 保存进度异常:', progressErr);
    }
  },

  // 视频播放事件
  onPlay() {
    this.setData({ isPlaying: true });
  },

  onPause() {
    this.setData({ isPlaying: false });
  },

  onEnded() {
    this.setData({ isPlaying: false, progress: 100 });
    // 自动播放下一个章节
    const nextIndex = this.data.currentChapter + 1;
    if (nextIndex < this.data.chapters.length) {
      wx.showModal({
        title: '播放完成',
        content: `即将播放：${this.data.chapters[nextIndex].title || '下一章节'}`,
        showCancel: true,
        cancelText: '暂停',
        confirmText: '继续',
        success: (res) => {
          if (res.confirm) this.onChapterTap({ currentTarget: { dataset: { index: nextIndex } } });
        }
      });
    } else {
      wx.showToast({ title: '恭喜！已完成全部课程', icon: 'success' });
    }
  },

  onTimeUpdate(e) {
    const currentTime = e.detail.currentTime;
    const duration = e.detail.duration;
    if (duration > 0) {
      this.setData({
        currentTime,
        duration,
        progress: Math.round((currentTime / duration) * 100)
      });
    }
  },

  onError(e) {
    console.error('Video error:', e.detail);
    wx.showToast({ title: '视频加载失败', icon: 'none' });
  },

  // 格式化时长
  formatDuration(seconds) {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    return `${m}:${String(s).padStart(2, '0')}`;
  },

  // 格式化当前播放时间
  formatCurrentTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  },

  // 点击购买
  onBuyTap() {
    wx.navigateTo({
      url: `/packageUser/pages/courseDetail/courseDetail?id=${this.data.courseId}&type=video`
    });
  },

  // 返回
  onBack() {
    wx.navigateBack({ delta: 1 });
  },

  // 分享
  onShareAppMessage() {
    return {
      title: this.data.course ? (this.data.course.title || '视频课程') : '视频课程',
      path: `/packageUser/pages/videoPlayer/videoPlayer?id=${this.data.courseId}`
    };
  },

  // 页面卸载时保存进度
  onUnload() {
    if (this.data.currentChapter >= 0) {
      this.saveProgress(this.data.courseId, this.data.currentChapter);
    }
  }
});
