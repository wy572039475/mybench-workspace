/**
 * Bug模式管理模块
 * 从 popup.js 中提取的Bug相关功能
 */

const BugManager = {
  /**
   * 渲染Bug模式列表
   * @param {string} category - 分类筛选
   */
  renderBugs(category = 'all') {
    const container = document.getElementById('bugsContent');
    const select = document.getElementById('bugCategorySelect');

    updateCategorySelect('bug', select);
    select.value = category;

    const filtered = category === 'all'
      ? appData.bugs
      : appData.bugs.filter(b => b.category === category);

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">🐛</div>
          <div class="empty-state-text">暂无Bug模式<br>点击"添加"开始创建</div>
        </div>
      `;
      return;
    }

    container.innerHTML = filtered.map(bug => {
      const categoryName = categoryMap.bug[bug.category] || '其他';

      return `
        <div class="bug-card" data-id="${bug.id}">
          <div class="bug-card-header">
            <span class="bug-title">${escapeHtml(bug.title)}</span>
            <div style="margin-left:auto; display:flex; gap:4px;">
              <button class="btn-secondary" style="padding: 4px 8px; font-size: 11px;" data-id="${bug.id}" data-action="edit-bug">编辑</button>
              <button class="btn-danger" data-id="${bug.id}" data-action="delete-bug">删除</button>
            </div>
          </div>
          <span class="bug-category" style="float:right;margin-top:-30px;">${categoryName}</span>
          <div style="clear:both;"></div>
          <div class="bug-description">${escapeHtml(bug.description)}</div>
          ${bug.solution ? `
            <div style="font-size: 12px; color: var(--success); margin: 6px 0;">
              <strong>解决方案：</strong>${escapeHtml(bug.solution)}
            </div>
          ` : ''}
          ${bug.examples && bug.examples.length > 0 ? `
            <div class="bug-examples">
              <h4>典型案例：</h4>
              <ul>
                ${bug.examples.map(ex => `<li>${escapeHtml(ex)}</li>`).join('')}
              </ul>
            </div>
          ` : ''}
        </div>
      `;
    }).join('');
  },

  /**
   * 渲染Bug的简化版本（用于搜索结果）
   */
  renderBugSummary(bug, query) {
    return `
      <div class="bug-card">
        <div class="bug-card-header">
          <span class="bug-title">${highlightText(bug.title, query)}</span>
        </div>
        <div class="bug-description">${highlightText(bug.description, query)}</div>
        ${bug.solution ? `
          <div style="font-size: 12px; color: var(--success); margin: 6px 0;">
            <strong>解决方案：</strong>${highlightText(bug.solution, query)}
          </div>
        ` : ''}
      </div>
    `;
  },

  /**
   * 添加新Bug模式
   */
  async addBug(bugData) {
    const newBug = {
      id: generateId('bug-'),
      title: bugData.title,
      category: bugData.category,
      description: bugData.description,
      examples: bugData.examples || [],
      solution: bugData.solution || ''
    };

    appData.bugs.push(newBug);
    await saveData();
    this.renderBugs();
    Toast.success('Bug模式已添加');
    return newBug;
  },

  /**
   * 更新Bug模式
   */
  async updateBug(bugId, bugData) {
    const index = appData.bugs.findIndex(b => b.id === bugId);
    if (index !== -1) {
      appData.bugs[index] = {
        ...appData.bugs[index],
        ...bugData
      };
      await saveData();
      this.renderBugs();
      Toast.success('Bug模式已更新');
    }
  },

  /**
   * 删除Bug模式
   */
  async deleteBug(bugId) {
    appData.bugs = appData.bugs.filter(b => b.id !== bugId);
    await saveData();
    this.renderBugs();
    Toast.success('Bug模式已删除');
  },

  /**
   * 通过ID获取Bug
   */
  getBug(bugId) {
    return appData.bugs.find(b => b.id === bugId);
  },

  /**
   * 搜索Bug模式
   */
  searchBugs(query) {
    const lowerQuery = query.toLowerCase();
    return appData.bugs.filter(bug =>
      bug.title.toLowerCase().includes(lowerQuery) ||
      bug.description.toLowerCase().includes(lowerQuery) ||
      (bug.solution && bug.solution.toLowerCase().includes(lowerQuery))
    );
  }
};

// 导出
if (typeof module !== 'undefined' && module.exports) {
  module.exports = BugManager;
}
