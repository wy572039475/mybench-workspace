// categoryMap 已移至 utils.js

// ========== 全局变量 ==========

let appData = {
  checklists: [],
  bugs: [],
  tips: [],
  environments: [],
  quicklinks: [],
  articles: [],
  todos: [],
  customCategories: {
    checklist: {},
    bug: {},
    tip: {},
    article: {}
  }
};

let currentTheme = 'dark';
let pickerActive = false;
let isCompactMode = false;
let isAllExpanded = false;
// 存储每个清单的独立展开状态 { checklistId: boolean }
const checklistExpandState = {};
// 存储每个技巧的独立展开状态 { tipId: boolean }
const tipExpandState = {};
// 技巧搜索关键词
let tipSearchQuery = '';
// 拖拽相关状态
let draggedItem = null;
let draggedFromChecklist = null;

// 文章相关状态
let selectedArticleIds = new Set();

// 快捷方式相关状态
let selectedQuicklinkIds = new Set();

// 工具函数已移至 utils.js

// ========== 数据操作 ==========

async function loadData() {
  const result = await chrome.storage.local.get(['checklists', 'bugs', 'tips', 'environments', 'theme', 'customCategories', 'quicklinks', 'articles', 'compactMode', 'todos']);
  appData.checklists = result.checklists && result.checklists.length > 0
    ? result.checklists
    : defaultData.checklists;
  appData.bugs = result.bugs && result.bugs.length > 0
    ? result.bugs
    : defaultData.bugs;
  appData.tips = result.tips && result.tips.length > 0
    ? result.tips
    : defaultData.tips;
  appData.environments = result.environments && result.environments.length > 0
    ? result.environments
    : defaultData.environments;
  appData.quicklinks = result.quicklinks && result.quicklinks.length > 0
    ? result.quicklinks
    : defaultData.quicklinks;
  appData.articles = result.articles || [];
  appData.todos = result.todos || [];
  appData.customCategories = result.customCategories || {
    checklist: {},
    bug: {},
    tip: {},
    article: {}
  };
  currentTheme = result.theme || 'dark';
  isCompactMode = result.compactMode || false;
  applyTheme(currentTheme);
  applyCompactMode(isCompactMode);
}

// 自动同步相关变量 - 改为定时同步（每天一次）
let dataModifiedSinceLastSync = false;

async function saveData() {
  await chrome.storage.local.set({
    checklists: appData.checklists,
    bugs: appData.bugs,
    tips: appData.tips,
    environments: appData.environments,
    theme: currentTheme,
    customCategories: appData.customCategories,
    quicklinks: appData.quicklinks,
    articles: appData.articles,
    todos: appData.todos,
    dataModifiedTime: new Date().toISOString() // 记录数据修改时间
  });

  // 标记数据已修改
  dataModifiedSinceLastSync = true;
}

// ========== 快速添加测试项 ==========

async function quickAddChecklistItem(checklistId, text) {
  const checklist = appData.checklists.find(c => c.id === checklistId);
  if (!checklist) return;

  const newId = checklist.items.length > 0 ? Math.max(...checklist.items.map(i => i.id)) + 1 : 1;
  checklist.items.push({
    id: newId,
    text: text,
    done: false
  });

  await saveData();
  renderChecklists(document.getElementById('categorySelectWrapper')?.getValue?.() || 'all');
  Toast.success('已添加测试项');
}

// ========== 主题切换 ==========

function applyTheme(theme) {
  document.body.setAttribute('data-theme', theme);
  const btn = document.getElementById('themeToggleBtn');
  if (btn) {
    btn.textContent = theme === 'dark' ? '☀️' : '🌙';
  }
}

function applyCompactMode(compact) {
  const checklistContainer = document.getElementById('checklistContent');
  const bugsContainer = document.getElementById('bugsContent');
  const tipsContainer = document.getElementById('tipsContent');
  const btn = document.getElementById('toggleCompactBtn');

  // 应用到清单容器
  if (checklistContainer) {
    if (compact) {
      checklistContainer.classList.add('compact-mode');
    } else {
      checklistContainer.classList.remove('compact-mode');
    }
  }

  // 应用到Bug容器
  if (bugsContainer) {
    if (compact) {
      bugsContainer.classList.add('compact-mode');
    } else {
      bugsContainer.classList.remove('compact-mode');
    }
  }

  // 应用到技巧容器
  if (tipsContainer) {
    if (compact) {
      tipsContainer.classList.add('compact-mode');
    } else {
      tipsContainer.classList.remove('compact-mode');
    }
  }

  // 更新按钮状态
  if (btn) {
    btn.textContent = compact ? '📊' : '📉';
    btn.title = compact ? '切换到标准模式' : '切换到紧凑模式';
    // 添加激活状态样式
    if (compact) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  }
}

// toggleTheme 已移至 ui-manager.js

// ========== 初始化 ==========

async function init() {
  await loadData();

  // 调试：输出分类信息
  console.log('=== 测试知识库调试信息 ===');
  console.log('categoryMap.checklist:', categoryMap.checklist);
  console.log('categoryMap.bug:', categoryMap.bug);
  console.log('categoryMap.tip:', categoryMap.tip);
  console.log('customCategories:', appData.customCategories);

  initTabs();
  initSyncSubTabs();
  initSearch();
  initSearchableSelect('checklist'); // 初始化清单可搜索选择器
  initSearchableSelect('bug');       // 初始化Bug可搜索选择器
  initSearchableSelect('tip');       // 初始化技巧可搜索选择器
  initButtons();
  initModals();
  initTools();
  initSync();
  initNoteSync();
  initAI();
  initModalCloseButtons();
  initEscKeyHandler();
  Toast.init();
  Confirm.init();
  renderAll();

  // 初始化待办功能
  if (document.getElementById('addTodoModal')) {
    initTodoModal();
  }
  initTodoEvents();
}

// renderAll 已移至 ui-manager.js
// initTabs 已移至 ui-manager.js
// initSyncSubTabs 已移至 ui-manager.js
// initSearch 已移至 ui-manager.js
// renderSearchResults 已移至 ui-manager.js
// escapeHtml 和 highlightText 已移至 utils.js

// ========== 测试清单 ==========

// 存储批量选中的项 { checklistId: Set(itemIds) }
const batchSelection = {};

