// 云函数：微信支付 - 统一下单 / 查询订单 / 退款
// 
// 【配置说明】
// - 直连商户模式：subMchId 留空即可，需在云开发控制台绑定商户号
// - 服务商模式：subMchId 填写子商户号，需在微信支付服务商后台配置
// - 商户号绑定路径：云开发控制台 -> 环境 -> 设置 -> 微信支付
const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

// 默认子商户号（服务商模式时修改此值，直连模式留空）
const DEFAULT_SUB_MCH_ID = '';

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext();
  const openid = wxContext.OPENID;
  const action = event.action || 'unifiedOrder';

  try {
    // ========== 统一下单 ==========
    if (action === 'unifiedOrder') {
      const { orderId, totalFee, body, attach } = event;

      if (!orderId || !totalFee) {
        return { code: -1, msg: '缺少订单参数' };
      }

      // 金额：分
      const totalFeeCent = Math.round(totalFee * 100);

      // 调用微信支付统一下单
      const payResult = await cloud.cloudPay.unifiedOrder({
        body: body || '心理咨询服务',
        outTradeNo: orderId,
        spbillCreateIp: context.WX_CLIENTIP || '127.0.0.1',
        subMchId: event.subMchId || DEFAULT_SUB_MCH_ID, // 子商户号（服务商模式时通过event传入或修改上方默认值）
        totalFee: totalFeeCent,
        envId: cloud.DYNAMIC_CURRENT_ENV,
        functionName: 'wxPay',
        tradeType: 'JSAPI',
        openid: openid,
        attach: attach || ''
      });

      if (payResult.returnCode === 'SUCCESS' && payResult.resultCode === 'SUCCESS') {
        // 获取支付参数（前端调起支付所需）
        if (payResult.payment && payResult.payment.length > 0) {
          return {
            code: 0,
            data: {
              payment: payResult.payment[0],
              orderId: orderId
            }
          };
        }
        return { code: 0, data: { payResult, orderId } };
      }

      return {
        code: -1,
        msg: payResult.returnMsg || payResult.errCodeDes || '下单失败'
      };
    }

    // ========== 查询订单 ==========
    if (action === 'queryOrder') {
      const { orderId } = event;
      if (!orderId) return { code: -1, msg: '缺少订单号' };

      const payResult = await cloud.cloudPay.queryOrder({
        subMchId: event.subMchId || DEFAULT_SUB_MCH_ID,
        outTradeNo: orderId
      });

      return { code: 0, data: payResult };
    }

    // ========== 退款 ==========
    if (action === 'refund') {
      const { orderId, refundFee, totalFee } = event;
      if (!orderId || !refundFee) return { code: -1, msg: '缺少退款参数' };

      const refundResult = await cloud.cloudPay.refund({
        subMchId: event.subMchId || DEFAULT_SUB_MCH_ID,
        outTradeNo: orderId,
        outRefundNo: `${orderId}_refund_${Date.now()}`,
        totalFee: Math.round(totalFee * 100),
        refundFee: Math.round(refundFee * 100),
        refundDesc: '心理咨询服务退款'
      });

      if (refundResult.returnCode === 'SUCCESS' && refundResult.resultCode === 'SUCCESS') {
        // 更新订单状态为已退款
        await db.collection('orders').where({ outTradeNo: orderId }).update({
          data: {
            status: 'refunded',
            refundTime: new Date(),
            updateTime: new Date()
          }
        });
        return { code: 0, data: refundResult };
      }

      return {
        code: -1,
        msg: refundResult.returnMsg || refundResult.errCodeDes || '退款失败'
      };
    }

    // ========== 支付回调处理 ==========
    if (action === 'payCallback') {
      const { outTradeNo, transactionId, totalFee } = event;

      if (!outTradeNo) return { code: -1, msg: '缺少订单号' };

      // 查询订单当前状态（幂等处理：已支付的订单不重复更新）
      const orderRes = await db.collection('orders').where({ outTradeNo }).get();

      if (orderRes.data.length === 0) {
        return { code: -1, msg: '订单不存在' };
      }

      const order = orderRes.data[0];

      // 已支付完成或已取消的订单不再处理
      if (order.status === 'paid' || order.status === 'completed' || order.status === 'refunded' || order.status === 'cancelled') {
        return { code: 0, msg: '订单已处理，跳过', data: { status: order.status } };
      }

      // 更新订单状态为已支付
      await db.collection('orders').doc(order._id).update({
        data: {
          status: 'paid',
          transactionId: transactionId || order.transactionId || '',
          paidTime: new Date(),
          totalFee: totalFee || order.totalFee,
          updateTime: new Date()
        }
      });

      // 更新对应时间槽为已占用（预约类订单）
      if (order.counselorId && order.date && order.time) {
        try {
          const existingSlots = await db.collection('time_slots')
            .where({ counselorId: order.counselorId, date: order.date, time: order.time })
            .count();
          if (existingSlots.total === 0) {
            await db.collection('time_slots').add({
              data: {
                counselorId: order.counselorId,
                date: order.date,
                time: order.time,
                orderId: order._id,
                createTime: new Date()
              }
            });
          }
        } catch (slotErr) {
          console.error('更新时间槽失败:', slotErr);
        }
      }

      // 发送支付成功消息通知
      if (order._openid) {
        try {
          // 数据库消息（始终发送）
          const amountYuan = ((totalFee || order.totalFee) / 100).toFixed(2);
          const payAmountYuan = typeof order.totalFee === 'number' ? (order.totalFee / 100).toFixed(2) : amountYuan;
          await db.collection('messages').add({
            data: {
              _openid: order._openid,
              type: order.targetType === 'course' || order.targetType === 'video_course' ? 'course' : 'appointment',
              title: '支付成功',
              content: `订单 ${outTradeNo} 支付成功\n商品：${order.targetName || '心理咨询服务'}\n金额：¥${payAmountYuan}`,
              isRead: false,
              createTime: new Date()
            }
          });

          // 异步发送订阅消息（不影响主流程）
          try {
            await cloud.callFunction({
              name: 'templateMsg',
              data: {
                action: 'sendPaySuccess',
                openid: order._openid,
                outTradeNo,
                amount: totalFee || order.totalFee,
                productName: order.targetName || '心理咨询服务'
              }
            });
          } catch (tmErr) {
            console.error('模板消息发送失败:', tmErr);
          }
        } catch (msgErr) {
          console.error('发送支付消息失败:', msgErr);
        }
      }

      return { code: 0, msg: '回调处理成功', data: { transactionId: transactionId || '' } };
    }

    return { code: -1, msg: '未知操作' };
  } catch (e) {
    console.error('[wxPay] 错误:', e);
    return { code: -1, msg: e.message };
  }
};
