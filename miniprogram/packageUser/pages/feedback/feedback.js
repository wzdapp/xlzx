const api = require('../../../utils/cloudbase');
const util = require('../../../utils/util');

Page({
  data: {
    feedbackType: 'suggestion',
    feedbackTypes: [
      { value: 'suggestion', label: '功能建议' },
      { value: 'bug', label: '问题反馈' },
      { value: 'other', label: '其他' }
    ],
    content: '',
    contact: '',
    images: [],
    submitting: false
  },

  onTypeChange(e) {
    this.setData({ feedbackType: e.currentTarget.dataset.type });
  },

  onContentInput(e) {
    this.setData({ content: e.detail.value });
  },

  onContactInput(e) {
    this.setData({ contact: e.detail.value });
  },

  onChooseImage() {
    const maxCount = 4 - this.data.images.length;
    if (maxCount <= 0) {
      wx.showToast({ title: '最多上传4张图片', icon: 'none' });
      return;
    }
    wx.chooseImage({
      count: maxCount,
      sizeType: ['compressed'],
      sourceType: ['album', 'camera'],
      success: (res) => {
        this.setData({ images: [...this.data.images, ...res.tempFilePaths] });
      }
    });
  },

  onRemoveImage(e) {
    const index = e.currentTarget.dataset.index;
    const images = [...this.data.images];
    images.splice(index, 1);
    this.setData({ images });
  },

  onPreviewImage(e) {
    const { src } = e.currentTarget.dataset;
    wx.previewImage({ urls: this.data.images, current: src });
  },

  async onSubmit() {
    const { feedbackType, content, contact, images } = this.data;

    if (!content.trim()) {
      wx.showToast({ title: '请输入反馈内容', icon: 'none' });
      return;
    }

    if (content.trim().length < 10) {
      wx.showToast({ title: '反馈内容至少10个字', icon: 'none' });
      return;
    }

    this.setData({ submitting: true });
    util.showLoading('提交中...');

    try {
      // 上传图片
      let imageUrls = [];
      if (images.length > 0) {
        const uploadResults = await Promise.all(
          images.map((img, i) => api.uploadFile(img, `feedback/${Date.now()}_${i}.jpg`))
        );
        imageUrls = uploadResults.filter(r => r.code === 0).map(r => r.data);
      }

      const app = getApp();
      const feedbackData = {
        type: feedbackType,
        content: content.trim(),
        contact: contact.trim(),
        images: imageUrls,
        _openid: app.globalData.openid || '',
        status: 'pending',
        createTime: new Date()
      };

      const res = await api.add('feedbacks', feedbackData);

      util.hideLoading();
      this.setData({ submitting: false });

      if (res.code === 0) {
        wx.showToast({ title: '感谢您的反馈！', icon: 'success' });
        setTimeout(() => wx.navigateBack(), 1500);
      } else {
        wx.showToast({ title: res.msg || '提交失败', icon: 'none' });
      }
    } catch (e) {
      util.hideLoading();
      this.setData({ submitting: false });
      console.error('Feedback submit error:', e);
      wx.showToast({ title: '提交失败，请重试', icon: 'none' });
    }
  }
});
