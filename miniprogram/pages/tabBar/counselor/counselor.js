const api = require('../../../utils/cloudbase');
const util = require('../../../utils/util');
const { CITIES, SERVICE_TYPE, SERVICE_TYPE_LABEL } = require('../../../utils/constants');

Page({
  data: {
    counselors: [],
    cities: CITIES,
    filters: { city: 'all', serviceType: 'all', priceRange: 'all', rating: 'all' },
    activeFilter: '',
    showFilterPanel: false,
    filterOptions: {
      city: CITIES,
      serviceType: [
        { value: 'all', label: '全部' },
        { value: 'online', label: '线上视频' },
        { value: 'offline', label: '线下面询' }
      ],
      priceRange: [
        { value: 'all', label: '全部价格' },
        { value: '0-200', label: '¥200以下' },
        { value: '200-500', label: '¥200-500' },
        { value: '500-1000', label: '¥500-1000' },
        { value: '1000+', label: '¥1000以上' }
      ],
      rating: [
        { value: 'all', label: '全部评分' },
        { value: '4.5', label: '4.5分以上' },
        { value: '4.0', label: '4.0分以上' },
        { value: '3.0', label: '3.0分以上' }
      ]
    },
    page: 1,
    hasMore: true,
    loading: false,
    firstLoading: true,
    refreshing: false,
    keyword: ''
  },

  onLoad(options) {
    if (options.keyword) {
      this.setData({ keyword: decodeURIComponent(options.keyword) });
    }
    this.loadData(true);
  },

  onPullDownRefresh() {
    this.setData({ refreshing: true, page: 1 });
    this.loadData(true).finally(() => {
      this.setData({ refreshing: false });
      wx.stopPullDownRefresh();
    });
  },

  async loadData(reset = false) {
    if (this.data.loading && !reset) return;
    if (reset) this.setData({ page: 1, counselors: [] });

    const { filters, page, keyword } = this.data;
    if (reset) this.setData({ firstLoading: true });

    try {
      this.setData({ loading: true });

      // 构建查询条件
      const where = { status: api._.neq('offline') };

      if (filters.city !== 'all') {
        where.city = filters.city;
      }

      if (filters.serviceType !== 'all') {
        where.supportServices = api._.in([filters.serviceType]);
      }

      if (filters.priceRange !== 'all') {
        const range = filters.priceRange;
        if (range === '0-200') { where.price = api._.lte(200); }
        else if (range === '200-500') { where.price = api._.gte(200).and(api._.lte(500)); }
        else if (range === '500-1000') { where.price = api._.gte(500).and(api._.lte(1000)); }
        else if (range === '1000+') { where.price = api._.gte(1000); }
      }

      if (filters.rating !== 'all') {
        where.rating = api._.gte(Number(filters.rating));
      }

      if (keyword) {
        where.keywords = api.db.RegExp({ regexp: keyword, options: 'i' });
      }

      const currentPage = reset ? 1 : page;
      const res = await api.query('counselors', where, {
        limit: 20,
        skip: (currentPage - 1) * 20,
        orderBy: { field: 'rating', direction: 'desc' }
      });

      const list = reset ? (res.data || []) : [...this.data.counselors, ...(res.data || [])];
      const hasMore = (res.data || []).length >= 20;

      this.setData({
        counselors: list,
        hasMore,
        page: currentPage,
        loading: false,
        firstLoading: false,
        refreshing: false
      });
    } catch (e) {
      console.error('咨询师列表加载失败:', e);
      this.setData({ loading: false, firstLoading: false, refreshing: false });
    }
  },

  onRefresh() {
    this.setData({ refreshing: true, page: 1 });
    this.loadData(true);
  },

  onLoadMore() {
    if (!this.data.hasMore || this.data.loading) return;
    const nextPage = this.data.page + 1;
    this.setData({ page: nextPage }, () => this.loadData(false));
  },

  onFilterTap(e) {
    const type = e.currentTarget.dataset.type;
    if (this.data.activeFilter === type && this.data.showFilterPanel) {
      this.setData({ showFilterPanel: false, activeFilter: '' });
    } else {
      this.setData({ activeFilter: type, showFilterPanel: true });
    }
  },

  onCloseFilter() {
    this.setData({ showFilterPanel: false, activeFilter: '' });
  },

  onFilterSelect(e) {
    const { value } = e.currentTarget.dataset;
    const type = this.data.activeFilter;
    const filters = { ...this.data.filters, [type]: value };
    this.setData({ filters, showFilterPanel: false, activeFilter: '' });
    this.loadData(true);
  },

  onClearAllFilters() {
    this.setData({
      filters: { city: 'all', serviceType: 'all', priceRange: 'all', rating: 'all' },
      showFilterPanel: false,
      activeFilter: ''
    });
    this.loadData(true);
  },

  getCityLabel() {
    const { city } = this.data.filters;
    if (city === 'all') return '城市';
    const found = CITIES.find(c => c.id === city);
    return found ? found.name : '城市';
  },

  getServiceTypeLabel() {
    const { serviceType } = this.data.filters;
    return serviceType === 'all' ? '服务方式' : (SERVICE_TYPE_LABEL[serviceType] || '服务方式');
  },

  getPriceLabel() {
    const { priceRange } = this.data.filters;
    const map = { '0-200': '¥200以下', '200-500': '¥200-500', '500-1000': '¥500-1000', '1000+': '¥1000+' };
    return map[priceRange] || '价格';
  },

  getRatingLabel() {
    const { rating } = this.data.filters;
    return rating === 'all' ? '评分' : (rating + '分以上');
  },

  hasActiveFilter() {
    const { filters } = this.data;
    return Object.values(filters).some(v => v !== 'all');
  },

  onCounselorTap(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: `/packageCounselor/pages/detail/detail?id=${id}` });
  },

  onClearSearch() {
    this.setData({ keyword: '' });
    this.loadData(true);
  },

  onAppointmentTap(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: `/packageCounselor/pages/appointment/appointment?id=${id}` });
  }
});
