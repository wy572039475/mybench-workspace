/**
 * 全局错误处理模块
 * 提供统一的错误捕获、日志记录和用户提示
 */

const ErrorHandler = {
  // 错误类型
  ErrorTypes: {
    NETWORK: 'network',
    STORAGE: 'storage',
    PERMISSION: 'permission',
    VALIDATION: 'validation',
    API: 'api',
    UNKNOWN: 'unknown'
  },

  // 错误日志（用于调试）
  errorLog: [],

  // 最大日志数量
  maxLogSize: 50,

  /**
   * 初始化全局错误处理
   */
  init() {
    // 捕获未处理的错误
    if (typeof window !== 'undefined') {
      window.addEventListener('error', (event) => {
        this.handleError(event.error || new Error(event.message), {
          type: 'uncaughtError',
          filename: event.filename,
          lineno: event.lineno,
          colno: event.colno
        });
      });

      // 捕获未处理的 Promise 拒绝
      window.addEventListener('unhandledrejection', (event) => {
        this.handleError(event.reason || new Error('Unhandled Promise Rejection'), {
          type: 'unhandledRejection'
        });
      });
    }

    // Chrome Extension 错误监听
    if (typeof chrome !== 'undefined' && chrome.runtime) {
      chrome.runtime.onSuspend.addListener(() => {
        this.flushErrorLog();
      });
    }
  },

  /**
   * 处理错误
   * @param {Error|string} error - 错误对象或错误消息
   * @param {Object} context - 错误上下文信息
   */
  handleError(error, context = {}) {
    const errorObj = this.normalizeError(error, context);

    // 记录到日志
    this.logError(errorObj);

    // 根据错误类型处理
    switch (errorObj.type) {
      case this.ErrorTypes.NETWORK:
        this.showUserMessage('网络连接失败，请检查网络设置', 'error');
        break;
      case this.ErrorTypes.STORAGE:
        this.showUserMessage('数据存储失败，请检查浏览器权限', 'error');
        break;
      case this.ErrorTypes.PERMISSION:
        this.showUserMessage('权限不足，请检查插件权限设置', 'error');
        break;
      case this.ErrorTypes.API:
        this.showUserMessage('API调用失败，请稍后重试', 'error');
        break;
      default:
        // 开发环境显示详细错误
        if (this.isDevelopment()) {
          console.error('[ErrorHandler]', errorObj);
        }
    }

    return errorObj;
  },

  /**
   * 标准化错误对象
   */
  normalizeError(error, context) {
    let message, stack, type;

    if (error instanceof Error) {
      message = error.message;
      stack = error.stack;
    } else if (typeof error === 'string') {
      message = error;
    } else {
      message = '未知错误';
    }

    // 根据消息推断错误类型
    type = this.inferErrorType(message, context);

    return {
      message,
      stack,
      type,
      context,
      timestamp: new Date().toISOString(),
      id: this.generateErrorId()
    };
  },

  /**
   * 推断错误类型
   */
  inferErrorType(message, context) {
    const msg = message.toLowerCase();

    if (msg.includes('network') || msg.includes('fetch') || msg.includes('connection')) {
      return this.ErrorTypes.NETWORK;
    }
    if (msg.includes('storage') || msg.includes('quota')) {
      return this.ErrorTypes.STORAGE;
    }
    if (msg.includes('permission') || msg.includes('access')) {
      return this.ErrorTypes.PERMISSION;
    }
    if (context.type === 'api' || msg.includes('api')) {
      return this.ErrorTypes.API;
    }

    return this.ErrorTypes.UNKNOWN;
  },

  /**
   * 记录错误到日志
   */
  logError(errorObj) {
    this.errorLog.unshift(errorObj);

    // 限制日志大小
    if (this.errorLog.length > this.maxLogSize) {
      this.errorLog = this.errorLog.slice(0, this.maxLogSize);
    }

    // 持久化到 storage（异步，不阻塞）
    if (typeof chrome !== 'undefined' && chrome.storage) {
      chrome.storage.local.set({ errorLog: this.errorLog.slice(0, 10) }).catch(() => {
        // 忽略存储错误，避免循环
      });
    }
  },

  /**
   * 显示用户友好的错误消息
   */
  showUserMessage(message, type = 'info') {
    // 使用 Toast（如果可用）
    if (typeof Toast !== 'undefined') {
      Toast[type](message);
    }
    // 使用原生 alert 作为降级
    else if (typeof alert !== 'undefined') {
      console.log(`[${type.toUpperCase()}] ${message}`);
    }
  },

  /**
   * 包装异步函数，自动处理错误
   */
  async wrapAsync(fn, context = {}) {
    try {
      return await fn();
    } catch (error) {
      this.handleError(error, context);
      throw error; // 重新抛出以便调用者处理
    }
  },

  /**
   * 生成错误ID
   */
  generateErrorId() {
    return 'err-' + Date.now().toString(36) + '-' + Math.random().toString(36).substr(2, 9);
  },

  /**
   * 判断是否为开发环境
   */
  isDevelopment() {
    try {
      return chrome.runtime.getManifest().version.includes('dev') ||
             chrome.runtime.id.includes('pndldh'); // 开发版ID通常包含特定字符
    } catch {
      return false;
    }
  },

  /**
   * 获取错误日志
   */
  getErrorLog() {
    return [...this.errorLog];
  },

  /**
   * 清空错误日志
   */
  clearErrorLog() {
    this.errorLog = [];
    if (typeof chrome !== 'undefined' && chrome.storage) {
      chrome.storage.local.remove(['errorLog']);
    }
  },

  /**
   * 刷新错误日志到持久存储
   */
  async flushErrorLog() {
    if (typeof chrome !== 'undefined' && chrome.storage) {
      try {
        await chrome.storage.local.set({ errorLog: this.errorLog.slice(0, 10) });
      } catch (error) {
        console.error('Failed to flush error log:', error);
      }
    }
  }
};

// 自动初始化（在浏览器环境中）
if (typeof window !== 'undefined') {
  ErrorHandler.init();
}

// 导出
if (typeof module !== 'undefined' && module.exports) {
  module.exports = ErrorHandler;
}
