const util = require('../../../utils/util');
Page({
  data: {
    currentMonth: '',
    weekDays: ['日','一','二','三','四','五','六'],
    calendarData: [],
    selectedDate: '',
    timeSlots: [],
    selectedTime: null
  },
  onLoad() {
    const now = new Date();
    this.setData({
      currentMonth: `${now.getFullYear()}年${now.getMonth()+1}月`,
      selectedDate: util.formatDate(now)
    });
    this.buildCalendar();
    this.loadTimeSlots();
  },
  buildCalendar() {
    const now = new Date();
    const year = now.getFullYear(), month = now.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month+1, 0).getDate();
    const data = [];
    for (let i = 0; i < firstDay; i++) data.push({ day: '', date: '' });
    for (let i = 1; i <= daysInMonth; i++) {
      const d = new Date(year, month, i);
      const dateStr = util.formatDate(d);
      data.push({ day: i, date: dateStr, isToday: util.formatDate(now) === dateStr });
    }
    this.setData({ calendarData: data });
  },
  loadTimeSlots() {
    const slots = ['09:00','10:00','11:00','14:00','15:00','16:00','17:00','19:00','20:00'].map(t => ({
      time: t, available: true
    }));
    this.setData({ timeSlots: slots });
  },
  onDateSelect(e) {
    this.setData({ selectedDate: e.currentTarget.dataset.date });
  },
  onTimeSelect(e) {
    const { time, available } = e.currentTarget.dataset;
    if (!available) return;
    this.setData({ selectedTime: time });
  },
  onConfirm() {
    if (!this.data.selectedTime) return util.showToast('请选择时间');
    wx.navigateBack();
  }
});
