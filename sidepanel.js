// 侧边栏脚本 - 共享大部分逻辑与popup.js
// defaultData 已移至 data.js

// categoryMap 已移至 utils.js

// 全局数据
let appData = {
  checklists: [],
  bugs: [],
  tips: [],
  articles: [],
  todos: [],
  customCategories: {
    checklist: {},
    bug: {},
    tip: {},
    article: {}
  }
};

// 文章相关状态
let selectedArticleIds = new Set();

// 笔记适配器
let noteAdapter = null;

// escapeHtml 已移至 utils.js

// 初始化
async function init() {
  await loadData();
  await initNoteAdapter();
  updateStats();
  initTabs();
  initSearch();
  renderChecklists();
  renderBugs();
  renderTips();
  renderTodos();
  renderArticles();
  initModals();
  initButtons();
  initArticleEvents();
  initTodoEvents();
}

// ========== 笔记适配器初始化 ==========

async function initNoteAdapter() {
  try {
    const { platform, config } = await NoteAdapters.loadConfig();
    if (platform && config && config.token) {
      noteAdapter = NoteAdapters.create(platform, config);
      console.log(`[笔记] 已加载 ${platform} 适配器`);
    }
  } catch (error) {
    console.error('[笔记] 初始化适配器失败:', error);
  }
}

// 加载数据
async function loadData() {
  const result = await chrome.storage.local.get(['checklists', 'bugs', 'tips', 'customCategories', 'articles', 'todos']);
  appData.checklists = result.checklists && result.checklists.length > 0
    ? result.checklists
    : defaultData.checklists;
  appData.bugs = result.bugs && result.bugs.length > 0
    ? result.bugs
    : defaultData.bugs;
  appData.tips = result.tips && result.tips.length > 0
    ? result.tips
    : defaultData.tips;
  appData.articles = result.articles || [];
  appData.todos = result.todos || [];
  appData.customCategories = result.customCategories || {
    checklist: {},
    bug: {},
    tip: {},
    article: {}
  };
}

// 更新统计数据
function updateStats() {
  document.getElementById('checklistCount').textContent = appData.checklists.length;
  document.getElementById('bugCount').textContent = appData.bugs.length;
  document.getElementById('tipCount').textContent = appData.tips.length;
}

// 保存数据
async function saveData() {
  await chrome.storage.local.set({
    checklists: appData.checklists,
    bugs: appData.bugs,
    tips: appData.tips,
    articles: appData.articles,
    todos: appData.todos,
    customCategories: appData.customCategories
  });
  updateStats();
}

// 初始化标签页
function initTabs() {
  const tabs = document.querySelectorAll('.tab-btn');
  const tabContents = document.querySelectorAll('.tab-content');

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const tabName = tab.dataset.tab;

      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');

      tabContents.forEach(content => {
        content.classList.remove('active');
        if (content.id === tabName + 'Tab') {
          content.classList.add('active');
        }
      });

      document.getElementById('searchResults').style.display = 'none';

      // 切换到文章标签时，重置批量操作状态
      if (tabName === 'articles') {
        selectedArticleIds.clear();
        updateArticleBulkActionsBar();
      }
    });
  });
}

// 初始化搜索
function initSearch() {
  const searchInput = document.getElementById('searchInput');
  const searchBtn = document.getElementById('searchBtn');

  const doSearch = () => {
    const query = searchInput.value.trim().toLowerCase();
    if (!query) {
      document.getElementById('searchResults').style.display = 'none';
      document.querySelectorAll('.tab-content').forEach(tc => {
        if (tc.id !== 'searchResults') {
          const tabName = tc.id.replace('Tab', '');
          const isActiveTab = document.querySelector(`.tab-btn[data-tab="${tabName}"]`);
          if (isActiveTab && isActiveTab.classList.contains('active')) {
            tc.classList.add('active');
          }
        }
      });
      return;
    }

    const results = {
      checklists: appData.checklists.filter(c =>
        c.title.toLowerCase().includes(query) ||
        c.items.some(i => i.text.toLowerCase().includes(query))
      ),
      bugs: appData.bugs.filter(b =>
        b.title.toLowerCase().includes(query) ||
        b.description.toLowerCase().includes(query)
      ),
      tips: appData.tips.filter(t =>
        t.title.toLowerCase().includes(query) ||
        t.content.toLowerCase().includes(query)
      ),
      todos: appData.todos.filter(t =>
        (t.text && t.text.toLowerCase().includes(query))
      ),
      articles: appData.articles.filter(a =>
        a.title.toLowerCase().includes(query) ||
        (a.url && a.url.toLowerCase().includes(query)) ||
        (a.notes && a.notes.toLowerCase().includes(query))
      )
    };

    renderSearchResults(results, query);
  };

  searchInput.addEventListener('input', debounce(doSearch, 300));
  searchBtn.addEventListener('click', doSearch);
}

// 防抖函数
// debounce 已移至 utils.js

// 渲染搜索结果
function renderSearchResults(results, query) {
  const container = document.getElementById('searchResults');
  document.querySelectorAll('.tab-content').forEach(tc => tc.classList.remove('active'));
  container.classList.add('active');
  container.style.display = 'block';

  let html = '';

  // 测试清单结果
  if (results.checklists.length > 0) {
    html += '<h4 style="padding: 10px 12px; color: var(--primary);">📋 测试清单</h4>';
    results.checklists.forEach(cl => {
      const matchedItems = cl.items.filter(i => i.text.toLowerCase().includes(query));
      html += `
        <div class="checklist-item">
          <div class="checklist-header">
            <span class="checklist-title">${highlightText(cl.title, query)}</span>
            <span class="checklist-progress">${matchedItems.length}项匹配</span>
          </div>
        </div>
      `;
    });
  }

  // Bug模式结果
  if (results.bugs.length > 0) {
    html += '<h4 style="padding: 10px 12px; color: var(--danger); margin-top: 16px;">🐛 Bug模式</h4>';
    results.bugs.forEach(bug => {
      html += `
        <div class="bug-card">
          <div class="bug-card-header">
            <span class="bug-title">${highlightText(bug.title, query)}</span>
          </div>
          <div class="bug-description">${highlightText(bug.description, query)}</div>
        </div>
      `;
    });
  }

  // 测试技巧结果
  if (results.tips.length > 0) {
    html += '<h4 style="padding: 10px 12px; color: var(--warning); margin-top: 16px;">💡 测试技巧</h4>';
    results.tips.forEach(tip => {
      html += `
        <div class="tip-card">
          <div class="tip-header">
            <span class="tip-title">${highlightText(tip.title, query)}</span>
          </div>
        </div>
      `;
    });
  }

  // 待办事项结果
  if (results.todos && results.todos.length > 0) {
    html += '<h4 style="padding: 10px 12px; color: var(--success); margin-top: 16px;">✅ 待办事项</h4>';
    results.todos.forEach(todo => {
      const priorityIcon = todoPriorityIcons[todo.priority] || '🟡';
      html += `
        <div class="todo-item ${todo.completed ? 'completed' : ''}">
          <div class="todo-checkbox-wrapper">
            <input type="checkbox" class="todo-checkbox" ${todo.completed ? 'checked' : ''} disabled>
          </div>
          <div class="todo-main">
            <div class="todo-text">${highlightText(todo.text, query)}</div>
            <div class="todo-meta">
              <span class="todo-priority">${priorityIcon} ${todoPriorityLabels[todo.priority] || '中'}</span>
              ${todo.completed ? '<span class="todo-due-date">已完成</span>' : ''}
            </div>
          </div>
        </div>
      `;
    });
  }

  // 文章收藏结果
  if (results.articles && results.articles.length > 0) {
    html += '<h4 style="padding: 10px 12px; color: var(--info); margin-top: 16px;">📰 文章收藏</h4>';
    results.articles.forEach(article => {
      html += `
        <div class="article-card">
          <div class="article-main">
            <a href="${escapeHtml(article.url)}" class="article-name" target="_blank">${highlightText(article.title, query)}</a>
            ${article.notes ? `<div class="article-notes">${highlightText(article.notes, query)}</div>` : ''}
          </div>
        </div>
      `;
    });
  }

  if (!html) {
    html = `
      <div class="empty-state">
        <div class="empty-state-icon">🔍</div>
        <div class="empty-state-text">没有找到匹配的结果</div>
      </div>
    `;
  }

  container.innerHTML = html;
}

