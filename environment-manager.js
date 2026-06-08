/**
 * 测试环境管理模块
 * 从 popup.js 中提取的环境相关功能
 */

const EnvironmentManager = {
  /**
   * 渲染测试环境列表
   * @param {string} category - 分类筛选
   * @param {string} searchQuery - 搜索关键词
   */
  renderEnvironments(category = 'all', searchQuery = '') {
    const container = document.getElementById('envContent');

    let filtered = appData.environments;

    // 分类筛选
    if (category !== 'all') {
      filtered = filtered.filter(env => env.category === category);
    }

    // 搜索筛选
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(env =>
        env.name.toLowerCase().includes(query) ||
        env.url.toLowerCase().includes(query) ||
        (env.notes && env.notes.toLowerCase().includes(query))
      );
    }

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">🌐</div>
          <div class="empty-state-text">暂无环境配置<br>点击"添加环境"开始</div>
        </div>
      `;
      return;
    }

    container.innerHTML = filtered.map(env => {
      const categoryName = env.category ? categoryMap.env[env.category] : '';

      return `
        <div class="env-card" data-id="${env.id}">
          <div class="env-header">
            <span class="env-name">${escapeHtml(env.name)}</span>
            ${categoryName ? `<span class="env-category-tag">${categoryName}</span>` : ''}
            <div class="env-actions">
              <button data-id="${env.id}" data-action="open-env" title="打开环境">🔗</button>
              <button data-id="${env.id}" data-action="edit-env" title="编辑">✏️</button>
              <button data-id="${env.id}" data-action="delete-env" title="删除">🗑️</button>
            </div>
          </div>
          <div class="env-info">
            <div>🔗 ${escapeHtml(env.url)}</div>
            ${env.account ? `<div>👤 ${escapeHtml(env.account)}</div>` : ''}
            ${env.notes ? `<div>📝 ${escapeHtml(env.notes)}</div>` : ''}
          </div>
        </div>
      `;
    }).join('');
  },

  /**
   * 添加新测试环境
   */
  async addEnvironment(envData) {
    const newEnv = {
      id: generateId('env-'),
      name: envData.name,
      url: envData.url,
      account: envData.account || '',
      notes: envData.notes || '',
      category: envData.category || 'other'
    };

    appData.environments.push(newEnv);
    await saveData();
    this.renderEnvironments();
    Toast.success('测试环境已添加');
    return newEnv;
  },

  /**
   * 更新测试环境
   */
  async updateEnvironment(envId, envData) {
    const index = appData.environments.findIndex(e => e.id === envId);
    if (index !== -1) {
      appData.environments[index] = {
        ...appData.environments[index],
        ...envData
      };
      await saveData();
      this.renderEnvironments();
      Toast.success('测试环境已更新');
    }
  },

  /**
   * 删除测试环境
   */
  async deleteEnvironment(envId) {
    appData.environments = appData.environments.filter(e => e.id !== envId);
    await saveData();
    this.renderEnvironments();
    Toast.success('测试环境已删除');
  },

  /**
   * 通过ID获取环境
   */
  getEnvironment(envId) {
    return appData.environments.find(e => e.id === envId);
  },

  /**
   * 打开环境URL
   */
  async openEnvironment(envId) {
    const env = this.getEnvironment(envId);
    if (env) {
      await chrome.tabs.create({ url: env.url });
      Toast.success('正在打开: ' + env.name);
    }
  },

  /**
   * 搜索环境
   */
  searchEnvironments(query) {
    const lowerQuery = query.toLowerCase();
    return appData.environments.filter(env =>
      env.name.toLowerCase().includes(lowerQuery) ||
      env.url.toLowerCase().includes(lowerQuery) ||
      (env.notes && env.notes.toLowerCase().includes(lowerQuery))
    );
  },

  /**
   * 更新批量操作栏显示状态
   */
  updateBulkActionsBar() {
    const bulkActionsBar = document.getElementById('envBulkActions');
    if (!bulkActionsBar) return;

    if (selectedEnvIds.size > 0) {
      bulkActionsBar.style.display = 'flex';
    } else {
      bulkActionsBar.style.display = 'none';
    }

    const selectAllCheckbox = document.getElementById('envSelectAll');
    if (selectAllCheckbox) {
      const visibleCards = document.querySelectorAll('.env-card');
      const allSelected = visibleCards.length > 0 &&
        Array.from(visibleCards).every(card => selectedEnvIds.has(card.dataset.id));
      selectAllCheckbox.checked = allSelected && visibleCards.length > 0;
    }
  }
};

// 导出
if (typeof module !== 'undefined' && module.exports) {
  module.exports = EnvironmentManager;
}
