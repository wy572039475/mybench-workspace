// ========== UI交互管理模块 ==========

/**
 * UI管理器对象
 */
const UIManager = {
  /**
   * 初始化标签页切换功能
   */
  initTabs() {
    // 确保 tabs 容器元素存在并且可见
    const tabsContainer = document.querySelector('.tabs');
    if (tabsContainer) {
      tabsContainer.style.display = 'flex';
      tabsContainer.style.visibility = 'visible';
      tabsContainer.style.opacity = '1';
    }

    const tabs = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');
    const resetBtn = document.getElementById('resetBtn');
    const restoreBtn = document.getElementById('restoreBtn');
    const exportBtn = document.getElementById('exportBtn');

    // 更新底部按钮显示状态
    function updateFooterButtons(tabName) {
      // 只在清单页签显示"清空勾选"按钮
      if (resetBtn) {
        resetBtn.style.display = tabName === 'checklist' ? 'inline-block' : 'none';
      }
      // 只在清单页签显示"导出"按钮
      if (exportBtn) {
        exportBtn.style.display = tabName === 'checklist' ? 'inline-block' : 'none';
      }
      // "恢复默认"按钮在所有页签显示
      if (restoreBtn) {
        restoreBtn.style.display = 'inline-block';
      }
    }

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
          ArticleManager.updateBulkActionsBar();
        }

        // 切换到快捷方式标签时，重置批量操作状态
        if (tabName === 'quicklinks') {
          selectedQuicklinkIds.clear();
          QuicklinkManager.updateBulkActionsBar();
        }

        // 切换到环境标签时，重置批量操作状态
        if (tabName === 'env') {
          selectedEnvIds.clear();
          EnvironmentManager.updateBulkActionsBar();
        }

        // 更新底部按钮显示
        updateFooterButtons(tabName);

        // 确保 tabs 容器元素始终可见
        const tabsContainer = document.querySelector('.tabs');
        if (tabsContainer) {
          tabsContainer.style.display = 'flex';
          tabsContainer.style.visibility = 'visible';
          tabsContainer.style.opacity = '1';
        }
      });
    });

    // 初始化时根据默认页签更新按钮显示
    const initialTab = document.querySelector('.tab-btn.active');
    if (initialTab) {
      updateFooterButtons(initialTab.dataset.tab);
    }

    // 定期检查 tabs 容器元素是否可见
    setInterval(() => {
      const tabsContainer = document.querySelector('.tabs');
      if (tabsContainer) {
        const computedStyle = window.getComputedStyle(tabsContainer);
        if (computedStyle.display === 'none' || computedStyle.visibility === 'hidden' || computedStyle.opacity === '0') {
          tabsContainer.style.display = 'flex';
          tabsContainer.style.visibility = 'visible';
          tabsContainer.style.opacity = '1';
        }
      }
    }, 1000);
  },

  /**
   * 初始化同步页签子页签切换
   */
  initSyncSubTabs() {
    const subTabs = document.querySelectorAll('.sync-sub-tab-btn');
    const subTabContents = document.querySelectorAll('.sync-sub-tab-content');

    subTabs.forEach(tab => {
      tab.addEventListener('click', () => {
        const subTabName = tab.dataset.syncSubTab;

        // 切换按钮激活状态
        subTabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');

        // 切换内容显示
        subTabContents.forEach(content => {
          content.classList.remove('active');
          if (content.dataset.syncSubTab === subTabName) {
            content.classList.add('active');
          }
        });
      });
    });
  },

  /**
   * 初始化搜索功能
   */
  initSearch() {
    const searchInput = document.getElementById('searchInput');
    const searchBtn = document.getElementById('searchBtn');

    const doSearch = () => {
      const query = searchInput.value.trim().toLowerCase();
      if (!query) {
        document.getElementById('searchResults').style.display = 'none';
        // 先移除所有 tab-content（除了 searchResults）的 active 类
        document.querySelectorAll('.tab-content').forEach(tc => {
          if (tc.id !== 'searchResults') {
            tc.classList.remove('active');
          }
        });
        // 然后找到当前活动的 tab 按钮，给对应的 tab-content 添加 active 类
        const activeTabBtn = document.querySelector('.tab-btn.active');
        if (activeTabBtn) {
          const tabName = activeTabBtn.dataset.tab;
          const activeTabContent = document.getElementById(tabName + 'Tab');
          if (activeTabContent) {
            activeTabContent.classList.add('active');
          }
        }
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

      this.renderSearchResults(results, query);
    };

    searchInput.addEventListener('input', debounce(doSearch, 300));
    searchBtn.addEventListener('click', doSearch);
  },

  /**
   * 渲染搜索结果
   * @param {Object} results - 搜索结果对象
   * @param {string} query - 搜索关键词
   */
  renderSearchResults(results, query) {
    const container = document.getElementById('searchResults');
    document.querySelectorAll('.tab-content').forEach(tc => tc.classList.remove('active'));
    container.classList.add('active');
    container.style.display = 'block';

    let html = '';

    if (results.checklists.length > 0) {
      html += '<h4 style="padding: 10px 12px; color: var(--primary);">📋 测试清单</h4>';
      results.checklists.forEach(cl => {
        const matchedItems = cl.items.filter(i => i.text.toLowerCase().includes(query));
        // 展开匹配的测试项
        const matchedItemsHtml = matchedItems.map(item =>
          `<div style="padding: 4px 12px 4px 40px; font-size: 12px; color: var(--text-secondary);">
            • ${highlightText(item.text, query)}
          </div>`
        ).join('');

        html += `
          <div class="checklist-item">
            <div class="checklist-header" style="cursor: default;">
              <span class="checklist-title">${highlightText(cl.title, query)}</span>
              <span class="checklist-progress">${matchedItems.length}项匹配</span>
            </div>
            <div class="checklist-body" style="display: block; padding: 0;">
              ${matchedItemsHtml}
            </div>
          </div>
        `;
      });
    }

    if (results.bugs.length > 0) {
      html += '<h4 style="padding: 10px 12px; color: var(--danger); margin-top: 16px;">🐛 Bug模式</h4>';
      results.bugs.forEach(bug => {
        html += `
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
      });
    }

    if (results.tips.length > 0) {
      html += '<h4 style="padding: 10px 12px; color: var(--warning); margin-top: 16px;">💡 测试技巧</h4>';
      results.tips.forEach(tip => {
        html += `
          <div class="tip-card">
            <div class="tip-header">
              <span class="tip-title">${highlightText(tip.title, query)}</span>
            </div>
            <div class="tip-content">${highlightText(tip.content, query)}</div>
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
  },

  /**
   * 初始化按钮事件
   */
  initButtons() {
    // 关闭按钮
    const closeBtn = document.getElementById('closeBtn');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        window.close();
      });
    }

    // 快捷方式分类选择
    document.getElementById('quicklinkCategorySelect')?.addEventListener('change', (e) => {
      const searchQuery = document.getElementById('quicklinkSearchInput').value;
      QuicklinkManager.render(e.target.value, searchQuery);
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

    if (quicklinkSearchInput) {
      quicklinkSearchInput.addEventListener('input', (e) => {
        updateQuicklinkSearchClearBtn();
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
          const category = document.getElementById('quicklinkCategorySelect').value;
          QuicklinkManager.render(category, e.target.value);
        }, 200);
      });
    }

    // 清空按钮点击事件
    if (quicklinkSearchClearBtn) {
      quicklinkSearchClearBtn.addEventListener('click', () => {
        if (quicklinkSearchInput) {
          quicklinkSearchInput.value = '';
          updateQuicklinkSearchClearBtn();
          const category = document.getElementById('quicklinkCategorySelect').value;
          QuicklinkManager.render(category, '');
          quicklinkSearchInput.focus();
        }
      });
    }

    // 快捷方式批量操作 - 全选/取消全选
    document.getElementById('quicklinkSelectAll')?.addEventListener('change', (e) => {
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
      QuicklinkManager.updateBulkActionsBar();
    });

    // 快捷方式批量操作 - 批量删除
    document.getElementById('bulkDeleteQuicklinksBtn')?.addEventListener('click', async () => {
      if (selectedQuicklinkIds.size === 0) return;
      const confirmed = await Confirm.danger(`确定要删除选中的 ${selectedQuicklinkIds.size} 个快捷方式吗？`);
      if (confirmed) {
        appData.quicklinks = appData.quicklinks.filter(q => !selectedQuicklinkIds.has(q.id));
        selectedQuicklinkIds.clear();
        await saveData();
        const searchQuery = document.getElementById('quicklinkSearchInput').value;
        const category = document.getElementById('quicklinkCategorySelect').value;
        QuicklinkManager.render(category, searchQuery);
      }
    });

    // 快捷方式批量操作 - 批量改分类
    document.getElementById('bulkChangeCategoryBtn')?.addEventListener('click', () => {
      if (selectedQuicklinkIds.size === 0) return;
      document.getElementById('bulkCategoryCount').textContent = selectedQuicklinkIds.size;
      document.getElementById('bulkCategoryModal').classList.add('show');
    });

    // 快捷方式批量改分类弹窗 - 确定
    document.getElementById('confirmBulkCategoryBtn')?.addEventListener('click', async () => {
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
      QuicklinkManager.render(category, searchQuery);
      Toast.success('批量修改分类成功');
    });

    // 快捷方式批量改分类弹窗 - 取消
    document.getElementById('cancelBulkCategoryBtn')?.addEventListener('click', () => {
      document.getElementById('bulkCategoryModal').classList.remove('show');
    });

    // 展开/收起全部
    document.getElementById('toggleExpandAllBtn')?.addEventListener('click', () => {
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
    document.getElementById('toggleTipsExpandBtn')?.addEventListener('click', () => {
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
    document.getElementById('toggleCompactBtn')?.addEventListener('click', () => {
      isCompactMode = !isCompactMode;
      applyCompactMode(isCompactMode);
      chrome.storage.local.set({ compactMode: isCompactMode });
    });

    // 添加分类按钮 - 清单分类
    document.getElementById('addChecklistCategoryBtn')?.addEventListener('click', () => {
      openCategoryModal('checklist', '清单分类');
    });

    // 添加分类按钮 - Bug分类
    document.getElementById('addBugCategoryBtn')?.addEventListener('click', () => {
      openCategoryModal('bug', 'Bug分类');
    });

    // 添加分类按钮 - 技巧分类
    document.getElementById('addTipCategoryBtn')?.addEventListener('click', () => {
      openCategoryModal('tip', '技巧分类');
    });

    // 主题切换
    document.getElementById('themeToggleBtn')?.addEventListener('click', this.toggleTheme);
  },

  /**
   * 切换主题
   */
  toggleTheme() {
    currentTheme = currentTheme === 'light' ? 'dark' : 'light';
    applyTheme(currentTheme);
    saveData();
  },

  /**
   * 渲染所有内容
   */
  renderAll() {
    renderChecklists();
    renderBugs();
    renderTips();
    TodoManager.render();
    ArticleManager.render();
    renderEnvironments();
    QuicklinkManager.render();
  }
};

// 向后兼容 - 保留旧函数名
// 注意: initButtons 在 popup.js 中有更完整的实现，此处不导出以避免冲突
const initTabs = () => UIManager.initTabs();
const initSyncSubTabs = () => UIManager.initSyncSubTabs();
const initSearch = () => UIManager.initSearch();
const renderSearchResults = (results, query) => UIManager.renderSearchResults(results, query);
const toggleTheme = () => UIManager.toggleTheme();
const renderAll = () => UIManager.renderAll();
