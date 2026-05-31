const db = wx.cloud.database();
const _ = db.command;
const $ = db.command.aggregate;

// 延迟获取 app 实例，避免模块加载时 App 未初始化
function _getApp() {
  try { return getApp(); } catch (e) { return {}; }
}

const api = {
  getCollection(name) {
    return db.collection(name);
  },

  async get(collection, id) {
    try {
      const res = await db.collection(collection).doc(id).get();
      return { code: 0, data: res.data };
    } catch (e) {
      console.error(`[cloudbase.get] ${collection}/${id}:`, e.message);
      return { code: -1, msg: e.message, data: null };
    }
  },

  async query(collection, where = {}, opts = {}) {
    try {
      const { orderBy, limit = 20, skip = 0, fields } = opts;
      let cmd = db.collection(collection).where(where);
      if (orderBy) {
        if (Array.isArray(orderBy)) {
          orderBy.forEach(o => { cmd = cmd.orderBy(o.field, o.direction || 'desc'); });
        } else {
          cmd = cmd.orderBy(orderBy.field, orderBy.direction || 'desc');
        }
      }
      if (fields) cmd = cmd.field(fields);
      cmd = cmd.skip(skip).limit(Math.min(limit, 100));
      const res = await cmd.get();
      return { code: 0, data: res.data, total: res.data.length };
    } catch (e) {
      console.error(`[cloudbase.query] ${collection}:`, e.message);
      return { code: -1, msg: e.message, data: [] };
    }
  },

  async add(collection, data) {
    try {
      data.createTime = data.createTime || new Date();
      data.updateTime = new Date();
      const res = await db.collection(collection).add({ data });
      return { code: 0, data: { _id: res._id, ...data } };
    } catch (e) {
      console.error(`[cloudbase.add] ${collection}:`, e.message);
      return { code: -1, msg: e.message };
    }
  },

  async update(collection, id, data) {
    try {
      data.updateTime = new Date();
      await db.collection(collection).doc(id).update({ data });
      return { code: 0 };
    } catch (e) {
      console.error(`[cloudbase.update] ${collection}/${id}:`, e.message);
      return { code: -1, msg: e.message };
    }
  },

  async remove(collection, id) {
    try {
      await db.collection(collection).doc(id).remove();
      return { code: 0 };
    } catch (e) {
      console.error(`[cloudbase.remove] ${collection}/${id}:`, e.message);
      return { code: -1, msg: e.message };
    }
  },

  async count(collection, where = {}) {
    try {
      const res = await db.collection(collection).where(where).count();
      return { code: 0, data: res.total };
    } catch (e) {
      console.error(`[cloudbase.count] ${collection}:`, e.message);
      return { code: -1, msg: e.message, data: 0 };
    }
  },

  async aggregate(collection, pipeline = []) {
    try {
      if (!Array.isArray(pipeline) || pipeline.length === 0) {
        return { code: -1, msg: 'pipeline must be a non-empty array', data: [] };
      }
      let agg = db.collection(collection).aggregate();
      pipeline.forEach(stage => {
        if (stage.$match) agg = agg.match(stage.$match);
        if (stage.$group) agg = agg.group(stage.$group);
        if (stage.$sort) agg = agg.sort(stage.$sort);
        if (stage.$limit) agg = agg.limit(stage.$limit);
        if (stage.$skip) agg = agg.skip(stage.$skip);
        if (stage.$project) agg = agg.project(stage.$project);
        if (stage.$lookup) agg = agg.lookup(stage.$lookup);
        if (stage.$unwind) agg = agg.unwind(stage.$unwind);
        if (stage.$addFields) agg = agg.addFields(stage.$addFields);
        if (stage.$replaceRoot) agg = agg.replaceRoot(stage.$replaceRoot);
      });
      const res = await agg.end();
      return { code: 0, data: res.list };
    } catch (e) {
      console.error(`[cloudbase.aggregate] ${collection}:`, e.message);
      return { code: -1, msg: e.message, data: [] };
    }
  },

  async callFunction(name, data = {}) {
    try {
      const res = await wx.cloud.callFunction({ name, data });
      // 如果云函数返回了标准 { code, msg, data } 格式，直接透传
      if (res.result && typeof res.result.code !== 'undefined') {
        return res.result;
      }
      return { code: 0, data: res.result };
    } catch (e) {
      console.error(`[cloudbase.callFunction] ${name}:`, e.message);
      return { code: -1, msg: e.message };
    }
  },

  async uploadFile(path, cloudPath) {
    try {
      const res = await wx.cloud.uploadFile({ cloudPath, filePath: path });
      return { code: 0, data: res.fileID };
    } catch (e) {
      console.error(`[cloudbase.uploadFile]:`, e.message);
      return { code: -1, msg: e.message };
    }
  },

  async getTempFileURL(fileList) {
    try {
      const res = await wx.cloud.getTempFileURL({ fileList });
      return { code: 0, data: res.fileList };
    } catch (e) {
      return { code: -1, msg: e.message };
    }
  },

  watch(collection, where = {}, onChange) {
    try {
      const watcher = db.collection(collection).where(where).watch({
        onChange: snapshot => {
          onChange && onChange(snapshot);
        },
        onError: err => {
          console.error(`[cloudbase.watch] ${collection}:`, err);
        }
      });
      return watcher;
    } catch (e) {
      console.error(`[cloudbase.watch] ${collection}:`, e.message);
      return null;
    }
  },

  db, _, $,
  getApp() { return _getApp(); }
};

module.exports = api;