// highlightText 已移至 utils.js

// 渲染测试清单
function renderChecklists(category = 'all') {
  const container = document.getElementById('checklistContent');
  const select = document.getElementById('categorySelect');

  // 更新分类选择器
  updateCategorySelect('checklist', select);

  // 筛选逻辑
  let filtered;
  if (category === 'all') {
    filtered = appData.checklists;
  } else if (category === 'my') {
    // 只显示用户自定义的清单
    const defaultIds = new Set(defaultData.checklists.map(d => d.id));
    filtered = appData.checklists.filter(c => !defaultIds.has(c.id));
  } else {
    filtered = appData.checklists.filter(c => c.category === category);
  }

  if (filtered.length === 0) {
    let emptyText = '暂无测试清单<br>点击"新建清单"开始创建';
    let emptyIcon = '📋';
    if (category === 'my') {
      emptyText = '暂无自定义清单<br>点击"新建清单"创建你自己的测试清单';
      emptyIcon = '⭐';
    }
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">${emptyIcon}</div>
        <div class="empty-state-text">${emptyText}</div>
      </div>
    `;
    return;
  }

  // 存储批量选中的项
  if (!window.batchSelection) {
    window.batchSelection = {};
  }

  container.innerHTML = filtered.map(cl => {
    const doneCount = cl.items.filter(i => i.done).length;
    const progress = `${doneCount}/${cl.items.length}`;
    // 优先使用自定义分类名称
    const categoryName = appData.customCategories.checklist[cl.category] ||
                        categoryMap.checklist[cl.category] ||
                        (cl.category === 'custom' ? '自定义' : cl.category);
    const selectedItems = window.batchSelection[cl.id] || new Set();
    const selectedCount = selectedItems.size;
    const hasSelection = selectedCount > 0;

    return `
      <div class="checklist-item" data-id="${cl.id}">
        <div class="checklist-header" data-action="toggle-checklist">
          <span class="checklist-title">
            ${escapeHtml(cl.title)}
            <span class="checklist-category">${categoryName}</span>
          </span>
          <span class="checklist-progress">${progress}</span>
        </div>
        <div class="checklist-body ${hasSelection ? 'has-batch-selection' : ''}" id="body-${cl.id}">
          ${hasSelection ? `
            <div class="checklist-batch-bar">
              <div class="checklist-batch-info">已选中 <span>${selectedCount}</span> 项</div>
              <div class="checklist-batch-actions">
                <button class="checklist-batch-select" data-action="select-all-checklist" data-id="${cl.id}">全选</button>
                <button class="checklist-batch-delete" data-action="batch-delete-items" data-id="${cl.id}">删除</button>
              </div>
            </div>
          ` : ''}
          ${cl.items.map(item => {
            const isSelected = selectedItems.has(item.id);
            return `
              <div class="checklist-item-row ${item.done ? 'checked' : ''} ${isSelected ? 'batch-selected' : ''}" data-item-id="${item.id}">
                <input type="checkbox" class="batch-checkbox" data-checklist-id="${cl.id}" data-item-id="${item.id}" data-action="batch-select-item" ${isSelected ? 'checked' : ''}>
                <input type="checkbox" ${item.done ? 'checked' : ''}
                  data-checklist-id="${cl.id}" data-item-id="${item.id}" data-action="toggle-item">
                <span>${escapeHtml(item.text)}</span>
              </div>
            `;
          }).join('')}
          <div class="checklist-quick-add">
            <input type="text" placeholder="快速添加测试项..." data-action="quick-add-item" data-id="${cl.id}">
            <button data-action="confirm-quick-add" data-id="${cl.id}">添加</button>
          </div>
          <div style="padding-top: 8px; display: flex; gap: 8px;">
            <button class="btn-danger" data-action="delete-checklist">删除清单</button>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

// 渲染Bug模式
function renderBugs(category = 'all') {
  const container = document.getElementById('bugsContent');
  const select = document.getElementById('bugCategorySelect');

  updateCategorySelect('bug', select);

  const filtered = category === 'all'
    ? appData.bugs
    : appData.bugs.filter(b => b.category === category);

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">🐛</div>
        <div class="empty-state-text">暂无Bug模式</div>
      </div>
    `;
    return;
  }

  container.innerHTML = filtered.map(bug => {
    // 优先使用自定义分类名称
    const categoryName = appData.customCategories.bug[bug.category] ||
                        categoryMap.bug[bug.category] ||
                        '其他';

    return `
      <div class="bug-card">
        <div class="bug-card-header">
          <span class="bug-title">${escapeHtml(bug.title)}</span>
          <span class="bug-category">${categoryName}</span>
        </div>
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
}

// 渲染测试技巧
function renderTips(category = 'all') {
  const container = document.getElementById('tipsContent');
  const select = document.getElementById('tipCategorySelect');

  updateCategorySelect('tip', select);

  const filtered = category === 'all'
    ? appData.tips
    : appData.tips.filter(t => t.category === category);

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">💡</div>
        <div class="empty-state-text">暂无测试技巧</div>
      </div>
    `;
    return;
  }

  container.innerHTML = filtered.map(tip => {
    // 优先使用自定义分类名称
    const categoryName = appData.customCategories.tip[tip.category] ||
                        categoryMap.tip[tip.category] ||
                        '其他';

    return `
      <div class="tip-card">
        <div class="tip-header">
          <span class="tip-title">${escapeHtml(tip.title)}</span>
          <span class="tip-category">${categoryName}</span>
        </div>
        <div class="tip-content">${escapeHtml(tip.content)}</div>
      </div>
    `;
  }).join('');
}

// 更新分类选择器
function updateCategorySelect(type, select) {
  const categories = { ...categoryMap[type], ...appData.customCategories[type] };
  const currentValue = select.value;

  select.innerHTML = '<option value="all">全部分类</option>';

  // 添加"我的自定义"选项（仅清单分类）
  if (type === 'checklist') {
    const myOption = document.createElement('option');
    myOption.value = 'my';
    myOption.textContent = '我的自定义';
    select.appendChild(myOption);
  }

  for (const [key, name] of Object.entries(categories)) {
    const option = document.createElement('option');
    option.value = key;
    option.textContent = name;
    select.appendChild(option);
  }

  // 保持当前选择
  if ([...select.options].some(o => o.value === currentValue)) {
    select.value = currentValue;
  }
}

// 切换清单展开/收起
function toggleChecklist(id) {
  const body = document.getElementById(`body-${id}`);
  body.classList.toggle('open');
}

// 切换清单项状态
async function toggleItem(checklistId, itemId) {
  const checklist = appData.checklists.find(c => c.id === checklistId);
  if (!checklist) return;

  const item = checklist.items.find(i => i.id === itemId);
  if (!item) return;

  item.done = !item.done;
  await saveData();
  renderChecklists(document.getElementById('categorySelect').value);
}

// 删除清单
async function deleteChecklist(id) {
  if (!confirm('确定要删除这个清单吗？')) return;

  appData.checklists = appData.checklists.filter(c => c.id !== id);
  await saveData();
  renderChecklists(document.getElementById('categorySelect').value);
}

// 初始化弹窗
function initModals() {
  const modal = document.getElementById('addChecklistModal');
  const openBtn = document.getElementById('addChecklistBtn');
  const cancelBtn = document.getElementById('cancelAddBtn');
  const confirmBtn = document.getElementById('confirmAddBtn');

  openBtn.addEventListener('click', () => {
    modal.classList.add('show');
  });

  const closeModal = () => {
    modal.classList.remove('show');
    document.getElementById('newChecklistTitle').value = '';
    document.getElementById('newChecklistItems').value = '';
  };

  cancelBtn.addEventListener('click', closeModal);

  confirmBtn.addEventListener('click', async () => {
    const title = document.getElementById('newChecklistTitle').value.trim();
    const category = document.getElementById('newChecklistCategory').value;
    const itemsText = document.getElementById('newChecklistItems').value.trim();

    if (!title) {
      alert('请输入清单标题');
      return;
    }

    if (!itemsText) {
      alert('请输入测试项');
      return;
    }

    const items = itemsText.split('\n')
      .filter(line => line.trim())
      .map((line, index) => ({
        id: index + 1,
        text: line.trim(),
        done: false
      }));

    const newChecklist = {
      id: 'custom-' + Date.now(),
      title,
      category,
      items
    };

    appData.checklists.push(newChecklist);
    await saveData();
    closeModal();
    renderChecklists();
  });

  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });
}

// 初始化按钮
function initButtons() {
  // 帮助按钮
  const helpBtn = document.getElementById('helpBtn');
  const helpModal = document.getElementById('helpModal');
  if (helpBtn && helpModal) {
    helpBtn.addEventListener('click', () => {
      helpModal.classList.add('show');
    });

    // 关闭帮助弹窗按钮
    const closeHelpBtn = document.getElementById('closeHelpBtn');
    if (closeHelpBtn) {
      closeHelpBtn.addEventListener('click', () => {
        helpModal.classList.remove('show');
      });
    }

    // 点击关闭按钮
    const helpCloseBtn = helpModal.querySelector('.modal-close-btn');
    if (helpCloseBtn) {
      helpCloseBtn.addEventListener('click', () => {
        helpModal.classList.remove('show');
      });
    }

    // 点击遮罩关闭
    helpModal.addEventListener('click', (e) => {
      if (e.target === helpModal) {
        helpModal.classList.remove('show');
      }
    });
  }

  // 分类选择器
  document.getElementById('categorySelect').addEventListener('change', (e) => {
    renderChecklists(e.target.value);
  });

  document.getElementById('bugCategorySelect').addEventListener('change', (e) => {
    renderBugs(e.target.value);
  });

  document.getElementById('tipCategorySelect').addEventListener('change', (e) => {
    renderTips(e.target.value);
  });

  // 重置清单勾选状态
  document.getElementById('resetChecklistBtn').addEventListener('click', async () => {
    const currentCategory = document.getElementById('categorySelect').value;

    // 获取当前显示的清单
    const checklistsToReset = currentCategory === 'all'
      ? appData.checklists
      : appData.checklists.filter(c => c.category === currentCategory);

    if (checklistsToReset.length === 0) {
      alert('没有可重置的清单');
      return;
    }

    // 统计已勾选的数量
    const checkedCount = checklistsToReset.reduce((sum, cl) => {
      return sum + cl.items.filter(i => i.done).length;
    }, 0);

    if (checkedCount === 0) {
      alert('当前没有已勾选的测试项');
      return;
    }

    if (!confirm(`确定要重置 ${checklistsToReset.length} 个清单中的 ${checkedCount} 个已勾选项吗？`)) {
      return;
    }

    // 重置所有勾选状态
    appData.checklists.forEach(cl => {
      if (currentCategory === 'all' || cl.category === currentCategory) {
        cl.items.forEach(item => {
          item.done = false;
        });
      }
    });

    await saveData();
    renderChecklists(currentCategory);
  });

  // 导出数据
  document.getElementById('exportBtn').addEventListener('click', () => {
    const dataStr = JSON.stringify(appData, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `测试知识库-${new Date().toLocaleDateString()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  // 导入数据
  const fileInput = document.getElementById('fileInput');
  document.getElementById('importBtn').addEventListener('click', () => {
    fileInput.click();
  });

  fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const imported = JSON.parse(event.target.result);

        // 验证导入的数据结构
        if (!validateImportedData(imported)) {
          alert('导入失败：数据格式不符合要求');
          return;
        }

        // 清理导入的数据（防止XSS和注入攻击）
        const sanitized = sanitizeImportedData(imported);

        if (sanitized.checklists) appData.checklists = sanitized.checklists;
        if (sanitized.bugs) appData.bugs = sanitized.bugs;
        if (sanitized.tips) appData.tips = sanitized.tips;

        await saveData();

        // 重新渲染
        renderChecklists();
        renderBugs();
        renderTips();

        alert('数据导入成功！');
      } catch (err) {
        alert('导入失败：文件格式不正确');
      }
    };
    reader.readAsText(file);
    fileInput.value = '';
  });

  // 事件委托 - 清单操作
  document.getElementById('checklistContent').addEventListener('click', (e) => {
    const toggleHeader = e.target.closest('[data-action="toggle-checklist"]');
    if (toggleHeader) {
      const item = toggleHeader.closest('.checklist-item');
      const id = item.dataset.id;
      const body = document.getElementById(`body-${id}`);
      body.classList.toggle('open');
      return;
    }

    // 批量选择单个测试项
    if (e.target.closest('[data-action="batch-select-item"]')) {
      const checkbox = e.target.closest('[data-action="batch-select-item"]');
      const checklistId = checkbox.dataset.checklistId;
      const itemId = parseInt(checkbox.dataset.itemId);

      if (!window.batchSelection) {
        window.batchSelection = {};
      }
      if (!window.batchSelection[checklistId]) {
        window.batchSelection[checklistId] = new Set();
      }

      if (checkbox.checked) {
        window.batchSelection[checklistId].add(itemId);
      } else {
        window.batchSelection[checklistId].delete(itemId);
        if (window.batchSelection[checklistId].size === 0) {
          delete window.batchSelection[checklistId];
        }
      }

      renderChecklists(document.getElementById('categorySelect').value);
      return;
    }

    // 全选当前清单
    if (e.target.closest('[data-action="select-all-checklist"]')) {
      const btn = e.target.closest('[data-action="select-all-checklist"]');
      const checklistId = btn.dataset.id;
      const checklist = appData.checklists.find(c => c.id === checklistId);

      if (checklist) {
        if (!window.batchSelection) {
          window.batchSelection = {};
        }
        if (!window.batchSelection[checklistId]) {
          window.batchSelection[checklistId] = new Set();
        }
        checklist.items.forEach(item => {
          window.batchSelection[checklistId].add(item.id);
        });
        renderChecklists(document.getElementById('categorySelect').value);
      }
      return;
    }

    // 批量删除测试项
    if (e.target.closest('[data-action="batch-delete-items"]')) {
      const btn = e.target.closest('[data-action="batch-delete-items"]');
      const checklistId = btn.dataset.id;
      const selectedItems = window.batchSelection[checklistId];

      if (selectedItems && selectedItems.size > 0) {
        if (confirm(`确定要删除选中的 ${selectedItems.size} 个测试项吗？`)) {
          const checklist = appData.checklists.find(c => c.id === checklistId);
          if (checklist) {
            checklist.items = checklist.items.filter(item => !selectedItems.has(item.id));
            // 重新分配ID
            checklist.items.forEach((item, index) => {
              item.id = index + 1;
            });
            delete window.batchSelection[checklistId];
            saveData().then(() => renderChecklists(document.getElementById('categorySelect').value));
          }
        }
      }
      return;
    }

    // 快速添加确认按钮
    if (e.target.closest('[data-action="confirm-quick-add"]')) {
      const btn = e.target.closest('[data-action="confirm-quick-add"]');
      const checklistId = btn.dataset.id;
      const input = document.querySelector(`input[data-action="quick-add-item"][data-id="${checklistId}"]`);
      if (input && input.value.trim()) {
        const checklist = appData.checklists.find(c => c.id === checklistId);
        if (checklist) {
          const newId = checklist.items.length > 0 ? Math.max(...checklist.items.map(i => i.id)) + 1 : 1;
          checklist.items.push({
            id: newId,
            text: input.value.trim(),
            done: false
          });
          saveData().then(() => {
            renderChecklists(document.getElementById('categorySelect').value);
            setTimeout(() => {
              const newInput = document.querySelector(`input[data-action="quick-add-item"][data-id="${checklistId}"]`);
              if (newInput) newInput.focus();
            }, 50);
          });
        }
        input.value = '';
      }
      return;
    }

    const deleteBtn = e.target.closest('[data-action="delete-checklist"]');
    if (deleteBtn) {
      const item = deleteBtn.closest('.checklist-item');
      const id = item.dataset.id;
      if (confirm('确定要删除这个清单吗？')) {
        appData.checklists = appData.checklists.filter(c => c.id !== id);
        saveData().then(() => renderChecklists(document.getElementById('categorySelect').value));
      }
      return;
    }
  });

  // 事件委托 - 复选框
  document.getElementById('checklistContent').addEventListener('change', (e) => {
    if (e.target.dataset.action === 'toggle-item') {
      const checklistId = e.target.dataset.checklistId;
      const itemId = parseInt(e.target.dataset.itemId);
      const checklist = appData.checklists.find(c => c.id === checklistId);
      if (checklist) {
        const item = checklist.items.find(i => i.id === itemId);
        if (item) {
          item.done = e.target.checked;
          saveData().then(() => renderChecklists(document.getElementById('categorySelect').value));
        }
      }
    }
  });

  // 回车键快速添加
  document.getElementById('checklistContent').addEventListener('keydown', (e) => {
    if (e.target.dataset.action === 'quick-add-item' && e.key === 'Enter') {
      e.preventDefault();
      const checklistId = e.target.dataset.id;
      const text = e.target.value.trim();
      if (text) {
        const checklist = appData.checklists.find(c => c.id === checklistId);
        if (checklist) {
          const newId = checklist.items.length > 0 ? Math.max(...checklist.items.map(i => i.id)) + 1 : 1;
          checklist.items.push({
            id: newId,
            text: text,
            done: false
          });
          saveData().then(() => {
            renderChecklists(document.getElementById('categorySelect').value);
            setTimeout(() => {
              const input = document.querySelector(`input[data-action="quick-add-item"][data-id="${checklistId}"]`);
              if (input) input.focus();
            }, 50);
          });
        }
      }
    }
  });

  // 底部操作栏 - 保存笔记按钮
  document.querySelector('.footer').addEventListener('click', (e) => {
    const saveBtn = e.target.closest('#saveNoteBtn');
    if (saveBtn) {
      handleSaveToNote();
    }
  });
}

