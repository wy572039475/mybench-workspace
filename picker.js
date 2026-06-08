// ========== 获取传入的数据 ==========
// 分类映射已统一使用 utils.js 中的 categoryMap

const params = new URLSearchParams(window.location.search);
const content = decodeURIComponent(params.get('content') || '');
const sourceUrl = decodeURIComponent(params.get('sourceUrl') || '');
const addType = params.get('type') || 'checklist'; // checklist, bug, tip

// ========== 工具函数 ==========

// Toast 提示函数
function showToast(message, type = 'info', duration = 2000) {
  const toast = document.getElementById('toast');
  if (!toast) return;

  toast.className = 'toast ' + type;
  toast.textContent = message;

  requestAnimationFrame(() => {
    toast.classList.add('show');
  });

  setTimeout(() => {
    toast.classList.remove('show');
  }, duration);
}

// 格式化来源URL
function formatSourceUrl(url) {
  try {
    const urlObj = new URL(url);
    return urlObj.hostname + urlObj.pathname;
  } catch {
    return url;
  }
}

// generateId() 和 escapeHtml() 已统一使用 utils.js 中的版本

// ========== 数据加载 ==========

async function loadChecklists() {
  const result = await chrome.storage.local.get(['checklists']);
  return result.checklists || [];
}

async function loadBugs() {
  const result = await chrome.storage.local.get(['bugs']);
  return result.bugs || [];
}

async function loadTips() {
  const result = await chrome.storage.local.get(['tips']);
  return result.tips || [];
}

// ========== 渲染函数 ==========

async function renderPicker() {
  const container = document.getElementById('pickerList');
  const titleEl = document.querySelector('h3');

  // 根据类型渲染不同内容
  if (addType === 'checklist') {
    titleEl.textContent = '选择目标清单';
    await renderChecklistPicker(container);
  } else if (addType === 'bug') {
    titleEl.textContent = '添加到 Bug 模式库';
    await renderBugPicker(container);
  } else if (addType === 'tip') {
    titleEl.textContent = '添加到测试技巧库';
    await renderTipPicker(container);
  }

  // 绑定取消按钮
  document.getElementById('cancelBtn').addEventListener('click', () => {
    window.close();
  });
}

