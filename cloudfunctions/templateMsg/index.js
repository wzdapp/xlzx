// 云函数：模板消息 / 订阅消息 / 微信客服消息
// 用于向用户发送通知消息（订单状态、预约提醒、课程通知等）
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

/**
 * 支持的操作：
 * - sendSubscribe: 发送小程序订阅消息
 * - addDbMessage: 添加数据库消息通知
 * - sendAppointmentReminder: 发送预约提醒（数据库消息 + 订阅消息）
 */
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const action = event.action || 'addDbMessage';

  try {
    // ========== 添加数据库消息 ==========
    if (action === 'addDbMessage') {
      const { openid, type, title, content, targetId, targetType } = event;
      const targetOpenid = openid || wxContext.OPENID;

      if (!targetOpenid) {
        return { code: -1, msg: '缺少目标用户' };
      }
      if (!title || !content) {
        return { code: -1, msg: '缺少消息标题或内容' };
      }

      const addRes = await db.collection('messages').add({
        data: {
          _openid: targetOpenid,
          type: type || 'system',
          title,
          content,
          targetId: targetId || '',
          targetType: targetType || '',
          isRead: false,
          createTime: new Date(),
          updateTime: new Date()
        }
      });

      return { code: 0, msg: '消息已发送', data: { _id: addRes._id } };
    }

    // ========== 发送订阅消息（需要用户已订阅对应模板） ==========
    if (action === 'sendSubscribe') {
      const { templateId, openid, data, page } = event;
      const targetOpenid = openid || wxContext.OPENID;

      if (!targetOpenid || !templateId || !data) {
        return { code: -1, msg: '缺少必要参数' };
      }

      try {
        await cloud.openapi.subscribeMessage.send({
          touser: targetOpenid,
          templateId: templateId,
          page: page || '',
          data: data,
          miniprogramState: 'formal'
        });
        return { code: 0, msg: '订阅消息已发送' };
      } catch (e) {
        // 订阅消息失败不阻塞主流程（用户可能未订阅）
        console.error('[templateMsg] 订阅消息发送失败:', e.errMsg || e.message);
        return { code: -1, msg: e.errMsg || '发送失败', data: { skipped: true } };
      }
    }

    // ========== 预约提醒（组合消息：数据库 + 订阅） ==========
    if (action === 'sendAppointmentReminder') {
      const { openid, appointmentId, counselorName, date, time, templateId } = event;
      const targetOpenid = openid || wxContext.OPENID;

      if (!targetOpenid) {
        return { code: -1, msg: '缺少目标用户' };
      }

      // 1. 添加数据库消息
      const content = `您预约的「${counselorName || '心理咨询师'}」咨询即将开始\n时间：${date || ''} ${time || ''}\n请准时参加。`;
      await db.collection('messages').add({
        data: {
          _openid: targetOpenid,
          type: 'appointment_reminder',
          title: '预约提醒',
          content,
          targetId: appointmentId || '',
          targetType: 'appointment',
          isRead: false,
          createTime: new Date(),
          updateTime: new Date()
        }
      });

      // 2. 尝试发送订阅消息（如果已配置模板ID）
      let subscribeResult = null;
      if (templateId) {
        try {
          await cloud.openapi.subscribeMessage.send({
            touser: targetOpenid,
            templateId: templateId,
            page: `/packageUser/pages/orders/orders`,
            data: {
              thing2: { value: (counselorName || '咨询师').substring(0, 20) },
              time3: { value: `${date} ${time}` },
              thing4: { value: '您的咨询预约即将开始' }
            },
            miniprogramState: 'formal'
          });
          subscribeResult = 'sent';
        } catch (e) {
          console.error('[templateMsg] 订阅消息失败:', e.errMsg || e.message);
          subscribeResult = 'skipped';
        }
      }

      return { code: 0, msg: '提醒已发送', data: { subscribeResult } };
    }

    // ========== 支付成功通知 ==========
    if (action === 'sendPaySuccess') {
      const { openid, outTradeNo, amount, productName, templateId } = event;
      const targetOpenid = openid || wxContext.OPENID;

      if (!targetOpenid) {
        return { code: -1, msg: '缺少目标用户' };
      }

      // 添加数据库消息
      await db.collection('messages').add({
        data: {
          _openid: targetOpenid,
          type: 'payment',
          title: '支付成功',
          content: `您的订单 ${outTradeNo} 已支付成功\n商品：${productName || '心理咨询服务'}\n金额：¥${(amount / 100).toFixed(2)}`,
          targetId: outTradeNo,
          targetType: 'order',
          isRead: false,
          createTime: new Date(),
          updateTime: new Date()
        }
      });

      // 尝试发送订阅消息
      let subscribeResult = null;
      if (templateId) {
        try {
          await cloud.openapi.subscribeMessage.send({
            touser: targetOpenid,
            templateId: templateId,
            page: `/packageUser/pages/orders/orders`,
            data: {
              amount2: { value: `¥${(amount / 100).toFixed(2)}` },
              thing4: { value: (productName || '心理咨询服务').substring(0, 20) },
              character_string5: { value: outTradeNo }
            },
            miniprogramState: 'formal'
          });
          subscribeResult = 'sent';
        } catch (e) {
          console.error('[templateMsg] 订阅消息失败:', e.errMsg || e.message);
          subscribeResult = 'skipped';
        }
      }

      return { code: 0, msg: '通知已发送', data: { subscribeResult } };
    }

    return { code: -1, msg: '未知操作' };
  } catch (e) {
    console.error('[templateMsg] 错误:', e);
    return { code: -1, msg: e.message };
  }
};