function renderChecklists(category = 'all') {
  const container = document.getElementById('checklistContent');
  const selectWrapper = document.getElementById('categorySelectWrapper');

  updateCategorySelect('checklist', selectWrapper);
  if (selectWrapper && selectWrapper.setValue) {
    selectWrapper.setValue(category);
  }

  // 筛选逻辑
  let filtered;
  if (category === 'all') {
    filtered = appData.checklists;
  } else if (category === 'my') {
    // 只显示用户自定义的清单（ID不在默认数据中的）
    const defaultIds = new Set(defaultData.checklists.map(d => d.id));
    filtered = appData.checklists.filter(c => !defaultIds.has(c.id));
  } else {
    filtered = appData.checklists.filter(c => c.category === category);
  }

  if (filtered.length === 0) {
    // 根据分类显示不同的空状态提示
    let emptyText = '暂无测试清单<br>点击"新建"开始创建';
    let emptyIcon = '📋';

    if (category === 'my') {
      emptyText = '暂无自定义清单<br>点击"新建"创建你自己的测试清单';
      emptyIcon = '⭐';
    } else if (category !== 'all') {
      const categories = { ...categoryMap.checklist, ...appData.customCategories.checklist };
      const categoryName = categories[category] || '该分类';
      emptyText = `暂无${categoryName}清单<br>点击"新建"开始创建`;
    }

    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">${emptyIcon}</div>
        <div class="empty-state-text">${emptyText}</div>
      </div>
    `;
    return;
  }

  container.innerHTML = filtered.map(cl => {
    const doneCount = cl.items.filter(i => i.done).length;
    const progress = `${doneCount}/${cl.items.length}`;
    // 优先使用自定义分类名称，再使用默认分类名称
    const categoryName = appData.customCategories.checklist[cl.category] ||
                        categoryMap.checklist[cl.category] ||
                        (cl.category === 'custom' ? '自定义' : cl.category);
    const selectedItems = batchSelection[cl.id] || new Set();
    const selectedCount = selectedItems.size;
    const hasSelection = selectedCount > 0;
    // 使用独立的展开状态，如果未设置则使用全局状态
    const isOpen = (checklistExpandState[cl.id] !== undefined
      ? checklistExpandState[cl.id]
      : isAllExpanded) ? 'open' : '';

    return `
      <div class="checklist-item" data-id="${cl.id}">
        <div class="checklist-header" data-action="toggle">
          <span class="checklist-title" data-checklist-id="${cl.id}" data-action="edit-title" title="双击编辑标题">
            ${escapeHtml(cl.title)}
            <span class="checklist-category">${categoryName}</span>
          </span>
          <span class="checklist-progress">${progress}</span>
        </div>
        <div class="checklist-body ${isOpen} ${hasSelection ? 'has-batch-selection' : ''}" id="body-${cl.id}">
          ${hasSelection ? `
            <div class="checklist-batch-bar">
              <div class="checklist-batch-info">已选中 <span>${selectedCount}</span> 项</div>
              <div class="checklist-batch-actions">
                <button class="checklist-batch-select" data-action="select-all-checklist" data-id="${cl.id}">全选</button>
                <button class="checklist-batch-delete" data-action="batch-delete-items" data-id="${cl.id}">删除</button>
              </div>
            </div>
          ` : ''}
          ${cl.items.map((item, index) => {
            const isSelected = selectedItems.has(item.id);
            return `
              <div class="checklist-item-row ${item.done ? 'checked' : ''} ${isSelected ? 'batch-selected' : ''}"
                   data-item-id="${item.id}"
                   data-checklist-id="${cl.id}"
                   data-index="${index}"
                   draggable="true">
                <span class="drag-handle" title="拖拽排序">⋮⋮</span>
                <input type="checkbox" class="batch-checkbox" data-checklist-id="${cl.id}" data-item-id="${item.id}" data-action="batch-select-item" ${isSelected ? 'checked' : ''}>
                <input type="checkbox" ${item.done ? 'checked' : ''}
                  data-checklist-id="${cl.id}" data-item-id="${item.id}" data-action="toggle-item">
                <span class="checklist-item-text" data-action="edit-item" data-checklist-id="${cl.id}" data-item-id="${item.id}" title="点击编辑">${escapeHtml(item.text)}</span>
                <button class="item-delete-btn" data-action="delete-item" data-checklist-id="${cl.id}" data-item-id="${item.id}" title="删除此项">×</button>
              </div>
            `;
          }).join('')}
          <div class="checklist-quick-add">
            <input type="text" placeholder="快速添加测试项..." data-action="quick-add-item" data-id="${cl.id}">
            <button data-action="confirm-quick-add" data-id="${cl.id}">添加</button>
          </div>
          <div class="checklist-actions">
            <button class="btn-action btn-note" data-id="${cl.id}" data-action="save-checklist-note" title="保存到笔记">
              <span class="btn-icon">📝</span>
              <span class="btn-text">保存笔记</span>
            </button>
            <button class="btn-action btn-edit" data-id="${cl.id}" data-action="edit-checklist">
              <span class="btn-icon">✏️</span>
              <span class="btn-text">编辑</span>
            </button>
            <button class="btn-action btn-delete" data-id="${cl.id}" data-action="delete-checklist">
              <span class="btn-icon">🗑️</span>
              <span class="btn-text">删除</span>
            </button>
          </div>
        </div>
      </div>
    `;
  }).join('');

  // 应用紧凑模式
  applyCompactMode(isCompactMode);

  // 更新批量操作按钮显示
  updateSaveSelectedBtn();

  // 重置全选按钮状态
  const selectAllBtn = document.getElementById('checklistSelectAllBtn');
  if (selectAllBtn) {
    selectAllBtn.textContent = '☑ 全选';
  }
}

// ========== Bug模式 ==========

function renderBugs(category = 'all') {
  const container = document.getElementById('bugsContent');
  const wrapper = document.getElementById('bugCategorySelectWrapper');

  updateCategorySelect('bug', wrapper);

  // 更新输入框显示值
  if (wrapper) {
    const input = wrapper.querySelector('input');
    const dropdown = wrapper.querySelector('.select-dropdown');
    if (input && dropdown) {
      const option = dropdown.querySelector(`[data-value="${category}"]`);
      if (option) {
        input.value = option.textContent;
        input.dataset.value = category;
      }
    }
  }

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

  // 添加全选按钮到页面顶部
  const headerActions = document.querySelector('#bugsTab .tab-header');
  if (headerActions && !headerActions.querySelector('.select-all-btn')) {
    const selectAllBtn = document.createElement('button');
    selectAllBtn.className = 'btn-secondary select-all-btn';
    selectAllBtn.style.cssText = 'padding: 4px 8px; font-size: 11px; margin-right: auto;';
    selectAllBtn.textContent = '☑ 全选';
    headerActions.insertBefore(selectAllBtn, headerActions.firstChild);

    selectAllBtn.addEventListener('click', () => {
      const checkboxes = container.querySelectorAll('.bug-checkbox');
      const allChecked = Array.from(checkboxes).every(cb => cb.checked);
      checkboxes.forEach(cb => cb.checked = !allChecked);
      selectAllBtn.textContent = allChecked ? '☑ 全选' : '☐ 取消全选';
      updateSaveSelectedBtn();
    });
  }

  container.innerHTML = filtered.map(bug => {
    // 优先使用自定义分类名称
    const categoryName = appData.customCategories.bug[bug.category] ||
                        categoryMap.bug[bug.category] ||
                        '其他';

    return `
      <div class="bug-card" data-id="${bug.id}">
        <div class="bug-card-header">
          <label class="bug-checkbox-wrapper">
            <input type="checkbox" class="bug-checkbox" data-id="${bug.id}">
          </label>
          <span class="bug-title">${escapeHtml(bug.title)}</span>
          <span class="bug-category">${categoryName}</span>
          <div class="bug-card-actions">
            <button class="btn-secondary btn-sm" data-id="${bug.id}" data-action="edit-bug">编辑</button>
            <button class="btn-danger btn-sm" data-id="${bug.id}" data-action="delete-bug">删除</button>
          </div>
        </div>
        <div class="bug-description">${escapeHtml(bug.description)}</div>
        ${bug.solution ? `
          <div class="bug-solution">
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

  // 绑定复选框变化事件
  container.querySelectorAll('.bug-checkbox').forEach(cb => {
    cb.addEventListener('change', updateSaveSelectedBtn);
  });

  updateSaveSelectedBtn();
}

// ========== 测试技巧 ==========

function renderTips(category = 'all') {
  const container = document.getElementById('tipsContent');
  const wrapper = document.getElementById('tipCategorySelectWrapper');

  updateCategorySelect('tip', wrapper);

  // 更新输入框显示值
  if (wrapper) {
    const input = wrapper.querySelector('input');
    const dropdown = wrapper.querySelector('.select-dropdown');
    if (input && dropdown) {
      const option = dropdown.querySelector(`[data-value="${category}"]`);
      if (option) {
        input.value = option.textContent;
        input.dataset.value = category;
      }
    }
  }

  let filtered = category === 'all'
    ? appData.tips
    : appData.tips.filter(t => t.category === category);

  // 搜索过滤
  if (tipSearchQuery) {
    const query = tipSearchQuery.toLowerCase();
    filtered = filtered.filter(tip =>
      tip.title.toLowerCase().includes(query) ||
      tip.content.toLowerCase().includes(query)
    );
  }

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">💡</div>
        <div class="empty-state-text">暂无测试技巧</div>
      </div>
    `;
    return;
  }

  // 添加全选和批量删除按钮到页面顶部（只在首次时绑定事件）
  const headerRight = document.querySelector('#tipsTab .header-right');
  const batchActions = document.getElementById('tipBatchActions');
  const deleteBtn = document.getElementById('tipBatchDeleteBtn');

  if (batchActions && !batchActions.hasAttribute('data-initialized')) {
    batchActions.setAttribute('data-initialized', 'true');

    // 批量删除按钮事件
    if (deleteBtn) {
      deleteBtn.addEventListener('click', async () => {
        const checkedIds = Array.from(container.querySelectorAll('.tip-checkbox:checked'))
          .map(cb => cb.dataset.id);
        if (checkedIds.length === 0) return;

        const confirmed = await Confirm.danger(`确定要删除选中的 ${checkedIds.length} 个技巧吗？`);
        if (confirmed) {
          appData.tips = appData.tips.filter(t => !checkedIds.includes(t.id));
          await saveData();
          renderTips(document.getElementById('tipCategorySelectWrapper')?.getValue?.() || 'all');
          Toast.success(`已删除 ${checkedIds.length} 个技巧`);
        }
      });
    }
  }

  container.innerHTML = filtered.map(tip => {
    // 优先使用自定义分类名称
    const categoryName = appData.customCategories.tip[tip.category] ||
                        categoryMap.tip[tip.category] ||
                        '其他';
    // 使用独立的展开状态，如果未设置则使用全局状态
    const isExpanded = (tipExpandState[tip.id] !== undefined
      ? tipExpandState[tip.id]
      : isAllExpanded);
    const collapsedClass = isExpanded ? '' : 'collapsed';
    // 搜索时高亮关键词（标题）
    const displayTitle = tipSearchQuery ? highlightText(tip.title, tipSearchQuery) : escapeHtml(tip.title);
    // 内容直接使用HTML（富文本格式），自动转换纯文本，搜索时不高亮
    const displayContent = textToHtml(tip.content) || '';

    return `
      <div class="tip-card ${collapsedClass}" data-id="${tip.id}">
        <div class="tip-card-header">
          <label class="tip-checkbox-wrapper">
            <input type="checkbox" class="tip-checkbox" data-id="${tip.id}">
          </label>
          <span class="tip-title" data-action="toggle-tip" data-id="${tip.id}">${displayTitle}</span>
          <span class="tip-category">${categoryName}</span>
          <div class="tip-card-actions">
            <button class="btn-secondary btn-sm" data-id="${tip.id}" data-action="edit-tip">编辑</button>
            <button class="btn-danger btn-sm" data-id="${tip.id}" data-action="delete-tip">删除</button>
          </div>
        </div>
        <div class="tip-content">${displayContent}</div>
      </div>
    `;
  }).join('');

  // 绑定复选框变化事件
  container.querySelectorAll('.tip-checkbox').forEach(cb => {
    cb.addEventListener('change', () => {
      updateTipBatchDeleteBtn();
      updateSaveSelectedBtn();
    });
  });

  updateTipBatchDeleteBtn();
  updateSaveSelectedBtn();
}

// 更新技巧批量删除按钮状态
function updateTipBatchDeleteBtn() {
  const batchActions = document.getElementById('tipBatchActions');
  const deleteBtn = document.getElementById('tipBatchDeleteBtn');
  if (!batchActions || !deleteBtn) return;

  const checkedCount = document.querySelectorAll('#tipsContent .tip-checkbox:checked').length;
  if (checkedCount > 0) {
    batchActions.style.display = 'flex';
    deleteBtn.textContent = `🗑 删除(${checkedCount})`;
  } else {
    batchActions.style.display = 'none';
  }
}

// ========== 环境管理 ==========

// 环境分类映射
const envCategoryMap = {
  dev: '🔧 开发',
  test: '🧪 测试',
  uat: '🚀 预发布',
  prod: '🏭 生产',
  other: '📁 其他'
};

// 当前选中的环境ID集合
let selectedEnvIds = new Set();

function renderEnvironments(category = 'all', searchQuery = '') {
  const container = document.getElementById('envContent');
  const select = document.getElementById('envCategorySelect');

  // 更新分类选择器
  updateEnvCategorySelect(select);
  if (select) select.value = category;

  // 过滤数据
  let filtered = category === 'all'
    ? appData.environments
    : appData.environments.filter(e => e.category === category);

  // 搜索过滤
  if (searchQuery && searchQuery.trim()) {
    const query = searchQuery.toLowerCase().trim();
    filtered = filtered.filter(e =>
      (e.name && e.name.toLowerCase().includes(query)) ||
      (e.url && e.url.toLowerCase().includes(query))
    );
  }

  // 更新批量操作栏显示状态
  updateEnvBulkActionsBar();

  // 空状态
  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">🌐</div>
        <div class="empty-state-text">${searchQuery ? '未找到匹配的环境' : '暂无环境配置<br>点击\\\"添加环境\\\"开始'}</div>
      </div>
    `;
    return;
  }

  // 渲染卡片
  container.innerHTML = filtered.map(env => {
    const categoryLabel = envCategoryMap[env.category] || '📁 其他';
    const isSelected = selectedEnvIds.has(env.id);
    return `
      <div class="env-card ${isSelected ? 'selected' : ''} draggable" draggable="true" data-id="${env.id}">
        <div class="env-checkbox-wrapper">
          <input type="checkbox" class="env-checkbox" data-id="${env.id}" ${isSelected ? 'checked' : ''}>
        </div>
        <div class="env-icon">${env.icon || '🌐'}</div>
        <div class="env-main">
          <div class="env-header">
            <span class="env-name">${escapeHtml(env.name)}</span>
            <div class="env-actions">
              <button class="copy-url-btn" data-id="${env.id}" data-url="${escapeHtml(env.url)}" title="复制URL">📋</button>
              <button class="copy-account-btn" data-id="${env.id}" data-account="${escapeHtml(env.account || '')}" title="复制账号">👤</button>
              <button data-id="${env.id}" data-action="open-env" title="打开">🔗</button>
              <button data-id="${env.id}" data-action="edit-env" title="编辑">✏️</button>
              <button data-id="${env.id}" data-action="delete-env" title="删除">🗑️</button>
            </div>
          </div>
          <div class="env-info">
            <div>🔗 ${escapeHtml(env.url)}</div>
            ${env.account ? `<div>👤 ${escapeHtml(env.account)}</div>` : ''}
            ${env.notes ? `<div>📝 ${escapeHtml(env.notes).replace(/\\n/g, '<br>')}</div>` : ''}
          </div>
          <div class="env-category">${categoryLabel}</div>
        </div>
      </div>
    `;
  }).join('');

  // 绑定复选框事件
  const allCheckboxes = container.querySelectorAll('.env-checkbox');
  allCheckboxes.forEach(cb => {
    const id = cb.dataset.id;
    cb.addEventListener('click', (e) => {
      e.stopPropagation();
      if (cb.checked) {
        selectedEnvIds.add(id);
      } else {
        selectedEnvIds.delete(id);
      }
      updateEnvBulkActionsBar();
      const card = cb.closest('.env-card');
      if (card) {
        card.classList.toggle('selected', cb.checked);
      }
    });
  });

  // 绑定复制按钮事件
  const copyUrlBtns = container.querySelectorAll('.copy-url-btn');
  copyUrlBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const url = btn.dataset.url;
      if (url) {
        navigator.clipboard.writeText(url);
        Toast.success('已复制URL');
      }
    });
  });

  const copyAccountBtns = container.querySelectorAll('.copy-account-btn');
  copyAccountBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const account = btn.dataset.account;
      if (account) {
        navigator.clipboard.writeText(account);
        Toast.success('已复制账号');
      } else {
        Toast.info('该环境没有设置账号');
      }
    });
  });
}

// 更新环境分类选择器
function updateEnvCategorySelect(select) {
  if (!select) return;
  const currentValue = select.value;
  select.innerHTML = '<option value="all">全部</option>';

  for (const [key, name] of Object.entries(envCategoryMap)) {
    const option = document.createElement('option');
    option.value = key;
    option.textContent = name;
    select.appendChild(option);
  }

  // 添加自定义分类
  for (const [key, name] of Object.entries(appData.customCategories.env || {})) {
    const option = document.createElement('option');
    option.value = key;
    option.textContent = name;
    select.appendChild(option);
  }

  select.value = currentValue || 'all';
}

// 更新环境批量操作栏显示状态
function updateEnvBulkActionsBar() {
  const bulkActionsBar = document.getElementById('envBulkActions');
  const selectedCount = document.getElementById('envSelectedCount');
  const selectAllCheckbox = document.getElementById('envSelectAll');

  if (selectedEnvIds.size > 0) {
    bulkActionsBar.style.display = 'flex';
    selectedCount.textContent = `${selectedEnvIds.size} 项`;
  } else {
    bulkActionsBar.style.display = 'none';
  }

  // 更新全选复选框状态
  const visibleCards = document.querySelectorAll('.env-card');
  const allSelected = visibleCards.length > 0 &&
    Array.from(visibleCards).every(card => selectedEnvIds.has(card.dataset.id));
  if (selectAllCheckbox) {
    selectAllCheckbox.checked = allSelected && visibleCards.length > 0;
  }
}

// ========== 分类选择器 ==========

function updateCategorySelect(type, wrapperOrSelect) {
  // 动态合并默认分类和自定义分类
  const categories = { ...categoryMap[type], ...appData.customCategories[type] };

  // 根据类型确定图标
  const typeIcons = {
    checklist: '📋',
    bug: '🐛',
    tip: '💡',
    article: '📰'
  };
  const icon = typeIcons[type] || '📋';

  // 调试信息
  console.log(`[updateCategorySelect] type=${type}, categoryMap keys:`, Object.keys(categoryMap[type]));
  console.log(`[updateCategorySelect] type=${type}, customCategories:`, appData.customCategories[type]);
  console.log(`[updateCategorySelect] type=${type}, merged categories:`, Object.keys(categories));

  // 判断是原生select还是自定义选择器
  const isCustom = wrapperOrSelect.classList && wrapperOrSelect.classList.contains('searchable-select');
  if (isCustom) {
    // 自定义可搜索选择器
    const wrapper = wrapperOrSelect;
    const input = wrapper.querySelector('input');
    const dropdown = wrapper.querySelector('.select-dropdown');
    const currentValue = input.dataset.value || 'all';

    // 清空下拉列表
    dropdown.innerHTML = '';

    // 添加"全部"选项（始终在第一位）
    const allOption = document.createElement('div');
    allOption.className = 'select-option';
    allOption.dataset.value = 'all';
    allOption.textContent = `${icon} 全部分类`;
    if (currentValue === 'all') {
      allOption.classList.add('selected');
    }
    dropdown.appendChild(allOption);

    // 添加"我的自定义"选项（仅在清单分类中显示）
    if (type === 'checklist') {
      const myOption = document.createElement('div');
      myOption.className = 'select-option';
      myOption.dataset.value = 'my';
      myOption.textContent = '我的自定义';
      if (currentValue === 'my') {
        myOption.classList.add('selected');
      }
      dropdown.appendChild(myOption);
    }

    // 获取默认分类的key列表
    const defaultCategoryKeys = new Set(Object.keys(categoryMap[type]));

    // 添加其他分类选项
    Object.entries(categories).forEach(([key, name]) => {
      const option = document.createElement('div');
      option.className = 'select-option';
      option.dataset.value = key;

      // 判断是否为自定义分类：不在默认分类列表中
      const isCustomCategory = !defaultCategoryKeys.has(key);
      const content = document.createElement('div');
      content.className = 'select-option-content';
      content.style.cssText = 'display:flex;align-items:center;justify-content:space-between;width:100%;';

      const textSpan = document.createElement('span');
      textSpan.className = 'select-option-text';
      textSpan.textContent = name;
      content.appendChild(textSpan);

      // 自定义分类添加删除按钮
      if (isCustomCategory) {
        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'category-delete-btn';
        deleteBtn.dataset.categoryId = key;
        deleteBtn.dataset.categoryType = type;
        deleteBtn.innerHTML = '×';
        deleteBtn.title = '删除此分类';
        deleteBtn.style.cssText = 'width:24px;height:24px;border:none;background:var(--danger);color:white;border-radius:50%;cursor:pointer;font-size:16px;line-height:1;display:flex;align-items:center;justify-content:center;margin-left:8px;transition:all 0.2s;';
        deleteBtn.addEventListener('mouseenter', () => {
          deleteBtn.style.transform = 'scale(1.1)';
          deleteBtn.style.background = '#DC2626';
        });
        deleteBtn.addEventListener('mouseleave', () => {
          deleteBtn.style.transform = 'scale(1)';
          deleteBtn.style.background = 'var(--danger)';
        });
        content.appendChild(deleteBtn);
      }

      option.appendChild(content);

      if (key === currentValue) {
        option.classList.add('selected');
      }
      dropdown.appendChild(option);
    });

    // 恢复选中的值（移除图标前缀）
    const selectedName = categories[currentValue] || '全部分类';
    input.value = selectedName.replace(/^[^\s]+\s/, '');
    input.dataset.value = currentValue;
  } else {
    // 原生select
    const select = wrapperOrSelect;
    const currentValue = select.value;

    select.innerHTML = '<option value="all">全部分类</option>';

    for (const [key, name] of Object.entries(categories)) {
      const option = document.createElement('option');
      option.value = key;
      option.textContent = name;
      select.appendChild(option);
    }

    if ([...select.options].some(o => o.value === currentValue)) {
      select.value = currentValue;
    }
  }
}

// 删除自定义分类
async function deleteCustomCategory(type, categoryId) {
  // 根据类型确定图标
  const typeIcons = {
    checklist: '📋',
    bug: '🐛',
    tip: '💡',
    article: '📰'
  };
  const icon = typeIcons[type] || '📋';

  // 检查是否有数据使用了该分类
  let itemsCount = 0;
  let items = [];

  if (type === 'checklist') {
    items = appData.checklists.filter(c => c.category === categoryId);
    itemsCount = items.length;
  } else if (type === 'bug') {
    items = appData.bugs.filter(b => b.category === categoryId);
    itemsCount = items.length;
  } else if (type === 'tip') {
    items = appData.tips.filter(t => t.category === categoryId);
    itemsCount = items.length;
  } else if (type === 'article') {
    items = appData.articles.filter(a => a.category === categoryId);
    itemsCount = items.length;
  }

  const categoryName = appData.customCategories[type][categoryId] || categoryId;

  // 如果有数据使用该分类，需要先处理
  if (itemsCount > 0) {
    const typeText = type === 'checklist' ? '清单' : type === 'bug' ? 'Bug模式' : type === 'tip' ? '测试技巧' : '文章';
    const message = `分类"${categoryName}"下还有 ${itemsCount} 个${typeText}。\n\n删除分类前，请先将这些${typeText}移动到其他分类。`;

    const confirmed = await Confirm.warning(message, {
      title: '无法删除',
      okText: '去查看',
      cancelText: '取消'
    });

    if (confirmed) {
      // 根据类型切换到对应页面和分类
      if (type === 'checklist') {
        renderChecklists(categoryId);
      } else if (type === 'bug') {
        document.querySelector('.tab-btn[data-tab="bugs"]').click();
        setTimeout(() => renderBugs(categoryId), 50);
      } else if (type === 'tip') {
        document.querySelector('.tab-btn[data-tab="tips"]').click();
        setTimeout(() => renderTips(categoryId), 50);
      } else if (type === 'article') {
        document.querySelector('.tab-btn[data-tab="articles"]').click();
        setTimeout(() => renderArticles(categoryId), 50);
      }
    }
    return;
  }

  // 确认删除
  const confirmed = await Confirm.danger(`确定要删除分类"${categoryName}"吗？`, {
    title: '删除分类'
  });

  if (!confirmed) return;

  // 删除分类
  console.log('删除前 - customCategories:', JSON.parse(JSON.stringify(appData.customCategories[type])));
  delete appData.customCategories[type][categoryId];
  console.log('删除后 - customCategories:', JSON.parse(JSON.stringify(appData.customCategories[type])));

  await saveData();
  console.log('保存完成');

  // 验证删除结果
  const savedData = await chrome.storage.local.get(['customCategories']);
  console.log('存储中的数据:', savedData.customCategories);

  // 重新渲染分类选择器
  const idPrefix = type === 'checklist' ? 'categorySelect' : `${type}CategorySelect`;
  const selectElement = document.getElementById(`${idPrefix}Wrapper`);
  if (selectElement) {
    updateCategorySelect(type, selectElement);

    // 如果删除的是当前选中的分类，重置为"全部分类"
    const input = selectElement.querySelector('input');
    if (input && input.dataset.value === categoryId) {
      input.value = `${icon} 全部分类`;
      input.dataset.value = 'all';
      // 重新渲染内容
      if (type === 'checklist') {
        renderChecklists('all');
      } else if (type === 'bug') {
        renderBugs('all');
      } else if (type === 'tip') {
        renderTips('all');
      }
    }

    // 保持下拉列表展开状态，让用户看到更新
    selectElement.classList.add('open');
  }

  Toast.success(`分类"${categoryName}"已删除`);
}

// 初始化可搜索选择器
function initSearchableSelect(type) {
  // 根据类型确定元素ID
  const idPrefix = type === 'checklist' ? 'categorySelect' : `${type}CategorySelect`;
  const wrapper = document.getElementById(`${idPrefix}Wrapper`);
  const input = document.getElementById(`${idPrefix}Input`);
  const dropdown = document.getElementById(`${idPrefix}Dropdown`);

  if (!wrapper || !input || !dropdown) return;

  const clearBtn = wrapper.querySelector('.select-clear');
  let currentValue = 'all';

  // 立即生成下拉选项（确保初始化时就有内容）
  updateCategorySelect(type, wrapper);

  // 点击输入框展开/收起
  input.addEventListener('click', (e) => {
    e.stopPropagation();
    wrapper.classList.toggle('open');
  });

  // 清空按钮点击
  if (clearBtn) {
    clearBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      input.value = '';
      input.focus();
      // 显示所有选项
      dropdown.querySelectorAll('.select-option').forEach(opt => opt.classList.remove('hidden'));
      wrapper.classList.add('open');
    });
  }

  // 输入搜索
  input.addEventListener('input', (e) => {
    const query = e.target.value.toLowerCase();
    const options = dropdown.querySelectorAll('.select-option');

    // 显示/隐藏清空按钮
    if (clearBtn) {
      clearBtn.style.display = query.length > 0 ? 'block' : 'none';
    }

    options.forEach(option => {
      const text = option.textContent.toLowerCase();
      if (text.includes(query)) {
        option.classList.remove('hidden');
      } else {
        option.classList.add('hidden');
      }
    });

    wrapper.classList.add('open');
  });

  // 点击选项
  dropdown.addEventListener('click', async (e) => {
    // 检查是否点击了删除按钮
    if (e.target.classList.contains('category-delete-btn')) {
      e.stopPropagation();
      const categoryId = e.target.dataset.categoryId;
      await deleteCustomCategory(type, categoryId);
      return;
    }

    const option = e.target.closest('.select-option');
    if (!option) return;

    const value = option.dataset.value;
    currentValue = value;
    input.value = option.textContent;
    input.dataset.value = value;

    // 隐藏清空按钮
    if (clearBtn) {
      clearBtn.style.display = 'none';
    }

    // 更新选中状态
    dropdown.querySelectorAll('.select-option').forEach(opt => opt.classList.remove('selected'));
    option.classList.add('selected');

    wrapper.classList.remove('open');

    // 根据类型触发相应的渲染函数
    if (type === 'checklist') {
      renderChecklists(value);
    } else if (type === 'bug') {
      renderBugs(value);
    } else if (type === 'tip') {
      renderTips(value);
    }
  });

  // 点击外部关闭
  document.addEventListener('click', (e) => {
    if (!wrapper.contains(e.target)) {
      wrapper.classList.remove('open');
    }
  });

  // 获取当前值
  wrapper.getValue = () => currentValue;

  // 设置当前值
  wrapper.setValue = (value) => {
    currentValue = value;
    let selectedName;
    if (value === 'all') {
      selectedName = '全部分类';
    } else if (value === 'my') {
      selectedName = '我的自定义';
    } else {
      const categories = { ...categoryMap[type], ...appData.customCategories[type] };
      selectedName = categories[value] || '全部分类';
    }
    // 移除可能的图标前缀
    input.value = selectedName.replace(/^[^\s]+\s/, '');
    input.dataset.value = value;

    dropdown.querySelectorAll('.select-option').forEach(opt => {
      opt.classList.toggle('selected', opt.dataset.value === value);
    });
  };

  return wrapper;
}

// ========== 按钮初始化 ==========

function initButtons() {
  // 关闭按钮
  const closeBtn = document.getElementById('closeBtn');
  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      window.close();
    });
  }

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

  // bugCategorySelect 和 tipCategorySelect 已改用可搜索选择器，在 initSearchableSelect 中处理
  document.getElementById('quicklinkCategorySelect').addEventListener('change', (e) => {
    const searchQuery = document.getElementById('quicklinkSearchInput').value;
    renderQuicklinks(e.target.value, searchQuery);
  });

  // 快捷方式搜索
  const quicklinkSearchInput = document.getElementById('quicklinkSearchInput');
  const quicklinkSearchClearBtn = document.getElementById('quicklinkSearchClearBtn');
  const quicklinkSearchWrapper = document.querySelector('.quicklinks-header .search-input-wrapper');
  let searchTimeout;

  // 更新清空按钮显示状态
  function updateQuicklinkSearchClearBtn() {
    if (quicklinkSearchWrapper) {
      if (quicklinkSearchInput && quicklinkSearchInput.value.length > 0) {
        quicklinkSearchWrapper.classList.add('has-value');
      } else {
        quicklinkSearchWrapper.classList.remove('has-value');
      }
    }
  }

  // 初始化时更新清空按钮状态
  updateQuicklinkSearchClearBtn();

  quicklinkSearchInput.addEventListener('input', (e) => {
    updateQuicklinkSearchClearBtn();
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
      const category = document.getElementById('quicklinkCategorySelect').value;
      renderQuicklinks(category, e.target.value);
    }, 200);
  });

  // 清空按钮点击事件
  if (quicklinkSearchClearBtn) {
    quicklinkSearchClearBtn.addEventListener('click', () => {
      if (quicklinkSearchInput) {
        quicklinkSearchInput.value = '';
        updateQuicklinkSearchClearBtn();
        const category = document.getElementById('quicklinkCategorySelect').value;
        renderQuicklinks(category, '');
        quicklinkSearchInput.focus();
      }
    });
  }

  // 批量操作 - 全选/取消全选
  document.getElementById('quicklinkSelectAll').addEventListener('change', (e) => {
    const checkboxes = document.querySelectorAll('.quicklink-checkbox');
    if (e.target.checked) {
      checkboxes.forEach(cb => {
        cb.checked = true;
        selectedQuicklinkIds.add(cb.dataset.id);
        const card = cb.closest('.quicklink-card');
        if (card) card.classList.add('selected');
      });
    } else {
      checkboxes.forEach(cb => {
        cb.checked = false;
        selectedQuicklinkIds.clear();
        const card = cb.closest('.quicklink-card');
        if (card) card.classList.remove('selected');
      });
    }
    updateBulkActionsBar();
  });

  // 批量操作 - 批量删除
  document.getElementById('bulkDeleteQuicklinksBtn').addEventListener('click', async () => {
    if (selectedQuicklinkIds.size === 0) return;
    const confirmed = await Confirm.danger(`确定要删除选中的 ${selectedQuicklinkIds.size} 个快捷方式吗？`);
    if (confirmed) {
      appData.quicklinks = appData.quicklinks.filter(q => !selectedQuicklinkIds.has(q.id));
      selectedQuicklinkIds.clear();
      await saveData();
      const searchQuery = document.getElementById('quicklinkSearchInput').value;
      const category = document.getElementById('quicklinkCategorySelect').value;
      renderQuicklinks(category, searchQuery);
    }
  });

  // 批量操作 - 批量改分类
  document.getElementById('bulkChangeCategoryBtn').addEventListener('click', () => {
    if (selectedQuicklinkIds.size === 0) return;
    document.getElementById('bulkCategoryCount').textContent = selectedQuicklinkIds.size;
    document.getElementById('bulkCategoryModal').classList.add('show');
  });

  // 批量改分类弹窗 - 确定
  document.getElementById('confirmBulkCategoryBtn').addEventListener('click', async () => {
    const newCategory = document.getElementById('bulkCategorySelect').value;
    if (selectedQuicklinkIds.size === 0) return;

    appData.quicklinks.forEach(ql => {
      if (selectedQuicklinkIds.has(ql.id)) {
        ql.category = newCategory;
      }
    });

    selectedQuicklinkIds.clear();
    await saveData();
    document.getElementById('bulkCategoryModal').classList.remove('show');
    const searchQuery = document.getElementById('quicklinkSearchInput').value;
    const category = document.getElementById('quicklinkCategorySelect').value;
    renderQuicklinks(category, searchQuery);
    Toast.success('批量修改分类成功');
  });

  // 批量改分类弹窗 - 取消
  document.getElementById('cancelBulkCategoryBtn').addEventListener('click', () => {
    document.getElementById('bulkCategoryModal').classList.remove('show');
  });


  // 添加分类按钮 - 清单分类
  document.getElementById('addChecklistCategoryBtn').addEventListener('click', () => {
    openCategoryModal('checklist', '清单分类');
  });

  // 展开/收起全部
  document.getElementById('toggleExpandAllBtn').addEventListener('click', () => {
    isAllExpanded = !isAllExpanded;
    const bodies = document.querySelectorAll('.checklist-body');
    bodies.forEach(body => {
      if (isAllExpanded) {
        body.classList.add('open');
      } else {
        body.classList.remove('open');
      }
    });
    // 更新所有清单的独立展开状态
    appData.checklists.forEach(cl => {
      checklistExpandState[cl.id] = isAllExpanded;
    });
    document.getElementById('toggleExpandAllBtn').textContent = isAllExpanded ? '📁' : '📂';
    document.getElementById('toggleExpandAllBtn').title = isAllExpanded ? '收起全部' : '展开全部';
  });

  // 技巧展开/收起全部
  document.getElementById('toggleTipsExpandBtn').addEventListener('click', () => {
    isAllExpanded = !isAllExpanded;
    const tipCards = document.querySelectorAll('#tipsContent .tip-card');
    tipCards.forEach(card => {
      if (isAllExpanded) {
        card.classList.remove('collapsed');
      } else {
        card.classList.add('collapsed');
      }
    });
    // 更新所有技巧的独立展开状态
    appData.tips.forEach(tip => {
      tipExpandState[tip.id] = isAllExpanded;
    });
    document.getElementById('toggleTipsExpandBtn').textContent = isAllExpanded ? '📁' : '📂';
    document.getElementById('toggleTipsExpandBtn').title = isAllExpanded ? '收起全部' : '展开全部';
  });

  // 紧凑模式切换
  document.getElementById('toggleCompactBtn').addEventListener('click', () => {
    isCompactMode = !isCompactMode;
    applyCompactMode(isCompactMode);
    // 保存紧凑模式状态
    chrome.storage.local.set({ compactMode: isCompactMode });
  });

  // 添加分类按钮 - Bug分类
  document.getElementById('addBugCategoryBtn').addEventListener('click', () => {
    openCategoryModal('bug', 'Bug分类');
  });

  // 添加分类按钮 - 技巧分类
  document.getElementById('addTipCategoryBtn').addEventListener('click', () => {
    openCategoryModal('tip', '技巧分类');
  });

  // 技巧搜索
  const tipSearchInput = document.getElementById('tipSearchInput');
  const tipSearchClear = document.querySelector('.tip-search-clear');
  if (tipSearchInput) {
    tipSearchInput.addEventListener('input', debounce(() => {
      tipSearchQuery = tipSearchInput.value.trim();
      // 显示/隐藏清空按钮
      if (tipSearchClear) {
        tipSearchClear.style.display = tipSearchInput.value ? 'block' : 'none';
      }
      renderTips(document.getElementById('tipCategorySelectWrapper')?.getValue?.() || 'all');
    }, 300));

    // 清空按钮点击事件
    if (tipSearchClear) {
      tipSearchClear.addEventListener('click', () => {
        tipSearchInput.value = '';
        tipSearchQuery = '';
        tipSearchClear.style.display = 'none';
        renderTips(document.getElementById('tipCategorySelectWrapper')?.getValue?.() || 'all');
        tipSearchInput.focus();
      });
    }
  }

  // ========== 清单批量操作按钮 ==========
  // 清单全选按钮
  document.getElementById('checklistSelectAllBtn')?.addEventListener('click', () => {
    const selectAll = document.getElementById('checklistSelectAllBtn');
    const isAllSelected = selectAll.textContent.includes('取消');

    // 获取当前分类下的所有清单
    const currentCategory = document.getElementById('categorySelectWrapper')?.getValue() || 'all';
    let filtered = currentCategory === 'all'
      ? appData.checklists
      : currentCategory === 'my'
        ? appData.checklists.filter(c => !defaultData.checklists.map(d => d.id).includes(c.id))
        : appData.checklists.filter(c => c.category === currentCategory);

    if (isAllSelected) {
      // 取消全选
      filtered.forEach(cl => {
        delete batchSelection[cl.id];
      });
      selectAll.textContent = '☑ 全选';
    } else {
      // 全选
      filtered.forEach(cl => {
        batchSelection[cl.id] = new Set(cl.items.map(i => i.id));
      });
      selectAll.textContent = '☐ 取消';
    }
    renderChecklists(currentCategory);
  });

  // 清单保存选中按钮
  document.getElementById('checklistSaveSelectedBtn')?.addEventListener('click', handleSaveSelected);

  // ========== Bug保存选中按钮 ==========
  document.getElementById('bugSaveSelectedBtn')?.addEventListener('click', handleSaveSelected);

  // ========== 技巧批量操作按钮 ==========
  // 技巧全选按钮
  document.getElementById('tipSelectAllBtn')?.addEventListener('click', () => {
    const selectAll = document.getElementById('tipSelectAllBtn');
    const isAllSelected = selectAll.textContent.includes('取消');
    const checkboxes = document.querySelectorAll('#tipsContent .tip-checkbox');

    checkboxes.forEach(cb => {
      cb.checked = !isAllSelected;
    });
    selectAll.textContent = isAllSelected ? '☑ 全选' : '☐ 取消';

    updateTipBatchDeleteBtn();
    updateSaveSelectedBtn();
  });

  // 技巧保存选中按钮
  document.getElementById('tipSaveSelectedBtn')?.addEventListener('click', handleSaveSelected);

  // 分类弹窗
  const categoryModal = document.getElementById('addCategoryModal');
  document.getElementById('cancelCategoryBtn').addEventListener('click', () => {
    categoryModal.classList.remove('show');
    document.getElementById('newCategoryName').value = '';
  });

  document.getElementById('confirmCategoryBtn').addEventListener('click', async () => {
    const type = categoryModal.dataset.categoryType;
    const name = document.getElementById('newCategoryName').value.trim();

    if (!name) {
      Toast.warning('请填写分类名称');
      return;
    }

    // 自动生成ID：将中文名称转换为拼音首字母或使用时间戳
    let id = 'custom_' + Date.now();

    // 检查是否已存在（检查所有分类）
    const allCategories = { ...categoryMap[type], ...appData.customCategories[type] };
    while (allCategories[id]) {
      id = 'custom_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
    }

    // 添加自定义分类
    appData.customCategories[type][id] = name;

    await saveData();

    // 更新所有分类选择器
    const idPrefix = type === 'checklist' ? 'categorySelect' : `${type}CategorySelect`;
    const selectElement = document.getElementById(`${idPrefix}Wrapper`);

    // 对于使用 searchable-select 的类型（checklist, bug, tip）
    if (selectElement) {
      updateCategorySelect(type, selectElement);

      // 自动展开下拉列表，让用户看到新添加的分类
      selectElement.classList.add('open');

      // 高亮新添加的分类（使用 setTimeout 确保DOM已更新）
      setTimeout(() => {
        const newOption = selectElement.querySelector(`[data-value="${id}"]`);
        if (newOption) {
          newOption.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          // 添加短暂的高亮动画
          newOption.style.background = 'var(--primary-light, rgba(99, 102, 241, 0.1))';
          setTimeout(() => {
            newOption.style.background = '';
          }, 1000);
        }
      }, 50);
    }
    // 对于使用普通 select 的类型（env, quicklink, article）
    else {
      // 重新渲染对应的列表以更新分类选择器
      if (type === 'env') {
        renderEnvironments();
      } else if (type === 'quicklink') {
        renderQuicklinks();
      } else if (type === 'article') {
        renderArticles();
      }

      // 选择新添加的分类
      setTimeout(() => {
        const select = document.getElementById(`${idPrefix}Select`);
        if (select) {
          select.value = id;
        }
      }, 50);
    }

    // 关闭弹窗
    categoryModal.classList.remove('show');
    document.getElementById('newCategoryName').value = '';

    Toast.success(`分类"${name}"已添加`);
  });

  categoryModal.addEventListener('click', (e) => {
    if (e.target === categoryModal) {
      categoryModal.classList.remove('show');
      document.getElementById('newCategoryName').value = '';
    }
  });

  // 主题切换
  document.getElementById('themeToggleBtn').addEventListener('click', toggleTheme);

  // 添加当前页面到文章收藏
  document.getElementById('addCurrentPageBtn')?.addEventListener('click', async () => {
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
      Toast.error('无法获取当前页面信息');
    }
  });

  // 导出数据 - 打开选择弹窗
  document.getElementById('exportBtn').addEventListener('click', () => {
    document.getElementById('exportSelectModal').classList.add('show');
  });

  // 重置数据（清空勾选状态）
  document.getElementById('resetBtn').addEventListener('click', async () => {
    // 统计已勾选的数量
    const checkedCount = appData.checklists.reduce((sum, cl) => {
      return sum + cl.items.filter(i => i.done).length;
    }, 0);

    if (checkedCount === 0) {
      Toast.info('当前没有已勾选的测试项');
      return;
    }

    const confirmed = await Confirm.warning(`确定要清空所有清单中的 ${checkedCount} 个已勾选项吗？`);
    if (!confirmed) {
      return;
    }

    // 清空所有勾选状态
    appData.checklists.forEach(cl => {
      cl.items.forEach(item => {
        item.done = false;
      });
    });

    await saveData();
    renderChecklists();
    Toast.success('已清空所有勾选状态');
  });

  // 恢复默认数据
  document.getElementById('restoreBtn').addEventListener('click', async () => {
    // 获取当前激活的页签
    const activeTab = document.querySelector('.tab-btn.active');
    const currentTab = activeTab ? activeTab.dataset.tab : 'checklist';

    // 页签名称映射
    const tabNames = {
      checklist: '测试清单',
      bugs: 'Bug模式',
      tips: '测试技巧',
      todos: '待办事项',
      articles: '文章收藏',
      quicklinks: '快捷方式',
      env: '测试环境',
      ai: 'AI识别'
    };

    const tabName = tabNames[currentTab] || '当前页签';

    // 待办事项使用不同的提示文字
    let confirmMessage;
    if (currentTab === 'todos') {
      confirmMessage = `确定要清空所有待办事项吗？\n\n此操作将删除所有待办事项（包括已完成和未完成），不可撤销！`;
    } else {
      confirmMessage = `确定要恢复"${tabName}"的默认数据吗？\n\n此操作将清空该页签的所有自定义内容，不可撤销！`;
    }

    const confirmed = await Confirm.warning(confirmMessage, {
      title: '⚠️ 恢复默认',
      okText: '确定恢复',
      cancelText: '取消'
    });

    if (!confirmed) {
      return;
    }

    // 根据当前页签恢复对应数据
    switch (currentTab) {
      case 'checklist':
        appData.checklists = JSON.parse(JSON.stringify(defaultData.checklists));
        appData.customCategories.checklist = {};
        break;
      case 'bugs':
        appData.bugs = JSON.parse(JSON.stringify(defaultData.bugs));
        appData.customCategories.bug = {};
        break;
      case 'tips':
        appData.tips = JSON.parse(JSON.stringify(defaultData.tips));
        appData.customCategories.tip = {};
        break;
      case 'articles':
        appData.articles = JSON.parse(JSON.stringify(defaultData.articles));
        appData.customCategories.article = {};
        break;
      case 'quicklinks':
        appData.quicklinks = JSON.parse(JSON.stringify(defaultData.quicklinks));
        break;
      case 'env':
        appData.environments = JSON.parse(JSON.stringify(defaultData.environments));
        break;
      case 'todos':
        // 清空所有待办事项
        appData.todos = [];
        break;
      case 'ai':
        // 恢复 AI 配置默认值
        await chrome.storage.local.set({
          aiSettings: {
            provider: 'openai',
            apiKey: '',
            model: 'gpt-4o',
            baseUrl: '',
            configExpanded: false
          }
        });
        // 重新加载 AI 配置
        if (typeof loadAISettings === 'function') {
          await loadAISettings();
        }
        Toast.success('已恢复 AI 配置默认值');
        return;
      default:
        // 其他页签不支持恢复
        Toast.info('该页签不支持恢复默认操作');
        return;
    }

    // 保存数据
    await saveData();

    // 刷新当前页签
    renderAll();

    // 显示成功提示
    if (currentTab === 'todos') {
      Toast.success('已清空所有待办事项');
    } else {
      Toast.success(`已恢复"${tabName}"的默认数据`);
    }
  });

  // 保存笔记选择弹窗
  const noteSelectModal = document.getElementById('saveNoteSelectModal');
  const selectAllChecklists = document.getElementById('selectAllChecklists');
  const noteSelectList = document.getElementById('noteSelectList');
  const confirmNoteSelectBtn = document.getElementById('confirmNoteSelectBtn');
  const cancelNoteSelectBtn = document.getElementById('cancelNoteSelectBtn');

  window.openNoteSelectModal = function() {
    const currentCategory = document.getElementById('categorySelectWrapper')?.getValue?.() || 'all';
    const filtered = currentCategory === 'all'
      ? appData.checklists
      : appData.checklists.filter(c => c.category === currentCategory);

    if (filtered.length === 0) {
      Toast.warning('没有可保存的清单');
      return;
    }

    // 重置选择状态
    if (!window.noteSelection) {
      window.noteSelection = new Set();
    }
    window.noteSelection.clear();

    // 渲染清单列表
    noteSelectList.innerHTML = filtered.map(cl => `
      <label class="note-select-item">
        <input type="checkbox" value="${cl.id}" data-action="note-select-checklist">
        <div class="note-select-item-info">
          <div class="note-select-item-title">${escapeHtml(cl.title)}</div>
          <div class="note-select-item-meta">${cl.items.length} 项 · ${
            appData.customCategories.checklist[cl.category] ||
            categoryMap.checklist[cl.category] ||
            (cl.category === 'custom' ? '自定义' : cl.category)
          }</div>
        </div>
      </label>
    `).join('');

    updateNoteSelectionCount();
    selectAllChecklists.checked = false;
    confirmNoteSelectBtn.disabled = true;
    noteSelectModal.classList.add('show');
  };

  function updateNoteSelectionCount() {
    const count = window.noteSelection?.size || 0;
    document.getElementById('selectedChecklistsCount').textContent = `已选 ${count} 项`;
    confirmNoteSelectBtn.disabled = count === 0;
  }

  cancelNoteSelectBtn?.addEventListener('click', () => {
    noteSelectModal.classList.remove('show');
  });

  // 导出选择弹窗
  const exportModal = document.getElementById('exportSelectModal');
  const cancelExportBtn = document.getElementById('cancelExportBtn');
  const confirmExportBtn = document.getElementById('confirmExportBtn');

  cancelExportBtn?.addEventListener('click', () => {
    exportModal.classList.remove('show');
  });

  confirmExportBtn?.addEventListener('click', () => {
    // 收集选中的导出项
    const exportData = {};
    if (document.getElementById('exportChecklists').checked) {
      exportData.checklists = appData.checklists;
    }
    if (document.getElementById('exportBugs').checked) {
      exportData.bugs = appData.bugs;
    }
    if (document.getElementById('exportTips').checked) {
      exportData.tips = appData.tips;
    }
    if (document.getElementById('exportEnvironments').checked) {
      exportData.environments = appData.environments;
    }
    if (document.getElementById('exportQuicklinks').checked) {
      exportData.quicklinks = appData.quicklinks;
    }

    // 检查是否至少选择了一项
    if (Object.keys(exportData).length === 0) {
      Toast.warning('请至少选择一项要导出的内容');
      return;
    }

    // 导出数据
    const dataStr = JSON.stringify(exportData, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `测试知识库-${new Date().toLocaleDateString()}.json`;
    a.click();
    URL.revokeObjectURL(url);

    exportModal.classList.remove('show');
    Toast.success('数据导出成功');
  });

  selectAllChecklists?.addEventListener('change', (e) => {
    const checkboxes = noteSelectList.querySelectorAll('input[type="checkbox"]');
    if (!window.noteSelection) {
      window.noteSelection = new Set();
    }

    checkboxes.forEach(cb => {
      cb.checked = e.target.checked;
      if (e.target.checked) {
        window.noteSelection.add(cb.value);
      } else {
        window.noteSelection.delete(cb.value);
      }
    });
    updateNoteSelectionCount();
  });

  noteSelectList?.addEventListener('change', (e) => {
    if (e.target.dataset.action === 'note-select-checklist') {
      if (!window.noteSelection) {
        window.noteSelection = new Set();
      }

      if (e.target.checked) {
        window.noteSelection.add(e.target.value);
      } else {
        window.noteSelection.delete(e.target.value);
      }

      // 更新全选状态
      const checkboxes = noteSelectList.querySelectorAll('input[type="checkbox"]');
      const allChecked = Array.from(checkboxes).every(cb => cb.checked);
      selectAllChecklists.checked = allChecked && checkboxes.length > 0;

      updateNoteSelectionCount();
    }
  });

  confirmNoteSelectBtn?.addEventListener('click', async () => {
    const selectedIds = Array.from(window.noteSelection || []);
    if (selectedIds.length === 0) {
      Toast.warning('请至少选择一个清单');
      return;
    }

    const selectedChecklists = appData.checklists.filter(c => selectedIds.includes(c.id));
    let successCount = 0;

    for (const checklist of selectedChecklists) {
      const result = await saveToNote('checklist', checklist, { showToast: false });
      if (result) successCount++;
    }

    noteSelectModal.classList.remove('show');
    if (successCount === selectedChecklists.length) {
      Toast.success(`已成功保存 ${successCount} 个清单到笔记`);
    } else if (successCount > 0) {
      Toast.warning(`已保存 ${successCount}/${selectedChecklists.length} 个清单`);
    } else {
      Toast.error('保存失败，请检查笔记平台配置');
    }
  });

  noteSelectModal?.addEventListener('click', (e) => {
    if (e.target === noteSelectModal) {
      noteSelectModal.classList.remove('show');
    }
  });

  // 事件委托 - 清单操作
  document.getElementById('checklistContent').addEventListener('click', async (e) => {
    const target = e.target;

    if (target.closest('[data-action="toggle"]')) {
      const item = target.closest('.checklist-item');
      const id = item.dataset.id;
      const body = document.getElementById(`body-${id}`);
      body.classList.toggle('open');
      // 记录用户的独立展开/收起操作
      checklistExpandState[id] = body.classList.contains('open');
      return;
    }

    // 双击编辑标题
    if (target.closest('[data-action="edit-title"]')) {
      const titleEl = target.closest('[data-action="edit-title"]');
      const checklistId = titleEl.dataset.checklistId;

      // 如果已经是编辑状态，不重复处理
      if (titleEl.querySelector('input')) return;

      const currentTitle = titleEl.firstChild.textContent.trim();
      const input = document.createElement('input');
      input.type = 'text';
      input.value = currentTitle;
      input.className = 'inline-edit-input';

      // 保存原标题元素（保留分类标签）
      const categorySpan = titleEl.querySelector('.checklist-category');
      titleEl.firstChild.textContent = '';
      titleEl.insertBefore(input, categorySpan);
      input.focus();
      input.select();

      // 保存处理函数
      const saveEdit = async () => {
        const newTitle = input.value.trim();
        if (newTitle && newTitle !== currentTitle) {
          const checklist = appData.checklists.find(c => c.id === checklistId);
          if (checklist) {
            checklist.title = newTitle;
            await saveData();
            renderChecklists(document.getElementById('categorySelectWrapper')?.getValue?.() || 'all');
            Toast.success('标题已更新');
          }
        } else {
          // 取消编辑，恢复原标题
          input.replaceWith(document.createTextNode(currentTitle + ' '));
        }
      };

      // 失去焦点或按回车保存
      input.addEventListener('blur', saveEdit);
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          input.blur();
        } else if (e.key === 'Escape') {
          input.replaceWith(document.createTextNode(currentTitle + ' '));
        }
      });
      return;
    }

    // 单个测试项编辑
    if (target.closest('[data-action="edit-item"]')) {
      const itemEl = target.closest('[data-action="edit-item"]');
      const checklistId = itemEl.dataset.checklistId;
      const itemId = parseInt(itemEl.dataset.itemId);

      const currentText = itemEl.textContent;

      // 如果已经是编辑状态，不重复处理
      if (itemEl.querySelector('input')) return;

      const input = document.createElement('input');
      input.type = 'text';
      input.value = currentText;
      input.className = 'inline-edit-input item-edit-input';

      itemEl.innerHTML = '';
      itemEl.appendChild(input);
      input.focus();
      input.select();

      // 保存处理函数
      const saveEdit = async () => {
        const newText = input.value.trim();
        if (newText && newText !== currentText) {
          const checklist = appData.checklists.find(c => c.id === checklistId);
          if (checklist) {
            const item = checklist.items.find(i => i.id === itemId);
            if (item) {
              item.text = newText;
              await saveData();
              renderChecklists(document.getElementById('categorySelectWrapper')?.getValue?.() || 'all');
              Toast.success('测试项已更新');
            }
          }
        } else {
          // 取消编辑，恢复原文本
          itemEl.textContent = currentText;
        }
      };

      // 失去焦点或按回车保存
      input.addEventListener('blur', saveEdit);
      input.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') {
          e.preventDefault();
          input.blur();
        } else if (e.key === 'Escape') {
          itemEl.textContent = currentText;
        }
      });
      return;
    }

    // 删除单个测试项
    if (target.closest('[data-action="delete-item"]')) {
      const btn = target.closest('[data-action="delete-item"]');
      const checklistId = btn.dataset.checklistId;
      const itemId = parseInt(btn.dataset.itemId);

      const confirmed = await Confirm.warning('确定要删除这个测试项吗？');
      if (confirmed) {
        const checklist = appData.checklists.find(c => c.id === checklistId);
        if (checklist) {
          const wasExpanded = checklistExpandState[checklistId] !== undefined
            ? checklistExpandState[checklistId]
            : isAllExpanded;

          checklist.items = checklist.items.filter(i => i.id !== itemId);
          // 重新分配ID
          checklist.items.forEach((item, index) => {
            item.id = index + 1;
          });

          await saveData();
          checklistExpandState[checklistId] = wasExpanded;
          renderChecklists(document.getElementById('categorySelectWrapper')?.getValue?.() || 'all');
          Toast.success('测试项已删除');
        }
      }
      return;
    }

    // 批量选择单个测试项
    if (target.closest('[data-action="batch-select-item"]')) {
      const checkbox = target.closest('[data-action="batch-select-item"]');
      const checklistId = checkbox.dataset.checklistId;
      const itemId = parseInt(checkbox.dataset.itemId);

      if (!batchSelection[checklistId]) {
        batchSelection[checklistId] = new Set();
      }

      if (checkbox.checked) {
        batchSelection[checklistId].add(itemId);
      } else {
        batchSelection[checklistId].delete(itemId);
        if (batchSelection[checklistId].size === 0) {
          delete batchSelection[checklistId];
        }
      }

      renderChecklists(document.getElementById('categorySelectWrapper')?.getValue?.() || 'all');
      return;
    }

    // 全选当前清单
    if (target.closest('[data-action="select-all-checklist"]')) {
      const btn = target.closest('[data-action="select-all-checklist"]');
      const checklistId = btn.dataset.id;
      const checklist = appData.checklists.find(c => c.id === checklistId);

      if (checklist) {
        if (!batchSelection[checklistId]) {
          batchSelection[checklistId] = new Set();
        }
        checklist.items.forEach(item => {
          batchSelection[checklistId].add(item.id);
        });
        renderChecklists(document.getElementById('categorySelectWrapper')?.getValue?.() || 'all');
      }
      return;
    }

    // 批量删除测试项
    if (target.closest('[data-action="batch-delete-items"]')) {
      const btn = target.closest('[data-action="batch-delete-items"]');
      const checklistId = btn.dataset.id;
      const selectedItems = batchSelection[checklistId];

      if (selectedItems && selectedItems.size > 0) {
        const confirmed = await Confirm.danger(`确定要删除选中的 ${selectedItems.size} 个测试项吗？`);
        if (confirmed) {
          const checklist = appData.checklists.find(c => c.id === checklistId);
          if (checklist) {
            // 获取删除前的展开状态
            const wasExpanded = checklistExpandState[checklistId] !== undefined
              ? checklistExpandState[checklistId]
              : isAllExpanded;

            checklist.items = checklist.items.filter(item => !selectedItems.has(item.id));
            // 重新分配ID
            checklist.items.forEach((item, index) => {
              item.id = index + 1;
            });
            delete batchSelection[checklistId];
            await saveData();

            // 保持清单展开状态
            checklistExpandState[checklistId] = wasExpanded;

            renderChecklists(document.getElementById('categorySelectWrapper')?.getValue?.() || 'all');
            Toast.success(`已删除 ${selectedItems.size} 个测试项`);
          }
        }
      }
      return;
    }

    if (target.closest('[data-action="edit-checklist"]')) {
      const btn = target.closest('[data-action="edit-checklist"]');
      const checklist = appData.checklists.find(c => c.id === btn.dataset.id);
      if (checklist) {
        openEditChecklistModal(checklist);
      }
      return;
    }

    if (target.closest('[data-action="save-checklist-note"]')) {
      const btn = target.closest('[data-action="save-checklist-note"]');
      const checklist = appData.checklists.find(c => c.id === btn.dataset.id);
      if (checklist) {
        saveToNote('checklist', checklist);
      }
      return;
    }

    if (target.closest('[data-action="delete-checklist"]')) {
      const btn = target.closest('[data-action="delete-checklist"]');
      const id = btn.dataset.id;
      const confirmed = await Confirm.danger('确定要删除这个清单吗？');
      if (confirmed) {
        appData.checklists = appData.checklists.filter(c => c.id !== id);
        saveData().then(() => renderChecklists());
      }
      return;
    }

    // 快速添加确认按钮
    if (target.closest('[data-action="confirm-quick-add"]')) {
      const btn = target.closest('[data-action="confirm-quick-add"]');
      const checklistId = btn.dataset.id;
      const input = document.querySelector(`input[data-action="quick-add-item"][data-id="${checklistId}"]`);
      if (input && input.value.trim()) {
        await quickAddChecklistItem(checklistId, input.value.trim());
        input.value = '';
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
          saveData().then(() => renderChecklists());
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
        quickAddChecklistItem(checklistId, text);
        // 重新聚焦到输入框
        setTimeout(() => {
          const input = document.querySelector(`input[data-action="quick-add-item"][data-id="${checklistId}"]`);
          if (input) input.focus();
        }, 50);
      }
    }
  });

  // 拖拽排序功能
  document.getElementById('checklistContent').addEventListener('dragstart', (e) => {
    const itemRow = e.target.closest('.checklist-item-row');
    if (itemRow) {
      draggedItem = itemRow;
      draggedFromChecklist = itemRow.dataset.checklistId;
      itemRow.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      // 创建拖拽时的半透明图像
      e.dataTransfer.setDragImage(itemRow, 0, 0);
    }
  });

  document.getElementById('checklistContent').addEventListener('dragend', (e) => {
    const itemRow = e.target.closest('.checklist-item-row');
    if (itemRow) {
      itemRow.classList.remove('dragging');
      document.querySelectorAll('.checklist-item-row').forEach(row => {
        row.classList.remove('drag-over');
      });
      draggedItem = null;
      draggedFromChecklist = null;
    }
  });

  document.getElementById('checklistContent').addEventListener('dragover', (e) => {
    e.preventDefault();
    const itemRow = e.target.closest('.checklist-item-row');
    if (itemRow && draggedItem && itemRow !== draggedItem) {
      itemRow.classList.add('drag-over');
    }
  });

  document.getElementById('checklistContent').addEventListener('dragleave', (e) => {
    const itemRow = e.target.closest('.checklist-item-row');
    if (itemRow) {
      itemRow.classList.remove('drag-over');
    }
  });

  document.getElementById('checklistContent').addEventListener('drop', async (e) => {
    e.preventDefault();
    const targetRow = e.target.closest('.checklist-item-row');

    if (targetRow && draggedItem && targetRow !== draggedItem) {
      const fromId = parseInt(draggedItem.dataset.itemId);
      const toId = parseInt(targetRow.dataset.itemId);
      const checklistId = draggedItem.dataset.checklistId;

      // 确保在同一个清单内
      if (checklistId === targetRow.dataset.checklistId) {
        const checklist = appData.checklists.find(c => c.id === checklistId);
        if (checklist) {
          const fromIndex = checklist.items.findIndex(i => i.id === fromId);
          const toIndex = checklist.items.findIndex(i => i.id === toId);

          if (fromIndex !== -1 && toIndex !== -1) {
            // 移动数组元素
            const [movedItem] = checklist.items.splice(fromIndex, 1);
            checklist.items.splice(toIndex, 0, movedItem);

            // 重新分配ID
            checklist.items.forEach((item, index) => {
              item.id = index + 1;
            });

            await saveData();
            renderChecklists(document.getElementById('categorySelectWrapper')?.getValue?.() || 'all');
            Toast.success('顺序已调整');
          }
        }
      }
    }

    document.querySelectorAll('.checklist-item-row').forEach(row => {
      row.classList.remove('drag-over');
    });
  });

  // 事件委托 - Bug操作
  document.getElementById('bugsContent').addEventListener('click', async (e) => {
    if (e.target.closest('[data-action="edit-bug"]')) {
      const btn = e.target.closest('[data-action="edit-bug"]');
      const bug = appData.bugs.find(b => b.id === btn.dataset.id);
      if (bug) {
        openEditBugModal(bug);
      }
      return;
    }
    if (e.target.closest('[data-action="delete-bug"]')) {
      const btn = e.target.closest('[data-action="delete-bug"]');
      const id = btn.dataset.id;
      const confirmed = await Confirm.danger('确定要删除这个Bug模式吗？');
      if (confirmed) {
        appData.bugs = appData.bugs.filter(b => b.id !== id);
        saveData().then(() => renderBugs());
      }
    }
  });

  // 事件委托 - 技巧操作
  document.getElementById('tipsContent').addEventListener('click', async (e) => {
    // 展开/收起技巧
    if (e.target.closest('[data-action="toggle-tip"]')) {
      const target = e.target.closest('[data-action="toggle-tip"]');
      const card = target.closest('.tip-card');
      const body = card.querySelector('.tip-content');
      const tipId = target.dataset.id;

      body.classList.toggle('hidden');
      card.classList.toggle('collapsed');

      // 记录用户的独立展开/收起操作
      tipExpandState[tipId] = !card.classList.contains('collapsed');
      return;
    }
    if (e.target.closest('[data-action="edit-tip"]')) {
      const btn = e.target.closest('[data-action="edit-tip"]');
      const tip = appData.tips.find(t => t.id === btn.dataset.id);
      if (tip) {
        openEditTipModal(tip);
      }
      return;
    }
    if (e.target.closest('[data-action="delete-tip"]')) {
      const btn = e.target.closest('[data-action="delete-tip"]');
      const id = btn.dataset.id;
      const confirmed = await Confirm.danger('确定要删除这个技巧吗？');
      if (confirmed) {
        appData.tips = appData.tips.filter(t => t.id !== id);
        saveData().then(() => renderTips());
      }
    }
  });

  // 事件委托 - 环境操作
  document.getElementById('envContent').addEventListener('click', async (e) => {
    if (e.target.closest('[data-action="open-env"]')) {
      const btn = e.target.closest('[data-action="open-env"]');
      const env = appData.environments.find(e => e.id === btn.dataset.id);
      if (env && env.url) {
        let url = env.url.trim();

        // 检查是否是危险的协议
        const dangerousProtocols = ['javascript:', 'data:', 'vbscript:', 'file:', 'ftp:'];
        const lowerUrl = url.toLowerCase();
        if (dangerousProtocols.some(proto => lowerUrl.startsWith(proto))) {
          Toast.error('不支持的链接格式');
          return;
        }

        // 如果不是http/https，尝试添加https://
        if (!url.startsWith('http://') && !url.startsWith('https://')) {
          url = 'https://' + url;
        }

        try {
          new URL(url);
          chrome.tabs.create({ url: url });
        } catch (err) {
          Toast.error('链接格式无效');
        }
      }
    }
    if (e.target.closest('[data-action="edit-env"]')) {
      const btn = e.target.closest('[data-action="edit-env"]');
      const env = appData.environments.find(e => e.id === btn.dataset.id);
      if (env) {
        openEditEnvModal(env);
      }
    }
    if (e.target.closest('[data-action="delete-env"]')) {
      const btn = e.target.closest('[data-action="delete-env"]');
      const confirmed = await Confirm.danger('确定要删除这个环境吗？');
      if (confirmed) {
        appData.environments = appData.environments.filter(e => e.id !== btn.dataset.id);
        saveData().then(() => renderEnvironments());
      }
    }
  });
}

// ========== 批量保存清单/BUG/技巧到笔记 ==========

// 更新"保存选中"按钮的显示和数量
function updateSaveSelectedBtn() {
  // 获取当前激活的标签页
  const activeTab = document.querySelector('.tab-btn.active');
  if (!activeTab) return;

  const tabName = activeTab.dataset.tab;
  let btn = null;
  let count = 0;

  // 清单标签页
  if (tabName === 'checklist') {
    const batchActions = document.getElementById('checklistBatchActions');
    if (!batchActions) return;

    // 计算选中的测试项总数
    count = Object.values(batchSelection).reduce((sum, set) => sum + set.size, 0);

    // 显示或隐藏批量操作栏
    if (count > 0) {
      batchActions.style.display = 'flex';
      const saveBtn = document.getElementById('checklistSaveSelectedBtn');
      if (saveBtn) {
        saveBtn.textContent = `📝 保存选中(${count})`;
      }
    } else {
      batchActions.style.display = 'none';
    }
    return;
  }

  // Bug标签页
  if (tabName === 'bugs') {
    btn = document.getElementById('bugSaveSelectedBtn');
    if (btn) {
      count = document.querySelectorAll('#bugsContent .bug-checkbox:checked').length;
      if (count > 0) {
        btn.style.display = 'inline-block';
        btn.textContent = `📝 保存选中(${count})`;
      } else {
        btn.style.display = 'none';
      }
    }
    return;
  }

  // 技巧标签页
  if (tabName === 'tips') {
    btn = document.getElementById('tipSaveSelectedBtn');
    if (btn) {
      count = document.querySelectorAll('#tipsContent .tip-checkbox:checked').length;
      if (count > 0) {
        btn.style.display = 'inline-block';
        btn.textContent = `📝 保存选中(${count})`;
      } else {
        btn.style.display = 'none';
      }
    }
    return;
  }
}

// 处理批量保存
async function handleSaveSelected() {
  if (!noteAdapter || !noteAdapter.isConfigured()) {
    Toast.warning('请先配置笔记平台（在"同步"标签页中）');
    return;
  }

  const activeTab = document.querySelector('.tab-btn.active');
  if (!activeTab) return;

  const tabName = activeTab.dataset.tab;
  let items = [];
  let type = '';

  // 清单标签页 - 批量保存选中的测试项
  if (tabName === 'checklist') {
    // 收集所有选中的测试项，按清单分组
    let totalCount = 0;
    for (const [checklistId, itemIds] of Object.entries(batchSelection)) {
      const checklist = appData.checklists.find(c => c.id === checklistId);
      if (checklist && itemIds.size > 0) {
        const selectedItems = checklist.items.filter(item => itemIds.has(item.id));
        totalCount += selectedItems.length;
        // 保存整个清单（只包含选中的项）
        const checkListData = {
          ...checklist,
          items: selectedItems,
          title: `${checklist.title} (选中项)`
        };
        const result = await saveToNote('checklist', checkListData, { showToast: false });
        if (result) items.push(checkListData);
      }
    }

    if (totalCount === 0) {
      Toast.warning('请至少选择一项');
      return;
    }

    Toast.success(`已成功保存 ${items.length} 个清单的选中项到笔记`);
    return;
  }

  // Bug标签页
  if (tabName === 'bugs') {
    const checkedIds = Array.from(document.querySelectorAll('#bugsContent .bug-checkbox:checked'))
      .map(cb => cb.dataset.id);
    items = appData.bugs.filter(b => checkedIds.includes(b.id));
    type = 'bug';
  } else if (tabName === 'tips') {
    // 技巧标签页
    const checkedIds = Array.from(document.querySelectorAll('#tipsContent .tip-checkbox:checked'))
      .map(cb => cb.dataset.id);
    items = appData.tips.filter(t => checkedIds.includes(t.id));
    type = 'tip';
  }

  if (items.length === 0) {
    Toast.warning('请至少选择一项');
    return;
  }

  let successCount = 0;
  for (const item of items) {
    const result = await saveToNote(type, item, { showToast: false });
    if (result) successCount++;
  }

  if (successCount === items.length) {
    Toast.success(`已成功保存 ${successCount} 条数据到笔记`);
  } else if (successCount > 0) {
    Toast.warning(`已保存 ${successCount}/${items.length} 条数据`);
  } else {
    Toast.error('保存失败，请检查笔记平台配置');
  }
}

// ========== 弹窗管理 ==========

function initModals() {
  // 新建清单弹窗
  const checklistModal = document.getElementById('addChecklistModal');
  document.getElementById('addChecklistBtn').addEventListener('click', () => {
    clearChecklistForm();
    // 更新分类选择器（包含自定义分类）
    updateCategorySelect('checklist', document.getElementById('newChecklistCategory'));
    document.getElementById('checklistModalTitle').textContent = '新建测试清单';
    checklistModal.classList.add('show');
  });

  document.getElementById('cancelAddBtn').addEventListener('click', () => {
    checklistModal.classList.remove('show');
    clearChecklistForm();
  });

  document.getElementById('confirmAddBtn').addEventListener('click', async () => {
    const editId = document.getElementById('checklistEditId').value;
    const title = document.getElementById('newChecklistTitle').value.trim();
    const category = document.getElementById('newChecklistCategory').value;
    const itemsText = document.getElementById('newChecklistItems').value.trim();

    if (!title || !itemsText) {
      Toast.warning('请填写完整信息');
      return;
    }

    const items = itemsText.split('\n')
      .filter(line => line.trim())
      .map((line, index) => ({
        id: index + 1,
        text: line.trim(),
        done: false
      }));

    if (editId) {
      // 编辑模式：显示变更预览
      const existingChecklist = appData.checklists.find(c => c.id === editId);

      // 计算变更
      const changes = {
        titleChanged: existingChecklist.title !== title,
        categoryChanged: existingChecklist.category !== category,
        addedItems: [],
        removedItems: [],
        unchangedItems: []
      };

      // 分析测试项变更
      const existingTexts = new Set(existingChecklist.items.map(i => i.text));
      const newTexts = new Set(items.map(i => i.text));

      items.forEach(item => {
        if (!existingTexts.has(item.text)) {
          changes.addedItems.push(item.text);
        } else {
          changes.unchangedItems.push(item.text);
        }
      });

      existingChecklist.items.forEach(item => {
        if (!newTexts.has(item.text)) {
          changes.removedItems.push(item.text);
        }
      });

      // 如果有变更，显示确认对话框
      const hasChanges = changes.titleChanged || changes.categoryChanged ||
                        changes.addedItems.length > 0 || changes.removedItems.length > 0;

      if (hasChanges) {
        let changeSummary = '将进行以下变更：\n\n';

        if (changes.titleChanged) {
          changeSummary += `标题："${existingChecklist.title}" → "${title}"\n`;
        }

        if (changes.categoryChanged) {
          const oldCategory = appData.customCategories.checklist[existingChecklist.category] ||
                              categoryMap.checklist[existingChecklist.category] ||
                              (existingChecklist.category === 'custom' ? '自定义' : existingChecklist.category);
          const newCategory = appData.customCategories.checklist[category] ||
                            categoryMap.checklist[category] ||
                            (category === 'custom' ? '自定义' : category);
          changeSummary += `分类：${oldCategory} → ${newCategory}\n`;
        }

        if (changes.addedItems.length > 0) {
          changeSummary += `\n新增 ${changes.addedItems.length} 项：\n`;
          changes.addedItems.slice(0, 3).forEach(text => {
            changeSummary += `  + ${text}\n`;
          });
          if (changes.addedItems.length > 3) {
            changeSummary += `  ... 还有 ${changes.addedItems.length - 3} 项\n`;
          }
        }

        if (changes.removedItems.length > 0) {
          changeSummary += `\n删除 ${changes.removedItems.length} 项：\n`;
          changes.removedItems.slice(0, 3).forEach(text => {
            changeSummary += `  - ${text}\n`;
          });
          if (changes.removedItems.length > 3) {
            changeSummary += `  ... 还有 ${changes.removedItems.length - 3} 项\n`;
          }
        }

        if (changes.unchangedItems.length > 0) {
          changeSummary += `\n保留 ${changes.unchangedItems.length} 项\n`;
        }

        const confirmed = await Confirm.warning(changeSummary, {
          title: '确认编辑',
          okText: '确认保存',
          cancelText: '取消'
        });

        if (!confirmed) {
          return; // 用户取消
        }
      }

      // 应用变更
      const index = appData.checklists.findIndex(c => c.id === editId);
      if (index !== -1) {
        // 保留原有的勾选状态（通过文本匹配）
        items.forEach((item) => {
          const existingItem = existingChecklist.items.find(ei => ei.text === item.text);
          if (existingItem) {
            item.done = existingItem.done;
          }
        });
        appData.checklists[index] = { id: editId, title, category, items };
      }
    } else {
      // 新增模式
      appData.checklists.push({
        id: generateId('custom-'),
        title,
        category,
        items
      });
    }

    await saveData();
    checklistModal.classList.remove('show');
    clearChecklistForm();
    renderChecklists();
    Toast.success(editId ? '清单已更新' : '清单已创建');
  });

  // 添加环境弹窗
  const envModal = document.getElementById('addEnvModal');
  document.getElementById('addEnvBtn').addEventListener('click', () => {
    clearEnvForm();
    initEmojiPicker();
    document.getElementById('envModalTitle').textContent = '添加测试环境';
    document.getElementById('envEditId').value = '';
    envModal.classList.add('show');
  });

  document.getElementById('addEnvCategoryBtn').addEventListener('click', () => {
    openCategoryModal('env', '环境分类');
  });

  document.getElementById('cancelEnvBtn').addEventListener('click', () => {
    envModal.classList.remove('show');
    clearEnvForm();
  });

  document.getElementById('confirmEnvBtn').addEventListener('click', async () => {
    const editId = document.getElementById('envEditId').value;
    const name = document.getElementById('envName').value.trim();
    const url = document.getElementById('envUrl').value.trim();
    const account = document.getElementById('envAccount').value.trim();
    const category = document.getElementById('envCategory').value;
    const icon = document.getElementById('envIcon').value;
    const notes = document.getElementById('envNotes').value.trim();

    if (!name || !url) {
      Toast.warning('请填写环境名称和URL');
      return;
    }

    if (editId) {
      // 编辑模式：更新现有环境
      const index = appData.environments.findIndex(e => e.id === editId);
      if (index !== -1) {
        appData.environments[index] = { id: editId, name, url, account, category, icon, notes };
      }
    } else {
      // 新增模式：添加新环境
      appData.environments.push({
        id: generateId('env-'),
        name,
        url,
        account,
        category,
        icon,
        notes
      });
    }

    await saveData();
    envModal.classList.remove('show');
    clearEnvForm();
    const searchQuery = document.getElementById('envSearchInput')?.value || '';
    const cat = document.getElementById('envCategorySelect')?.value || 'all';
    renderEnvironments(cat, searchQuery);
  });

  // 环境分类选择
  document.getElementById('envCategorySelect')?.addEventListener('change', (e) => {
    const searchQuery = document.getElementById('envSearchInput')?.value || '';
    renderEnvironments(e.target.value, searchQuery);
  });

  // 环境搜索
  const envSearchInput = document.getElementById('envSearchInput');
  const envSearchClear = document.querySelector('.env-search-clear');
  if (envSearchInput) {
    let searchTimeout;
    envSearchInput.addEventListener('input', (e) => {
      clearTimeout(searchTimeout);
      // 显示/隐藏清空按钮
      envSearchClear.style.display = e.target.value ? 'block' : 'none';
      searchTimeout = setTimeout(() => {
        const category = document.getElementById('envCategorySelect')?.value || 'all';
        renderEnvironments(category, e.target.value);
      }, 200);
    });

    // 清空按钮点击事件
    if (envSearchClear) {
      envSearchClear.addEventListener('click', () => {
        envSearchInput.value = '';
        envSearchClear.style.display = 'none';
        const category = document.getElementById('envCategorySelect')?.value || 'all';
        renderEnvironments(category, '');
        envSearchInput.focus();
      });
    }
  }

  // 环境批量操作 - 全选/取消全选
  document.getElementById('envSelectAll')?.addEventListener('change', (e) => {
    const checkboxes = document.querySelectorAll('.env-checkbox');
    if (e.target.checked) {
      checkboxes.forEach(cb => {
        cb.checked = true;
        selectedEnvIds.add(cb.dataset.id);
        const card = cb.closest('.env-card');
        if (card) card.classList.add('selected');
      });
    } else {
      checkboxes.forEach(cb => {
        cb.checked = false;
        selectedEnvIds.clear();
        const card = cb.closest('.env-card');
        if (card) card.classList.remove('selected');
      });
    }
    updateEnvBulkActionsBar();
  });

  // 环境批量操作 - 批量删除
  document.getElementById('bulkDeleteEnvsBtn')?.addEventListener('click', async () => {
    if (selectedEnvIds.size === 0) return;
    const confirmed = await Confirm.danger(`确定要删除选中的 ${selectedEnvIds.size} 个环境吗？`);
    if (confirmed) {
      appData.environments = appData.environments.filter(e => !selectedEnvIds.has(e.id));
      selectedEnvIds.clear();
      await saveData();
      const searchQuery = document.getElementById('envSearchInput')?.value || '';
      const category = document.getElementById('envCategorySelect')?.value || 'all';
      renderEnvironments(category, searchQuery);
    }
  });

  // 环境批量操作 - 批量改分类
  document.getElementById('bulkChangeEnvCategoryBtn')?.addEventListener('click', () => {
    if (selectedEnvIds.size === 0) return;
    document.getElementById('bulkEnvCategoryCount').textContent = selectedEnvIds.size;
    document.getElementById('bulkEnvCategoryModal').classList.add('show');
  });

  // 批量改环境分类弹窗 - 确定
  document.getElementById('confirmBulkEnvCategoryBtn')?.addEventListener('click', async () => {
    const newCategory = document.getElementById('bulkEnvCategorySelect').value;
    if (selectedEnvIds.size === 0) return;

    appData.environments.forEach(e => {
      if (selectedEnvIds.has(e.id)) {
        e.category = newCategory;
      }
    });

    selectedEnvIds.clear();
    await saveData();
    document.getElementById('bulkEnvCategoryModal').classList.remove('show');
    const searchQuery = document.getElementById('envSearchInput')?.value || '';
    const category = document.getElementById('envCategorySelect')?.value || 'all';
    renderEnvironments(category, searchQuery);
    Toast.success('批量修改分类成功');
  });

  // 批量改环境分类弹窗 - 取消
  document.getElementById('cancelBulkEnvCategoryBtn')?.addEventListener('click', () => {
    document.getElementById('bulkEnvCategoryModal').classList.remove('show');
  });

  // 环境拖拽排序
  let draggedEnv = null;

  document.getElementById('envContent').addEventListener('dragstart', (e) => {
    const card = e.target.closest('.env-card');
    if (card) {
      draggedEnv = card;
      card.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setDragImage(card, 0, 0);
    }
  });

  document.getElementById('envContent').addEventListener('dragend', (e) => {
    const card = e.target.closest('.env-card');
    if (card) {
      card.classList.remove('dragging');
      document.querySelectorAll('.env-card').forEach(c => c.classList.remove('drag-over'));
      draggedEnv = null;
    }
  });

  document.getElementById('envContent').addEventListener('dragover', (e) => {
    e.preventDefault();
    const card = e.target.closest('.env-card');
    if (card && draggedEnv && card !== draggedEnv) {
      card.classList.add('drag-over');
    }
  });

  document.getElementById('envContent').addEventListener('dragleave', (e) => {
    const card = e.target.closest('.env-card');
    if (card) {
      card.classList.remove('drag-over');
    }
  });

  document.getElementById('envContent').addEventListener('drop', async (e) => {
    e.preventDefault();
    const targetCard = e.target.closest('.env-card');
    if (targetCard && draggedEnv && targetCard !== draggedEnv) {
      const draggedId = draggedEnv.dataset.id;
      const targetId = targetCard.dataset.id;

      // 找到两个环境的索引
      const draggedIndex = appData.environments.findIndex(e => e.id === draggedId);
      const targetIndex = appData.environments.findIndex(e => e.id === targetId);

      if (draggedIndex !== -1 && targetIndex !== -1) {
        // 移动数组元素
        const [removed] = appData.environments.splice(draggedIndex, 1);
        appData.environments.splice(targetIndex, 0, removed);

        await saveData();
        const searchQuery = document.getElementById('envSearchInput')?.value || '';
        const category = document.getElementById('envCategorySelect')?.value || 'all';
        renderEnvironments(category, searchQuery);
      }
    }
  });

  // 添加Bug弹窗
  const bugModal = document.getElementById('addBugModal');
  document.getElementById('addBugBtn').addEventListener('click', () => {
    clearBugForm();
    // 更新分类选择器（包含自定义分类）
    updateCategorySelect('bug', document.getElementById('bugCategory'));
    document.getElementById('bugModalTitle').textContent = '添加Bug模式';
    bugModal.classList.add('show');
  });

  document.getElementById('cancelBugBtn').addEventListener('click', () => {
    bugModal.classList.remove('show');
    clearBugForm();
  });

  document.getElementById('confirmBugBtn').addEventListener('click', async () => {
    const editId = document.getElementById('bugEditId').value;
    const title = document.getElementById('bugTitle').value.trim();
    const category = document.getElementById('bugCategory').value;
    const description = document.getElementById('bugDescription').value.trim();
    const examplesText = document.getElementById('bugExamples').value.trim();
    const solution = document.getElementById('bugSolution').value.trim();

    if (!title || !description) {
      Toast.warning('请填写Bug标题和描述');
      return;
    }

    const examples = examplesText ? examplesText.split('\n').filter(l => l.trim()) : [];

    if (editId) {
      // 编辑模式：更新现有Bug
      const index = appData.bugs.findIndex(b => b.id === editId);
      if (index !== -1) {
        appData.bugs[index] = { id: editId, title, category, description, examples, solution };
      }
    } else {
      // 新增模式
      appData.bugs.push({
        id: generateId('bug-'),
        title,
        category,
        description,
        examples,
        solution
      });
    }

    await saveData();
    bugModal.classList.remove('show');
    clearBugForm();
    renderBugs();
  });

  // 添加技巧弹窗
  const tipModal = document.getElementById('addTipModal');
  document.getElementById('addTipBtn').addEventListener('click', () => {
    clearTipForm();
    // 更新分类选择器（包含自定义分类）
    updateCategorySelect('tip', document.getElementById('tipCategory'));
    document.getElementById('tipModalTitle').textContent = '添加测试技巧';
    tipModal.classList.add('show');
    // 初始化富文本编辑器
    initRichEditor('tipContentEditor');
  });

  document.getElementById('cancelTipBtn').addEventListener('click', () => {
    tipModal.classList.remove('show');
    clearTipForm();
  });

  document.getElementById('confirmTipBtn').addEventListener('click', async () => {
    const editId = document.getElementById('tipEditId').value;
    const title = document.getElementById('tipTitle').value.trim();
    const category = document.getElementById('tipCategory').value;
    const editor = document.getElementById('tipContentEditor');
    const content = editor.innerHTML.trim();

    if (!title || !content || content === '<br>') {
      Toast.warning('请填写技巧标题和内容');
      return;
    }

    if (editId) {
      // 编辑模式：更新现有技巧
      const index = appData.tips.findIndex(t => t.id === editId);
      if (index !== -1) {
        appData.tips[index] = { id: editId, title, category, content };
      }
    } else {
      // 新增模式
      appData.tips.push({
        id: generateId('tip-'),
        title,
        category,
        content
      });
    }

    await saveData();
    tipModal.classList.remove('show');
    clearTipForm();
    renderTips();
  });

  // 计时器弹窗
  const timerModal = document.getElementById('timerModal');
  document.getElementById('startTimerBtn').addEventListener('click', startTimer);
  document.getElementById('pauseTimerBtn').addEventListener('click', pauseTimer);
  document.getElementById('resumeTimerBtn').addEventListener('click', resumeTimer);
  document.getElementById('stopTimerBtn').addEventListener('click', stopTimer);
  document.getElementById('closeTimerBtn').addEventListener('click', async () => {
    if (timerRunning) {
      const confirmed = await Confirm.warning('计时器正在运行，确定要关闭吗？');
      if (confirmed) {
        stopTimer();
        timerModal.classList.remove('show');
      }
    } else {
      timerModal.classList.remove('show');
    }
  });

  // 点击遮罩关闭
  [checklistModal, envModal, bugModal, tipModal, timerModal,
   document.getElementById('dataGeneratorModal'),
   document.getElementById('elementPickerModal'),
   document.getElementById('addQuicklinkModal'),
   document.getElementById('addArticleModal'),
   document.getElementById('bulkArticleCategoryModal'),
   document.getElementById('exportSelectModal')].forEach(modal => {
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          modal.classList.remove('show');
        }
      });
    }
  });

  // ========== 快捷方式弹窗 ==========
  const quicklinkModal = document.getElementById('addQuicklinkModal');
  document.getElementById('addQuicklinkBtn').addEventListener('click', () => {
    clearQuicklinkForm();
    initEmojiPicker();
    document.getElementById('quicklinkModalTitle').textContent = '添加快捷方式';
    document.getElementById('quicklinkEditId').value = '';
    quicklinkModal.classList.add('show');
  });

  document.getElementById('addQuicklinkCategoryBtn').addEventListener('click', () => {
    openCategoryModal('quicklink', '快捷方式分类');
  });

  document.getElementById('cancelQuicklinkBtn').addEventListener('click', () => {
    quicklinkModal.classList.remove('show');
    clearQuicklinkForm();
  });

  document.getElementById('confirmQuicklinkBtn').addEventListener('click', async () => {
    const editId = document.getElementById('quicklinkEditId').value;
    const name = document.getElementById('quicklinkName').value.trim();
    const url = document.getElementById('quicklinkUrl').value.trim();
    const icon = document.getElementById('quicklinkIcon').value;
    const category = document.getElementById('quicklinkCategory').value;

    if (!name || !url) {
      Toast.warning('请填写名称和链接地址');
      return;
    }

    // 简单验证URL格式
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      Toast.error('请输入有效的链接地址（以 http:// 或 https:// 开头）');
      return;
    }

    if (editId) {
      // 编辑模式
      const index = appData.quicklinks.findIndex(q => q.id === editId);
      if (index !== -1) {
        appData.quicklinks[index] = { id: editId, name, url, icon, category };
      }
    } else {
      // 新增模式
      appData.quicklinks.push({
        id: generateId('ql-'),
        name,
        url,
        icon,
        category
      });
    }

    await saveData();
    quicklinkModal.classList.remove('show');
    clearQuicklinkForm();
    renderQuicklinks();
  });

  // ========== 文章收藏弹窗 ==========
  const articleModal = document.getElementById('addArticleModal');
  document.getElementById('addArticleBtn').addEventListener('click', () => {
    clearArticleForm();
    updateArticleCategorySelect();
    document.getElementById('articleModalTitle').textContent = '添加文章收藏';
    articleModal.classList.add('show');
  });

  // 添加文章分类
  document.getElementById('addArticleCategoryBtn').addEventListener('click', () => {
    const modal = document.getElementById('addCategoryModal');
    document.getElementById('categoryModalTitle').textContent = '添加文章分类';
    modal.dataset.categoryType = 'article';
    modal.classList.add('show');
  });

  document.getElementById('cancelArticleBtn').addEventListener('click', () => {
    articleModal.classList.remove('show');
    clearArticleForm();
  });

  document.getElementById('confirmArticleBtn').addEventListener('click', async () => {
    const editId = document.getElementById('articleEditId').value;
    const title = document.getElementById('articleTitle').value.trim();
    const url = document.getElementById('articleUrl').value.trim();
    const category = document.getElementById('articleCategory').value;
    const notes = document.getElementById('articleNotes').value.trim();

    if (!title || !url) {
      Toast.warning('请填写标题和链接地址');
      return;
    }

    // 验证URL格式
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      Toast.error('请输入有效的链接地址（以 http:// 或 https:// 开头）');
      return;
    }

    if (editId) {
      // 编辑模式
      const index = appData.articles.findIndex(a => a.id === editId);
      if (index !== -1) {
        appData.articles[index] = {
          id: editId,
          title,
          url,
          category,
          notes,
          createdAt: appData.articles[index].createdAt,
          updatedAt: new Date().toISOString()
        };
      }
    } else {
      // 新增模式
      appData.articles.push({
        id: generateId('art-'),
        title,
        url,
        category,
        notes,
        createdAt: new Date().toISOString()
      });
    }

    await saveData();
    articleModal.classList.remove('show');
    clearArticleForm();
    const currentCategory = document.getElementById('articleCategorySelect')?.value || 'all';
    const searchQuery = document.getElementById('articleSearchInput')?.value || '';
    renderArticles(currentCategory, searchQuery);
    Toast.success(editId ? '文章已更新' : '文章已添加');
  });

  // 批量改文章分类
  document.getElementById('bulkChangeArticleCategoryBtn').addEventListener('click', () => {
    document.getElementById('bulkArticleCategoryCount').textContent = selectedArticleIds.size;
    updateBulkArticleCategorySelect();
    document.getElementById('bulkArticleCategoryModal').classList.add('show');
  });

  document.getElementById('cancelBulkArticleCategoryBtn').addEventListener('click', () => {
    document.getElementById('bulkArticleCategoryModal').classList.remove('show');
  });

  document.getElementById('confirmBulkArticleCategoryBtn').addEventListener('click', async () => {
    const newCategory = document.getElementById('bulkArticleCategorySelect').value;
    appData.articles.forEach(article => {
      if (selectedArticleIds.has(article.id)) {
        article.category = newCategory;
      }
    });
    selectedArticleIds.clear();
    await saveData();
    document.getElementById('bulkArticleCategoryModal').classList.remove('show');
    const currentCategory = document.getElementById('articleCategorySelect')?.value || 'all';
    const searchQuery = document.getElementById('articleSearchInput')?.value || '';
    renderArticles(currentCategory, searchQuery);
    Toast.success('分类已修改');
  });

  // 文章全选
  document.getElementById('articleSelectAll')?.addEventListener('change', (e) => {
    const checkboxes = document.querySelectorAll('.article-checkbox');
    const visibleCards = document.querySelectorAll('.article-card');
    if (e.target.checked) {
      visibleCards.forEach(card => {
        const id = card.dataset.id;
        selectedArticleIds.add(id);
        const cb = card.querySelector('.article-checkbox');
        if (cb) cb.checked = true;
        card.classList.add('selected');
      });
    } else {
      visibleCards.forEach(card => {
        const id = card.dataset.id;
        selectedArticleIds.delete(id);
        const cb = card.querySelector('.article-checkbox');
        if (cb) cb.checked = false;
        card.classList.remove('selected');
      });
    }
    updateArticleBulkActionsBar();
  });

  // 文章分类选择
  document.getElementById('articleCategorySelect')?.addEventListener('change', (e) => {
    const searchQuery = document.getElementById('articleSearchInput')?.value || '';
    renderArticles(e.target.value, searchQuery);
  });

  // 文章搜索
  let articleSearchTimeout;
  const articleSearchInput = document.getElementById('articleSearchInput');
  const articleSearchClearBtn = document.getElementById('articleSearchClearBtn');
  const articleSearchWrapper = document.querySelector('.search-input-wrapper');

  // 更新清空按钮显示状态
  function updateArticleSearchClearBtn() {
    if (articleSearchWrapper) {
      if (articleSearchInput && articleSearchInput.value.length > 0) {
        articleSearchWrapper.classList.add('has-value');
      } else {
        articleSearchWrapper.classList.remove('has-value');
      }
    }
  }

  // 初始化时更新清空按钮状态
  updateArticleSearchClearBtn();

  // 搜索输入事件
  articleSearchInput?.addEventListener('input', (e) => {
    updateArticleSearchClearBtn();
    clearTimeout(articleSearchTimeout);
    articleSearchTimeout = setTimeout(() => {
      const category = document.getElementById('articleCategorySelect')?.value || 'all';
      renderArticles(category, e.target.value);
    }, 300);
  });

  // 清空按钮点击事件
  articleSearchClearBtn?.addEventListener('click', () => {
    if (articleSearchInput) {
      articleSearchInput.value = '';
      updateArticleSearchClearBtn();
      const category = document.getElementById('articleCategorySelect')?.value || 'all';
      renderArticles(category, '');
      articleSearchInput.focus();
    }
  });

  // 批量删除文章
  document.getElementById('bulkDeleteArticlesBtn')?.addEventListener('click', async () => {
    const confirmed = await Confirm.danger(`确定要删除选中的 ${selectedArticleIds.size} 篇文章吗？`);
    if (confirmed) {
      appData.articles = appData.articles.filter(a => !selectedArticleIds.has(a.id));
      selectedArticleIds.clear();
      await saveData();
      const currentCategory = document.getElementById('articleCategorySelect')?.value || 'all';
      const searchQuery = document.getElementById('articleSearchInput')?.value || '';
      renderArticles(currentCategory, searchQuery);
      Toast.success('文章已删除');
    }
  });
}


function clearEnvForm() {
  document.getElementById('envName').value = '';
  document.getElementById('envUrl').value = '';
  document.getElementById('envAccount').value = '';
  document.getElementById('envCategory').value = 'test';
  document.getElementById('envIcon').value = '🌐';
  document.getElementById('envSelectedEmoji').textContent = '🌐';
  document.getElementById('envNotes').value = '';
  document.getElementById('envEditId').value = '';
}

function openEditEnvModal(env) {
  initEmojiPicker();
  document.getElementById('envModalTitle').textContent = '编辑测试环境';
  document.getElementById('envEditId').value = env.id;
  document.getElementById('envName').value = env.name || '';
  document.getElementById('envUrl').value = env.url || '';
  document.getElementById('envAccount').value = env.account || '';
  document.getElementById('envCategory').value = env.category || 'test';
  document.getElementById('envIcon').value = env.icon || '🌐';
  document.getElementById('envSelectedEmoji').textContent = env.icon || '🌐';
  document.getElementById('envNotes').value = env.notes || '';
  document.getElementById('addEnvModal').classList.add('show');
}

// 打开添加分类弹窗
function openCategoryModal(type, title) {
  const modal = document.getElementById('addCategoryModal');
  document.getElementById('categoryModalTitle').textContent = `添加${title}`;
  modal.dataset.categoryType = type;
  modal.classList.add('show');
}

function clearChecklistForm() {
  document.getElementById('newChecklistTitle').value = '';
  document.getElementById('newChecklistItems').value = '';
  document.getElementById('newChecklistCategory').value = 'user';
  document.getElementById('checklistEditId').value = '';
}

function openEditChecklistModal(checklist) {
  // 更新分类选择器（包含自定义分类）
  updateCategorySelect('checklist', document.getElementById('newChecklistCategory'));
  document.getElementById('checklistModalTitle').textContent = '编辑测试清单';
  document.getElementById('checklistEditId').value = checklist.id;
  document.getElementById('newChecklistTitle').value = checklist.title || '';
  document.getElementById('newChecklistCategory').value = checklist.category || 'custom';
  document.getElementById('newChecklistItems').value = checklist.items.map(i => i.text).join('\n') || '';
  document.getElementById('addChecklistModal').classList.add('show');
}

function clearBugForm() {
  document.getElementById('bugTitle').value = '';
  document.getElementById('bugDescription').value = '';
  document.getElementById('bugExamples').value = '';
  document.getElementById('bugSolution').value = '';
  document.getElementById('bugCategory').value = 'form';
  document.getElementById('bugEditId').value = '';
}

function openEditBugModal(bug) {
  // 更新分类选择器（包含自定义分类）
  updateCategorySelect('bug', document.getElementById('bugCategory'));
  document.getElementById('bugModalTitle').textContent = '编辑Bug模式';
  document.getElementById('bugEditId').value = bug.id;
  document.getElementById('bugTitle').value = bug.title || '';
  document.getElementById('bugCategory').value = bug.category || 'form';
  document.getElementById('bugDescription').value = bug.description || '';
  document.getElementById('bugExamples').value = (bug.examples || []).join('\n');
  document.getElementById('bugSolution').value = bug.solution || '';
  document.getElementById('addBugModal').classList.add('show');
}

function clearTipForm() {
  document.getElementById('tipTitle').value = '';
  document.getElementById('tipContentEditor').innerHTML = '';
  document.getElementById('tipContent').value = '';
  document.getElementById('tipCategory').value = 'network';
  document.getElementById('tipEditId').value = '';
}

// 初始化富文本编辑器
function initRichEditor(editorId) {
  const editor = document.getElementById(editorId);
  if (!editor) return;

  // 工具栏按钮点击事件
  const toolbar = editor.parentElement.querySelector('.rich-editor-toolbar');
  if (!toolbar) return;

  toolbar.addEventListener('click', (e) => {
    const btn = e.target.closest('.editor-btn');
    if (!btn) return;

    e.preventDefault();
    const command = btn.dataset.command;
    const value = btn.dataset.value || null;

    if (command === 'formatBlock') {
      document.execCommand(command, false, `<${value}>`);
    } else {
      document.execCommand(command, false, value);
    }

    editor.focus();
  });
}

// 将纯文本内容转换为HTML格式（用于兼容旧数据）
function textToHtml(text) {
  if (!text) return '';
  // 检测是否已经是HTML格式
  if (text.includes('<') && text.includes('>')) {
    // 清理HTML：只允许安全的标签
    return sanitizeHtml(text);
  }
  // 纯文本转换：将换行符转换为<br>，并转义HTML字符
  return escapeHtml(text).replace(/\n/g, '<br>');
}

// 清理HTML，只保留安全的标签
function sanitizeHtml(html) {
  // 先移除危险标签（iframe, script, object等）和javascript:协议
  // 使用正则替换避免innerHTML解析时触发CSP
  let cleaned = html
    // 移除script标签及其内容
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    // 移除iframe标签
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
    .replace(/<iframe[^>]*>/gi, '')
    // 移除object标签
    .replace(/<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi, '')
    // 移除embed标签
    .replace(/<embed[^>]*>/gi, '')
    // 移除link标签（可能引入外部资源）
    .replace(/<link\b[^<]*(?:(?!\/>)[^<]*)*\/?>/gi, '')
    // 移除所有事件处理器属性（onclick, onerror, onload等）
    .replace(/\s+on\w+\s*=\s*["'][^"']*["']/gi, '')
    .replace(/\s+on\w+\s*=\s*[^\s>]+/gi, '')
    // 移除img标签中的src属性（可能导致onerror触发）
    .replace(/<img\b[^>]*src[^>]*>/gi, '<img>')
    // 移除style标签中的javascript:
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, (match) => {
      return match.replace(/javascript:[^"'\s]*/gi, '').replace(/expression\([^)]*\)/gi, '');
    })
    // 移除a标签中的javascript:和data:协议
    .replace(/<a\b([^>]*)href=["'](?:javascript:|data:)[^"']*["']([^>]*)>/gi, '<a$1href="#"$2>')
    .replace(/<a\b([^>]*)href=["']javascript:[^"']*["']([^>]*)>/gi, '<a$1href="#"$2>');

  // 创建临时div来解析HTML
  const temp = document.createElement('div');
  temp.innerHTML = cleaned;

  // 白名单允许的标签
  const allowedTags = ['B', 'I', 'STRONG', 'EM', 'U', 'S', 'STRIKE', 'BR', 'P', 'DIV', 'SPAN', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'LI', 'PRE', 'CODE', 'BLOCKQUOTE', 'A'];

  // 递归清理节点
  function cleanNode(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      return;
    }

    if (node.nodeType === Node.ELEMENT_NODE) {
      const tagName = node.tagName;

      // 检查标签是否在白名单中
      if (!allowedTags.includes(tagName)) {
        // 不允许的标签，移除但保留文本内容
        while (node.firstChild) {
          node.parentNode.insertBefore(node.firstChild, node);
        }
        node.parentNode.removeChild(node);
        return;
      }

      // 移除所有事件处理器属性和危险属性
      const attrs = node.attributes;
      for (let i = attrs.length - 1; i >= 0; i--) {
        const attr = attrs[i];
        const attrName = attr.name.toLowerCase();

        // 移除事件处理器
        if (attrName.startsWith('on')) {
          node.removeAttribute(attr.name);
          continue;
        }

        // 对于a标签，只允许href属性（且检查协议）
        if (tagName === 'A' && attrName === 'href') {
          const href = attr.value.toLowerCase();
          if (href.startsWith('javascript:') || href.startsWith('data:')) {
            node.removeAttribute(attr.name);
            node.setAttribute('href', '#');
          }
          continue;
        }

        // 移除其他危险属性
        if (attrName === 'src' || attrName === 'style' || attrName === 'class' || attrName === 'id') {
          // class和id是安全的，保留；src移除
          if (attrName === 'src') {
            node.removeAttribute(attr.name);
          }
          continue;
        }

        // 移除不在白名单中的属性
        node.removeAttribute(attr.name);
      }

      // 递归处理子节点
      const children = Array.from(node.childNodes);
      children.forEach(child => cleanNode(child));
    }
  }

  // 处理所有子节点
  Array.from(temp.childNodes).forEach(child => cleanNode(child));

  return temp.innerHTML;
}

function openEditTipModal(tip) {
  // 更新分类选择器（包含自定义分类）
  updateCategorySelect('tip', document.getElementById('tipCategory'));
  document.getElementById('tipModalTitle').textContent = '编辑测试技巧';
  document.getElementById('tipEditId').value = tip.id;
  document.getElementById('tipTitle').value = tip.title || '';
  document.getElementById('tipCategory').value = tip.category || 'network';
  // 加载内容到富文本编辑器（自动转换纯文本）
  document.getElementById('tipContentEditor').innerHTML = textToHtml(tip.content) || '';
  document.getElementById('tipContent').value = tip.content || '';
  document.getElementById('addTipModal').classList.add('show');
  // 初始化富文本编辑器
  initRichEditor('tipContentEditor');
}

// ========== 工具箱 ==========

function initTools() {
  // 工具卡片点击
  document.querySelectorAll('.tool-card').forEach(card => {
    card.addEventListener('click', () => {
      const tool = card.dataset.tool;
      switch (tool) {
        case 'dataGenerator':
          openDataGenerator();
          break;
        case 'elementPicker':
          openElementPicker();
          break;
        case 'formAnalyzer':
          analyzeForm();
          break;
        case 'apiList':
          extractApiList();
          break;
        case 'colorPicker':
          pickColors();
          break;
        case 'timer':
          openTimer();
          break;
      }
    });
  });

  // 数据生成器
  document.querySelectorAll('.data-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      generateData(btn.dataset.type);
    });
  });

  document.getElementById('copyGeneratedBtn').addEventListener('click', () => {
    const data = document.getElementById('generatedData').textContent;
    if (data && data !== '点击上方按钮生成数据') {
      navigator.clipboard.writeText(data);
      Toast.success('已复制', 1500);
    }
  });

  document.getElementById('closeDataGenBtn').addEventListener('click', () => {
    document.getElementById('dataGeneratorModal').classList.remove('show');
  });

  // 元素选择器
  document.getElementById('startPickerBtn').addEventListener('click', startElementPicker);
  document.getElementById('stopPickerBtn').addEventListener('click', stopElementPicker);
  document.getElementById('copySelectorBtn').addEventListener('click', copySelectors);
  document.getElementById('closePickerBtn').addEventListener('click', () => {
    document.getElementById('elementPickerModal').classList.remove('show');
    stopElementPicker();
  });
}

function openDataGenerator() {
  document.getElementById('dataGeneratorModal').classList.add('show');
}

function generateData(type) {
  let result = '';

  switch (type) {
    case 'phone':
      result = '13' + Math.floor(Math.random() * 10) +
               Math.floor(Math.random() * 1000000000).toString().padStart(9, '0');
      break;
    case 'idcard':
      result = generateIDCard();
      break;
    case 'email':
      const names = ['test', 'demo', 'user', 'sample'];
      const domains = ['qq.com', '163.com', 'gmail.com', 'outlook.com'];
      result = names[Math.floor(Math.random() * names.length)] +
               Math.floor(Math.random() * 1000) + '@' +
               domains[Math.floor(Math.random() * domains.length)];
      break;
    case 'name':
      const surnames = ['张', '李', '王', '刘', '陈', '杨', '赵', '黄', '周', '吴'];
      const names2 = ['伟', '芳', '娜', '敏', '静', '强', '磊', '洋', '艳', '勇'];
      result = surnames[Math.floor(Math.random() * surnames.length)] +
               names2[Math.floor(Math.random() * names2.length)];
      break;
    case 'address':
      const cities = ['北京市', '上海市', '广州市', '深圳市', '杭州市'];
      const districts = ['朝阳区', '海淀区', '浦东新区', '南山区', '西湖区'];
      result = cities[Math.floor(Math.random() * cities.length)] +
               districts[Math.floor(Math.random() * districts.length)] +
               Math.floor(Math.random() * 100 + 1) + '号';
      break;
    case 'company':
      const prefixes = ['北京', '上海', '深圳', '杭州'];
      const types = ['科技有限公司', '网络科技有限公司', '信息技术有限公司'];
      const companyNames = ['创新', '未来', '智慧', '云端', '数字'];
      result = prefixes[Math.floor(Math.random() * prefixes.length)] +
               companyNames[Math.floor(Math.random() * companyNames.length)] +
               types[Math.floor(Math.random() * types.length)];
      break;
    case 'date':
      const date = new Date();
      date.setDate(date.getDate() + Math.floor(Math.random() * 365));
      result = date.toISOString().split('T')[0];
      break;
    case 'number':
      result = Math.floor(Math.random() * 10000).toString();
      break;
    case 'uuid':
      result = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = Math.random() * 16 | 0;
        return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
      });
      break;
    case 'ip':
      result = Math.floor(Math.random() * 255) + '.' +
               Math.floor(Math.random() * 255) + '.' +
               Math.floor(Math.random() * 255) + '.' +
               Math.floor(Math.random() * 255);
      break;
  }

  document.getElementById('generatedData').textContent = result;
}

function generateIDCard() {
  // 简化的身份证生成（仅用于测试）
  const area = Math.floor(Math.random() * 900000 + 100000); // 地区码
  const birth = new Date(Math.random() * (Date.now() - 18 * 365 * 24 * 60 * 60 * 1000));
  const year = birth.getFullYear();
  const month = (birth.getMonth() + 1).toString().padStart(2, '0');
  const day = birth.getDate().toString().padStart(2, '0');
  const seq = Math.floor(Math.random() * 1000).toString().padStart(3, '0');

  // 确保年份是4位数字
  const yearStr = year.toString().padStart(4, '0');
  const base = area.toString() + yearStr + month + day + seq;

  // 简单校验码计算
  let sum = 0;
  const weights = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
  for (let i = 0; i < 17; i++) {
    const digit = parseInt(base[i]);
    if (!isNaN(digit)) {
      sum += digit * weights[i];
    }
  }
  const checkCodes = ['1', '0', 'X', '9', '8', '7', '6', '5', '4', '3', '2'];
  const checkCode = checkCodes[sum % 11] || '1';

  return base + checkCode;
}

// 元素选择器注入脚本
function getElementPickerScript() {
  window.testingKnowledgePickerActive = true;
  window.testingKnowledgeOverlay = document.createElement('div');
  window.testingKnowledgeOverlay.style.cssText =
    'position: fixed; top: 0; left: 0; width: 100%; height: 100%; pointer-events: none; z-index: 999999;';
  document.body.appendChild(window.testingKnowledgeOverlay);

  function handleMouseOver(e) {
    if (!window.testingKnowledgePickerActive) return;
    e.preventDefault();
    e.stopPropagation();
    const target = e.target;
    target.style.outline = '2px solid #4A90D9';
    target.style.outlineOffset = '2px';
  }

  function handleMouseOut(e) {
    if (!window.testingKnowledgePickerActive) return;
    e.target.style.outline = '';
    e.target.style.outlineOffset = '';
  }

  function handleClick(e) {
    if (!window.testingKnowledgePickerActive) return;
    e.preventDefault();
    e.stopPropagation();

    const target = e.target;
    const css = getCssSelector(target);
    const xpath = getXPath(target);

    window.testingPickerResult = { css: css, xpath: xpath };
    window.postMessage({ type: 'ELEMENT_PICKED', css: css, xpath: xpath }, '*');

    stopPicker();
  }

  function getCssSelector(el) {
    if (el.id) return '#' + el.id;
    const path = [];
    while (el && el.nodeType === Node.ELEMENT_NODE) {
      let selector = el.nodeName.toLowerCase();
      if (el.className) {
        selector += '.' + el.className.toString().split(' ').join('.');
      }
      path.unshift(selector);
      el = el.parentElement;
    }
    return path.join(' > ');
  }

  function getXPath(el) {
    const parts = [];
    while (el && el.nodeType === Node.ELEMENT_NODE) {
      let index = 1;
      let sibling = el.previousSibling;
      while (sibling) {
        if (sibling.nodeType === Node.ELEMENT_NODE && sibling.nodeName === el.nodeName) {
          index++;
        }
        sibling = sibling.previousSibling;
      }
      parts.push(el.nodeName.toLowerCase() + '[' + index + ']');
      el = el.parentElement;
    }
    return '/' + parts.reverse().join('/');
  }

  function stopPicker() {
    window.testingKnowledgePickerActive = false;
    document.removeEventListener('mouseover', handleMouseOver, true);
    document.removeEventListener('mouseout', handleMouseOut, true);
    document.removeEventListener('click', handleClick, true);

    document.querySelectorAll('[style*="outline"]').forEach(function(el) {
      el.style.outline = '';
      el.style.outlineOffset = '';
    });

    if (window.testingKnowledgeOverlay) {
      window.testingKnowledgeOverlay.remove();
    }
  }

  document.addEventListener('mouseover', handleMouseOver, true);
  document.addEventListener('mouseout', handleMouseOut, true);
  document.addEventListener('click', handleClick, true);

  window.stopElementPicker = stopPicker;
}

function openElementPicker() {
  document.getElementById('elementPickerModal').classList.add('show');
}

async function startElementPicker() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tabs[0]) {
    Toast.error('无法获取当前标签页');
    return;
  }
  const success = await safeExecuteScript(tabs[0].id, getElementPickerScript);
  if (success) {
    document.getElementById('startPickerBtn').style.display = 'none';
    document.getElementById('stopPickerBtn').style.display = 'inline-block';
  }
}

function stopElementPicker() {
  chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
    if (!tabs[0]) return;
    await safeExecuteScript(tabs[0].id, () => {
      if (window.stopElementPicker) {
        window.stopElementPicker();
      }
    });
    document.getElementById('startPickerBtn').style.display = 'inline-block';
    document.getElementById('stopPickerBtn').style.display = 'none';
  });
}

function copySelectors() {
  const css = document.getElementById('cssSelector').value;
  const xpath = document.getElementById('xpathSelector').value;

  if (css || xpath) {
    navigator.clipboard.writeText(`CSS: ${css}\nXPath: ${xpath}`);
    Toast.success('已复制选择器');
  }
}

// 监听来自内容脚本的消息
window.addEventListener('message', (e) => {
  if (e.data.type === 'ELEMENT_PICKED') {
    document.getElementById('cssSelector').value = e.data.css;
    document.getElementById('xpathSelector').value = e.data.xpath;
    document.getElementById('pickerResult').style.display = 'block';
    document.getElementById('startPickerBtn').style.display = 'inline-block';
    document.getElementById('stopPickerBtn').style.display = 'none';
  }
});

function analyzeForm() {
  chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
    if (!tabs[0]) {
      Toast.error('无法获取当前标签页');
      return;
    }
    const result = await safeExecuteScript(tabs[0].id, () => {
      const forms = document.querySelectorAll('form');
      const inputs = document.querySelectorAll('input, textarea, select');
      const buttons = document.querySelectorAll('button, input[type="submit"], input[type="button"]');

      // 返回结果给 popup
      return {
        formCount: forms.length,
        inputCount: inputs.length,
        buttonCount: buttons.length
      };
    });

    if (result) {
      Toast.info(`表单数量: ${result.formCount} | 输入元素: ${result.inputCount} | 按钮: ${result.buttonCount}`);
    }
  });
}

function extractApiList() {
  Toast.info('请按F12打开开发者工具，在Network标签查看接口请求', 4000);
}

function pickColors() {
  chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
    if (!tabs[0]) {
      Toast.error('无法获取当前标签页');
      return;
    }
    const result = await safeExecuteScript(tabs[0].id, () => {
      const colors = new Set();
      document.querySelectorAll('*').forEach(el => {
        const computed = window.getComputedStyle(el);
        const color = computed.color;
        const bg = computed.backgroundColor;
        const border = computed.borderColor;

        if (color && color !== 'rgba(0, 0, 0, 0)') colors.add(color);
        if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') colors.add(bg);
        if (border && border !== 'rgba(0, 0, 0, 0)' && border !== 'rgb(0, 0, 0)') colors.add(border);
      });

      const colorArray = Array.from(colors).slice(0, 20);
      // 返回结果给 popup
      return {
        count: colorArray.length,
        colors: colorArray
      };
    });

    if (result) {
      Toast.success(`提取到 ${result.count} 个颜色`, 2000);
    }
  });
}

// 计时器状态
let timerSeconds = 0;
let timerInterval = null;
let timerRunning = false;

function openTimer() {
  timerSeconds = 0;
  timerRunning = false;
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
  updateTimerDisplay();
  resetTimerButtons();
  document.getElementById('timerModal').classList.add('show');
}

function updateTimerDisplay() {
  const hours = Math.floor(timerSeconds / 3600);
  const minutes = Math.floor((timerSeconds % 3600) / 60);
  const secs = timerSeconds % 60;
  document.getElementById('timerDisplay').textContent =
    `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function resetTimerButtons() {
  document.getElementById('startTimerBtn').style.display = 'inline-block';
  document.getElementById('pauseTimerBtn').style.display = 'none';
  document.getElementById('resumeTimerBtn').style.display = 'none';
  document.getElementById('stopTimerBtn').style.display = 'none';
}

function startTimer() {
  timerRunning = true;
  timerInterval = setInterval(() => {
    timerSeconds++;
    updateTimerDisplay();
  }, 1000);
  document.getElementById('startTimerBtn').style.display = 'none';
  document.getElementById('pauseTimerBtn').style.display = 'inline-block';
  document.getElementById('stopTimerBtn').style.display = 'inline-block';
}

function pauseTimer() {
  timerRunning = false;
  clearInterval(timerInterval);
  document.getElementById('pauseTimerBtn').style.display = 'none';
  document.getElementById('resumeTimerBtn').style.display = 'inline-block';
}

function resumeTimer() {
  timerRunning = true;
  timerInterval = setInterval(() => {
    timerSeconds++;
    updateTimerDisplay();
  }, 1000);
  document.getElementById('resumeTimerBtn').style.display = 'none';
  document.getElementById('pauseTimerBtn').style.display = 'inline-block';
}

function stopTimer() {
  timerRunning = false;
  clearInterval(timerInterval);
  timerInterval = null;
  document.getElementById('timerModal').classList.remove('show');
  const hours = Math.floor(timerSeconds / 3600);
  const minutes = Math.floor((timerSeconds % 3600) / 60);
  const secs = timerSeconds % 60;
  const timeStr = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  Toast.success(`计时结束！总用时: ${timeStr}`);
}

// ========== 云端同步 ==========

async function initSync() {
  console.log('=== 同步功能初始化 ===');

  // 调试：检查按钮是否存在
  const buttons = [
    'testGiteeConnection',
    'syncToGitee',
    'syncFromGitee',
    'viewGiteeHistory',
    'viewGiteeBackups',
    'openGiteeRepo',
    'createGiteeRepoBtn'
  ];

  console.log('检查同步按钮是否存在:');
  buttons.forEach(id => {
    const btn = document.getElementById(id);
    if (btn) {
      const styles = getComputedStyle(btn);
      console.log(`✓ ${id}: 存在, display=${styles.display}, visibility=${styles.visibility}`);
    } else {
      console.log(`✗ ${id}: 不存在`);
    }
  });

  const syncSettings = document.querySelector('.sync-settings');
  console.log('sync-settings元素:', syncSettings ? '存在' : '不存在');

  // SyncManager.init() 在 sync.js 中定义，会处理所有初始化逻辑
  try {
    await SyncManager.init();
    console.log('SyncManager.init() 完成');
  } catch (error) {
    console.error('SyncManager.init() 失败:', error);
  }

  // 添加返回按钮事件监听器
  const syncBackBtn = document.getElementById('syncBackBtn');
  if (syncBackBtn) {
    syncBackBtn.addEventListener('click', () => {
      // 点击清单页签按钮
      const checklistTabBtn = document.querySelector('.tab-btn[data-tab="checklist"]');
      if (checklistTabBtn) {
        checklistTabBtn.click();
      }
    });
  }

  // 确保同步按钮始终可见
  ensureSyncButtonsVisible();
}

// 确保同步按钮始终可见
function ensureSyncButtonsVisible() {
  const syncSettings = document.querySelector('.sync-settings');
  if (!syncSettings) return;

  const settingActions = syncSettings.querySelectorAll('.setting-actions');
  settingActions.forEach(actionsDiv => {
    actionsDiv.style.display = 'flex';
    actionsDiv.style.visibility = 'visible';
    actionsDiv.style.opacity = '1';

    const buttons = actionsDiv.querySelectorAll('button');
    buttons.forEach(btn => {
      btn.style.display = 'inline-flex';
      btn.style.visibility = 'visible';
      btn.style.opacity = '1';
    });
  });

  // 定期检查并修复
  setTimeout(ensureSyncButtonsVisible, 1000);
}

// ========== 笔记平台配置 ==========

let noteAdapter = null;

async function initNoteSync() {
  // 加载笔记配置
  const { platform, config } = await NoteAdapters.loadConfig();

  // 填充表单
  if (platform) {
    document.getElementById('notePlatform').value = platform;
    // 触发change事件以显示/隐藏额外设置
    document.getElementById('notePlatform').dispatchEvent(new Event('change'));
  }
  if (config.token) {
    document.getElementById('noteToken').value = config.token;
  }
  if (config.pageId) {
    // 等待额外设置区域显示后再填充
    setTimeout(() => {
      const pageIdInput = document.getElementById('notePageId');
      if (pageIdInput) {
        pageIdInput.value = config.pageId;
      }
    }, 50);
  }
  if (config.repoId) {
    // 等待额外设置区域显示后再填充
    setTimeout(() => {
      const repoIdInput = document.getElementById('noteRepoId');
      if (repoIdInput) {
        repoIdInput.value = config.repoId;
      }
    }, 50);
  }

  // 如果已配置，创建适配器
  if (platform && config.token) {
    try {
      noteAdapter = NoteAdapters.create(platform, config);
      updateNoteConnectionStatus(true);
    } catch (error) {
      console.error('创建笔记适配器失败:', error);
    }
  }

  // 初始化上传类型选择
  handleNoteUploadTypeChange('checklist');

  // 绑定事件
  bindNoteEvents();
}

function bindNoteEvents() {
  // 平台选择变化
  document.getElementById('notePlatform').addEventListener('change', (e) => {
    const platform = e.target.value;
    const hintEl = document.getElementById('noteTokenHint');
    const extraSettingsEl = document.getElementById('noteExtraSettings');
    const pageIdLabel = document.getElementById('notePageIdLabel');
    const pageIdInput = document.getElementById('notePageId');
    const pageIdHint = document.getElementById('notePageIdHint');
    const repoIdLabel = document.getElementById('noteRepoIdLabel');
    const repoIdInput = document.getElementById('noteRepoId');
    const repoIdHint = document.getElementById('noteRepoIdHint');

    // 重置显示
    extraSettingsEl.style.display = 'none';
    if (pageIdLabel) pageIdLabel.style.display = 'none';
    if (pageIdInput) pageIdInput.style.display = 'none';
    if (pageIdHint) pageIdHint.style.display = 'none';
    if (repoIdLabel) repoIdLabel.style.display = 'none';
    if (repoIdInput) repoIdInput.style.display = 'none';
    if (repoIdHint) repoIdHint.style.display = 'none';

    if (platform === 'wiz') {
      hintEl.innerHTML = '获取方式：为知笔记客户端 → 设置 → 令牌 → 生成令牌';
    } else if (platform === 'yuque') {
      hintEl.innerHTML = '获取方式：语雀网页 → 个人设置 → Tokens → 生成新 Token（需要勾选写入权限）';
      // 显示 Repo ID 输入字段
      extraSettingsEl.style.display = 'block';
      if (repoIdLabel) {
        repoIdLabel.style.display = 'block';
        repoIdInput.style.display = 'block';
        repoIdHint.style.display = 'block';
      }
    } else if (platform === 'notion') {
      hintEl.innerHTML = '获取方式：Notion → Settings → Integrations → New integration → 获取 Internal Integration Token';
      // 显示 Page ID 输入字段
      extraSettingsEl.style.display = 'block';
      if (pageIdLabel) {
        pageIdLabel.style.display = 'block';
        pageIdInput.style.display = 'block';
        pageIdHint.style.display = 'block';
      }
    } else {
      hintEl.innerHTML = '为知笔记：设置 → 令牌 → 生成令牌<br>语雀：个人设置 → Token → 生成新 Token（需要勾选写入权限）';
    }
  });

  // 测试连接
  document.getElementById('testNoteConnection').addEventListener('click', async () => {
    await testNoteConnection();
  });

  // 保存配置
  document.getElementById('saveNoteSettings').addEventListener('click', async () => {
    await saveNoteSettings();
  });

  // 上传类型变化
  const uploadTypeSelect = document.getElementById('noteUploadType');
  if (uploadTypeSelect) {
    uploadTypeSelect.addEventListener('change', (e) => {
      handleNoteUploadTypeChange(e.target.value);
    });
  }

  // 手动上传按钮
  const uploadBtn = document.getElementById('uploadToNote');
  if (uploadBtn) {
    uploadBtn.addEventListener('click', async () => {
      await handleManualUploadToNote();
    });
  }
}

async function testNoteConnection() {
  const platform = document.getElementById('notePlatform').value;
  const token = document.getElementById('noteToken').value.trim();
  const pageId = document.getElementById('notePageId')?.value.trim();

  if (!platform) {
    showNoteStatus('请选择笔记平台', 'error');
    return;
  }

  if (!token) {
    showNoteStatus('请输入 Token', 'error');
    return;
  }

  // Notion 需要 pageId
  if (platform === 'notion' && !pageId) {
    showNoteStatus('请输入父页面 ID (Page ID)', 'error');
    return;
  }

  showNoteStatus('正在测试连接...', 'info');

  try {
    // 创建适配器
    const config = { token };
    if (platform === 'notion' && pageId) {
      config.pageId = pageId;
    }
    noteAdapter = NoteAdapters.create(platform, config);

    // 测试连接
    const result = await noteAdapter.testConnection();

    if (result.success) {
      const userName = result.user?.name || result.user?.login || result.page?.title || '用户';
      showNoteStatus(`连接成功！${userName}`, 'success');
      updateNoteConnectionStatus(true);
    } else {
      showNoteStatus('连接失败：' + result.error, 'error');
      updateNoteConnectionStatus(false);
    }
  } catch (error) {
    showNoteStatus('连接失败：' + error.message, 'error');
    updateNoteConnectionStatus(false);
  }
}

async function saveNoteSettings() {
  const platform = document.getElementById('notePlatform').value;
  const token = document.getElementById('noteToken').value.trim();
  const pageId = document.getElementById('notePageId')?.value.trim();
  const repoId = document.getElementById('noteRepoId')?.value.trim();

  if (!platform) {
    showNoteStatus('请选择笔记平台', 'error');
    return;
  }

  if (!token) {
    showNoteStatus('请输入 Token', 'error');
    return;
  }

  // Notion 需要 pageId
  if (platform === 'notion' && !pageId) {
    showNoteStatus('请输入父页面 ID (Page ID)', 'error');
    return;
  }

  // 保存配置
  const config = { token };
  if (platform === 'notion' && pageId) {
    config.pageId = pageId;
  }
  if (platform === 'yuque' && repoId) {
    config.repoId = repoId;
  }
  await NoteAdapters.saveConfig(platform, config);

  // 创建适配器
  noteAdapter = NoteAdapters.create(platform, config);

  showNoteStatus('配置已保存', 'success');
  updateNoteConnectionStatus(true);
}

function updateNoteConnectionStatus(connected) {
  const statusDot = document.getElementById('noteStatusDot');
  const statusText = document.getElementById('noteStatusText');

  if (connected) {
    statusDot.className = 'status-dot connected';
    statusText.textContent = '已配置';
  } else {
    statusDot.className = 'status-dot disconnected';
    statusText.textContent = '未配置';
  }
}

function showNoteStatus(message, type = 'info') {
  const statusEl = document.getElementById('noteSyncStatus');
  statusEl.className = 'note-status status ' + type;
  statusEl.textContent = message;

  setTimeout(() => {
    statusEl.className = 'note-status';
  }, 3000);
}

// 保存到笔记（通用函数）
async function saveToNote(type, data, options = {}) {
  const { showToast = true } = options;

  if (!noteAdapter || !noteAdapter.isConfigured()) {
    if (showToast) Toast.warning('请先配置笔记平台（在"同步"标签页中）');
    return false;
  }

  let noteData = {};

  switch (type) {
    case 'checklist':
      noteData = {
        title: data.title || '测试清单',
        category: appData.customCategories.checklist[data.category] ||
                  categoryMap.checklist[data.category] ||
                  (data.category === 'custom' ? '自定义' : data.category),
        items: data.items || [],
        tags: ['测试清单', '测试知识库']
      };
      break;

    case 'bug':
      noteData = {
        title: data.title || 'Bug模式',
        category: appData.customCategories.bug[data.category] ||
                  categoryMap.bug[data.category] ||
                  '其他',
        content: `**描述**：${data.description || ''}\n\n${data.solution ? `**解决方案**：${data.solution}` : ''}\n\n${data.examples && data.examples.length > 0 ? `**典型案例**：\n${data.examples.join('\n')}` : ''}`,
        tags: ['Bug', '测试知识库']
      };
      break;

    case 'tip':
      noteData = {
        title: data.title || '测试技巧',
        category: appData.customCategories.tip[data.category] ||
                  categoryMap.tip[data.category] ||
                  '其他',
        content: data.content || '',
        tags: ['测试技巧', '测试知识库']
      };
      break;

    default:
      if (showToast) Toast.error('不支持的数据类型');
      return false;
  }

  try {
    const result = await noteAdapter.saveNote(noteData);

    if (result.success) {
      if (showToast) Toast.success(`已保存到 ${noteAdapter.displayName}！`);
      return true;
    } else {
      if (showToast) Toast.error('保存失败：' + result.error);
      return false;
    }
  } catch (error) {
    if (showToast) Toast.error('保存失败：' + error.message);
    return false;
  }
}

// ========== 笔记手动上传功能 ==========

// 处理上传类型变化
function handleNoteUploadTypeChange(type) {
  const categoryGroup = document.getElementById('noteUploadCategoryGroup');
  const categorySelect = document.getElementById('noteUploadCategory');

  if (!categoryGroup || !categorySelect) return;

  // 清空现有选项
  categorySelect.innerHTML = '';

  if (type === 'checklist') {
    // 显示分类选择，并添加分类选项
    categoryGroup.style.display = 'block';
    categorySelect.innerHTML = '<option value="all">全部分类</option>';

    // 添加所有自定义分类
    Object.keys(appData.customCategories.checklist || {}).forEach(catId => {
      const option = document.createElement('option');
      option.value = catId;
      option.textContent = appData.customCategories.checklist[catId];
      categorySelect.appendChild(option);
    });

    // 添加默认分类
    Object.keys(categoryMap.checklist || {}).forEach(catId => {
      // 检查是否已添加
      if (!categorySelect.querySelector(`option[value="${catId}"]`)) {
        const option = document.createElement('option');
        option.value = catId;
        option.textContent = categoryMap.checklist[catId];
        categorySelect.appendChild(option);
      }
    });
  } else {
    categoryGroup.style.display = 'none';
  }
}

// 处理手动上传到笔记
async function handleManualUploadToNote() {
  // 检查是否已配置笔记平台
  const platform = document.getElementById('notePlatform').value;
  const token = document.getElementById('noteToken').value.trim();

  if (!platform || !token) {
    Toast.error('请先配置笔记平台（平台和Token）');
    return;
  }

  // 确保适配器已创建
  if (!noteAdapter) {
    noteAdapter = NoteAdapters.create(platform, { token });
  }

  // 获取上传类型
  const uploadType = document.getElementById('noteUploadType').value;
  const customTitle = document.getElementById('noteUploadTitle').value.trim();

  // 语雀需要 repoId（如果配置中有）
  if (platform === 'yuque' && noteAdapter.config.repoId) {
    // repoId 已在配置中设置
  }

  // 检查数据大小限制（估算）
  const dataCount = {
    checklist: appData.checklists.length,
    'all-checklists': appData.checklists.length,
    bugs: appData.bugs.length,
    tips: appData.tips.length,
    environments: appData.environments.length,
    quicklinks: appData.quicklinks.length
  }[uploadType] || 0;

  // 如果数据量过大，提示用户
  if (dataCount > 100) {
    const confirmed = await Confirm.show(
      `数据量较大（${dataCount}条），上传可能需要较长时间。是否继续？`,
      { title: '确认上传', type: 'warning', okText: '继续上传', cancelText: '取消' }
    );
    if (!confirmed) return;
  }

  try {
    let noteData = null;
    const timestamp = new Date().toLocaleString();

    switch (uploadType) {
      case 'checklist': {
        const category = document.getElementById('noteUploadCategory').value;
        let filteredChecklists = appData.checklists;

        // 如果选择了特定分类，过滤清单
        if (category !== 'all') {
          filteredChecklists = appData.checklists.filter(cl => cl.category === category);
        }

        if (filteredChecklists.length === 0) {
          Toast.warning('该分类下没有测试清单');
          return;
        }

        // 构建Markdown内容
        let itemsMarkdown = '';
        filteredChecklists.forEach(cl => {
          const categoryName = appData.customCategories.checklist[cl.category] ||
                             categoryMap.checklist[cl.category] ||
                             cl.category;
          const doneCount = cl.items.filter(i => i.done).length;
          itemsMarkdown += `## ${cl.title}\n\n`;
          itemsMarkdown += `**分类**: ${categoryName} | **进度**: ${doneCount}/${cl.items.length}\n\n`;
          cl.items.forEach(item => {
            const checked = item.done ? '- [x]' : '- [ ]';
            itemsMarkdown += `${checked} ${item.text}\n`;
          });
          itemsMarkdown += `\n`;
        });

        noteData = {
          title: customTitle || `测试清单 - ${category === 'all' ? '全部' : category}`,
          content: itemsMarkdown,
          items: filteredChecklists.flatMap(cl => cl.items),
          tags: ['测试清单', '测试知识库']
        };
        break;
      }

      case 'all-checklists': {
        if (appData.checklists.length === 0) {
          Toast.warning('没有测试清单数据');
          return;
        }

        let itemsMarkdown = '';
        appData.checklists.forEach(cl => {
          const categoryName = appData.customCategories.checklist[cl.category] ||
                             categoryMap.checklist[cl.category] ||
                             cl.category;
          const doneCount = cl.items.filter(i => i.done).length;
          itemsMarkdown += `## ${cl.title}\n\n`;
          itemsMarkdown += `**分类**: ${categoryName} | **进度**: ${doneCount}/${cl.items.length}\n\n`;
          cl.items.forEach(item => {
            const checked = item.done ? '- [x]' : '- [ ]';
            itemsMarkdown += `${checked} ${item.text}\n`;
          });
          itemsMarkdown += `\n`;
        });

        noteData = {
          title: customTitle || '测试清单 - 全部',
          content: itemsMarkdown,
          tags: ['测试清单', '测试知识库', '完整备份']
        };
        break;
      }

      case 'bugs': {
        if (appData.bugs.length === 0) {
          Toast.warning('没有Bug模式数据');
          return;
        }

        let bugsMarkdown = '';
        appData.bugs.forEach(bug => {
          const categoryName = appData.customCategories.bug[bug.category] ||
                             categoryMap.bug[bug.category] ||
                             '其他';
          bugsMarkdown += `## ${bug.title}\n\n`;
          bugsMarkdown += `**分类**: ${categoryName}\n\n`;
          if (bug.description) {
            bugsMarkdown += `**描述**: ${bug.description}\n\n`;
          }
          if (bug.solution) {
            bugsMarkdown += `**解决方案**: ${bug.solution}\n\n`;
          }
          if (bug.examples && bug.examples.length > 0) {
            bugsMarkdown += `**典型案例**:\n\n`;
            bug.examples.forEach(ex => {
              bugsMarkdown += `- ${ex}\n`;
            });
            bugsMarkdown += `\n`;
          }
          bugsMarkdown += `---\n\n`;
        });

        noteData = {
          title: customTitle || 'Bug模式知识库',
          content: bugsMarkdown,
          tags: ['Bug', '测试知识库']
        };
        break;
      }

      case 'tips': {
        if (appData.tips.length === 0) {
          Toast.warning('没有测试技巧数据');
          return;
        }

        let tipsMarkdown = '';
        appData.tips.forEach(tip => {
          const categoryName = appData.customCategories.tip[tip.category] ||
                             categoryMap.tip[tip.category] ||
                             '其他';
          tipsMarkdown += `## ${tip.title}\n\n`;
          tipsMarkdown += `**分类**: ${categoryName}\n\n`;
          if (tip.content) {
            tipsMarkdown += tip.content + '\n\n';
          }
          tipsMarkdown += `---\n\n`;
        });

        noteData = {
          title: customTitle || '测试技巧知识库',
          content: tipsMarkdown,
          tags: ['测试技巧', '测试知识库']
        };
        break;
      }

      case 'environments': {
        if (appData.environments.length === 0) {
          Toast.warning('没有测试环境数据');
          return;
        }

        let envMarkdown = '';
        appData.environments.forEach(env => {
          const categoryName = categoryMap.environment[env.category] || env.category;
          envMarkdown += `## ${env.icon} ${env.name}\n\n`;
          envMarkdown += `**分类**: ${categoryName}\n\n`;

          if (env.url) {
            envMarkdown += `**地址**: [${env.url}](${env.url})\n\n`;
          }
          if (env.account) {
            envMarkdown += `**账号**: ${env.account}\n\n`;
          }
          if (env.notes) {
            envMarkdown += `**备注**: ${env.notes}\n\n`;
          }
          envMarkdown += `---\n\n`;
        });

        noteData = {
          title: customTitle || '测试环境列表',
          content: envMarkdown,
          tags: ['测试环境', '测试知识库']
        };
        break;
      }

      case 'quicklinks': {
        if (appData.quicklinks.length === 0) {
          Toast.warning('没有快捷方式数据');
          return;
        }

        let linksMarkdown = '';
        // 按分类分组
        const grouped = {};
        appData.quicklinks.forEach(link => {
          const cat = link.category || 'other';
          if (!grouped[cat]) grouped[cat] = [];
          grouped[cat].push(link);
        });

        Object.keys(grouped).forEach(cat => {
          const catName = categoryMap.quicklink[cat] || cat;
          linksMarkdown += `## ${catName}\n\n`;
          grouped[cat].forEach(link => {
            linksMarkdown += `- [${link.icon || '🔗'} ${link.name}](${link.url})\n`;
          });
          linksMarkdown += `\n`;
        });

        noteData = {
          title: customTitle || '快捷方式收藏',
          content: linksMarkdown,
          tags: ['快捷方式', '测试知识库']
        };
        break;
      }

      default:
        Toast.error('不支持的上传类型');
        return;
    }

    // 显示上传中状态
    const uploadBtn = document.getElementById('uploadToNote');
    const originalText = uploadBtn.textContent;
    uploadBtn.disabled = true;
    uploadBtn.textContent = '📤 上传中...';

    try {
      const result = await noteAdapter.saveNote(noteData);

      if (result.success) {
        showNoteStatus(`✅ 已成功上传到 ${noteAdapter.displayName}！`, 'success');
        Toast.success(`✅ 已成功上传到 ${noteAdapter.displayName}！`);

        // 如果有返回的URL，可以选择打开
        if (result.url) {
          // 可以考虑自动打开或提供打开选项
          console.log('笔记URL:', result.url);
        }
      } else {
        showNoteStatus('❌ 上传失败：' + result.error, 'error');
        Toast.error('❌ 上传失败：' + result.error);
      }
    } catch (error) {
      showNoteStatus('❌ 上传失败：' + error.message, 'error');
      Toast.error('❌ 上传失败：' + error.message);
    } finally {
      uploadBtn.disabled = false;
      uploadBtn.textContent = originalText;
    }

  } catch (error) {
    console.error('上传到笔记失败:', error);
    showNoteStatus('❌ 上传失败：' + error.message, 'error');
    Toast.error('上传失败：' + error.message);
  }
}

// ========== AI识别功能 ==========

let aiSettings = null;
let aiCurrentResult = null;
let aiHistory = [];
let aiHistoryVisible = false;
let currentRefineMode = false;
let currentRefinePoints = [];

// 初始化AI模块
async function initAI() {
  // 加载AI设置
  aiSettings = await AIManager.getSettings();

  // 加载历史记录
  aiHistory = await AIManager.getHistory();

  // 初始化UI
  updateAIProviderUI();

  // 如果配置已展开，展开配置区域
  if (aiSettings.configExpanded) {
    document.getElementById('aiConfigContent').classList.add('show');
  }

  // 绑定事件
  bindAIEvents();

  // 加载当前页面信息
  await loadCurrentPageInfo();

  // 渲染历史记录（如果有）
  if (aiHistory.length > 0) {
    renderAIHistory();
  }
}

// 显示AI使用引导
function showAIGuide() {
  const modal = document.getElementById('aiGuideModal');
  const closeBtn = document.getElementById('closeGuideBtn');
  const closeBtnX = modal.querySelector('.modal-close-btn');

  modal.classList.add('show');

  const close = () => {
    modal.classList.remove('show');
  };

  closeBtn.onclick = close;
  closeBtnX.onclick = close;
}

// 更新AI提供商UI
function updateAIProviderUI() {
  const provider = aiSettings.provider || 'openai';
  document.getElementById('aiProvider').value = provider;

  // 更新模型选项
  updateAIModelOptions(provider);

  // 显示/隐藏自定义API地址
  const baseUrlGroup = document.getElementById('aiBaseUrlGroup');
  if (provider === 'custom') {
    baseUrlGroup.style.display = 'block';
    document.getElementById('aiBaseUrl').value = aiSettings.baseUrl || '';
  } else {
    baseUrlGroup.style.display = 'none';
  }

  // 更新模型选择
  if (aiSettings.model) {
    document.getElementById('aiModel').value = aiSettings.model;
  }

  // 显示API Key状态
  updateAIKeyStatus();
}

// 更新模型选项
function updateAIModelOptions(provider) {
  const modelSelect = document.getElementById('aiModel');
  const modelGroup = document.getElementById('aiModelGroup');

  modelSelect.innerHTML = '';

  const models = AIManager.providers[provider]?.models || [];

  if (models.length > 0) {
    models.forEach(model => {
      const option = document.createElement('option');
      option.value = model;
      option.textContent = model.split('-').pop() || model; // 显示简短名称
      modelSelect.appendChild(option);
    });
    modelGroup.style.display = 'block';
  } else {
    modelGroup.style.display = 'none';
  }
}

// 更新API Key状态显示
function updateAIKeyStatus() {
  const statusEl = document.getElementById('aiKeyStatus');
  if (aiSettings.apiKey) {
    statusEl.textContent = '✓ 已配置';
    statusEl.className = 'status-text success';
  } else {
    statusEl.textContent = '未配置';
    statusEl.className = 'status-text';
  }
}

// 测试API连接
async function testAIConnection() {
  const provider = document.getElementById('aiProvider').value;
  const apiKey = document.getElementById('aiApiKey').value.trim();
  const model = document.getElementById('aiModel').value;
  const baseUrl = document.getElementById('aiBaseUrl').value.trim();

  // 先验证格式
  const keyValidation = AIManager.validateApiKey(apiKey, provider);
  if (!keyValidation.valid) {
    Toast.error(keyValidation.message);
    return false;
  }

  const testBtn = document.getElementById('testAiConnectionBtn');
  const originalText = testBtn.textContent;
  testBtn.disabled = true;
  testBtn.textContent = '测试中...';

  try {
    const result = await AIManager.testConnection({
      provider,
      apiKey,
      model,
      baseUrl
    });

    if (result.success) {
      Toast.success('连接测试成功！');
      return true;
    } else {
      Toast.error(result.error || '连接测试失败');
      return false;
    }
  } catch (error) {
    Toast.error(error.message || '连接测试失败');
    return false;
  } finally {
    testBtn.disabled = false;
    testBtn.textContent = originalText;
  }
}

// 绑定AI事件
function bindAIEvents() {
  // 提供商切换
  document.getElementById('aiProvider').addEventListener('change', (e) => {
    const newProvider = e.target.value;
    aiSettings.provider = newProvider;
    if (newProvider !== 'custom') {
      aiSettings.baseUrl = '';
    }
    const models = AIManager.providers[newProvider]?.models || [];
    if (models.length > 0) {
      aiSettings.model = models[0];
    }
    updateAIProviderUI();
    saveAISettings();
  });

  // 模型切换
  document.getElementById('aiModel').addEventListener('change', (e) => {
    aiSettings.model = e.target.value;
    saveAISettings();
  });

  // API Key保存
  document.getElementById('saveAiKeyBtn').addEventListener('click', async () => {
    const provider = document.getElementById('aiProvider').value;
    const apiKey = document.getElementById('aiApiKey').value.trim();
    const baseUrl = document.getElementById('aiBaseUrl').value.trim();

    if (!apiKey) {
      Toast.warning('请输入 API Key');
      return;
    }

    // 验证API Key格式
    const keyValidation = AIManager.validateApiKey(apiKey, provider);
    if (!keyValidation.valid) {
      Toast.error(keyValidation.message);
      return;
    }

    // 验证自定义API地址
    if (provider === 'custom' && baseUrl) {
      const urlValidation = AIManager.validateBaseUrl(baseUrl);
      if (!urlValidation.valid) {
        Toast.error(urlValidation.message);
        return;
      }
    }

    aiSettings.apiKey = apiKey;
    aiSettings.provider = provider;
    if (baseUrl && provider === 'custom') {
      aiSettings.baseUrl = baseUrl;
    }

    const currentModel = document.getElementById('aiModel').value;
    if (currentModel) {
      aiSettings.model = currentModel;
    }

    await saveAISettings();
    updateAIKeyStatus();
    Toast.success('API Key 已保存');
  });

  // 测试连接
  document.getElementById('testAiConnectionBtn').addEventListener('click', async () => {
    await testAIConnection();
  });

  // 使用说明按钮
  document.getElementById('aiGuideBtn')?.addEventListener('click', () => {
    showAIGuide();
  });

  // 配置面板切换
  document.getElementById('aiConfigToggle').addEventListener('click', () => {
    const panel = document.getElementById('aiConfigPanel');
    if (panel.style.display === 'none') {
      panel.style.display = 'flex';
      aiSettings.configExpanded = true;
    } else {
      panel.style.display = 'none';
      aiSettings.configExpanded = false;
    }
    saveAISettings();
  });

  // 配置面板关闭按钮
  document.getElementById('aiConfigCloseBtn')?.addEventListener('click', () => {
    const panel = document.getElementById('aiConfigPanel');
    panel.style.display = 'none';
    aiSettings.configExpanded = false;
    saveAISettings();
  });

  // API Key 显示/隐藏切换
  document.getElementById('aiToggleKeyBtn')?.addEventListener('click', () => {
    const keyInput = document.getElementById('aiApiKey');
    if (keyInput.type === 'password') {
      keyInput.type = 'text';
    } else {
      keyInput.type = 'password';
    }
  });

  // 扫描按钮
  document.getElementById('aiScanBtn').addEventListener('click', async () => {
    await runAIScan();
  });

  // 快速扫描
  document.getElementById('aiQuickScanBtn')?.addEventListener('click', async () => {
    await runAIScan('quick');
  });

  // 深度扫描
  document.getElementById('aiDeepScanBtn')?.addEventListener('click', async () => {
    await runAIScan('deep');
  });

  // 历史记录切换
  document.getElementById('aiHistoryToggle')?.addEventListener('click', () => {
    toggleAIHistory();
  });

  // 历史记录关闭按钮
  document.getElementById('aiHistoryCloseBtn')?.addEventListener('click', () => {
    const panel = document.getElementById('aiHistoryPanel');
    panel.style.display = 'none';
    aiHistoryVisible = false;
  });

  // 添加到清单（兼容旧按钮）
  document.getElementById('aiAddToListBtn')?.addEventListener('click', () => {
    addAIResultToChecklist();
  });

  // 添加must项到清单
  document.getElementById('aiAddMustBtn')?.addEventListener('click', () => {
    addAIPointsToChecklist('must');
  });

  // 添加should项到清单
  document.getElementById('aiAddShouldBtn')?.addEventListener('click', () => {
    addAIPointsToChecklist('should');
  });

  // 添加全部到清单
  document.getElementById('aiAddAllBtn')?.addEventListener('click', () => {
    addAIPointsToChecklist('all');
  });

  // 复制结果
  document.getElementById('aiCopyBtn').addEventListener('click', () => {
    copyAIResult();
  });

  // 重新识别
  document.getElementById('aiRescanBtn').addEventListener('click', async () => {
    await runAIScan();
  });

  // 清空历史
  document.getElementById('aiClearHistoryBtn')?.addEventListener('click', async () => {
    if (await Confirm.show('确定要清空所有历史记录吗？')) {
      await AIManager.clearHistory();
      aiHistory = [];
      renderAIHistory();
      Toast.success('历史记录已清空');
    }
  });

  // 细化测试点
  document.getElementById('aiRefineBtn')?.addEventListener('click', async () => {
    await refineTestPoints();
  });

  // AI结果搜索
  const searchInput = document.getElementById('aiResultSearchInput');
  const searchClearBtn = document.getElementById('aiResultSearchClearBtn');

  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      const query = e.target.value.toLowerCase().trim();
      searchClearBtn.style.display = query ? 'inline-block' : 'none';
      filterAIResults(query);
    });
  }

  if (searchClearBtn) {
    searchClearBtn.addEventListener('click', () => {
      searchInput.value = '';
      searchClearBtn.style.display = 'none';
      filterAIResults('');
    });
  }
}

