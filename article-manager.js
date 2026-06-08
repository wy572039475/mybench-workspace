// ========== 文章收藏管理模块 ==========

/**
 * 文章分类映射（默认分类）
 */
const articleDefaultCategoryMap = {
  'testing': '测试相关',
  'tech': '技术文章',
  'tool': '工具使用',
  'other': '其他'
};

/**
 * 文章管理器对象
 */
const ArticleManager = {
  /**
   * 渲染文章列表
   * @param {string} category - 分类筛选
   * @param {string} searchQuery - 搜索关键词
   */
  render(category = 'all', searchQuery = '') {
    const container = document.getElementById('articlesContent');
    const select = document.getElementById('articleCategorySelect');

    if (!container) return;

    // 合并默认分类和自定义分类
    const allCategories = { ...articleDefaultCategoryMap, ...appData.customCategories.article };

    // 更新分类选择器
    select.innerHTML = '<option value="all">全部</option>';
    for (const [key, name] of Object.entries(allCategories)) {
      const option = document.createElement('option');
      option.value = key;
      option.textContent = name;
      select.appendChild(option);
    }
    select.value = category;

    // 过滤数据
    let filtered = category === 'all'
      ? appData.articles
      : appData.articles.filter(a => a.category === category);

    // 搜索过滤
    if (searchQuery && searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered.filter(a =>
        (a.title && a.title.toLowerCase().includes(query)) ||
        (a.url && a.url.toLowerCase().includes(query))
      );
    }

    // 更新批量操作栏显示状态
    this.updateBulkActionsBar();

    // 空状态
    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="articles-empty" style="text-align:center;padding:60px 20px;color:var(--text-secondary);">
          <div class="empty-icon" style="font-size:48px;margin-bottom:12px;">📰</div>
          <div class="empty-text">${searchQuery ? '未找到匹配的文章' : '暂无文章收藏<br>点击"添加文章"开始收藏'}</div>
        </div>
      `;
      return;
    }

    // 渲染文章列表 - 紧凑布局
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

    // 使用事件委托处理文章卡片事件
    // 移除旧的绑定（如果存在）
    container._articleEventsBound = false;

    if (!container._articleEventsBound) {
      container._articleEventsBound = true;

      // 复选框事件
      container.addEventListener('change', (e) => {
        if (e.target.classList.contains('article-checkbox')) {
          const id = e.target.dataset.id;
          if (e.target.checked) {
            selectedArticleIds.add(id);
          } else {
            selectedArticleIds.delete(id);
          }
          this.updateBulkActionsBar();
          const card = e.target.closest('.article-card');
          if (card) {
            card.classList.toggle('selected', e.target.checked);
          }
        }
      });

      // 删除和编辑按钮事件
      container.addEventListener('click', async (e) => {
        const deleteBtn = e.target.closest('.delete-btn');
        if (deleteBtn) {
          e.stopPropagation();
          e.preventDefault();
          const id = deleteBtn.dataset.id;
          const confirmed = await Confirm.danger('确定要删除这篇文章收藏吗？');
          if (confirmed) {
            appData.articles = appData.articles.filter(a => a.id !== id);
            selectedArticleIds.delete(id);
            await saveData();
            const currentCategory = document.getElementById('articleCategorySelect')?.value || 'all';
            const currentSearch = document.getElementById('articleSearchInput')?.value || '';
            this.render(currentCategory, currentSearch);
          }
          return;
        }

        const editBtn = e.target.closest('.edit-btn');
        if (editBtn) {
          e.stopPropagation();
          e.preventDefault();
          const id = editBtn.dataset.id;
          const article = appData.articles.find(a => a.id === id);
          if (article) {
            this.openEditModal(article);
          }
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
    }
  },

  /**
   * 更新批量操作栏显示状态
   */
  updateBulkActionsBar() {
    const bulkActionsBar = document.getElementById('articlesBulkActions');
    const selectedCount = document.getElementById('articleSelectedCount');
    const selectAllCheckbox = document.getElementById('articleSelectAll');

    if (!bulkActionsBar) return;

    if (selectedArticleIds.size > 0) {
      bulkActionsBar.style.display = 'flex';
      selectedCount.textContent = `${selectedArticleIds.size} 项`;
    } else {
      bulkActionsBar.style.display = 'none';
    }

    const visibleCards = document.querySelectorAll('.article-card');
    if (selectAllCheckbox) {
      const allSelected = visibleCards.length > 0 &&
        Array.from(visibleCards).every(card => selectedArticleIds.has(card.dataset.id));
      selectAllCheckbox.checked = allSelected && visibleCards.length > 0;
    }
  },

  /**
   * 清空文章表单
   */
  clearForm() {
    document.getElementById('articleTitle').value = '';
    document.getElementById('articleUrl').value = '';
    document.getElementById('articleCategory').value = 'testing';
    document.getElementById('articleNotes').value = '';
    document.getElementById('articleEditId').value = '';
  },

  /**
   * 更新文章分类选择器
   */
  updateCategorySelect() {
    const select = document.getElementById('articleCategory');
    const currentValue = select.value;
    const allCategories = { ...articleDefaultCategoryMap, ...appData.customCategories.article };
    select.innerHTML = '';
    for (const [key, name] of Object.entries(allCategories)) {
      const option = document.createElement('option');
      option.value = key;
      option.textContent = name;
      select.appendChild(option);
    }
    select.value = currentValue || 'testing';
  },

  /**
   * 更新批量操作分类选择器
   */
  updateBulkCategorySelect() {
    const select = document.getElementById('bulkArticleCategorySelect');
    if (!select) return;
    const allCategories = { ...articleDefaultCategoryMap, ...appData.customCategories.article };
    select.innerHTML = '';
    for (const [key, name] of Object.entries(allCategories)) {
      const option = document.createElement('option');
      option.value = key;
      option.textContent = name;
      select.appendChild(option);
    }
  },

  /**
   * 打开编辑文章弹窗
   * @param {Object} article - 文章对象
   */
  openEditModal(article) {
    this.clearForm();
    this.updateCategorySelect();
    document.getElementById('articleModalTitle').textContent = '编辑文章收藏';
    document.getElementById('articleEditId').value = article.id;
    document.getElementById('articleTitle').value = article.title;
    document.getElementById('articleUrl').value = article.url;
    document.getElementById('articleCategory').value = article.category;
    document.getElementById('articleNotes').value = article.notes || '';
    document.getElementById('addArticleModal').classList.add('show');
  },

  /**
   * 添加文章
   * @param {Object} articleData - 文章数据
   */
  async add(articleData) {
    const newArticle = {
      id: 'article-' + Date.now(),
      title: articleData.title,
      url: articleData.url,
      category: articleData.category || 'other',
      notes: articleData.notes || '',
      createdAt: Date.now()
    };
    appData.articles.push(newArticle);
    await saveData();
    Toast.success('文章已添加');
  },

  /**
   * 更新文章
   * @param {string} id - 文章ID
   * @param {Object} articleData - 新的文章数据
   */
  async update(id, articleData) {
    const article = appData.articles.find(a => a.id === id);
    if (article) {
      article.title = articleData.title;
      article.url = articleData.url;
      article.category = articleData.category;
      article.notes = articleData.notes;
      article.updatedAt = Date.now();
      await saveData();
      Toast.success('文章已更新');
    }
  },

  /**
   * 删除文章
   * @param {string} id - 文章ID
   */
  async delete(id) {
    appData.articles = appData.articles.filter(a => a.id !== id);
    selectedArticleIds.delete(id);
    await saveData();
  },

  /**
   * 获取文章
   * @param {string} id - 文章ID
   * @returns {Object|null} 文章对象
   */
  get(id) {
    return appData.articles.find(a => a.id === id) || null;
  }
};

// 向后兼容 - 保留旧函数名
const renderArticles = (category, searchQuery) => ArticleManager.render(category, searchQuery);
const updateArticleBulkActionsBar = () => ArticleManager.updateBulkActionsBar();
const clearArticleForm = () => ArticleManager.clearForm();
const updateArticleCategorySelect = () => ArticleManager.updateCategorySelect();
const updateBulkArticleCategorySelect = () => ArticleManager.updateBulkCategorySelect();
const openEditArticleModal = (article) => ArticleManager.openEditModal(article);
