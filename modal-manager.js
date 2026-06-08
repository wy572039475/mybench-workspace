// ========== 弹窗管理模块 ==========

/**
 * 弹窗管理器对象
 */
const ModalManager = {
  /**
   * 初始化所有弹窗
   */
  init() {
    this.initChecklistModal();
    this.initEnvModal();
    this.initCategoryModal();
    this.initExportModal();
    this.initNoteSelectModal();
    this.initArticleModal();
    this.initQuicklinkModal();
    this.initModalCloseButtons();
    this.initEscKeyHandler();
  },

  /**
   * 初始化清单弹窗
   */
  initChecklistModal() {
    const checklistModal = document.getElementById('addChecklistModal');
    document.getElementById('addChecklistBtn').addEventListener('click', () => {
      clearChecklistForm();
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
        const confirmed = await this.showEditConfirmDialog(existingChecklist, title, category, items);
        if (!confirmed) return;

        // 应用变更
        const index = appData.checklists.findIndex(c => c.id === editId);
        if (index !== -1) {
          items.forEach((item) => {
            const existingItem = existingChecklist.items.find(ei => ei.text === item.text);
            if (existingItem) item.done = existingItem.done;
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
  },

  /**
   * 显示编辑确认对话框
   * @param {Object} existingChecklist - 现有清单
   * @param {string} newTitle - 新标题
   * @param {string} newCategory - 新分类
   * @param {Array} newItems - 新测试项
   * @returns {Promise<boolean>} 用户是否确认
   */
  async showEditConfirmDialog(existingChecklist, newTitle, newCategory, newItems) {
    const changes = {
      titleChanged: existingChecklist.title !== newTitle,
      categoryChanged: existingChecklist.category !== newCategory,
      addedItems: [],
      removedItems: [],
      unchangedItems: []
    };

    const existingTexts = new Set(existingChecklist.items.map(i => i.text));
    const newTexts = new Set(newItems.map(i => i.text));

    newItems.forEach(item => {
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

    const hasChanges = changes.titleChanged || changes.categoryChanged ||
                      changes.addedItems.length > 0 || changes.removedItems.length > 0;

    if (!hasChanges) return true;

    let changeSummary = '将进行以下变更：\n\n';

    if (changes.titleChanged) {
      changeSummary += `标题："${existingChecklist.title}" → "${newTitle}"\n`;
    }

    if (changes.categoryChanged) {
      const oldCategory = appData.customCategories.checklist[existingChecklist.category] ||
                          categoryMap.checklist[existingChecklist.category] ||
                          (existingChecklist.category === 'custom' ? '自定义' : existingChecklist.category);
      const newCatLabel = appData.customCategories.checklist[newCategory] ||
                          categoryMap.checklist[newCategory] ||
                          (newCategory === 'custom' ? '自定义' : newCategory);
      changeSummary += `分类：${oldCategory} → ${newCatLabel}\n`;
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

    return await Confirm.warning(changeSummary, {
      title: '确认编辑',
      okText: '确认保存',
      cancelText: '取消'
    });
  },

  /**
   * 初始化环境弹窗
   */
  initEnvModal() {
    const envModal = document.getElementById('addEnvModal');
    document.getElementById('addEnvBtn').addEventListener('click', () => {
      clearEnvForm();
      QuicklinkManager.initEmojiPicker();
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
        const index = appData.environments.findIndex(e => e.id === editId);
        if (index !== -1) {
          appData.environments[index] = { id: editId, name, url, account, category, icon, notes };
        }
      } else {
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
        envSearchClear.style.display = e.target.value ? 'block' : 'none';
        searchTimeout = setTimeout(() => {
          const category = document.getElementById('envCategorySelect')?.value || 'all';
          renderEnvironments(category, e.target.value);
        }, 200);
      });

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
  },

  /**
   * 初始化分类弹窗
   */
  initCategoryModal() {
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

      let id = 'custom_' + Date.now();
      const allCategories = { ...categoryMap[type], ...appData.customCategories[type] };
      while (allCategories[id]) {
        id = 'custom_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
      }

      appData.customCategories[type][id] = name;
      await saveData();

      const idPrefix = type === 'checklist' ? 'categorySelect' : `${type}CategorySelect`;
      const selectElement = document.getElementById(`${idPrefix}Wrapper`);

      if (selectElement) {
        updateCategorySelect(type, selectElement);
        selectElement.classList.add('open');
        setTimeout(() => {
          const newOption = selectElement.querySelector(`[data-value="${id}"]`);
          if (newOption) {
            newOption.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            newOption.style.background = 'var(--primary-light, rgba(99, 102, 241, 0.1))';
            setTimeout(() => newOption.style.background = '', 1000);
          }
        }, 50);
      } else {
        if (type === 'env') renderEnvironments();
        else if (type === 'quicklink') QuicklinkManager.render();
        else if (type === 'article') ArticleManager.render();
        setTimeout(() => {
          const select = document.getElementById(`${idPrefix}Select`);
          if (select) select.value = id;
        }, 50);
      }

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
  },

  /**
   * 初始化导出弹窗
   */
  initExportModal() {
    const exportModal = document.getElementById('exportSelectModal');
    document.getElementById('cancelExportBtn').addEventListener('click', () => {
      exportModal.classList.remove('show');
    });

    document.getElementById('confirmExportBtn').addEventListener('click', () => {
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

      if (Object.keys(exportData).length === 0) {
        Toast.warning('请至少选择一项要导出的内容');
        return;
      }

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
  },

  /**
   * 初始化笔记选择弹窗
   */
  initNoteSelectModal() {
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

      if (!window.noteSelection) {
        window.noteSelection = new Set();
      }
      window.noteSelection.clear();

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
  },

  /**
   * 初始化文章弹窗
   */
  initArticleModal() {
    const articleModal = document.getElementById('addArticleModal');

    // 添加文章按钮
    document.getElementById('addArticleBtn')?.addEventListener('click', () => {
      ArticleManager.clearForm();
      ArticleManager.updateCategorySelect();
      document.getElementById('articleModalTitle').textContent = '添加文章收藏';
      document.getElementById('addArticleModal').classList.add('show');
    });

    // 确认按钮
    document.getElementById('confirmArticleBtn')?.addEventListener('click', async () => {
      const editId = document.getElementById('articleEditId').value;
      const title = document.getElementById('articleTitle').value.trim();
      const url = document.getElementById('articleUrl').value.trim();
      const category = document.getElementById('articleCategory').value;
      const notes = document.getElementById('articleNotes').value.trim();

      if (!title || !url) {
        Toast.warning('请填写文章标题和URL');
        return;
      }

      if (editId) {
        await ArticleManager.update(editId, { title, url, category, notes });
      } else {
        await ArticleManager.add({ title, url, category, notes });
      }

      articleModal.classList.remove('show');
      ArticleManager.clearForm();
      const currentCategory = document.getElementById('articleCategorySelect')?.value || 'all';
      const currentSearch = document.getElementById('articleSearchInput')?.value || '';
      ArticleManager.render(currentCategory, currentSearch);
    });

    // 取消按钮
    document.getElementById('cancelArticleBtn')?.addEventListener('click', () => {
      articleModal.classList.remove('show');
      ArticleManager.clearForm();
    });

    // 点击遮罩关闭
    articleModal?.addEventListener('click', (e) => {
      if (e.target === articleModal) {
        articleModal.classList.remove('show');
        ArticleManager.clearForm();
      }
    });
  },

  /**
   * 初始化快捷方式弹窗
   */
  initQuicklinkModal() {
    const quicklinkModal = document.getElementById('addQuicklinkModal');

    // 添加快捷方式按钮
    document.getElementById('addQuicklinkBtn')?.addEventListener('click', () => {
      QuicklinkManager.clearForm();
      QuicklinkManager.initEmojiPicker();
      document.getElementById('quicklinkModalTitle').textContent = '添加快捷方式';
      document.getElementById('quicklinkEditId').value = '';
      quicklinkModal.classList.add('show');
    });

    // 确认按钮
    document.getElementById('confirmQuicklinkBtn')?.addEventListener('click', async () => {
      const editId = document.getElementById('quicklinkEditId').value;
      const name = document.getElementById('quicklinkName').value.trim();
      const url = document.getElementById('quicklinkUrl').value.trim();
      const icon = document.getElementById('quicklinkIcon').value;
      const category = document.getElementById('quicklinkCategory').value;

      if (!name || !url) {
        Toast.warning('请填写名称和URL');
        return;
      }

      if (editId) {
        await QuicklinkManager.update(editId, { name, url, icon, category });
      } else {
        await QuicklinkManager.add({ name, url, icon, category });
      }

      quicklinkModal.classList.remove('show');
      QuicklinkManager.clearForm();
      const currentCategory = document.getElementById('quicklinkCategorySelect')?.value || 'all';
      const currentSearch = document.getElementById('quicklinkSearchInput')?.value || '';
      QuicklinkManager.render(currentCategory, currentSearch);
    });

    // 取消按钮
    document.getElementById('cancelQuicklinkBtn')?.addEventListener('click', () => {
      quicklinkModal.classList.remove('show');
      QuicklinkManager.clearForm();
    });

    // 点击遮罩关闭
    quicklinkModal?.addEventListener('click', (e) => {
      if (e.target === quicklinkModal) {
        quicklinkModal.classList.remove('show');
        QuicklinkManager.clearForm();
      }
    });

    // 批量改分类弹窗 - 取消
    document.getElementById('cancelBulkCategoryBtn')?.addEventListener('click', () => {
      document.getElementById('bulkCategoryModal').classList.remove('show');
    });
  },

  /**
   * 初始化弹窗关闭按钮
   */
  initModalCloseButtons() {
    document.querySelectorAll('.modal-close-btn').forEach(btn => {
      btn.addEventListener('click', function() {
        const modal = this.closest('.modal');
        if (modal) {
          modal.classList.remove('show');
          if (modal.id === 'addArticleModal') {
            ArticleManager.clearForm();
          }
        }
      });
    });
  },

  /**
   * 初始化ESC键关闭弹窗
   */
  initEscKeyHandler() {
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const visibleModal = document.querySelector('.modal.show');
        if (visibleModal) {
          if (visibleModal.id === 'addArticleModal') {
            ArticleManager.clearForm();
          }
          visibleModal.classList.remove('show');
        }
        const confirmDialog = document.querySelector('.custom-confirm.show');
        if (confirmDialog) {
          confirmDialog.classList.remove('show');
        }
      }
    });
  }
};

// 向后兼容 - 保留旧函数名
// 注意: initModals 在 popup.js 中有更完整的实现，此处不导出以避免冲突
