const util = {
  formatTime(date, fmt = 'YYYY-MM-DD HH:mm') {
    if (!date) return '';
    const d = new Date(date);
    if (isNaN(d.getTime())) return '';
    const o = {
      'Y+': d.getFullYear(),
      'M+': d.getMonth() + 1,
      'D+': d.getDate(),
      'H+': d.getHours(),
      'm+': d.getMinutes(),
      's+': d.getSeconds()
    };
    for (let k in o) {
      const reg = new RegExp('(' + k + ')');
      if (reg.test(fmt)) {
        fmt = fmt.replace(RegExp.$1, ('00' + o[k]).substr(-RegExp.$1.length));
      }
    }
    return fmt;
  },

  formatDate(date) {
    return this.formatTime(date, 'YYYY-MM-DD');
  },

  formatPrice(price) {
    if (price == null || price === '') return '¥0';
    const num = Number(price);
    if (isNaN(num)) return '¥0';
    return '¥' + num.toFixed(num % 1 === 0 ? 0 : 2);
  },

  formatCount(num) {
    if (num == null) return '0';
    if (num >= 10000) return (num / 10000).toFixed(1) + 'w';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'k';
    return String(num);
  },

  getRelativeTime(dateStr) {
    if (!dateStr) return '';
    const now = Date.now();
    const d = new Date(dateStr).getTime();
    const diff = now - d;
    const minute = 60 * 1000;
    const hour = 60 * minute;
    const day = 24 * hour;
    if (diff < minute) return '刚刚';
    if (diff < hour) return Math.floor(diff / minute) + '分钟前';
    if (diff < day) return Math.floor(diff / hour) + '小时前';
    if (diff < 7 * day) return Math.floor(diff / day) + '天前';
    return this.formatDate(dateStr);
  },

  getDates(days = 14) {
    const dates = [];
    const weekDays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    const today = new Date();
    for (let i = 0; i < days; i++) {
      const d = new Date(today);
      d.setDate(d.getDate() + i);
      const month = d.getMonth() + 1;
      const day = d.getDate();
      dates.push({
        date: `${d.getFullYear()}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
        day,
        week: weekDays[d.getDay()],
        month,
        isToday: i === 0
      });
    }
    return dates;
  },

  getTodayStr() {
    return this.formatDate(new Date());
  },

  isToday(dateStr) {
    return this.formatDate(dateStr) === this.getTodayStr();
  },

  getWeekdayLabel(dateStr) {
    const days = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    const d = new Date(dateStr);
    return days[d.getDay()];
  },

  debounce(fn, delay = 300) {
    let timer = null;
    return function (...args) {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), delay);
    };
  },

  throttle(fn, delay = 300) {
    let last = 0;
    return function (...args) {
      const now = Date.now();
      if (now - last >= delay) {
        last = now;
        fn.apply(this, args);
      }
    };
  },

  showToast(title, icon = 'none', duration = 2000) {
    wx.showToast({ title, icon, duration });
  },

  showLoading(title = '加载中...') {
    wx.showLoading({ title, mask: true });
  },

  hideLoading() {
    wx.hideLoading();
  },

  showConfirm(content, title = '提示') {
    return new Promise((resolve) => {
      wx.showModal({ title, content, success: (res) => resolve(res.confirm) });
    });
  },

  navigateTo(url) {
    wx.navigateTo({ url });
  },

  switchTab(url) {
    wx.switchTab({ url });
  },

  generateId() {
    return 'id_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  },

  getStarsArray(score) {
    const full = Math.floor(score);
    const half = score % 1 >= 0.5 ? 1 : 0;
    const empty = 5 - full - half;
    return { full, half, empty };
  },

  getStarDisplay(score) {
    if (!score && score !== 0) return '5.0';
    return Number(score).toFixed(1);
  },

  getStatusColor(status) {
    const map = {
      pending: '#F59E0B', confirmed: '#6366F1',
      completed: '#10B981', cancelled: '#EF4444',
      paid: '#10B981', unpaid: '#F59E0B',
      refunding: '#EF4444', refunded: '#94A3B8'
    };
    return map[status] || '#94A3B8';
  },

  copyText(text) {
    return new Promise((resolve) => {
      wx.setClipboardData({ data: String(text), success: () => resolve(true), fail: () => resolve(false) });
    });
  },

  previewImage(urls, current) {
    wx.previewImage({ urls, current });
  },

  makePhoneCall(phone) {
    wx.makePhoneCall({ phoneNumber: String(phone) });
  },

  getLocation() {
    return new Promise((resolve, reject) => {
      wx.getLocation({ type: 'gcj02', success: resolve, fail: reject });
    });
  }
};

module.exports = util;
