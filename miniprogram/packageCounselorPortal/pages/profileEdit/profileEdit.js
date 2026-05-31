const api = require('../../../utils/cloudbase');
const util = require('../../../utils/util');
const { GENDER_OPTIONS } = require('../../../utils/constants');

Page({
  data: {
    loading: false,
    saving: false,
    name: '',
    title: '',
    gender: 'male',
    genderIndex: 0,
    bio: '',
    price: 0,
    phone: '',
    email: '',
    tags: [],
    tagInput: '',
    serviceTypes: ['线上视频', '线下面询'],
    genders: GENDER_OPTIONS.map(g => g.label)
  },

  onLoad(options) {
    if (options.name) this.setData({ name: decodeURIComponent(options.name) });
    if (options.title) this.setData({ title: decodeURIComponent(options.title) });
    if (options.bio) this.setData({ bio: decodeURIComponent(options.bio) });
    if (options.price) this.setData({ price: Number(options.price) });
    this.loadProfile();
  },

  async loadProfile() {
    this.setData({ loading: true });
    try {
      const app = getApp();
      const counselorId = app.globalData.counselorId;
      if (counselorId) {
        const res = await api.get('counselors', counselorId);
        if (res.code === 0 && res.data) {
          const c = res.data;
          const genderIndex = GENDER_OPTIONS.findIndex(g => g.value === c.gender);
          this.setData({
            name: c.name || this.data.name,
            title: c.title || this.data.title,
            gender: c.gender || 'male',
            genderIndex: genderIndex >= 0 ? genderIndex : 0,
            bio: c.bio || this.data.bio,
            price: c.price || this.data.price,
            phone: c.phone || '',
            email: c.email || '',
            tags: Array.isArray(c.tags) ? c.tags : this.data.tags,
            serviceTypes: Array.isArray(c.serviceTypes) ? c.serviceTypes : this.data.serviceTypes,
            loading: false
          });
          return;
        }
      }
      this.setData({ loading: false });
    } catch (e) {
      console.error('ProfileEdit load error:', e);
      this.setData({ loading: false });
    }
  },

  onNameInput(e) { this.setData({ name: e.detail.value }); },
  onTitleInput(e) { this.setData({ title: e.detail.value }); },
  onBioInput(e) { this.setData({ bio: e.detail.value }); },
  onPriceInput(e) { this.setData({ price: Number(e.detail.value) || 0 }); },
  onPhoneInput(e) { this.setData({ phone: e.detail.value }); },
  onEmailInput(e) { this.setData({ email: e.detail.value }); },

  onGenderChange(e) {
    const idx = Number(e.detail.value);
    this.setData({ genderIndex: idx, gender: GENDER_OPTIONS[idx].value });
  },

  onTagInput(e) { this.setData({ tagInput: e.detail.value }); },

  onAddTag() {
    const { tagInput, tags } = this.data;
    const tag = tagInput.trim();
    if (!tag) return;
    if (tags.includes(tag)) {
      wx.showToast({ title: '标签已存在', icon: 'none' });
      return;
    }
    if (tags.length >= 8) {
      wx.showToast({ title: '最多添加8个标签', icon: 'none' });
      return;
    }
    this.setData({ tags: [...tags, tag], tagInput: '' });
  },

  onRemoveTag(e) {
    const index = e.currentTarget.dataset.index;
    const tags = [...this.data.tags];
    tags.splice(index, 1);
    this.setData({ tags });
  },

  onServiceTypeToggle(e) {
    const type = e.currentTarget.dataset.type;
    let serviceTypes = [...this.data.serviceTypes];
    if (serviceTypes.includes(type)) {
      if (serviceTypes.length <= 1) {
        wx.showToast({ title: '至少保留一种服务方式', icon: 'none' });
        return;
      }
      serviceTypes = serviceTypes.filter(t => t !== type);
    } else {
      serviceTypes.push(type);
    }
    this.setData({ serviceTypes });
  },

  async onSave() {
    if (this.data.saving) return;
    const { name, title, gender, bio, price, phone, email, tags, serviceTypes } = this.data;

    if (!name.trim()) { wx.showToast({ title: '请输入姓名', icon: 'none' }); return; }
    if (!title.trim()) { wx.showToast({ title: '请输入职称', icon: 'none' }); return; }
    if (!bio.trim()) { wx.showToast({ title: '请输入简介', icon: 'none' }); return; }
    if (price <= 0) { wx.showToast({ title: '请输入有效价格', icon: 'none' }); return; }

    this.setData({ saving: true });
    util.showLoading('保存中...');

    try {
      const app = getApp();
      const counselorId = app.globalData.counselorId;

      const profileData = {
        name: name.trim(),
        title: title.trim(),
        gender,
        bio: bio.trim(),
        price,
        phone: phone.trim(),
        email: email.trim(),
        tags,
        serviceTypes,
        updateTime: new Date()
      };

      if (counselorId) {
        const res = await api.update('counselors', counselorId, profileData);
        if (res.code !== 0) throw new Error(res.msg || '保存失败');
      } else {
        // 新建咨询师档案
        const res = await api.callFunction('getOpenId', { action: 'createCounselor', ...profileData });
        if (res.code !== 0) throw new Error(res.msg || '创建失败');
        if (res.data && res.data._id) {
          app.globalData.counselorId = res.data._id;
          app.globalData.counselorName = name.trim();
        }
      }

      app.globalData.counselorName = name.trim();
      util.hideLoading();
      this.setData({ saving: false });
      wx.showToast({ title: '保存成功', icon: 'success' });
      setTimeout(() => wx.navigateBack(), 1500);
    } catch (e) {
      util.hideLoading();
      this.setData({ saving: false });
      console.error('ProfileEdit save error:', e);
      wx.showToast({ title: e.message || '保存失败', icon: 'none' });
    }
  }
});
