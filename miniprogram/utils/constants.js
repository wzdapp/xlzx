module.exports = {
  CITIES: [
    { id: 'huizhou', name: '惠州' },
    { id: 'shenzhen', name: '深圳' },
    { id: 'guangzhou', name: '广州' }
  ],

  ROLES: {
    USER: 'user',
    COUNSELOR: 'counselor',
    AGENT: 'agent'
  },

  ROLE_LABELS: {
    user: '用户端',
    counselor: '咨询师端',
    agent: '代理端'
  },

  APPOINTMENT_STATUS: {
    PENDING: 'pending',
    CONFIRMED: 'confirmed',
    COMPLETED: 'completed',
    CANCELLED: 'cancelled'
  },

  APPOINTMENT_STATUS_LABEL: {
    pending: '待确认',
    confirmed: '已确认',
    completed: '已完成',
    cancelled: '已取消'
  },

  ORDER_STATUS: {
    UNPAID: 'unpaid',
    PAID: 'paid',
    CONFIRMED: 'confirmed',
    COMPLETED: 'completed',
    CANCELLED: 'cancelled',
    REFUNDING: 'refunding',
    REFUNDED: 'refunded'
  },

  ORDER_STATUS_LABEL: {
    unpaid: '待支付',
    paid: '待确认',
    confirmed: '已确认',
    completed: '已完成',
    cancelled: '已取消',
    refunding: '退款中',
    refunded: '已退款'
  },

  SERVICE_TYPE: {
    ONLINE: 'online',
    OFFLINE: 'offline'
  },

  SERVICE_TYPE_LABEL: {
    online: '线上视频咨询',
    offline: '线下面询'
  },

  PACKAGE_TYPE: {
    SINGLE: 'single',
    PACKAGE_5: 'package_5',
    PACKAGE_10: 'package_10'
  },

  PACKAGE_LABEL: {
    single: '单次咨询',
    package_5: '5次套餐',
    package_10: '10次套餐'
  },

  GENDER_OPTIONS: [
    { value: 'male', label: '男' },
    { value: 'female', label: '女' },
    { value: 'other', label: '其他' }
  ],

  COUNSELOR_STATUS: {
    ONLINE: 'online',
    OFFLINE: 'offline',
    BUSY: 'busy'
  },

  RECORDING_STATUS: {
    AGREED: 'agreed',
    DISAGREED: 'disagreed'
  },

  AGENT_LEVEL: {
    CITY_PARTNER: 'city_partner',
    REGIONAL: 'regional',
    EXCLUSIVE: 'exclusive'
  },

  AGENT_LEVEL_LABEL: {
    city_partner: '城市合伙人',
    regional: '区域代理',
    exclusive: '独家代理'
  }
};
