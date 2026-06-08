// ========== 快捷方式管理模块 ==========

/**
 * 快捷方式分类映射
 */
const quicklinkCategoryMap = {
  env: '🌐 测试环境',
  system: '🖥️ 内部系统',
  doc: '📚 文档',
  tool: '🔧 工具',
  other: '📁 其他'
};

/**
 * 可用的表情列表
 */
const emojiList = [
  '🔗', '🌐', '🏠', '⚡', '🚀', '⭐', '💎', '🔥',
  '📊', '📈', '📉', '📁', '📂', '📋', '📝', '📌',
  '🔧', '🛠️', '⚙️', '🔨', '💻', '🖥️', '📱', '🌍',
  '🔐', '🔑', '🔒', '🔓', '🎯', '🏆', '🎪', '🎨',
  '👥', '👤', '👮', '💼', '🏢', '🏭', '🏪', '🏦',
  '📦', '🛒', '🛍️', '💳', '💰', '💵', '🔔', '📢',
  '🐛', '🦋', '🐝', '🐞', '🐜', '🦟', '🕸️', '☁️',
  '☀️', '🌙', '⛅', '🌈', '🌨️', '❄️', '🌊', '⚡'
];

/**
 * 快捷方式管理器对象
 */
const QuicklinkManager = {
  /**
   * 渲染快捷方式列表
   * @param {string} category - 分类筛选
   * @param {string} searchQuery - 搜索关键词
   */
  render(category = 'all', searchQuery = '') {
    const container = document.getElementById('quicklinksContent');
    const select = document.getElementById('quicklinkCategorySelect');

    // 更新分类选择器
    this.updateCategorySelect(select);
    select.value = category;

    // 过滤数据
    let filtered = category === 'all'
      ? appData.quicklinks
      : appData.quicklinks.filter(q => q.category === category);

    // 搜索过滤
    if (searchQuery && searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered.filter(q =>
        (q.name && q.name.toLowerCase().includes(query)) ||
        (q.url && q.url.toLowerCase().includes(query))
      );
    }

    // 更新批量操作栏显示状态
    this.updateBulkActionsBar();

    // 空状态
    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="quicklinks-empty">
          <div class="empty-icon">🔗</div>
          <div class="empty-text">${searchQuery ? '未找到匹配的快捷方式' : '暂无快捷方式<br>点击"添加"开始创建'}</div>
        </div>
      `;
      return;
    }

    // 渲染卡片
    container.innerHTML = filtered.map(ql => {
      const categoryLabel = quicklinkCategoryMap[ql.category] || '📁 其他';
      const isSelected = selectedQuicklinkIds.has(ql.id);
      return `
        <div class="quicklink-card ${isSelected ? 'selected' : ''}" data-id="${ql.id}">
          <div class="quicklink-checkbox-wrapper">
            <input type="checkbox" class="quicklink-checkbox" data-id="${ql.id}" ${isSelected ? 'checked' : ''}>
          </div>
          <div class="quicklink-icon">${escapeHtml(ql.icon || '🔗')}</div>
          <div class="quicklink-name">${escapeHtml(ql.name)}</div>
          <div class="quicklink-actions">
            <button class="edit-btn" data-id="${ql.id}" title="编辑">✏️</button>
            <button class="delete-btn" data-id="${ql.id}" title="删除">🗑️</button>
          </div>
          <div class="quicklink-category">${categoryLabel}</div>
        </div>
      `;
    }).join('');

    // 获取所有按钮进行绑定
    const allDeleteBtns = container.querySelectorAll('.delete-btn');
    const allEditBtns = container.querySelectorAll('.edit-btn');
    const allCards = container.querySelectorAll('.quicklink-card');
    const allCheckboxes = container.querySelectorAll('.quicklink-checkbox');

    // 绑定复选框事件
    allCheckboxes.forEach(cb => {
      const id = cb.dataset.id;
      cb.addEventListener('click', (e) => {
        e.stopPropagation();
        if (cb.checked) {
          selectedQuicklinkIds.add(id);
        } else {
          selectedQuicklinkIds.delete(id);
        }
        this.updateBulkActionsBar();
        // 更新卡片选中状态
        const card = cb.closest('.quicklink-card');
        if (card) {
          card.classList.toggle('selected', cb.checked);
        }
      });
    });

    // 渲染后立即绑定事件到每个元素
    // 注意：必须先绑定按钮事件，再绑定卡片事件，确保按钮优先处理
    allDeleteBtns.forEach(btn => {
      const id = btn.dataset.id;
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        e.stopImmediatePropagation();
        e.preventDefault();
        const confirmed = await Confirm.danger('确定要删除这个快捷方式吗？');
        if (confirmed) {
          await this.delete(id);
          const currentCategory = document.getElementById('quicklinkCategorySelect')?.value || 'all';
          const currentSearch = document.getElementById('quicklinkSearchInput')?.value || '';
          this.render(currentCategory, currentSearch);
        }
      }, { capture: true });
    });

    allEditBtns.forEach(btn => {
      const id = btn.dataset.id;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        e.stopImmediatePropagation();
        e.preventDefault();
        const ql = appData.quicklinks.find(q => q.id === id);
        if (ql) {
          this.openEditModal(ql);
        }
      }, { capture: true });
    });

    // 最后绑定卡片点击事件
    allCards.forEach(card => {
      const id = card.dataset.id;
      const quicklink = appData.quicklinks.find(q => q.id === id);

      card.addEventListener('click', (e) => {
        // 如果点击的是按钮区域或复选框，不处理
        if (e.target.closest('.quicklink-actions') || e.target.closest('.quicklink-checkbox-wrapper')) {
          return;
        }
        if (quicklink && quicklink.url) {
          this.openUrl(quicklink.url);
        }
      });
    });
  },

  /**
   * 更新批量操作栏显示状态
   */
  updateBulkActionsBar() {
    const bulkActionsBar = document.getElementById('quicklinksBulkActions');
    const selectedCount = document.getElementById('quicklinkSelectedCount');
    const selectAllCheckbox = document.getElementById('quicklinkSelectAll');

    if (!bulkActionsBar) return;

    if (selectedQuicklinkIds.size > 0) {
      bulkActionsBar.style.display = 'flex';
      selectedCount.textContent = `${selectedQuicklinkIds.size} 项`;
    } else {
      bulkActionsBar.style.display = 'none';
    }

    // 更新全选复选框状态
    const visibleCards = document.querySelectorAll('.quicklink-card');
    const allSelected = visibleCards.length > 0 &&
      Array.from(visibleCards).every(card => selectedQuicklinkIds.has(card.dataset.id));
    selectAllCheckbox.checked = allSelected && visibleCards.length > 0;
  },

  /**
   * 更新快捷方式分类选择器
   * @param {HTMLElement} select - 选择器元素
   */
  updateCategorySelect(select) {
    const currentValue = select.value;
    select.innerHTML = '<option value="all">全部</option>';

    for (const [key, name] of Object.entries(quicklinkCategoryMap)) {
      const option = document.createElement('option');
      option.value = key;
      option.textContent = name;
      select.appendChild(option);
    }

    if ([...select.options].some(o => o.value === currentValue)) {
      select.value = currentValue;
    }
  },

  /**
   * 清空快捷方式表单
   */
  clearForm() {
    document.getElementById('quicklinkName').value = '';
    document.getElementById('quicklinkUrl').value = '';
    document.getElementById('quicklinkIcon').value = '🔗';
    document.getElementById('quicklinkCategory').value = 'env';
    document.getElementById('quicklinkEditId').value = '';
    document.getElementById('selectedEmoji').textContent = '🔗';
  },

  /**
   * 打开编辑快捷方式弹窗
   * @param {Object} quicklink - 快捷方式对象
   */
  openEditModal(quicklink) {
    this.initEmojiPicker();
    document.getElementById('quicklinkModalTitle').textContent = '编辑快捷方式';
    document.getElementById('quicklinkEditId').value = quicklink.id;
    document.getElementById('quicklinkName').value = quicklink.name || '';
    document.getElementById('quicklinkUrl').value = quicklink.url || '';
    document.getElementById('quicklinkIcon').value = quicklink.icon || '🔗';
    document.getElementById('quicklinkCategory').value = quicklink.category || 'env';
    document.getElementById('selectedEmoji').textContent = quicklink.icon || '🔗';
    document.getElementById('addQuicklinkModal').classList.add('show');
  },

  /**
   * 初始化表情选择器
   */
  initEmojiPicker() {
    const emojiGrid = document.getElementById('emojiPicker');
    const currentIcon = document.getElementById('quicklinkIcon').value || '🔗';

    emojiGrid.innerHTML = emojiList.map(emoji => `
      <button type="button" class="emoji-option ${emoji === currentIcon ? 'selected' : ''}" data-emoji="${emoji}">
        ${emoji}
      </button>
    `).join('');

    // 绑定点击事件
    emojiGrid.querySelectorAll('.emoji-option').forEach(btn => {
      btn.addEventListener('click', () => {
        const emoji = btn.dataset.emoji;
        document.getElementById('quicklinkIcon').value = emoji;
        document.getElementById('selectedEmoji').textContent = emoji;
        emojiGrid.querySelectorAll('.emoji-option').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
      });
    });

    // 初始化环境emoji选择器
    const envEmojiGrid = document.getElementById('envEmojiPicker');
    if (envEmojiGrid) {
      const currentEnvIcon = document.getElementById('envIcon').value || '🌐';
      envEmojiGrid.innerHTML = emojiList.map(emoji => `
        <button type="button" class="emoji-option ${emoji === currentEnvIcon ? 'selected' : ''}" data-emoji="${emoji}">
          ${emoji}
        </button>
      `).join('');

      // 绑定点击事件
      envEmojiGrid.querySelectorAll('.emoji-option').forEach(btn => {
        btn.addEventListener('click', () => {
          const emoji = btn.dataset.emoji;
          document.getElementById('envIcon').value = emoji;
          document.getElementById('envSelectedEmoji').textContent = emoji;
          envEmojiGrid.querySelectorAll('.emoji-option').forEach(b => b.classList.remove('selected'));
          btn.classList.add('selected');
        });
      });
    }
  },

  /**
   * 打开URL
   * @param {string} url - 要打开的URL
   */
  openUrl(url) {
    let urlToOpen = url.trim();

    // 检查是否是危险的协议（javascript:, data:, vbscript: 等）
    const dangerousProtocols = ['javascript:', 'data:', 'vbscript:', 'file:', 'ftp:'];
    const lowerUrl = urlToOpen.toLowerCase();
    if (dangerousProtocols.some(proto => lowerUrl.startsWith(proto))) {
      Toast.error('不支持的链接格式');
      console.warn('Blocked dangerous URL:', urlToOpen);
      return;
    }

    // 如果不是http/https，尝试添加https://
    if (!urlToOpen.startsWith('http://') && !urlToOpen.startsWith('https://')) {
      urlToOpen = 'https://' + urlToOpen;
    }

    // 验证添加https://后仍然是合法URL
    try {
      new URL(urlToOpen);
      chrome.tabs.create({ url: urlToOpen });
    } catch (err) {
      console.error('Invalid URL:', urlToOpen, err);
      Toast.error('链接格式无效');
    }
  },

  /**
   * 添加快捷方式
   * @param {Object} quicklinkData - 快捷方式数据
   */
  async add(quicklinkData) {
    const newQuicklink = {
      id: 'ql-' + Date.now(),
      name: quicklinkData.name,
      url: quicklinkData.url,
      icon: quicklinkData.icon || '🔗',
      category: quicklinkData.category || 'other',
      createdAt: Date.now()
    };
    appData.quicklinks.push(newQuicklink);
    await saveData();
    Toast.success('快捷方式已添加');
  },

  /**
   * 更新快捷方式
   * @param {string} id - 快捷方式ID
   * @param {Object} quicklinkData - 新的快捷方式数据
   */
  async update(id, quicklinkData) {
    const quicklink = appData.quicklinks.find(q => q.id === id);
    if (quicklink) {
      quicklink.name = quicklinkData.name;
      quicklink.url = quicklinkData.url;
      quicklink.icon = quicklinkData.icon;
      quicklink.category = quicklinkData.category;
      quicklink.updatedAt = Date.now();
      await saveData();
      Toast.success('快捷方式已更新');
    }
  },

  /**
   * 删除快捷方式
   * @param {string} id - 快捷方式ID
   */
  async delete(id) {
    appData.quicklinks = appData.quicklinks.filter(q => q.id !== id);
    selectedQuicklinkIds.delete(id);
    await saveData();
    Toast.success('快捷方式已删除');
  },

  /**
   * 获取快捷方式
   * @param {string} id - 快捷方式ID
   * @returns {Object|null} 快捷方式对象
   */
  get(id) {
    return appData.quicklinks.find(q => q.id === id) || null;
  }
};

// 向后兼容 - 保留旧函数名
const renderQuicklinks = (category, searchQuery) => QuicklinkManager.render(category, searchQuery);
const updateBulkActionsBar = () => QuicklinkManager.updateBulkActionsBar();
const updateQuicklinkCategorySelect = (select) => QuicklinkManager.updateCategorySelect(select);
const clearQuicklinkForm = () => QuicklinkManager.clearForm();
const openEditQuicklinkModal = (quicklink) => QuicklinkManager.openEditModal(quicklink);
const initEmojiPicker = () => QuicklinkManager.initEmojiPicker();
