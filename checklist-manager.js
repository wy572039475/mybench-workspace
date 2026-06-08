/**
 * 测试清单管理模块
 * 从 popup.js 中提取的清单相关功能
 */

const ChecklistManager = {
  // ========== 渲染函数 ==========

  /**
   * 渲染测试清单列表
   * @param {string} category - 分类筛选
   */
  renderChecklists(category = 'all') {
    const container = document.getElementById('checklistContent');
    const select = document.getElementById('categorySelect');

    updateCategorySelect('checklist', select);
    select.value = category;

    const filtered = category === 'all'
      ? appData.checklists
      : appData.checklists.filter(c => c.category === category);

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">📋</div>
          <div class="empty-state-text">暂无测试清单<br>点击"新建"开始创建</div>
        </div>
      `;
      return;
    }

    container.innerHTML = filtered.map(cl => {
      const doneCount = cl.items.filter(i => i.done).length;
      const progress = `${doneCount}/${cl.items.length}`;
      const categoryName = categoryMap.checklist[cl.category] || '自定义';

      return `
        <div class="checklist-item" data-id="${cl.id}">
          <div class="checklist-header" data-action="toggle-checklist">
            <span class="checklist-title">
              ${escapeHtml(cl.title)}
              <span class="checklist-category">${categoryName}</span>
            </span>
            <span class="checklist-progress">${progress}</span>
          </div>
          <div class="checklist-body" id="body-${cl.id}">
            ${cl.items.map(item => `
              <div class="checklist-item-row ${item.done ? 'checked' : ''}">
                <input type="checkbox" ${item.done ? 'checked' : ''}
                  data-checklist-id="${cl.id}" data-item-id="${item.id}" data-action="toggle-checklist-item">
                <span>${escapeHtml(item.text)}</span>
              </div>
            `).join('')}
            <div style="padding-top: 8px; display: flex; gap: 8px;">
              <button class="btn-secondary" style="padding: 4px 8px; font-size: 11px;" data-id="${cl.id}" data-action="edit-checklist">编辑</button>
              <button class="btn-danger" data-id="${cl.id}" data-action="delete-checklist">删除清单</button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    // 恢复展开状态
    filtered.forEach(cl => {
      if (checklistExpandState[cl.id]) {
        const body = document.getElementById(`body-${cl.id}`);
        if (body) body.classList.add('open');
      }
    });
  },

  /**
   * 渲染清单的简化版本（用于搜索结果）
   */
  renderChecklistSummary(checklist, query) {
    const matchedItems = checklist.items.filter(i =>
      i.text.toLowerCase().includes(query.toLowerCase())
    );

    return `
      <div class="checklist-item">
        <div class="checklist-header" style="cursor: default;">
          <span class="checklist-title">${highlightText(checklist.title, query)}</span>
          <span class="checklist-progress">${matchedItems.length}项匹配</span>
        </div>
        <div class="checklist-body" style="display: block; padding: 0;">
          ${matchedItems.map(item =>
            `<div style="padding: 4px 12px 4px 40px; font-size: 12px; color: var(--text-secondary);">
              • ${highlightText(item.text, query)}
            </div>`
          ).join('')}
        </div>
      </div>
    `;
  },

  // ========== 操作函数 ==========

  /**
   * 添加新测试项到清单
   */
  async addItem(checklistId, text) {
    const checklist = appData.checklists.find(c => c.id === checklistId);
    if (!checklist) return;

    const newId = checklist.items.length > 0 ? Math.max(...checklist.items.map(i => i.id)) + 1 : 1;
    checklist.items.push({
      id: newId,
      text: text,
      done: false
    });

    await saveData();
    this.renderChecklists(document.getElementById('categorySelectWrapper')?.getValue?.() || 'all');
    Toast.success('已添加测试项');
  },

  /**
   * 切换测试项完成状态
   */
  async toggleItem(checklistId, itemId, checked) {
    const checklist = appData.checklists.find(c => c.id === checklistId);
    if (!checklist) return;

    const item = checklist.items.find(i => i.id === itemId);
    if (item) {
      item.done = checked;
      await saveData();
      this.renderChecklists(document.getElementById('categorySelectWrapper')?.getValue?.() || 'all');
    }
  },

  /**
   * 删除清单
   */
  async deleteChecklist(checklistId) {
    appData.checklists = appData.checklists.filter(c => c.id !== checklistId);
    await saveData();
    this.renderChecklists();
  },

  /**
   * 清空所有勾选
   */
  async clearAllChecks() {
    appData.checklists.forEach(cl => {
      cl.items.forEach(item => {
        item.done = false;
      });
    });
    await saveData();
    this.renderChecklists();
    Toast.success('已清空所有勾选');
  },

  /**
   * 导出清单数据
   */
  exportData() {
    const data = {
      checklists: appData.checklists,
      exportTime: new Date().toISOString(),
      version: chrome.runtime.getManifest().version
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `测试清单-${new Date().toLocaleDateString()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    Toast.success('数据已导出');
  },

  /**
   * 切换清单展开状态
   */
  toggleExpand(checklistId) {
    checklistExpandState[checklistId] = !checklistExpandState[checklistId];
    const body = document.getElementById(`body-${checklistId}`);
    if (body) {
      body.classList.toggle('open');
    }
  },

  /**
   * 展开/收起所有清单
   */
  toggleExpandAll(expand = true) {
    isAllExpanded = expand;
    Object.keys(checklistExpandState).forEach(id => {
      checklistExpandState[id] = expand;
    });
    appData.checklists.forEach(cl => {
      checklistExpandState[cl.id] = expand;
    });
    this.renderChecklists();
  }
};

// 导出
if (typeof module !== 'undefined' && module.exports) {
  module.exports = ChecklistManager;
}
