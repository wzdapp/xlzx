const cloudbase = require('@cloudbase/node-sdk');

// 云函数入口函数
exports.main = async (event, context) => {
  try {
    // 初始化 cloudbase 实例
    const app = cloudbase.init({ env: cloudbase.SYMBOL_CURRENT_ENV });
    const db = app.database();
    const envId = app.config.env;

    // 获取环境统计信息
    let stats = {};
    try {
      const collections = ['counselors', 'courses', 'orders', 'reviews', 'users', 'messages', 'feedbacks'];
      const counts = await Promise.allSettled(
        collections.map(name => db.collection(name).count())
      );
      collections.forEach((name, i) => {
        const result = counts[i];
        stats[name] = result.status === 'fulfilled' ? result.value.total : 0;
      });
    } catch (_) {
      // 统计失败不影响主流程
    }

    return {
      success: true,
      data: {
        envId,
        timestamp: new Date().toISOString(),
        runtime: 'Node.js',
        stats,
      }
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}