// 过滤AI结果
function filterAIResults(query) {
  const resultContent = document.getElementById('aiResultContent');
  if (!resultContent) return;

  // 获取所有测试点列表项
  const testPoints = resultContent.querySelectorAll('.ai-test-points li, .test-points-layer ul li, .dimension-points li, .risk-item, .suggestion-item');

  testPoints.forEach(point => {
    const text = point.textContent.toLowerCase();
    if (!query || text.includes(query)) {
      point.classList.remove('test-point-hidden');
    } else {
      point.classList.add('test-point-hidden');
    }
  });

  // 高亮匹配的文本
  if (query) {
    highlightSearchResults(resultContent, query);
  } else {
    clearHighlights(resultContent);
  }

  // 更新显示状态
  updateTestPointsVisibility();
}

// 高亮搜索结果
function highlightSearchResults(container, query) {
  // 先清除之前的高亮
  clearHighlights(container);

  const testPoints = container.querySelectorAll('.ai-test-points li:not(.test-point-hidden), .test-points-layer ul li:not(.test-point-hidden), .dimension-points li:not(.test-point-hidden)');

  testPoints.forEach(point => {
    // 获取所有文本节点
    const textNodes = [];
    const walker = document.createTreeWalker(
      point,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode: function(node) {
          // 只接受非空的文本节点，且不在高亮span内
          if (node.textContent.trim() === '') return NodeFilter.FILTER_REJECT;
          if (node.parentElement && node.parentElement.classList.contains('test-point-highlight')) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        }
      }
    );

    let node;
    while (node = walker.nextNode()) {
      textNodes.push(node);
    }

    // 对每个文本节点进行高亮处理
    textNodes.forEach(textNode => {
      const text = textNode.textContent;
      const regex = new RegExp(`(${escapeRegExp(query)})`, 'gi');
      if (regex.test(text)) {
        // 创建文档片段来存储替换后的内容
        const fragment = document.createDocumentFragment();
        let lastIndex = 0;
        let match;

        // 重置regex以重新执行
        regex.lastIndex = 0;

        while ((match = regex.exec(text)) !== null) {
          // 添加匹配前的文本
          if (match.index > lastIndex) {
            fragment.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
          }

          // 添加高亮的匹配文本
          const highlightSpan = document.createElement('span');
          highlightSpan.className = 'test-point-highlight';
          highlightSpan.textContent = match[1];
          fragment.appendChild(highlightSpan);

          lastIndex = regex.lastIndex;
        }

        // 添加剩余的文本
        if (lastIndex < text.length) {
          fragment.appendChild(document.createTextNode(text.slice(lastIndex)));
        }

        // 替换原文本节点
        textNode.parentNode.replaceChild(fragment, textNode);
      }
    });
  });
}