// ========== 保存到笔记功能 ==========

async function handleSaveToNote() {
  // 检查是否已配置笔记平台
  if (!noteAdapter) {
    Toast.warning('请先在弹窗中配置笔记平台');
    return;
  }

  // 获取当前激活的标签页
  const activeTab = document.querySelector('.tab-btn.active');
  if (!activeTab) return;

  const tabName = activeTab.dataset.tab;

  try {
    let result = null;

    switch (tabName) {
      case 'checklist':
        result = await saveChecklistsToNote();
        break;
      case 'bugs':
        result = await saveBugsToNote();
        break;
      case 'tips':
        result = await saveTipsToNote();
        break;
      case 'articles':
        result = await saveArticlesToNote();
        break;
      default:
        Toast.info('当前标签页不支持保存到笔记');
        return;
    }

    if (result && result.success) {
      Toast.success(`已保存到 ${noteAdapter.displayName}`);
      if (result.url) {
        console.log('[笔记] 保存成功，URL:', result.url);
      }
    } else if (result) {
      Toast.error('保存失败：' + (result.error || '未知错误'));
    }
  } catch (error) {
    Toast.error('保存失败：' + error.message);
  }
}

async function saveChecklistsToNote() {
  const currentCategory = document.getElementById('categorySelect')?.value || 'all';
  const checklistsToSave = currentCategory === 'all'
    ? appData.checklists
    : appData.checklists.filter(c => c.category === currentCategory);

  if (checklistsToSave.length === 0) {
    Toast.info('没有可保存的清单');
    return { success: false };
  }

  // 构建笔记数据
  const categoryName = currentCategory === 'all'
    ? '全部分类'
    : (appData.customCategories.checklist[currentCategory] || categoryMap.checklist[currentCategory] || currentCategory);

  let markdown = `# 测试清单汇总\n\n`;
  markdown += `**分类**: ${categoryName}\n`;
  markdown += `**保存时间**: ${new Date().toLocaleString()}\n`;
  markdown += `---\n\n`;

  let totalItems = 0;
  let completedItems = 0;

  checklistsToSave.forEach(cl => {
    markdown += `## ${escapeHtml(cl.title)}\n\n`;
    cl.items.forEach(item => {
      const checkbox = item.done ? '- [x]' : '- [ ]';
      markdown += `${checkbox} ${escapeHtml(item.text)}\n`;
      totalItems++;
      if (item.done) completedItems++;
    });
    markdown += `\n`;
  });

  markdown += `---\n\n**统计**: 共 ${totalItems} 项，已完成 ${completedItems} 项\n`;
  markdown += `\n*由测试知识库插件自动生成*`;

  return await noteAdapter.saveNote({
    title: `测试清单 - ${categoryName} (${new Date().toLocaleDateString()})`,
    content: markdown,
    tags: ['测试清单', '测试知识库']
  });
}

