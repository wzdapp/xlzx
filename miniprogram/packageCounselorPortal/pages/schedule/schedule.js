const api = require('../../../utils/cloudbase');
const util = require('../../../utils/util');

Page({
  data: {
    weekDays: ['一', '二', '三', '四', '五', '六', '日'],
    timeSlots: ['09:00', '10:00', '11:00', '14:00', '15:00', '16:00', '17:00', '19:00', '20:00'],
    schedule: {},
    loading: false,
    saving: false
  },

  onLoad() {
    this.loadSchedule();
  },

  async loadSchedule() {
    this.setData({ loading: true });
    try {
      const app = getApp();
      const counselorId = app.globalData.counselorId || '';
      const res = await api.query('time_slots', counselorId ? { counselorId } : {}, { limit: 200 });
      const slots = res.data || [];
      const schedule = {};
      this.data.weekDays.forEach((d, di) => {
        this.data.timeSlots.forEach((t, ti) => {
          const key = `${di}_${ti}`;
          schedule[key] = slots.some(s => s.day === di && s.time === t && s.available);
        });
      });
      if (Object.keys(schedule).length > 0) {
        this.setData({ schedule, loading: false });
      } else {
        // 无历史数据，全部默认开启
        const defaultSchedule = {};
        this.data.weekDays.forEach((d, di) => {
          this.data.timeSlots.forEach((t, ti) => {
            defaultSchedule[`${di}_${ti}`] = true;
          });
        });
        this.setData({ schedule: defaultSchedule, loading: false });
      }
    } catch (e) {
      const defaultSchedule = {};
      this.data.weekDays.forEach((d, di) => {
        this.data.timeSlots.forEach((t, ti) => {
          defaultSchedule[`${di}_${ti}`] = true;
        });
      });
      this.setData({ schedule: defaultSchedule, loading: false });
    }
  },

  onToggle(e) {
    const { day, time } = e.currentTarget.dataset;
    const key = `${day}_${time}`;
    this.setData({ [`schedule.${key}`]: !this.data.schedule[key] });
  },

  async onSave() {
    if (this.data.saving) return;
    this.setData({ saving: true });
    util.showLoading('保存中...');
    try {
      const { schedule, weekDays, timeSlots } = this.data;
      const app = getApp();
      const counselorId = app.globalData.counselorId || '';

      // 清除该咨询师旧排班
      const oldSlots = await api.query('time_slots', counselorId ? { counselorId } : {}, { limit: 200 });
      for (const slot of (oldSlots.data || [])) {
        await api.remove('time_slots', slot._id);
      }

      // 保存新排班
      const entries = [];
      weekDays.forEach((d, di) => {
        timeSlots.forEach((t, ti) => {
          const key = `${di}_${ti}`;
          if (schedule[key]) {
            entries.push({
              day: di, time: t, available: true,
              label: `周${weekDays[di]} ${t}`,
              counselorId: counselorId,
              createTime: new Date()
            });
          }
        });
      });

      // 批量添加
      for (const entry of entries) {
        await api.add('time_slots', entry);
      }

      util.hideLoading();
      this.setData({ saving: false });
      wx.showToast({ title: `排班已保存 (${entries.length}个时段)`, icon: 'success' });
    } catch (e) {
      util.hideLoading();
      this.setData({ saving: false });
      wx.showToast({ title: '保存失败', icon: 'none' });
    }
  }
});