// 清除高亮
function clearHighlights(container) {
  const highlights = container.querySelectorAll('.test-point-highlight');
  highlights.forEach(highlight => {
    const parent = highlight.parentNode;
    // 获取高亮文本
    const text = highlight.textContent;
    // 用文本节点替换高亮元素
    parent.replaceChild(document.createTextNode(text), highlight);
    // 合并相邻的文本节点
    parent.normalize();
  });
}

// 转义正则表达式特殊字符
function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// 更新测试点可见性（隐藏空的层）
function updateTestPointsVisibility() {
  const layers = document.querySelectorAll('.test-points-layer');
  layers.forEach(layer => {
    const visibleItems = layer.querySelectorAll('li:not(.test-point-hidden)');
    if (visibleItems.length === 0) {
      layer.classList.add('test-point-hidden');
    } else {
      layer.classList.remove('test-point-hidden');
    }
  });
}

// 保存AI设置
async function saveAISettings() {
  await AIManager.saveSettings(aiSettings);
}

// 加载当前页面信息
async function loadCurrentPageInfo() {
  const pageInfoEl = document.getElementById('aiPageInfo');

  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tabs[0]) {
      pageInfoEl.innerHTML = '<div class="ai-page-placeholder">无法获取当前标签页</div>';
      return;
    }

    const tab = tabs[0];

    // 检查是否是特殊页面（与ai.js保持一致）
    const specialPrefixes = [
      'chrome://', 'chrome-extension://', 'about:', 'edge://', 'brave://',
      'opera://', 'vivaldi://', 'safari://', 'devtools://', 'view-source:',
      'chrome-error://', 'chrome-warning://'
    ];
    if (specialPrefixes.some(prefix => tab.url.startsWith(prefix))) {
      pageInfoEl.innerHTML = '<div class="ai-page-placeholder">系统页面无法识别，请切换到普通网页</div>';
      return;
    }

    pageInfoEl.innerHTML = `
      <div class="ai-page-loaded">
        <div class="ai-page-title">${escapeHtml(tab.title)}</div>
        <div class="ai-page-url">${escapeHtml(tab.url)}</div>
        <div class="ai-page-meta">点击"扫描当前页面"开始AI识别</div>
      </div>
    `;
  } catch (error) {
    pageInfoEl.innerHTML = `<div class="ai-page-placeholder" style="color:var(--danger);">加载失败: ${error.message}</div>`;
  }
}