async function saveBugsToNote() {
  if (appData.bugs.length === 0) {
    Toast.info('没有可保存的Bug模式');
    return { success: false };
  }

  let markdown = `# Bug模式知识库\n\n`;
  markdown += `**保存时间**: ${new Date().toLocaleString()}\n`;
  markdown += `---\n\n`;

  appData.bugs.forEach(bug => {
    const categoryName = appData.customCategories.bug[bug.category] || categoryMap.bug[bug.category] || bug.category;
    markdown += `## ${escapeHtml(bug.title)}\n\n`;
    markdown += `**分类**: ${categoryName}\n\n`;
    markdown += `**描述**: ${escapeHtml(bug.description)}\n\n`;
    if (bug.solution) {
      markdown += `**解决方案**: ${escapeHtml(bug.solution)}\n\n`;
    }
    if (bug.examples && bug.examples.length > 0) {
      markdown += `**典型案例**:\n`;
      bug.examples.forEach(ex => {
        markdown += `- ${escapeHtml(ex)}\n`;
      });
      markdown += `\n`;
    }
    markdown += `---\n\n`;
  });

  markdown += `\n*由测试知识库插件自动生成*`;

  return await noteAdapter.saveNote({
    title: `Bug模式知识库 (${new Date().toLocaleDateString()})`,
    content: markdown,
    tags: ['Bug模式', '测试知识库']
  });
}