// 渲染清单选择器
async function renderChecklistPicker(container) {
  const checklists = await loadChecklists();

  if (checklists.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">📋</div>
        <p>暂无测试清单</p>
        <p style="font-size:12px;margin-top:8px;">请先在插件中创建清单</p>
      </div>
    `;
    return;
  }

  container.innerHTML = checklists.map(cl => {
    const doneCount = cl.items.filter(i => i.done).length;
    const categoryName = categoryMap.checklist[cl.category] || '自定义';

    return `
      <div class="picker-item" data-id="${cl.id}">
        <div class="picker-title">${escapeHtml(cl.title)}</div>
        <div class="picker-meta">
          <span class="picker-category">${categoryName}</span>
          <span class="picker-count">${doneCount}/${cl.items.length}</span>
        </div>
      </div>
    `;
  }).join('');

  // 绑定点击事件
  container.querySelectorAll('.picker-item').forEach(item => {
    item.addEventListener('click', () => addToChecklist(item.dataset.id));
  });
}

// 渲染 Bug 添加界面
async function renderBugPicker(container) {
  container.innerHTML = `
    <div class="bug-form">
      <div class="form-group">
        <label>Bug 标题</label>
        <input type="text" id="bugTitle" value="${escapeHtml(content)}" placeholder="Bug 标题">
      </div>
      <div class="form-group">
        <label>分类</label>
        <select id="bugCategory">
          ${Object.entries(categoryMap.bug).map(([key, name]) =>
            `<option value="${key}">${name}</option>`
          ).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>Bug 描述</label>
        <textarea id="bugDescription" rows="3" placeholder="Bug 详细描述"></textarea>
      </div>
      <div class="form-group">
        <label>典型案例（每行一个）</label>
        <textarea id="bugExamples" rows="2" placeholder="典型案例"></textarea>
      </div>
      <div class="form-group">
        <label>解决方案</label>
        <textarea id="bugSolution" rows="2" placeholder="解决方案"></textarea>
      </div>
      ${sourceUrl && sourceUrl !== 'null' ? `<div class="source-info">🔗 来源: ${escapeHtml(formatSourceUrl(sourceUrl))}</div>` : ''}
      <button id="saveBugBtn" class="btn-primary full-width">保存 Bug 模式</button>
    </div>
  `;

  // 添加样式
  const style = document.createElement('style');
  style.textContent = `
    .bug-form { padding: 8px 0; }
    .form-group { margin-bottom: 12px; }
    .form-group label { display: block; font-size: 12px; font-weight: 500; margin-bottom: 4px; color: var(--text); }
    .form-group input, .form-group select, .form-group textarea {
      width: 100%; padding: 8px 10px; border: 1px solid #e0e0e0; border-radius: 6px;
      font-size: 13px; font-family: inherit; box-sizing: border-box;
    }
    .btn-primary.full-width { width: 100%; padding: 10px; border: none; border-radius: 6px;
      background: var(--primary); color: white; cursor: pointer; font-size: 14px; }
    .source-info { font-size: 11px; color: #999; padding: 8px; background: #f5f5f5;
      border-radius: 4px; margin-bottom: 12px; }
  `;
  document.head.appendChild(style);

  // 绑定保存按钮
  document.getElementById('saveBugBtn').addEventListener('click', saveBug);
}

// 渲染技巧添加界面
async function renderTipPicker(container) {
  container.innerHTML = `
    <div class="tip-form">
      <div class="form-group">
        <label>技巧标题</label>
        <input type="text" id="tipTitle" value="${escapeHtml(content)}" placeholder="技巧标题">
      </div>
      <div class="form-group">
        <label>分类</label>
        <select id="tipCategory">
          ${Object.entries(categoryMap.tip).map(([key, name]) =>
            `<option value="${key}">${name}</option>`
          ).join('')}
        </select>
      </div>
      <div class="form-group">
        <label>技巧内容</label>
        <textarea id="tipContent" rows="6" placeholder="技巧详细内容（支持多行）"></textarea>
      </div>
      ${sourceUrl && sourceUrl !== 'null' ? `<div class="source-info">🔗 来源: ${escapeHtml(formatSourceUrl(sourceUrl))}</div>` : ''}
      <button id="saveTipBtn" class="btn-primary full-width">保存测试技巧</button>
    </div>
  `;

  // 添加样式（复用 Bug 表单样式）
  const style = document.createElement('style');
  style.textContent = `
    .tip-form { padding: 8px 0; }
    .form-group { margin-bottom: 12px; }
    .form-group label { display: block; font-size: 12px; font-weight: 500; margin-bottom: 4px; color: var(--text); }
    .form-group input, .form-group select, .form-group textarea {
      width: 100%; padding: 8px 10px; border: 1px solid #e0e0e0; border-radius: 6px;
      font-size: 13px; font-family: inherit; box-sizing: border-box;
    }
    .btn-primary.full-width { width: 100%; padding: 10px; border: none; border-radius: 6px;
      background: var(--primary); color: white; cursor: pointer; font-size: 14px; }
    .source-info { font-size: 11px; color: #999; padding: 8px; background: #f5f5f5;
      border-radius: 4px; margin-bottom: 12px; }
  `;
  document.head.appendChild(style);

  // 绑定保存按钮
  document.getElementById('saveTipBtn').addEventListener('click', saveTip);
}

// ========== 添加到清单 ==========

async function addToChecklist(checklistId) {
  const result = await chrome.storage.local.get(['checklists']);
  const checklists = result.checklists || [];
  const checklist = checklists.find(c => c.id === checklistId);

  if (!checklist) {
    showToast('清单不存在', 'error');
    return;
  }

  // 构建新项目文本
  let itemText = content;
  if (sourceUrl && sourceUrl !== 'null') {
    itemText = `[来源: ${formatSourceUrl(sourceUrl)}] ${content}`;
  }

  // 添加新项目
  checklist.items.push({
    id: generateId('item-'),
    text: itemText,
    done: false
  });

  // 保存数据
  await chrome.storage.local.set({ checklists });

  // 显示成功提示
  showSuccess(`已添加到「${escapeHtml(checklist.title)}」`);
}

// ========== 保存 Bug ==========

async function saveBug() {
  const title = document.getElementById('bugTitle').value.trim();
  const category = document.getElementById('bugCategory').value;
  const description = document.getElementById('bugDescription').value.trim();
  const examplesText = document.getElementById('bugExamples').value.trim();
  const solution = document.getElementById('bugSolution').value.trim();

  if (!title) {
    showToast('请输入 Bug 标题', 'warning');
    return;
  }

  const result = await chrome.storage.local.get(['bugs']);
  const bugs = result.bugs || [];

  const examples = examplesText ? examplesText.split('\n').filter(l => l.trim()) : [];

  bugs.push({
    id: generateId('bug-'),
    title,
    category,
    description: description || `来自: ${formatSourceUrl(sourceUrl)}`,
    examples,
    solution
  });

  await chrome.storage.local.set({ bugs });

  showSuccess('Bug 模式已保存');
}

// ========== 保存技巧 ==========

async function saveTip() {
  const title = document.getElementById('tipTitle').value.trim();
  const category = document.getElementById('tipCategory').value;
  const tipContent = document.getElementById('tipContent').value.trim();

  if (!title) {
    showToast('请输入技巧标题', 'warning');
    return;
  }

  if (!tipContent) {
    showToast('请输入技巧内容', 'warning');
    return;
  }

  const result = await chrome.storage.local.get(['tips']);
  const tips = result.tips || [];

  tips.push({
    id: generateId('tip-'),
    title,
    category,
    content: tipContent
  });

  await chrome.storage.local.set({ tips });

  showSuccess('测试技巧已保存');
}

// ========== 显示成功状态 ==========

function showSuccess(message) {
  document.body.innerHTML = `
    <div class="success-state">
      <div class="success-icon">✅</div>
      <div class="success-text">${escapeHtml(message)}</div>
    </div>
  `;

  setTimeout(() => {
    window.close();
  }, 1500);
}

// ========== 初始化 ==========

renderPicker();