// 执行AI扫描（支持不同级别）
async function runAIScan(level = 'standard') {
  const resultSection = document.getElementById('aiResultSection');
  const resultContent = document.getElementById('aiResultContent');
  const scanBtn = document.getElementById('aiScanBtn');
  const quickScanBtn = document.getElementById('aiQuickScanBtn');
  const deepScanBtn = document.getElementById('aiDeepScanBtn');

  // 记录开始时间
  const startTime = Date.now();

  // 显示加载状态
  resultSection.style.display = 'block';
  resultContent.innerHTML = `
    <div class="ai-result-loading">
      <div class="ai-spinner"></div>
      <div class="scan-progress-text">${level === 'quick' ? '快速分析中...' : level === 'deep' ? '深度分析中...' : '正在分析页面...'}</div>
      <div class="scan-progress-detail">正在提取页面信息...</div>
    </div>
  `;

  // 禁用所有扫描按钮
  scanBtn.disabled = true;
  if (quickScanBtn) quickScanBtn.disabled = true;
  if (deepScanBtn) deepScanBtn.disabled = true;

  // 提前检查API Key
  if (!aiSettings.apiKey) {
    resultContent.innerHTML = `
      <div class="ai-result-empty">
        <div style="font-size: 32px; margin-bottom: 12px;">🔑</div>
        <div>请先配置API Key</div>
        <button class="btn-primary" style="margin-top:12px;" onclick="document.getElementById('aiConfigContent').classList.add('show');document.getElementById('aiApiKey').focus();">去配置</button>
      </div>
    `;
    scanBtn.disabled = false;
    if (quickScanBtn) quickScanBtn.disabled = false;
    if (deepScanBtn) deepScanBtn.disabled = false;
    return;
  }

  // 更新进度状态
  const updateProgress = (text, detail) => {
    const progressDetail = resultContent.querySelector('.scan-progress-detail');
    const progressText = resultContent.querySelector('.scan-progress-text');
    if (progressDetail) progressDetail.textContent = detail;
    if (progressText) progressText.textContent = text;
  };

  try {
    updateProgress('正在提取页面信息...', '分析页面结构中');

    // 执行识别
    const options = {
      level: level,
      existingPoints: currentRefineMode ? currentRefinePoints : [],
      useKnowledgeBase: true
    };

    updateProgress('正在调用AI分析...', 'AI正在生成测试方案，请耐心等待');

    const result = await AIManager.recognize(options);
    aiCurrentResult = result;

    // 退出细化模式
    currentRefineMode = false;
    currentRefinePoints = [];

    // 计算耗时
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);

    // 显示结果
    renderAIResult(result, elapsed);

    // 更新历史记录
    aiHistory = await AIManager.getHistory();
    renderAIHistory();

    Toast.success(`扫描完成！耗时 ${elapsed} 秒`);
  } catch (error) {
    // 解析错误信息
    const errorInfo = AIManager.parseError(error);

    // 构建详细错误信息
    let errorTitle = '';
    let errorDetails = [];
    let errorActions = '';

    switch (errorInfo.type) {
      case AIManager.ErrorTypes.API_KEY:
        errorTitle = 'API Key 问题';
        errorDetails = [
          '• API Key 可能无效或已过期',
          '• 请检查Key格式是否正确',
          '• OpenAI格式: sk-开头的48位字符',
          '• Claude格式: sk-ant-开头',
          '• 智谱格式: 48位字符'
        ];
        errorActions = `
          <button class="btn-secondary small" onclick="document.getElementById('aiConfigContent').classList.add('show');document.getElementById('aiApiKey').focus();">🔑 检查API Key</button>
          <button class="btn-secondary small" onclick="window.open('https://platform.openai.com/api-keys', '_blank')">📖 获取帮助</button>
        `;
        break;

      case AIManager.ErrorTypes.QUOTA:
        errorTitle = '配额限制';
        errorDetails = [
          '• API调用次数已达上限',
          '• 账户余额可能不足',
          '• 请求过于频繁被限流',
          '• 请等待一段时间后重试'
        ];
        errorActions = `
          <button class="btn-secondary small" onclick="document.getElementById('aiProvider').click();">🔄 切换提供商</button>
          <button class="btn-secondary small" onclick="window.open('https://platform.openai.com/usage', '_blank')">📊 查看用量</button>
        `;
        break;

      case AIManager.ErrorTypes.NETWORK:
        errorTitle = '网络连接失败';
        errorDetails = [
          '• 无法连接到AI服务',
          '• 请检查网络连接',
          '• 可能需要代理或VPN',
          '• 防火墙可能阻止了请求'
        ];
        errorActions = `
          <button class="btn-secondary small" onclick="runAIScan('${level}')">🔄 重试</button>
          <button class="btn-secondary small" onclick="window.open('https://www.google.com', '_blank')">🌐 测试网络</button>
        `;
        break;

      case AIManager.ErrorTypes.TIMEOUT:
        errorTitle = '请求超时';
        errorDetails = [
          '• AI服务响应时间过长',
          '• 网络连接不稳定',
          '• 当前请求可能较复杂',
          '• 建议稍后重试'
        ];
        errorActions = `
          <button class="btn-secondary small" onclick="runAIScan('${level}')">🔄 重试</button>
          <button class="btn-secondary small" onclick="runAIScan('quick')">⚡ 尝试快速模式</button>
        `;
        break;

      case AIManager.ErrorTypes.PARSE:
        errorTitle = '响应解析失败';
        errorDetails = [
          '• AI返回了非标准JSON格式',
          '• 可能是AI模型问题',
          '• 建议重试或切换模型',
          '• 如持续出现，请报告问题'
        ];
        errorActions = `
          <button class="btn-secondary small" onclick="runAIScan('${level}')">🔄 重试</button>
          <button class="btn-secondary small" onclick="document.getElementById('aiModel').click();document.getElementById('aiProvider').click()">🔧 切换模型</button>
        `;
        break;

      default:
        errorTitle = '未知错误';
        errorDetails = [
          '• ' + errorInfo.message,
          '• 请尝试刷新页面',
          '• 如问题持续，请报告问题'
        ];
        errorActions = `
          <button class="btn-secondary small" onclick="runAIScan('${level}')">🔄 重试</button>
          <button class="btn-secondary small" onclick="location.reload()">🔄 刷新页面</button>
        `;
    }

    resultContent.innerHTML = `
      <div class="ai-result-empty error">
        <div style="font-size: 32px; margin-bottom: 12px;">⚠️</div>
        <div style="font-weight:500;margin-bottom:12px;font-size:15px;">${escapeHtml(errorTitle)}</div>
        <div style="text-align:left;color:var(--text-secondary);font-size:13px;margin-bottom:12px;">
          ${errorDetails.map(d => `<div style="margin:4px 0;">${escapeHtml(d)}</div>`).join('')}
        </div>
        <div style="font-weight:500;margin-bottom:8px;">${escapeHtml(errorInfo.message)}</div>
        <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
          ${errorActions}
        </div>
      </div>
    `;
  } finally {
    scanBtn.disabled = false;
    scanBtn.textContent = '🎯 扫描当前页面';
    if (quickScanBtn) {
      quickScanBtn.disabled = false;
      quickScanBtn.textContent = '⚡ 快速';
    }
    if (deepScanBtn) {
      deepScanBtn.disabled = false;
      deepScanBtn.textContent = '🔍 深度';
    }
  }
}