async function saveTipsToNote() {
  if (appData.tips.length === 0) {
    Toast.info('没有可保存的测试技巧');
    return { success: false };
  }

  let markdown = `# 测试技巧速查\n\n`;
  markdown += `**保存时间**: ${new Date().toLocaleString()}\n`;
  markdown += `---\n\n`;

  appData.tips.forEach(tip => {
    const categoryName = appData.customCategories.tip[tip.category] || categoryMap.tip[tip.category] || tip.category;
    markdown += `## ${escapeHtml(tip.title)}\n\n`;
    markdown += `**分类**: ${categoryName}\n\n`;
    markdown += `${escapeHtml(tip.content)}\n\n`;
    markdown += `---\n\n`;
  });

  markdown += `\n*由测试知识库插件自动生成*`;

  return await noteAdapter.saveNote({
    title: `测试技巧速查 (${new Date().toLocaleDateString()})`,
    content: markdown,
    tags: ['测试技巧', '测试知识库']
  });
}

async function saveArticlesToNote() {
  if (appData.articles.length === 0) {
    Toast.info('没有可保存的文章收藏');
    return { success: false };
  }

  let markdown = `# 文章收藏汇总\n\n`;
  markdown += `**保存时间**: ${new Date().toLocaleString()}\n`;
  markdown += `---\n\n`;

  // 按分类分组
  const grouped = {};
  appData.articles.forEach(article => {
    const cat = article.category || 'other';
    if (!grouped[cat]) grouped[cat] = [];
    grouped[cat].push(article);
  });

  for (const [catId, articles] of Object.entries(grouped)) {
    const catName = appData.customCategories.article[catId] || categoryMap.article[catId] || catId;
    markdown += `## ${catName}\n\n`;
    articles.forEach(article => {
      markdown += `### [${escapeHtml(article.title)}](${escapeHtml(article.url)})\n\n`;
      if (article.notes) {
        markdown += `> ${escapeHtml(article.notes)}\n\n`;
      }
      if (article.createdAt) {
        markdown += `*收藏于: ${new Date(article.createdAt).toLocaleDateString()}*\n\n`;
      }
      markdown += `---\n\n`;
    });
  }

  markdown += `\n*由测试知识库插件自动生成*`;

  return await noteAdapter.saveNote({
    title: `文章收藏汇总 (${new Date().toLocaleDateString()})`,
    content: markdown,
    tags: ['文章收藏', '测试知识库']
  });
}

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', init);

// ========== 文章收藏 ==========

const articleDefaultCategoryMap = {
  'testing': '测试相关',
  'tech': '技术文章',
  'tool': '工具使用',
  'other': '其他'
};

