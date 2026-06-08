// ========== 共享工具模块 ==========
// 此文件包含 popup.js 和 sidepanel.js 共享的函数和常量

// ========== Toast 提示框 ==========

const Toast = {
  element: null,
  timer: null,
  hideTimer: null,

  init() {
    this.element = document.getElementById('customToast');
    if (this.element) {
      const closeBtn = this.element.querySelector('#toastClose');
      if (closeBtn) {
        closeBtn.addEventListener('click', () => {
          this.hide();
        });
      }
    }
  },

  show(message, type = 'info', duration = 3000) {
    // 创建元素（如果不存在）
    if (!this.element) {
      this.createElement();
    }

    // 清除之前的定时器
    if (this.timer) clearTimeout(this.timer);
    if (this.hideTimer) clearTimeout(this.hideTimer);

    // 设置类型
    this.element.className = 'custom-toast ' + type;

    // 设置消息
    const iconEl = this.element.querySelector('.toast-icon');
    if (iconEl) {
      iconEl.className = 'toast-icon';
    }
    const messageEl = this.element.querySelector('.toast-message');
    if (messageEl) {
      messageEl.textContent = message;
    }

    // 显示
    requestAnimationFrame(() => {
      this.element.classList.add('show');
    });

    // 自动隐藏
    if (duration > 0) {
      this.timer = setTimeout(() => {
        this.hide();
      }, duration);
    }
  },

  hide() {
    if (!this.element) return;
    this.element.classList.remove('show');
  },

  success(message, duration) {
    this.show(message, 'success', duration);
  },

  error(message, duration) {
    this.show(message, 'error', duration);
  },

  warning(message, duration) {
    this.show(message, 'warning', duration);
  },

  info(message, duration) {
    this.show(message, 'info', duration);
  },

  createElement() {
    // 检查是否已存在
    let existing = document.getElementById('customToast');
    if (existing) {
      this.element = existing;
      return;
    }

    // 创建元素
    const toast = document.createElement('div');
    toast.id = 'customToast';
    toast.className = 'custom-toast';
    toast.innerHTML = `
      <div class="toast-content">
        <span class="toast-icon"></span>
        <span class="toast-message"></span>
        <button id="toastClose" class="toast-close">&times;</button>
      </div>
    `;
    document.body.appendChild(toast);
    this.element = toast;

    // 绑定关闭事件
    const closeBtn = toast.querySelector('#toastClose');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        this.hide();
      });
    }
  }
};

// ========== 分类映射 ==========
const categoryMap = {
  checklist: {
    'user': '用户模块',
    'order': '订单模块',
    'product': '商品模块',
    'payment': '支付模块',
    'system': '系统通用',
    'marketing': '营销活动',
    'content': '内容管理',
    'custom': '自定义'
  },
  bug: {
    'form': '表单类',
    'api': '接口类',
    'data': '数据类',
    'security': '安全类',
    'order': '订单类',
    'ui': '界面类'
  },
  tip: {
    'network': '网络类',
    'debug': '调试类',
    'automation': '自动化',
    'api': '接口测试',
    'performance': '性能测试',
    'security': '安全测试',
    'mobile': '移动端',
    'data': '数据测试',
    'system': '通用测试'
  },
  article: {
    'testing': '测试相关',
    'tech': '技术文章',
    'tool': '工具使用',
    'other': '其他'
  },
  env: {
    'dev': '🔧 开发',
    'test': '🧪 测试',
    'uat': '🚀 预发布',
    'prod': '🏭 生产',
    'other': '📁 其他'
  },
  quicklink: {
    'env': '🌐 测试环境',
    'system': '🖥️ 内部系统',
    'doc': '📚 文档',
    'tool': '🔧 工具',
    'other': '📁 其他'
  }
};

// ========== 工具函数 ==========

// 生成唯一 ID (时间戳 + 随机数，避免碰撞)
function generateId(prefix = '') {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 9);
  return prefix + timestamp + '-' + random;
}

// HTML 转义函数（防止XSS）
function escapeHtml(text) {
  if (typeof text !== 'string') return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// 验证导入的数据结构
function validateImportedData(data) {
  // 检查是否是对象
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return false;
  }

  // 至少有一个有效的数据字段
  const validFields = ['checklists', 'bugs', 'tips', 'environments'];
  let hasValidData = false;

  for (const field of validFields) {
    if (data[field] !== undefined) {
      // 必须是数组
      if (!Array.isArray(data[field])) {
        return false;
      }
      // 检查数组长度限制（防止DoS）
      if (data[field].length > 1000) {
        return false;
      }
      hasValidData = true;
    }
  }

  return hasValidData;
}