// 渲染AI识别结果（增强版）
function renderAIResult(result, elapsed = null) {
  const resultContent = document.getElementById('aiResultContent');
  const categoryName = appData.customCategories.checklist[result.category] ||
                      categoryMap.checklist[result.category] ||
                      (result.category === 'custom' ? '自定义' : result.category);

  // 优先级标签
  const priorityLabels = {
    high: '<span class="priority-tag high">高优先级</span>',
    medium: '<span class="priority-tag medium">中优先级</span>',
    low: '<span class="priority-tag low">低优先级</span>'
  };

  // 页面类型标签
  const pageTypeLabels = {
    form: '表单页',
    list: '列表页',
    detail: '详情页',
    dashboard: '仪表盘',
    search: '搜索页',
    other: '其他'
  };

  // 构建测试点HTML（支持分层）
  let testPointsHtml = '';

  if (result.testPoints && typeof result.testPoints === 'object') {
    // 新格式：分层测试点
    testPointsHtml = `
      <div class="ai-test-points-layered">
        ${result.testPoints.must && result.testPoints.must.length > 0 ? `
          <div class="test-points-layer">
            <div class="layer-header must">
              <span>✅ 必测项</span>
              <span class="count">${result.testPoints.must.length}</span>
            </div>
            <ul>${result.testPoints.must.map(p => `<li>${escapeHtml(p)}</li>`).join('')}</ul>
          </div>
        ` : ''}
        ${result.testPoints.should && result.testPoints.should.length > 0 ? `
          <div class="test-points-layer">
            <div class="layer-header should">
              <span>💡 建议测试</span>
              <span class="count">${result.testPoints.should.length}</span>
            </div>
            <ul>${result.testPoints.should.map(p => `<li>${escapeHtml(p)}</li>`).join('')}</ul>
          </div>
        ` : ''}
        ${result.testPoints.could && result.testPoints.could.length > 0 ? `
          <div class="test-points-layer">
            <div class="layer-header could">
              <span>🔍 探索性</span>
              <span class="count">${result.testPoints.could.length}</span>
            </div>
            <ul>${result.testPoints.could.map(p => `<li>${escapeHtml(p)}</li>`).join('')}</ul>
          </div>
        ` : ''}
      </div>
    `;
  } else if (result._allPoints && result._allPoints.length > 0) {
    // 兼容旧格式
    testPointsHtml = `
      <ul class="ai-test-points">
        ${result._allPoints.map(p => `<li>${escapeHtml(p)}</li>`).join('')}
      </ul>
    `;
  }

  // 构建维度分析HTML
  let dimensionsHtml = '';
  if (result.dimensions && Object.keys(result.dimensions).length > 0) {
    dimensionsHtml = `<div class="ai-dimensions">
      <div class="dimensions-header">📊 多维度分析</div>
      <div class="dimensions-grid">`;

    const dimensionLabels = {
      functional: '功能测试',
      ui: 'UI测试',
      security: '安全测试',
      performance: '性能测试',
      compatibility: '兼容性测试'
    };

    for (const [key, points] of Object.entries(result.dimensions)) {
      if (points && points.length > 0) {
        dimensionsHtml += `
          <div class="dimension-item">
            <div class="dimension-label">${dimensionLabels[key] || key}</div>
            <ul class="dimension-points">
              ${points.map(p => `<li>${escapeHtml(p)}</li>`).join('')}
            </ul>
          </div>
        `;
      }
    }

    dimensionsHtml += `</div></div>`;
  }

  resultContent.innerHTML = `
    <div class="ai-feature-card">
      <div class="ai-feature-header">
        <span class="ai-feature-name">${escapeHtml(result.featureName)}</span>
        <span class="ai-feature-category">${categoryName}</span>
      </div>
      <div class="ai-feature-meta">
        ${priorityLabels[result.priority] || ''}
        ${pageTypeLabels[result.pageType] || ''}
        <span class="points-count">共 ${result._totalPoints || 0} 个测试点</span>
        ${elapsed ? `<span class="scan-time">⏱️ ${elapsed}s</span>` : ''}
      </div>
      ${result.description ? `<div class="ai-feature-desc">${escapeHtml(result.description)}</div>` : ''}

      ${testPointsHtml}

      ${dimensionsHtml}

      ${result.risks && result.risks.length > 0 ? `
        <div class="ai-risks">
          <div class="risks-header">⚠️ 潜在风险</div>
          ${result.risks.map(risk => `<div class="risk-item">• ${escapeHtml(risk)}</div>`).join('')}
        </div>
      ` : ''}

      ${result.suggestions && result.suggestions.length > 0 ? `
        <div class="ai-suggestions">
          <div class="suggestions-header">💡 改进建议</div>
          ${result.suggestions.map(s => `<div class="suggestion-item">• ${escapeHtml(s)}</div>`).join('')}
        </div>
      ` : ''}
    </div>
  `;
}