function renderArticles(category = 'all', searchQuery = '') {
  const container = document.getElementById('articlesContent');
  const select = document.getElementById('articleCategorySelect');

  if (!container) return;

  // 合并默认分类和自定义分类
  const allCategories = { ...articleDefaultCategoryMap, ...appData.customCategories.article };

  // 更新分类选择器
  if (select) {
    select.innerHTML = '<option value="all">全部</option>';
    for (const [key, name] of Object.entries(allCategories)) {
      const option = document.createElement('option');
      option.value = key;
      option.textContent = name;
      select.appendChild(option);
    }
    select.value = category;
  }

  // 过滤数据
  let filtered = category === 'all'
    ? appData.articles
    : appData.articles.filter(a => a.category === category);

  // 搜索过滤
  if (searchQuery && searchQuery.trim()) {
    const query = searchQuery.toLowerCase().trim();
    filtered = filtered.filter(a =>
      (a.title && a.title.toLowerCase().includes(query)) ||
      (a.url && a.url.toLowerCase().includes(query)) ||
      (a.notes && a.notes.toLowerCase().includes(query))
    );
  }

  // 更新批量操作栏显示状态
  updateArticleBulkActionsBar();

  // 空状态
  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="articles-empty" style="text-align:center;padding:60px 20px;color:var(--text-secondary);">
        <div class="empty-icon" style="font-size:48px;margin-bottom:12px;">📰</div>
        <div class="empty-text">${searchQuery ? '未找到匹配的文章' : '暂无文章收藏<br>请在弹窗(popup)中添加文章'}</div>
      </div>
    `;
    return;
  }

  // 渲染文章列表
  container.innerHTML = filtered.map(article => {
    const categoryLabel = allCategories[article.category] || '📁 其他';
    const isSelected = selectedArticleIds.has(article.id);
    const date = article.createdAt ? new Date(article.createdAt).toLocaleDateString() : '';
    return `
      <div class="article-card ${isSelected ? 'selected' : ''}" data-id="${article.id}">
        <div class="article-checkbox-wrapper">
          <input type="checkbox" class="article-checkbox" data-id="${article.id}" ${isSelected ? 'checked' : ''}>
        </div>
        <div class="article-main">
          <a href="${escapeHtml(article.url)}" class="article-name" data-id="${article.id}" target="_blank" title="点击在新标签打开">${escapeHtml(article.title)}</a>
          ${article.notes ? `<div class="article-notes">${escapeHtml(article.notes)}</div>` : ''}
        </div>
        <div class="article-meta">
          <span class="article-category">${categoryLabel}</span>
          ${date ? `<span class="article-date">${date}</span>` : ''}
        </div>
        <div class="article-actions">
          <button class="edit-btn" data-id="${article.id}" title="编辑">✏️</button>
          <button class="delete-btn" data-id="${article.id}" title="删除">🗑️</button>
        </div>
      </div>
    `;
  }).join('');
}

function updateArticleBulkActionsBar() {
  const bulkActionsBar = document.getElementById('articlesBulkActions');
  const selectedCount = document.getElementById('articleSelectedCount');
  const selectAllCheckbox = document.getElementById('articleSelectAll');

  if (!bulkActionsBar) return;

  if (selectedArticleIds.size > 0) {
    bulkActionsBar.style.display = 'flex';
    if (selectedCount) selectedCount.textContent = `${selectedArticleIds.size} 项`;
  } else {
    bulkActionsBar.style.display = 'none';
  }

  const visibleCards = document.querySelectorAll('.article-card');
  if (selectAllCheckbox) {
    const allSelected = visibleCards.length > 0 &&
      Array.from(visibleCards).every(card => selectedArticleIds.has(card.dataset.id));
    selectAllCheckbox.checked = allSelected && visibleCards.length > 0;
  }
}

// 初始化文章事件（使用事件委托）
function initArticleEvents() {
  const articlesContent = document.getElementById('articlesContent');
  if (!articlesContent) return;

  // 复选框事件
  articlesContent.addEventListener('change', (e) => {
    if (e.target.classList.contains('article-checkbox')) {
      const id = e.target.dataset.id;
      if (e.target.checked) {
        selectedArticleIds.add(id);
      } else {
        selectedArticleIds.delete(id);
      }
      updateArticleBulkActionsBar();
      const card = e.target.closest('.article-card');
      if (card) {
        card.classList.toggle('selected', e.target.checked);
      }
    }
  });

  // 删除按钮事件
  articlesContent.addEventListener('click', async (e) => {
    const deleteBtn = e.target.closest('.delete-btn');
    if (deleteBtn) {
      e.stopPropagation();
      const id = deleteBtn.dataset.id;
      if (confirm('确定要删除这篇文章收藏吗？')) {
        appData.articles = appData.articles.filter(a => a.id !== id);
        selectedArticleIds.delete(id);
        await saveData();
        const category = document.getElementById('articleCategorySelect')?.value || 'all';
        const searchQuery = document.getElementById('articleSearchInput')?.value || '';
        renderArticles(category, searchQuery);
      }
      return;
    }

    // 编辑按钮事件（侧边栏只支持查看，提示用户去弹窗编辑）
    const editBtn = e.target.closest('.edit-btn');
    if (editBtn) {
      e.stopPropagation();
      alert('编辑文章请在弹窗(popup)中进行。');
      return;
    }

    // 文章卡片点击事件（打开链接）
    const card = e.target.closest('.article-card');
    if (card && !e.target.closest('.article-actions') && !e.target.closest('.article-checkbox-wrapper') && !e.target.classList.contains('article-name')) {
      const id = card.dataset.id;
      const article = appData.articles.find(a => a.id === id);
      if (article && article.url) {
        chrome.tabs.create({ url: article.url });
      }
    }
  });

  // 全选复选框
  const selectAllCheckbox = document.getElementById('articleSelectAll');
  if (selectAllCheckbox) {
    selectAllCheckbox.addEventListener('change', (e) => {
      const checkboxes = articlesContent.querySelectorAll('.article-checkbox');
      const visibleCards = articlesContent.querySelectorAll('.article-card');
      checkboxes.forEach((cb, index) => {
        const card = visibleCards[index];
        if (card) {
          cb.checked = e.target.checked;
          const id = cb.dataset.id;
          if (e.target.checked) {
            selectedArticleIds.add(id);
          } else {
            selectedArticleIds.delete(id);
          }
          card.classList.toggle('selected', e.target.checked);
        }
      });
      updateArticleBulkActionsBar();
    });
  }

  // 分类选择
  const categorySelect = document.getElementById('articleCategorySelect');
  if (categorySelect) {
    categorySelect.addEventListener('change', (e) => {
      const searchQuery = document.getElementById('articleSearchInput')?.value || '';
      renderArticles(e.target.value, searchQuery);
    });
  }

  // 搜索输入
  const searchInput = document.getElementById('articleSearchInput');
  const searchClearBtn = document.getElementById('articleSearchClearBtn');
  const searchWrapper = articlesContent.closest('.tab-content')?.querySelector('.search-input-wrapper');

  // 更新清空按钮显示状态
  function updateSearchClearBtn() {
    if (searchWrapper) {
      if (searchInput && searchInput.value.length > 0) {
        searchWrapper.classList.add('has-value');
      } else {
        searchWrapper.classList.remove('has-value');
      }
    }
  }

  // 初始化时更新清空按钮状态
  updateSearchClearBtn();

  if (searchInput) {
    let searchTimeout;
    searchInput.addEventListener('input', (e) => {
      updateSearchClearBtn();
      clearTimeout(searchTimeout);
      searchTimeout = setTimeout(() => {
        const category = document.getElementById('articleCategorySelect')?.value || 'all';
        renderArticles(category, e.target.value);
      }, 300);
    });
  }

  // 清空按钮点击事件
  if (searchClearBtn) {
    searchClearBtn.addEventListener('click', () => {
      if (searchInput) {
        searchInput.value = '';
        updateSearchClearBtn();
        const category = document.getElementById('articleCategorySelect')?.value || 'all';
        renderArticles(category, '');
        searchInput.focus();
      }
    });
  }

  // 添加文章按钮（侧边栏提示用户去弹窗操作）
  const addArticleBtn = document.getElementById('addArticleBtn');
  if (addArticleBtn) {
    addArticleBtn.addEventListener('click', () => {
      alert('添加文章请在弹窗(popup)中进行。\n\n点击右上角扩展图标打开弹窗。');
    });
  }

  // 添加文章分类按钮（侧边栏提示用户去弹窗操作）
  const addArticleCategoryBtn = document.getElementById('addArticleCategoryBtn');
  if (addArticleCategoryBtn) {
    addArticleCategoryBtn.addEventListener('click', () => {
      alert('添加文章分类请在弹窗(popup)中进行。\n\n点击右上角扩展图标打开弹窗。');
    });
  }

  // 批量删除文章
  const bulkDeleteArticlesBtn = document.getElementById('bulkDeleteArticlesBtn');
  if (bulkDeleteArticlesBtn) {
    bulkDeleteArticlesBtn.addEventListener('click', async () => {
      if (selectedArticleIds.size === 0) return;
      if (confirm(`确定要删除选中的 ${selectedArticleIds.size} 篇文章吗？`)) {
        appData.articles = appData.articles.filter(a => !selectedArticleIds.has(a.id));
        selectedArticleIds.clear();
        await saveData();
        const category = document.getElementById('articleCategorySelect')?.value || 'all';
        const searchQuery = document.getElementById('articleSearchInput')?.value || '';
        renderArticles(category, searchQuery);
      }
    });
  }

  // 批量改分类
  const bulkChangeArticleCategoryBtn = document.getElementById('bulkChangeArticleCategoryBtn');
  if (bulkChangeArticleCategoryBtn) {
    bulkChangeArticleCategoryBtn.addEventListener('click', async () => {
      if (selectedArticleIds.size === 0) return;
      alert('批量修改文章分类请在弹窗(popup)中进行。\n\n点击右上角扩展图标打开弹窗。');
    });
  }

  // 添加当前页面到文章收藏
  const addCurrentPageBtn = document.getElementById('addCurrentPageBtn');
  if (addCurrentPageBtn) {
    addCurrentPageBtn.addEventListener('click', async () => {
      try {
        // 获取当前活动标签页
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tab && tab.url) {
          // 将页面信息保存到临时存储
          chrome.storage.local.set({
            pendingArticle: {
              url: tab.url,
              title: tab.title,
              favicon: tab.favIconUrl,
              timestamp: Date.now()
            }
          });

          // 打开添加文章弹窗
          const url = chrome.runtime.getURL('article_picker.html') +
            `?url=${encodeURIComponent(tab.url)}` +
            `&title=${encodeURIComponent(tab.title)}`;

          chrome.windows.create({
            url: url,
            type: 'popup',
            width: 500,
            height: 380
          });
        }
      } catch (error) {
        console.error('添加当前页面失败:', error);
        alert('无法获取当前页面信息');
      }
    });
  }
}

// ========== 待办事项 ==========

const todoPriorityLabels = {
  'low': '低',
  'normal': '中',
  'high': '高'
};

const todoPriorityIcons = {
  'low': '🟢',
  'normal': '🟡',
  'high': '🔴'
};

// 渲染待办事项
function renderTodos(filter = 'all', searchQuery = '') {
  const container = document.getElementById('todosContent');
  if (!container) return;

  let filtered = appData.todos || [];

  // 按状态筛选
  if (filter === 'active') {
    filtered = filtered.filter(t => !t.completed);
  } else if (filter === 'completed') {
    filtered = filtered.filter(t => t.completed);
  }

  // 按搜索关键词筛选
  if (searchQuery && searchQuery.trim()) {
    const query = searchQuery.toLowerCase().trim();
    filtered = filtered.filter(t =>
      (t.text && t.text.toLowerCase().includes(query))
    );
  }

  // 排序：未完成在前，已完成在后；同状态下按优先级和创建时间排序
  filtered.sort((a, b) => {
    if (a.completed !== b.completed) {
      return a.completed ? 1 : -1;
    }
    // 优先级排序
    const priorityOrder = { 'high': 0, 'normal': 1, 'low': 2 };
    const aPriority = priorityOrder[a.priority] || 1;
    const bPriority = priorityOrder[b.priority] || 1;
    if (aPriority !== bPriority) {
      return aPriority - bPriority;
    }
    // 按创建时间排序
    return (b.createdAt || 0) - (a.createdAt || 0);
  });

  // 空状态
  if (filtered.length === 0) {
    let emptyText = '暂无待办事项<br>点击"添加"创建待办';
    if (filter === 'completed') {
      emptyText = '暂无已完成的待办';
    } else if (filter === 'active') {
      emptyText = '暂无待办事项<br>点击"添加"创建待办';
    }
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">✅</div>
        <div class="empty-state-text">${emptyText}</div>
      </div>
    `;
    return;
  }

  // 渲染待办列表
  container.innerHTML = filtered.map(todo => {
    const priorityIcon = todoPriorityIcons[todo.priority] || '🟡';
    const dueDateText = todo.dueDate ? new Date(todo.dueDate).toLocaleDateString() : '';
    const isOverdue = todo.dueDate && !todo.completed && new Date(todo.dueDate) < new Date();
    return `
      <div class="todo-item ${todo.completed ? 'completed' : ''}" data-id="${todo.id}">
        <div class="todo-checkbox-wrapper">
          <input type="checkbox" class="todo-checkbox" data-id="${todo.id}" ${todo.completed ? 'checked' : ''}>
        </div>
        <div class="todo-main">
          <div class="todo-text">${escapeHtml(todo.text)}</div>
          <div class="todo-meta">
            <span class="todo-priority" title="优先级: ${todoPriorityLabels[todo.priority] || '中'}">${priorityIcon} ${todoPriorityLabels[todo.priority] || '中'}</span>
            ${dueDateText ? `<span class="todo-due-date ${isOverdue ? 'overdue' : ''}">📅 ${dueDateText}</span>` : ''}
          </div>
        </div>
        <div class="todo-actions">
          <button class="view-todo-btn" data-id="${todo.id}" title="查看">👁️</button>
          <button class="edit-todo-btn" data-id="${todo.id}" title="编辑">✏️</button>
          <button class="delete-todo-btn" data-id="${todo.id}" title="删除">🗑️</button>
        </div>
      </div>
    `;
  }).join('');
}

