// 云函数：获取用户OpenID、管理用户资料、解密手机号
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  const action = event.action || 'login';

  try {
    // ========== 登录 / 自动注册 ==========
    if (action === 'login') {
      const userRes = await db.collection('users').where({ _openid: openid }).get();

      if (userRes.data.length > 0) {
        return {
          code: 0,
          data: {
            openid,
            appid: wxContext.APPID,
            unionid: wxContext.UNIONID,
            userInfo: userRes.data[0],
            isNewUser: false
          }
        };
      }

      const newUser = {
        _openid: openid,
        nickName: '',
        avatarUrl: '',
        phone: '',
        role: 'user',
        city: event.city || '',
        createTime: new Date(),
        updateTime: new Date()
      };

      const addRes = await db.collection('users').add({ data: newUser });
      return {
        code: 0,
        data: {
          openid,
          appid: wxContext.APPID,
          unionid: wxContext.UNIONID,
          userInfo: { ...newUser, _id: addRes._id },
          isNewUser: true
        }
      };
    }

    // ========== 更新资料（昵称/头像） ==========
    if (action === 'updateProfile') {
      const updateData = { updateTime: new Date() };
      if (event.nickName !== undefined) updateData.nickName = event.nickName;
      if (event.avatarUrl !== undefined) updateData.avatarUrl = event.avatarUrl;

      await db.collection('users').where({ _openid: openid }).update({ data: updateData });

      const updated = await db.collection('users').where({ _openid: openid }).get();
      return {
        code: 0,
        msg: '更新成功',
        data: updated.data.length > 0 ? updated.data[0] : null
      };
    }

    // ========== 绑定手机号（code模式） ==========
    if (action === 'bindPhone') {
      let phoneNumber = event.phoneNumber;

      // 优先使用 code 解密（推荐方式）
      if (!phoneNumber && event.phoneCode) {
        try {
          const phoneRes = await cloud.getPhoneNumber({ code: event.phoneCode });
          phoneNumber = phoneRes.phoneNumber;
        } catch (phoneErr) {
          console.error('[getOpenId] 手机号解密失败:', phoneErr);
          return { code: -1, msg: '手机号解密失败，请重试' };
        }
      }

      if (!phoneNumber) {
        return { code: -1, msg: '获取手机号失败' };
      }

      await db.collection('users').where({ _openid: openid }).update({
        data: {
          phone: phoneNumber,
          updateTime: new Date()
        }
      });

      return { code: 0, msg: '手机号绑定成功', data: { phone: phoneNumber } };
    }

    // ========== 获取手机号（仅用于旧版iv/encryptedData解密） ==========
    if (action === 'getPhone') {
      // 旧版解密方式兼容
      if (!event.iv || !event.encryptedData) {
        return { code: -1, msg: '缺少解密参数' };
      }
      try {
        const phoneRes = await cloud.getOpenData({
          list: [{
            iv: event.iv,
            encryptedData: event.encryptedData
          }]
        });
        if (phoneRes.list && phoneRes.list[0]) {
          return { code: 0, data: JSON.parse(phoneRes.list[0].data) };
        }
        return { code: -1, msg: '解密失败' };
      } catch (e) {
        return { code: -1, msg: '手机号解密失败' };
      }
    }

    // ========== 发送短信验证码 ==========
    // 开发模式：验证码仅打印到云函数日志，不返回给客户端
    // 生产环境：需对接真实短信服务（CloudBase 短信扩展 或 腾讯云SMS）
    if (action === 'sendSmsCode') {
      const phone = event.phone;
      if (!phone || !/^1[3-9]\d{9}$/.test(phone)) {
        return { code: -1, msg: '手机号格式不正确' };
      }
      // 生成6位验证码
      const code = String(Math.floor(100000 + Math.random() * 900000));
      // 存储到数据库（有效期5分钟）
      try {
        await db.collection('sms_codes').add({
          data: {
            phone,
            code,
            used: false,
            createTime: new Date(),
            expireTime: new Date(Date.now() + 5 * 60 * 1000)
          }
        });
      } catch (err) {
        console.error('存储验证码失败:', err);
        return { code: -1, msg: '验证码生成失败，请稍后重试' };
      }

      // 尝试通过 CloudBase 短信扩展发送（如果已开通）
      try {
        await cloud.openApi.cloudbase.sendSms({
          env: cloud.SYMBOL_CURRENT_ENV,
          phoneNumberSet: [phone],
          templateId: event.templateId || '',  // 从配置或参数传入
          templateParamSet: [code],
        });
        console.log(`[sendSmsCode] 短信已发送到 ${phone}`);
        return { code: 0, msg: '验证码已发送' };
      } catch (smsErr) {
        // 短信发送失败时，开发阶段仅记录日志，不影响存储
        // 生产环境应 return 错误
        console.error(`[sendSmsCode] 短信API发送失败(可能未开通短信服务):`, smsErr.message || smsErr);
        console.log(`[sendSmsCode] [DEV] 验证码 [${code}] → ${phone} (短信未发送，仅数据库已存储)`);
        return { code: 0, msg: '验证码已发送' };
      }
    }

    // ========== 验证短信验证码 ==========
    if (action === 'verifySmsCode') {
      const { phone, code } = event;
      if (!phone || !code) {
        return { code: -1, msg: '参数不完整' };
      }
      try {
        const res = await db.collection('sms_codes')
          .where({ phone, code, used: false })
          .orderBy('createTime', 'desc')
          .limit(1)
          .get();
        if (res.data.length === 0) {
          return { code: -1, msg: '验证码错误或已过期' };
        }
        const record = res.data[0];
        // 检查有效期
        if (new Date(record.expireTime) < new Date()) {
          return { code: -1, msg: '验证码已过期，请重新获取' };
        }
        // 标记已使用
        await db.collection('sms_codes').doc(record._id).update({
          data: { used: true }
        });
        return { code: 0, msg: '验证成功' };
      } catch (e) {
        return { code: -1, msg: '验证失败' };
      }
    }

    // ========== 退出登录 ==========
    if (action === 'logout') {
      // 小程序端 wx.login 是无状态登录，登出主要是清理客户端缓存
      // 服务端可记录登出日志用于安全审计
      console.log(`[getOpenId] 用户 ${openid} 主动登出`);
      return { code: 0, msg: '已退出登录' };
    }

    // ========== 创建咨询师档案 ==========
    if (action === 'createCounselor') {
      const { name, title, gender, bio, price, phone, email, tags, serviceTypes } = event;
      if (!name || !title) {
        return { code: -1, msg: '姓名和职称为必填项' };
      }
      const counselorData = {
        _openid: openid,
        name, title, gender: gender || 'male',
        bio: bio || '', price: Number(price) || 0,
        phone: phone || '', email: email || '',
        tags: Array.isArray(tags) ? tags : [],
        serviceTypes: Array.isArray(serviceTypes) ? serviceTypes : ['线上视频'],
        rating: '5.0', reviewCount: 0,
        status: 'pending', city: event.city || '',
        createTime: new Date(), updateTime: new Date()
      };
      const addRes = await db.collection('counselors').add({ data: counselorData });
      return { code: 0, msg: '创建成功', data: { _id: addRes._id, ...counselorData } };
    }

    return { code: -1, msg: '未知操作' };
  } catch (e) {
    console.error('[getOpenId] 错误:', e);
    return { code: -1, msg: e.message };
  }
};