// 添加AI结果到清单（兼容旧版）
async function addAIResultToChecklist() {
  if (!aiCurrentResult) {
    Toast.warning('没有可添加的识别结果');
    return;
  }
  await addAIPointsToChecklist('all');
}

// 添加指定级别的测试点到清单
async function addAIPointsToChecklist(level = 'all') {
  if (!aiCurrentResult) {
    Toast.warning('没有可添加的识别结果');
    return;
  }

  const result = aiCurrentResult;
  let pointsToAdd = [];
  let titleSuffix = '';

  if (level === 'must' && result.testPoints.must) {
    pointsToAdd = result.testPoints.must;
    titleSuffix = '（必测）';
  } else if (level === 'should' && result.testPoints.should) {
    pointsToAdd = result.testPoints.should;
    titleSuffix = '（建议）';
  } else {
    // 全部测试点
    pointsToAdd = result._allPoints || [];
  }

  if (pointsToAdd.length === 0) {
    Toast.warning('没有可添加的测试点');
    return;
  }

  // 显示选择清单对话框
  showSelectChecklistModal(pointsToAdd, result.featureName + titleSuffix, result.category);
}

// 显示选择清单对话框
function showSelectChecklistModal(pointsToAdd, defaultTitle, defaultCategory) {
  const modal = document.getElementById('selectChecklistModal');
  const existingSelect = document.getElementById('existingChecklistSelect');
  const newInput = document.getElementById('newChecklistNameInput');
  const radioOptions = document.querySelectorAll('input[name="checklistOption"]');

  // 设置默认值
  newInput.value = defaultTitle;

  // 填充已有清单列表
  existingSelect.innerHTML = '<option value="">-- 请选择清单 --</option>';
  appData.checklists.forEach(cl => {
    const option = document.createElement('option');
    option.value = cl.id;
    option.textContent = cl.title;
    existingSelect.appendChild(option);
  });

  // 绑定单选按钮事件
  radioOptions.forEach(radio => {
    radio.addEventListener('change', (e) => {
      if (e.target.value === 'existing') {
        existingSelect.disabled = false;
        newInput.disabled = true;
      } else {
        existingSelect.disabled = true;
        newInput.disabled = false;
      }
    });
  });

  // 显示模态框
  modal.classList.add('show');

  // 确认按钮
  const confirmBtn = document.getElementById('confirmSelectChecklistBtn');
  const cancelBtn = document.getElementById('cancelSelectChecklistBtn');
  const closeBtn = modal.querySelector('.modal-close-btn');

  const cleanup = () => {
    confirmBtn.onclick = null;
    cancelBtn.onclick = null;
    closeBtn.onclick = null;
    modal.classList.remove('show');
  };

  cancelBtn.onclick = cleanup;
  closeBtn.onclick = cleanup;

  confirmBtn.onclick = async () => {
    const option = document.querySelector('input[name="checklistOption"]:checked').value;

    if (option === 'new') {
      // 创建新清单
      const title = newInput.value.trim();
      if (!title) {
        Toast.warning('请输入清单名称');
        return;
      }

      const newChecklist = {
        id: generateId('ai-'),
        title: title,
        category: defaultCategory,
        items: pointsToAdd.map((point, index) => ({
          id: index + 1,
          text: point,
          done: false
        }))
      };

      appData.checklists.push(newChecklist);
      await saveData();
      renderChecklists();

      cleanup();
      Toast.success(`已创建新清单并添加 ${pointsToAdd.length} 个测试点`);
    } else {
      // 追加到已有清单
      const targetId = existingSelect.value;
      if (!targetId) {
        Toast.warning('请选择目标清单');
        return;
      }

      const targetChecklist = appData.checklists.find(c => c.id === targetId);
      if (!targetChecklist) {
        Toast.error('目标清单不存在');
        return;
      }

      // 追加测试点
      const maxId = Math.max(0, ...targetChecklist.items.map(i => i.id || 0));
      pointsToAdd.forEach((point, index) => {
        targetChecklist.items.push({
          id: maxId + index + 1,
          text: point,
          done: false
        });
      });

      await saveData();
      renderChecklists();

      cleanup();
      Toast.success(`已追加 ${pointsToAdd.length} 个测试点到清单`);
    }
  };
}