// 清理导入的数据（防止XSS和注入攻击）
function sanitizeImportedData(data) {
  const sanitized = {};

  // 清理checklists
  if (data.checklists && Array.isArray(data.checklists)) {
    sanitized.checklists = data.checklists.map(item => ({
      id: typeof item.id === 'string' ? item.id.substring(0, 100) : generateId('import-'),
      title: typeof item.title === 'string' ? item.title.substring(0, 200) : '未命名',
      category: ['user', 'order', 'product', 'payment', 'system', 'marketing', 'content', 'custom'].includes(item.category) ? item.category : 'custom',
      items: Array.isArray(item.items) ? item.items.slice(0, 100).map(i => ({
        id: typeof i.id === 'number' ? i.id : 1,
        text: typeof i.text === 'string' ? i.text.substring(0, 500) : '',
        done: Boolean(i.done)
      })) : []
    }));
  }

  // 清理bugs
  if (data.bugs && Array.isArray(data.bugs)) {
    sanitized.bugs = data.bugs.map(item => ({
      id: typeof item.id === 'string' ? item.id.substring(0, 100) : generateId('bug-'),
      title: typeof item.title === 'string' ? item.title.substring(0, 200) : '未命名',
      category: ['form', 'api', 'data', 'security', 'order', 'ui'].includes(item.category) ? item.category : 'form',
      description: typeof item.description === 'string' ? item.description.substring(0, 1000) : '',
      examples: Array.isArray(item.examples) ? item.examples.slice(0, 20).map(e => typeof e === 'string' ? e.substring(0, 500) : '') : [],
      solution: typeof item.solution === 'string' ? item.solution.substring(0, 1000) : ''
    }));
  }

  // 清理tips
  if (data.tips && Array.isArray(data.tips)) {
    sanitized.tips = data.tips.map(item => ({
      id: typeof item.id === 'string' ? item.id.substring(0, 100) : generateId('tip-'),
      title: typeof item.title === 'string' ? item.title.substring(0, 200) : '未命名',
      category: ['network', 'debug', 'automation', 'api', 'performance', 'security', 'mobile', 'data', 'system'].includes(item.category) ? item.category : 'network',
      content: typeof item.content === 'string' ? item.content.substring(0, 5000) : ''
    }));
  }

  // 清理environments
  if (data.environments && Array.isArray(data.environments)) {
    sanitized.environments = data.environments.map(item => ({
      id: typeof item.id === 'string' ? item.id.substring(0, 100) : generateId('env-'),
      name: typeof item.name === 'string' ? item.name.substring(0, 200) : '未命名',
      url: typeof item.url === 'string' ? item.url.substring(0, 500) : '',
      account: typeof item.account === 'string' ? item.account.substring(0, 200) : '',
      notes: typeof item.notes === 'string' ? item.notes.substring(0, 2000) : ''
    }));
  }

  return sanitized;
}

// 高亮文本（搜索结果）
function highlightText(text, query) {
  // 先转义原始文本，再转义搜索词，最后高亮
  const escapedText = escapeHtml(text);
  const escapedQuery = escapeHtml(query);
  // 使用 RegExp 构造函数避免模板字符串中 ${ 的转义问题
  const regex = new RegExp('(' + escapedQuery.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&') + ')', 'gi');
  return escapedText.replace(regex, '<span class="highlight">$1</span>');
}

// 防抖函数
function debounce(func, wait) {
  let timeout;
  return function(...args) {
    clearTimeout(timeout);
    timeout = setTimeout(() => func.apply(this, args), wait);
  };
}

// 安全执行脚本注入（带错误处理）
function safeExecuteScript(tabId, func) {
  return chrome.scripting.executeScript({
    target: { tabId },
    func
  }).then((results) => {
    // 执行成功，返回脚本结果
    if (results && results[0]) {
      return results[0].result;
    }
    return null;
  }).catch((error) => {
    // 执行失败
    console.error('脚本执行失败:', error.message || error);
    // 如果在 popup 环境中，使用 Toast
    if (typeof Toast !== 'undefined') {
      Toast.error('无法在当前页面执行脚本，可能是系统页面或权限不足');
    }
    return null;
  });
}
