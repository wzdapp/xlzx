# 心灵驿站 - 专业心理咨询服务平台

基于微信小程序 + 腾讯云开发（CloudBase）构建的全栈心理咨询服务平台，支持用户端、咨询师端、代理端三种角色。

[![Powered by CloudBase](https://7463-tcb-advanced-a656fc-1257967285.tcb.qcloud.la/mcp/powered-by-cloudbase-badge.svg)](https://github.com/TencentCloudBase/CloudBase-AI-ToolKit)

> 本项目基于 [**CloudBase AI ToolKit**](https://github.com/TencentCloudBase/CloudBase-AI-ToolKit) 开发，通过AI提示词和 MCP 协议+云开发，让开发更智能、更高效。

## 项目特点

- 🏥 **三端合一**：用户端（预约咨询）、咨询师端（接单管理）、代理端（数据看板）统一入口
- 📱 **微信小程序**：原生小程序框架，支持分包加载，启动速度快
- ☁️ **CloudBase 云开发**：云函数、云数据库、云存储一体化后端
- 🔐 **数据隔离**：基于 `_openid` 的用户数据隔离，安全可靠
- 🎨 **美观 UI**：渐变色彩、圆角卡片、流畅动效的现代化设计

## 项目架构

### 云函数
- `getOpenId`：用户登录、资料管理、手机号绑定、咨询师档案创建

### 小程序页面结构
```
miniprogram/
├── pages/tabBar/          # 主Tab页面
│   ├── home/              # 首页（推荐咨询师、城市选择）
│   ├── counselor/         # 咨询师列表
│   ├── courses/           # 课程列表
│   └── mine/              # 个人中心（角色切换）
├── packageCounselor/      # 咨询师详情分包
│   └── pages/
│       ├── detail/        # 咨询师详情页
│       └── appointment/   # 预约页面
├── packageUser/           # 用户功能分包
│   └── pages/
│       ├── orders/        # 我的订单
│       ├── orderDetail/   # 订单详情
│       ├── profile/       # 个人资料编辑
│       ├── settings/      # 应用设置
│       ├── recording/     # 录音授权记录
│       ├── messages/      # 消息中心
│       ├── feedback/      # 意见反馈
│       └── privacy/       # 隐私政策
├── packageCounselorPortal/ # 咨询师门户分包
│   └── pages/
│       ├── dashboard/     # 工作台（数据看板）
│       ├── orderManage/   # 预约管理
│       ├── earnings/      # 收益管理
│       ├── profile/       # 资料查看
│       ├── profileEdit/   # 资料编辑
│       └── schedule/      # 排班设置
├── packageAgent/          # 代理管理分包
│   └── pages/
│       ├── dashboard/     # 数据看板
│       ├── earnings/      # 收益管理
│       ├── team/          # 团队管理
│       └── settings/      # 代理设置
└── components/
    └── privacy-popup/     # 隐私协议弹窗组件
```

## 数据库集合

| 集合名 | 用途 | 权限 |
|--------|------|------|
| `users` | 用户信息 | 仅创建者可读写 |
| `counselors` | 咨询师档案 | 所有用户可读 |
| `orders` | 咨询订单 | 仅创建者可读写 |
| `recordings` | 录音授权记录 | 仅创建者可读写 |
| `time_slots` | 咨询师排班 | 所有用户可读 |
| `courses` | 课程信息 | 所有用户可读 |
| `messages` | 系统消息 | 仅创建者可读写 |
| `feedbacks` | 用户反馈 | 仅创建者可读写 |
| `reviews` | 评价记录 | 所有用户可读 |
| `agents` | 代理信息 | 所有用户可读 |

## 开始使用

### 前提条件
- 安装[微信开发者工具](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)
- 拥有腾讯云开发账号

### 本地开发

1. 克隆项目并导入微信开发者工具
2. 在 `miniprogram/app.js` 中修改云开发环境 ID：
```javascript
wx.cloud.init({
  env: 'your-env-id', // 替换为你的云开发环境 ID
  traceUser: true,
});
```
3. 上传并部署 `getOpenId` 云函数
4. 在云开发控制台创建上述数据库集合
5. 设置数据库权限规则（用户数据设置为"仅创建者可读写"）
6. 点击开发工具预览按钮查看效果

### 角色切换

应用支持三种角色：
- **用户端**：浏览咨询师、预约咨询、参加课程
- **咨询师端**：管理预约订单、设置排班、查看收益
- **代理端**：数据看板、团队管理、收益分析

在个人中心页面可以点击角色名称进行切换。

## 版本信息

- 当前版本：v1.0.0
- 平台：微信小程序
- 后端：腾讯云 CloudBase