// 初始化待办事项事件
function initTodoEvents() {
  const container = document.getElementById('todosContent');
  if (!container) return;

  // 筛选选择器
  const filterSelect = document.getElementById('todoFilterSelect');
  if (filterSelect) {
    filterSelect.addEventListener('change', (e) => {
      const searchQuery = document.getElementById('todoSearchInput')?.value || '';
      renderTodos(e.target.value, searchQuery);
    });
  }

  // 搜索输入
  const searchInput = document.getElementById('todoSearchInput');
  const searchClearBtn = document.getElementById('todoSearchClearBtn');

  if (searchInput) {
    searchInput.addEventListener('input', debounce(() => {
      const filter = document.getElementById('todoFilterSelect')?.value || 'all';
      renderTodos(filter, searchInput.value);
    }, 300));
  }

  if (searchClearBtn) {
    searchClearBtn.addEventListener('click', () => {
      if (searchInput) {
        searchInput.value = '';
        const filter = document.getElementById('todoFilterSelect')?.value || 'all';
        renderTodos(filter, '');
        searchInput.focus();
      }
    });
  }

  // 添加待办按钮
  const addTodoBtn = document.getElementById('addTodoBtn');
  if (addTodoBtn) {
    addTodoBtn.addEventListener('click', () => {
      openTodoModal();
    });
  }

  // 清空已完成
  const clearCompletedBtn = document.getElementById('clearCompletedTodosBtn');
  if (clearCompletedBtn) {
    clearCompletedBtn.addEventListener('click', async () => {
      const completedCount = (appData.todos || []).filter(t => t.completed).length;
      if (completedCount === 0) {
        alert('没有已完成的待办事项');
        return;
      }
      if (confirm(`确定要清空 ${completedCount} 个已完成的待办事项吗？`)) {
        appData.todos = appData.todos.filter(t => !t.completed);
        await saveData();
        const filter = document.getElementById('todoFilterSelect')?.value || 'all';
        renderTodos(filter);
      }
    });
  }

  // 事件委托
  container.addEventListener('click', async (e) => {
    // 切换完成状态
    const checkbox = e.target.closest('.todo-checkbox');
    if (checkbox) {
      const id = checkbox.dataset.id;
      const todo = appData.todos.find(t => t.id === id);
      if (todo) {
        todo.completed = checkbox.checked;
        if (todo.completed) {
          todo.completedAt = Date.now();
        } else {
          delete todo.completedAt;
        }
        await saveData();
        const filter = document.getElementById('todoFilterSelect')?.value || 'all';
        renderTodos(filter);
      }
      return;
    }

    // 删除按钮
    const deleteBtn = e.target.closest('.delete-todo-btn');
    if (deleteBtn) {
      const id = deleteBtn.dataset.id;
      if (confirm('确定要删除这个待办事项吗？')) {
        appData.todos = appData.todos.filter(t => t.id !== id);
        await saveData();
        const filter = document.getElementById('todoFilterSelect')?.value || 'all';
        renderTodos(filter);
      }
      return;
    }

    // 编辑按钮
    const editBtn = e.target.closest('.edit-todo-btn');
    if (editBtn) {
      const id = editBtn.dataset.id;
      openTodoModal(id);
      return;
    }

    // 查看按钮
    const viewBtn = e.target.closest('.view-todo-btn');
    if (viewBtn) {
      const id = viewBtn.dataset.id;
      showTodoDetail(id);
      return;
    }
  });
}