// 切换历史记录显示
function toggleAIHistory() {
  const historyPanel = document.getElementById('aiHistoryPanel');
  aiHistoryVisible = !aiHistoryVisible;

  if (aiHistoryVisible) {
    historyPanel.style.display = 'block';
    renderAIHistory();
  } else {
    historyPanel.style.display = 'none';
  }
}

// 渲染历史记录
function renderAIHistory() {
  const container = document.getElementById('aiHistoryList');
  const countEl = document.getElementById('aiHistoryCount');

  if (!container) return;

  countEl.textContent = aiHistory.length;

  if (aiHistory.length === 0) {
    container.innerHTML = `
      <div class="history-empty">
        <div>暂无历史记录</div>
      </div>
    `;
    return;
  }

  container.innerHTML = aiHistory.map(item => {
    const date = new Date(item.timestamp);
    const timeStr = date.toLocaleString('zh-CN', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    const categoryName = appData.customCategories.checklist[item.category] ||
                        categoryMap.checklist[item.category] ||
                        (item.category === 'custom' ? '自定义' : item.category);
    const pageTypeLabel = item.pageType || '其他';

    return `
      <div class="history-item" data-id="${item.id}">
        <div class="history-main" onclick="viewHistoryDetail('${item.id}')">
          <div class="history-header">
            <span class="history-title">${escapeHtml(item.featureName)}</span>
            <span class="history-meta">${timeStr}</span>
          </div>
          <div class="history-details">
            <span class="history-category">${categoryName}</span>
            <span class="history-type">${pageTypeLabel}</span>
            <span class="history-count">${item.pointsCount}个测试点</span>
          </div>
          <div class="history-url" title="${escapeHtml(item.url)}">${escapeHtml(item.pageTitle || item.url)}</div>
          ${item.risksCount > 0 ? `<div class="history-risk">⚠️ ${item.risksCount}个风险点</div>` : ''}
        </div>
        <div class="history-actions">
          <button class="history-action-btn" onclick="event.stopPropagation();rescanHistoryItem('${item.id}')" title="重新扫描">🔄</button>
          <button class="history-action-btn" onclick="event.stopPropagation();copyHistoryItem('${item.id}')" title="复制URL">📋</button>
          <button class="history-action-btn delete" onclick="event.stopPropagation();deleteHistoryItem('${item.id}')" title="删除">🗑️</button>
        </div>
      </div>
    `;
  }).join('');
}

// 查看历史详情（显示完整分析结果）
async function viewHistoryDetail(id) {
  const item = aiHistory.find(h => h.id === id);
  if (!item) return;

  const resultSection = document.getElementById('aiResultSection');
  const resultContent = document.getElementById('aiResultContent');

  resultSection.style.display = 'block';

  // 检查是否有完整结果
  if (item.fullResult) {
    // 使用完整的分析结果渲染（与扫描结果相同格式）
    const categoryName = appData.customCategories.checklist[item.fullResult.category] ||
                        categoryMap.checklist[item.fullResult.category] ||
                        (item.fullResult.category === 'custom' ? '自定义' : item.fullResult.category);

    // 优先级标签
    const priorityLabels = {
      high: '<span class="priority-tag high">高优先级</span>',
      medium: '<span class="priority-tag medium">中优先级</span>',
      low: '<span class="priority-tag low">低优先级</span>'
    };

    // 页面类型标签
    const pageTypeLabels = {
      form: '表单页',
      list: '列表页',
      detail: '详情页',
      dashboard: '仪表盘',
      search: '搜索页',
      other: '其他'
    };

    // 构建测试点HTML（支持分层）
    let testPointsHtml = '';
    if (item.fullResult.testPoints && typeof item.fullResult.testPoints === 'object') {
      testPointsHtml = `
        <div class="ai-test-points-layered">
          ${item.fullResult.testPoints.must && item.fullResult.testPoints.must.length > 0 ? `
            <div class="test-points-layer">
              <div class="layer-header must">
                <span>✅ 必测项</span>
                <span class="count">${item.fullResult.testPoints.must.length}</span>
              </div>
              <ul>${item.fullResult.testPoints.must.map(p => `<li>${escapeHtml(p)}</li>`).join('')}</ul>
            </div>
          ` : ''}
          ${item.fullResult.testPoints.should && item.fullResult.testPoints.should.length > 0 ? `
            <div class="test-points-layer">
              <div class="layer-header should">
                <span>💡 建议测试</span>
                <span class="count">${item.fullResult.testPoints.should.length}</span>
              </div>
              <ul>${item.fullResult.testPoints.should.map(p => `<li>${escapeHtml(p)}</li>`).join('')}</ul>
            </div>
          ` : ''}
          ${item.fullResult.testPoints.could && item.fullResult.testPoints.could.length > 0 ? `
            <div class="test-points-layer">
              <div class="layer-header could">
                <span>🔍 探索性</span>
                <span class="count">${item.fullResult.testPoints.could.length}</span>
              </div>
              <ul>${item.fullResult.testPoints.could.map(p => `<li>${escapeHtml(p)}</li>`).join('')}</ul>
            </div>
          ` : ''}
        </div>
      `;
    } else if (item.fullResult._allPoints && item.fullResult._allPoints.length > 0) {
      testPointsHtml = `
        <ul class="ai-test-points">
          ${item.fullResult._allPoints.map(p => `<li>${escapeHtml(p)}</li>`).join('')}
        </ul>
      `;
    }

    // 构建维度分析HTML
    let dimensionsHtml = '';
    if (item.fullResult.dimensions && Object.keys(item.fullResult.dimensions).length > 0) {
      dimensionsHtml = `<div class="ai-dimensions">
        <div class="dimensions-header">📊 多维度分析</div>
        <div class="dimensions-grid">`;

      const dimensionLabels = {
        functional: '功能测试',
        ui: 'UI测试',
        security: '安全测试',
        performance: '性能测试',
        compatibility: '兼容性测试'
      };

      for (const [key, points] of Object.entries(item.fullResult.dimensions)) {
        if (points && points.length > 0) {
          dimensionsHtml += `
            <div class="dimension-item">
              <div class="dimension-label">${dimensionLabels[key] || key}</div>
              <ul class="dimension-points">
                ${points.map(p => `<li>${escapeHtml(p)}</li>`).join('')}
              </ul>
            </div>
          `;
        }
      }

      dimensionsHtml += `</div></div>`;
    }

    resultContent.innerHTML = `
      <div class="ai-feature-card history-detail-view">
        <div class="ai-feature-header">
          <span class="ai-feature-name">${escapeHtml(item.fullResult.featureName)}</span>
          <span class="ai-feature-category">${categoryName}</span>
        </div>
        <div class="ai-feature-meta">
          ${priorityLabels[item.fullResult.priority] || ''}
          ${pageTypeLabels[item.fullResult.pageType] || ''}
          <span class="points-count">共 ${item.fullResult._totalPoints || 0} 个测试点</span>
          <span class="history-detail-time">📅 ${new Date(item.timestamp).toLocaleString('zh-CN')}</span>
        </div>
        ${item.fullResult.description ? `<div class="ai-feature-desc">${escapeHtml(item.fullResult.description)}</div>` : ''}

        ${testPointsHtml}
        ${dimensionsHtml}

        ${item.fullResult.risks && item.fullResult.risks.length > 0 ? `
          <div class="ai-risks">
            <div class="risks-header">⚠️ 潜在风险</div>
            ${item.fullResult.risks.map(risk => `<div class="risk-item">• ${escapeHtml(risk)}</div>`).join('')}
          </div>
        ` : ''}

        ${item.fullResult.suggestions && item.fullResult.suggestions.length > 0 ? `
          <div class="ai-suggestions">
            <div class="suggestions-header">💡 改进建议</div>
            ${item.fullResult.suggestions.map(s => `<div class="suggestion-item">• ${escapeHtml(s)}</div>`).join('')}
          </div>
        ` : ''}

        <div class="ai-result-actions" style="margin-top:12px;">
          <button class="btn-primary small" onclick="addHistoryPointsToChecklist('${id}')">📋 添加到清单</button>
          <button class="btn-secondary small" onclick="copyHistoryResult('${id}')">📋 复制</button>
          <button class="btn-secondary small" onclick="rescanHistoryItem('${id}')">🔄 重新扫描</button>
          <button class="btn-secondary small" onclick="deleteHistoryItem('${id}')">🗑️ 删除</button>
        </div>
      </div>
    `;

    // 保存当前结果以便复制等操作
    aiCurrentResult = item.fullResult;

  } else {
    // 旧版本历史记录，只有摘要信息
    const categoryName = appData.customCategories.checklist[item.category] ||
                        categoryMap.checklist[item.category] ||
                        (item.category === 'custom' ? '自定义' : item.category);

    resultContent.innerHTML = `
      <div class="ai-feature-card history-detail-view">
        <div class="ai-feature-header">
          <span class="ai-feature-name">${escapeHtml(item.featureName)}</span>
          <span class="ai-feature-category">${categoryName}</span>
        </div>
        <div class="ai-feature-meta">
          <span class="points-count">${item.pointsCount}个测试点</span>
          <span class="history-detail-time">${new Date(item.timestamp).toLocaleString('zh-CN')}</span>
        </div>
        <div class="history-detail-url">${escapeHtml(item.url)}</div>
        <div class="history-detail-note">
          💡 这是旧版本历史记录（无完整数据），请点击"重新扫描"获取完整分析
        </div>
        <div class="ai-result-actions" style="margin-top:12px;">
          <button class="btn-primary small" onclick="rescanHistoryItem('${id}')">🔄 重新扫描</button>
          <button class="btn-secondary small" onclick="copyHistoryItem('${id}')">📋 复制URL</button>
          <button class="btn-secondary small" onclick="deleteHistoryItem('${id}')">🗑️ 删除</button>
        </div>
      </div>
    `;
  }
}

// 重新扫描历史项（需要用户切换到对应页面）
async function rescanHistoryItem(id) {
  const item = aiHistory.find(h => h.id === id);
  if (!item) return;

  // 检查当前页面是否和历史页面一致
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tabs[0] && tabs[0].url === item.url) {
    // 页面一致，直接扫描
    await runAIScan('standard');
  } else {
    // 页面不一致，提示用户
    Toast.info(`请先切换到原页面后扫描：\n${item.pageTitle || item.url}`, 5000);
    // 可选：复制URL到剪贴板方便用户打开
    await navigator.clipboard.writeText(item.url);
    Toast.info('URL已复制到剪贴板', 2000);
  }
}

// 复制历史项URL
async function copyHistoryItem(id) {
  const item = aiHistory.find(h => h.id === id);
  if (!item) return;

  await navigator.clipboard.writeText(item.url);
  Toast.success('URL已复制');
}

// 从历史记录复制完整结果
async function copyHistoryResult(id) {
  const item = aiHistory.find(h => h.id === id);
  if (!item || !item.fullResult) {
    Toast.warning('该历史记录无完整数据');
    return;
  }

  // 临时设置为当前结果以使用copyAIResult函数
  const originalResult = aiCurrentResult;
  aiCurrentResult = item.fullResult;
  copyAIResult();
  aiCurrentResult = originalResult;
}

// 从历史记录添加测试点到清单
async function addHistoryPointsToChecklist(id) {
  const item = aiHistory.find(h => h.id === id);
  if (!item || !item.fullResult) {
    Toast.warning('该历史记录无完整数据');
    return;
  }

  // 临时设置为当前结果以使用addAIPointsToChecklist函数
  const originalResult = aiCurrentResult;
  aiCurrentResult = item.fullResult;
  await addAIPointsToChecklist('all');
  aiCurrentResult = originalResult;
}

// 删除单条历史记录
async function deleteHistoryItem(id) {
  if (await Confirm.show('确定要删除这条历史记录吗？')) {
    await AIManager.deleteHistory(id);
    aiHistory = await AIManager.getHistory();
    renderAIHistory();
    Toast.success('已删除');
  }
}

// 细化测试点
async function refineTestPoints() {
  if (!aiCurrentResult || !aiCurrentResult._allPoints) {
    Toast.warning('请先进行页面扫描');
    return;
  }

  const currentPoints = aiCurrentResult._allPoints;
  const currentCount = currentPoints.length;

  // 显示确认对话框
  const confirmed = await Confirm.show(
    `当前已有 ${currentCount} 个测试点，将基于这些测试点进行细化分析。\n\n` +
    `细化内容包括：\n` +
    `• 🆕 识别遗漏的测试场景\n` +
    `• 🔍 细化笼统的测试点\n` +
    `• 🛡️ 补充安全性测试\n` +
    `• ⚡ 补充性能测试考量\n\n` +
    `是否继续？`
  );

  if (!confirmed) {
    return;
  }

  currentRefineMode = true;
  currentRefinePoints = currentPoints;

  Toast.info(`正在基于 ${currentCount} 个已有测试点进行细化分析...`, 3000);

  await runAIScan('standard');
}

// 复制AI结果
function copyAIResult() {
  if (!aiCurrentResult) {
    Toast.warning('没有可复制的识别结果');
    return;
  }

  const result = aiCurrentResult;

  // 构建测试点文本（兼容新的分层格式）
  let testPointsText = '';
  if (result.testPoints && typeof result.testPoints === 'object') {
    // 新格式：分层测试点
    let index = 1;
    if (result.testPoints.must && result.testPoints.must.length > 0) {
      testPointsText += '\n【必测项】\n';
      result.testPoints.must.forEach(p => {
        testPointsText += `${index++}. ${p}\n`;
      });
    }
    if (result.testPoints.should && result.testPoints.should.length > 0) {
      testPointsText += '\n【建议测试】\n';
      result.testPoints.should.forEach(p => {
        testPointsText += `${index++}. ${p}\n`;
      });
    }
    if (result.testPoints.could && result.testPoints.could.length > 0) {
      testPointsText += '\n【探索性测试】\n';
      result.testPoints.could.forEach(p => {
        testPointsText += `${index++}. ${p}\n`;
      });
    }
  } else if (result._allPoints && result._allPoints.length > 0) {
    // 兼容旧格式
    testPointsText = result._allPoints.map((p, i) => `${i + 1}. ${p}`).join('\n');
  }

  // 构建维度分析文本
  let dimensionsText = '';
  if (result.dimensions && Object.keys(result.dimensions).length > 0) {
    const dimensionLabels = {
      functional: '功能测试',
      ui: 'UI测试',
      security: '安全测试',
      performance: '性能测试',
      compatibility: '兼容性测试'
    };
    dimensionsText = '\n【多维度分析】\n';
    for (const [key, points] of Object.entries(result.dimensions)) {
      if (points && points.length > 0) {
        dimensionsText += `\n${dimensionLabels[key] || key}：\n`;
        points.forEach(p => {
          dimensionsText += `  • ${p}\n`;
        });
      }
    }
  }

  // 构建风险和建议文本
  let risksText = '';
  if (result.risks && result.risks.length > 0) {
    risksText = '\n【潜在风险】\n' + result.risks.map(r => `  • ${r}`).join('\n') + '\n';
  }
  let suggestionsText = '';
  if (result.suggestions && result.suggestions.length > 0) {
    suggestionsText = '\n【改进建议】\n' + result.suggestions.map(s => `  • ${s}`).join('\n') + '\n';
  }

  // 优先级标签
  const priorityLabels = { high: '高', medium: '中', low: '低' };
  const priority = priorityLabels[result.priority] || '中';

  const text = `功能：${result.featureName}
分类：${result.category}
优先级：${priority}
页面类型：${result.pageType || '其他'}
测试点数量：${result._totalPoints || 0}
${result.description ? `描述：${result.description}\n` : ''}
${testPointsText}
${dimensionsText}
${risksText}
${suggestionsText}
生成时间：${new Date().toLocaleString('zh-CN')}`;

  navigator.clipboard.writeText(text).then(() => {
    Toast.success('结果已复制到剪贴板');
  }).catch(err => {
    Toast.error('复制失败：' + err.message);
  });
}

// ========== 快捷方式 ==========
// quicklinkCategoryMap, emojiList, selectedQuicklinkIds 已移至 quicklink-manager.js

// ========== 文章收藏 ==========
// articleDefaultCategoryMap, selectedArticleIds 已移至 article-manager.js
// renderArticles, updateArticleBulkActionsBar, clearArticleForm, updateArticleCategorySelect,
// updateBulkArticleCategorySelect, openEditArticleModal 已移至 article-manager.js

// renderQuicklinks 已移至 quicklink-manager.js
function renderQuicklinks_OLD_MOVED_TO_QUICKLINK_MANAGER(category = 'all', searchQuery = '') {
  console.log('renderQuicklinks called, category:', category, 'search:', searchQuery, 'items:', appData.quicklinks.length);
}

// ========== 弹窗关闭按钮处理 ==========

function initModalCloseButtons() {
  // 为所有弹窗的关闭按钮添加事件
  document.querySelectorAll('.modal-close-btn').forEach(btn => {
    btn.addEventListener('click', function() {
      const modal = this.closest('.modal');
      if (modal) {
        modal.classList.remove('show');
        // 如果是文章弹窗，清空表单
        if (modal.id === 'addArticleModal') {
          clearArticleForm();
        }
      }
    });
  });

  // 文章弹窗点击遮罩层关闭
  const articleModal = document.getElementById('addArticleModal');
  if (articleModal) {
    articleModal.addEventListener('click', (e) => {
      if (e.target === articleModal) {
        articleModal.classList.remove('show');
        clearArticleForm();
      }
    });
  }
}

// ========== ESC 键关闭弹窗 ==========

function initEscKeyHandler() {
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const visibleModal = document.querySelector('.modal.show');
      if (visibleModal) {
        // 如果是文章弹窗，清空表单
        if (visibleModal.id === 'addArticleModal') {
          clearArticleForm();
        }
        visibleModal.classList.remove('show');
      }
      // 关闭确认弹框
      const confirmDialog = document.querySelector('.custom-confirm.show');
      if (confirmDialog) {
        confirmDialog.classList.remove('show');
      }
    }
  });
}

// Toast 和 Confirm 已在 utils.js 中定义，此处移除重复定义
// ========== 自定义确认框 ==========

const Confirm = {
  element: null,
  currentResolve: null,

  init() {
    this.element = document.getElementById('customConfirm');

    document.getElementById('confirmCancel').addEventListener('click', () => {
      this.hide();
      if (this.currentResolve) {
        this.currentResolve(false);
        this.currentResolve = null;
      }
    });

    document.getElementById('confirmOk').addEventListener('click', () => {
      this.hide();
      if (this.currentResolve) {
        this.currentResolve(true);
        this.currentResolve = null;
      }
    });

    // 点击遮罩关闭
    this.element.addEventListener('click', (e) => {
      if (e.target === this.element) {
        this.hide();
        if (this.currentResolve) {
          this.currentResolve(false);
          this.currentResolve = null;
        }
      }
    });
  },

  show(message, options = {}) {
    if (!this.element) this.init();

    const {
      title = '确认操作',
      type = 'warning',
      okText = '确定',
      cancelText = '取消'
    } = options;

    // 设置类型
    this.element.className = 'custom-confirm show ' + type;

    // 设置内容
    document.getElementById('confirmTitle').textContent = title;
    document.getElementById('confirmMessage').textContent = message;
    document.getElementById('confirmOk').textContent = okText;
    document.getElementById('confirmCancel').textContent = cancelText;

    // 返回 Promise
    return new Promise((resolve) => {
      this.currentResolve = resolve;
    });
  },

  hide() {
    if (!this.element) return;
    this.element.classList.remove('show');
  },

  danger(message, options) {
    return this.show(message, { ...options, type: 'danger' });
  },

  warning(message, options) {
    return this.show(message, { ...options, type: 'warning' });
  },

  info(message, options) {
    return this.show(message, { ...options, type: 'info' });
  }
};

// ========== 待办事项 ==========
// todoPriorityLabels, todoPriorityIcons 已移至 todo-manager.js

// 渲染待办事项

// 页面加载完成
document.addEventListener('DOMContentLoaded', init);
