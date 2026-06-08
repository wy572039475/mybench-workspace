/**
 * 测试技巧管理模块
 * 从 popup.js 中提取的技巧相关功能
 */

const TipManager = {
  /**
   * 渲染测试技巧列表
   * @param {string} category - 分类筛选
   */
  renderTips(category = 'all') {
    const container = document.getElementById('tipsContent');
    const select = document.getElementById('tipCategorySelect');

    updateCategorySelect('tip', select);
    select.value = category;

    const filtered = category === 'all'
      ? appData.tips
      : appData.tips.filter(t => t.category === category);

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">💡</div>
          <div class="empty-state-text">暂无测试技巧<br>点击"添加"开始创建</div>
        </div>
      `;
      return;
    }

    container.innerHTML = filtered.map(tip => {
      const categoryName = categoryMap.tip[tip.category] || '其他';

      return `
        <div class="tip-card" data-id="${tip.id}">
          <div class="tip-header">
            <span class="tip-title">${escapeHtml(tip.title)}</span>
            <div style="margin-left:auto; display:flex; gap:4px;">
              <button class="btn-secondary" style="padding: 4px 8px; font-size: 11px;" data-id="${tip.id}" data-action="edit-tip">编辑</button>
              <button class="btn-danger" data-id="${tip.id}" data-action="delete-tip">删除</button>
            </div>
          </div>
          <span class="tip-category" style="float:right;margin-top:-24px;">${categoryName}</span>
          <div style="clear:both;"></div>
          <div class="tip-content">${this.formatContent(tip.content)}</div>
        </div>
      `;
    }).join('');

    // 恢复展开状态
    filtered.forEach(tip => {
      if (tipExpandState[tip.id]) {
        const body = document.getElementById(`tip-body-${tip.id}`);
        if (body) body.classList.add('open');
      }
    });
  },

  /**
   * 格式化技巧内容（支持markdown格式）
   */
  formatContent(content) {
    // 简单的markdown格式化
    return escapeHtml(content)
      .replace(/\n/g, '<br>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/`(.+?)`/g, '<code>$1</code>');
  },

  /**
   * 渲染技巧的简化版本（用于搜索结果）
   */
  renderTipSummary(tip, query) {
    return `
      <div class="tip-card">
        <div class="tip-header">
          <span class="tip-title">${highlightText(tip.title, query)}</span>
        </div>
        <div class="tip-content">${highlightText(tip.content, query)}</div>
      </div>
    `;
  },

  /**
   * 添加新测试技巧
   */
  async addTip(tipData) {
    const newTip = {
      id: generateId('tip-'),
      title: tipData.title,
      category: tipData.category,
      content: tipData.content
    };

    appData.tips.push(newTip);
    await saveData();
    this.renderTips();
    Toast.success('测试技巧已添加');
    return newTip;
  },

  /**
   * 更新测试技巧
   */
  async updateTip(tipId, tipData) {
    const index = appData.tips.findIndex(t => t.id === tipId);
    if (index !== -1) {
      appData.tips[index] = {
        ...appData.tips[index],
        ...tipData
      };
      await saveData();
      this.renderTips();
      Toast.success('测试技巧已更新');
    }
  },

  /**
   * 删除测试技巧
   */
  async deleteTip(tipId) {
    appData.tips = appData.tips.filter(t => t.id !== tipId);
    await saveData();
    this.renderTips();
    Toast.success('测试技巧已删除');
  },

  /**
   * 通过ID获取技巧
   */
  getTip(tipId) {
    return appData.tips.find(t => t.id === tipId);
  },

  /**
   * 搜索测试技巧
   */
  searchTips(query) {
    const lowerQuery = query.toLowerCase();
    return appData.tips.filter(tip =>
      tip.title.toLowerCase().includes(lowerQuery) ||
      tip.content.toLowerCase().includes(lowerQuery)
    );
  },

  /**
   * 切换技巧展开状态
   */
  toggleExpand(tipId) {
    tipExpandState[tipId] = !tipExpandState[tipId];
    const body = document.getElementById(`tip-body-${tipId}`);
    if (body) {
      body.classList.toggle('open');
    }
  }
};

// 导出
if (typeof module !== 'undefined' && module.exports) {
  module.exports = TipManager;
}