// 打开待办事项弹窗
function openTodoModal(todoId = null) {
  const modal = document.getElementById('addTodoModal');
  const titleInput = document.getElementById('todoText');
  const prioritySelect = document.getElementById('todoPriority');
  const dueDateInput = document.getElementById('todoDueDate');
  const editIdInput = document.getElementById('todoEditId');
  const modalTitle = document.getElementById('todoModalTitle');

  // 清空或填充表单
  if (todoId) {
    const todo = appData.todos.find(t => t.id === todoId);
    if (todo) {
      modalTitle.textContent = '编辑待办事项';
      titleInput.value = todo.text || '';
      prioritySelect.value = todo.priority || 'normal';
      dueDateInput.value = todo.dueDate || '';
      editIdInput.value = todoId;
    }
  } else {
    modalTitle.textContent = '添加待办事项';
    titleInput.value = '';
    prioritySelect.value = 'normal';
    dueDateInput.value = '';
    editIdInput.value = '';
  }

  modal.classList.add('show');
}

// 初始化待办弹窗
function initTodoModal() {
  const modal = document.getElementById('addTodoModal');
  const cancelBtn = document.getElementById('cancelTodoBtn');
  const confirmBtn = document.getElementById('confirmTodoBtn');
  const closeBtn = modal.querySelector('.modal-close-btn');

  const closeModal = () => {
    modal.classList.remove('show');
  };

  cancelBtn.addEventListener('click', closeModal);
  closeBtn.addEventListener('click', closeModal);

  confirmBtn.addEventListener('click', async () => {
    const text = document.getElementById('todoText').value.trim();
    const priority = document.getElementById('todoPriority').value;
    const dueDate = document.getElementById('todoDueDate').value;
    const editId = document.getElementById('todoEditId').value;

    if (!text) {
      alert('请输入待办事项内容');
      return;
    }

    if (editId) {
      // 编辑现有待办
      const todo = appData.todos.find(t => t.id === editId);
      if (todo) {
        todo.text = text;
        todo.priority = priority;
        todo.dueDate = dueDate || null;
        todo.updatedAt = Date.now();
      }
    } else {
      // 添加新待办
      const newTodo = {
        id: 'todo-' + Date.now(),
        text: text,
        priority: priority,
        dueDate: dueDate || null,
        completed: false,
        createdAt: Date.now()
      };
      appData.todos.push(newTodo);
    }

    await saveData();
    closeModal();
    const filter = document.getElementById('todoFilterSelect')?.value || 'all';
    renderTodos(filter);
  });

  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });
}

// 在页面加载后初始化待办弹窗
if (document.getElementById('addTodoModal')) {
  initTodoModal();
}

// 显示待办事项详情
function showTodoDetail(todoId) {
  const todo = appData.todos.find(t => t.id === todoId);
  if (!todo) return;

  const priorityIcon = todoPriorityIcons[todo.priority] || '🟡';
  const priorityLabel = todoPriorityLabels[todo.priority] || '中';
  const dueDateText = todo.dueDate ? new Date(todo.dueDate).toLocaleString() : '未设置';
  const createdAtText = new Date(todo.createdAt).toLocaleString();
  const completedAtText = todo.completedAt ? new Date(todo.completedAt).toLocaleString() : '未完成';
  const isOverdue = todo.dueDate && !todo.completed && new Date(todo.dueDate) < new Date();

  let statusHtml = '';
  if (todo.completed) {
    statusHtml = `<span style="color: var(--success); font-weight: 500;">✅ 已完成</span>`;
  } else if (isOverdue) {
    statusHtml = `<span style="color: var(--danger); font-weight: 500;">⚠️ 已逾期</span>`;
  } else {
    statusHtml = `<span style="color: var(--warning); font-weight: 500;">⏳ 进行中</span>`;
  }

  // 使用简单的 alert 显示详情（侧边栏没有自定义弹窗）
  alert(`
📋 待办事项详情

内容：${todo.text}

状态：${todo.completed ? '✅ 已完成' : isOverdue ? '⚠️ 已逾期' : '⏳ 进行中'}
优先级：${priorityIcon} ${priorityLabel}
截止日期：${dueDateText}
创建时间：${createdAtText}
完成时间：${completedAtText}
  `.trim());
}
