// ========== 待办事项管理模块 ==========

/**
 * 待办优先级标签
 */
const todoPriorityLabels = {
  'high': '高',
  'normal': '中',
  'low': '低'
};

/**
 * 待办优先级图标
 */
const todoPriorityIcons = {
  'high': '🔴',
  'normal': '🟡',
  'low': '🟢'
};

/**
 * 待办事项管理器对象
 */
const TodoManager = {
  /**
   * 渲染待办列表
   * @param {string} filter - 筛选条件 (all/active/completed)
   * @param {string} searchQuery - 搜索关键词
   */
  render(filter = 'all', searchQuery = '') {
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
  },

  /**
   * 初始化待办事项事件绑定
   */
  initEvents() {
    const container = document.getElementById('todosContent');
    if (!container) return;

    // 筛选选择器
    const filterSelect = document.getElementById('todoFilterSelect');
    if (filterSelect) {
      filterSelect.addEventListener('change', (e) => {
        const searchQuery = document.getElementById('todoSearchInput')?.value || '';
        this.render(e.target.value, searchQuery);
      });
    }

    // 搜索输入
    const searchInput = document.getElementById('todoSearchInput');
    const searchClearBtn = document.getElementById('todoSearchClearBtn');

    if (searchInput) {
      searchInput.addEventListener('input', debounce(() => {
        const filter = document.getElementById('todoFilterSelect')?.value || 'all';
        this.render(filter, searchInput.value);
      }, 300));
    }

    if (searchClearBtn) {
      searchClearBtn.addEventListener('click', () => {
        if (searchInput) {
          searchInput.value = '';
          const filter = document.getElementById('todoFilterSelect')?.value || 'all';
          this.render(filter, '');
          searchInput.focus();
        }
      });
    }

    // 添加待办按钮
    const addTodoBtn = document.getElementById('addTodoBtn');
    if (addTodoBtn) {
      addTodoBtn.addEventListener('click', () => {
        this.openModal();
      });
    }

    // 清空已完成
    const clearCompletedBtn = document.getElementById('clearCompletedTodosBtn');
    if (clearCompletedBtn) {
      clearCompletedBtn.addEventListener('click', async () => {
        const completedCount = (appData.todos || []).filter(t => t.completed).length;
        if (completedCount === 0) {
          Toast.show('没有已完成的待办事项', 'warning');
          return;
        }
        const confirmed = await Confirm.danger(`确定要清空 ${completedCount} 个已完成的待办事项吗？`);
        if (confirmed) {
          appData.todos = appData.todos.filter(t => !t.completed);
          await saveData();
          const filter = document.getElementById('todoFilterSelect')?.value || 'all';
          this.render(filter);
          Toast.show('已清空完成的待办事项', 'success');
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
          this.render(filter);
        }
        return;
      }

      // 删除按钮
      const deleteBtn = e.target.closest('.delete-todo-btn');
      if (deleteBtn) {
        const id = deleteBtn.dataset.id;
        const confirmed = await Confirm.danger('确定要删除这个待办事项吗？');
        if (confirmed) {
          appData.todos = appData.todos.filter(t => t.id !== id);
          await saveData();
          const filter = document.getElementById('todoFilterSelect')?.value || 'all';
          this.render(filter);
          Toast.show('待办事项已删除', 'success');
        }
        return;
      }

      // 查看按钮
      const viewBtn = e.target.closest('.view-todo-btn');
      if (viewBtn) {
        const id = viewBtn.dataset.id;
        this.showDetail(id);
        return;
      }

      // 编辑按钮
      const editBtn = e.target.closest('.edit-todo-btn');
      if (editBtn) {
        const id = editBtn.dataset.id;
        this.openModal(id);
        return;
      }
    });
  },

  /**
   * 初始化待办弹窗
   */
  initModal() {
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
        Toast.show('请输入待办事项内容', 'warning');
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
        Toast.show('待办事项已更新', 'success');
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
        Toast.show('待办事项已添加', 'success');
      }

      await saveData();
      closeModal();
      const filter = document.getElementById('todoFilterSelect')?.value || 'all';
      this.render(filter);
    });

    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });
  },

  /**
   * 打开待办事项弹窗
   * @param {string|null} todoId - 待办ID，为null时表示添加新待办
   */
  openModal(todoId = null) {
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
    titleInput.focus();
  },

  /**
   * 显示待办事项详情
   * @param {string} todoId - 待办ID
   */
  showDetail(todoId) {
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

    const detailHtml = `
      <div style="padding: 20px;">
        <h3 style="margin: 0 0 16px 0; font-size: 16px;">📋 待办事项详情</h3>

        <div style="background: var(--bg-light); padding: 12px; border-radius: 8px; margin-bottom: 16px;">
          <div style="font-size: 14px; line-height: 1.6;">${escapeHtml(todo.text)}</div>
        </div>

        <div style="display: grid; grid-template-columns: 80px 1fr; gap: 8px; font-size: 13px;">
          <div style="color: var(--text-secondary);">状态：</div>
          <div>${statusHtml}</div>

          <div style="color: var(--text-secondary);">优先级：</div>
          <div>${priorityIcon} ${priorityLabel}</div>

          <div style="color: var(--text-secondary);">截止日期：</div>
          <div style="${isOverdue && !todo.completed ? 'color: var(--danger);' : ''}">${dueDateText}</div>

          <div style="color: var(--text-secondary);">创建时间：</div>
          <div>${createdAtText}</div>

          <div style="color: var(--text-secondary);">完成时间：</div>
          <div>${completedAtText}</div>
        </div>

        <div style="margin-top: 16px; display: flex; gap: 8px;">
          <button id="closeDetailBtn" class="btn-secondary" style="flex: 1;">关闭</button>
          <button id="editFromDetailBtn" class="btn-primary" style="flex: 1;">编辑</button>
        </div>
      </div>
    `;

    // 使用自定义确认对话框显示详情
    const confirmModal = document.getElementById('customConfirm');
    const confirmTitle = document.getElementById('confirmTitle');
    const confirmMessage = document.getElementById('confirmMessage');
    const confirmOk = document.getElementById('confirmOk');
    const confirmCancel = document.getElementById('confirmCancel');

    // 保存原始内容以便恢复
    const originalTitle = confirmTitle.textContent;
    const originalMessage = confirmMessage.innerHTML;

    confirmTitle.textContent = '📋 待办事项详情';
    confirmMessage.innerHTML = detailHtml;
    confirmOk.style.display = 'none';
    confirmCancel.textContent = '关闭';

    // 关闭按钮
    const closeDetailBtn = document.getElementById('closeDetailBtn');
    if (closeDetailBtn) {
      closeDetailBtn.addEventListener('click', () => {
        confirmModal.classList.remove('show');
        // 恢复原始内容
        confirmTitle.textContent = originalTitle;
        confirmMessage.innerHTML = originalMessage;
        confirmOk.style.display = '';
        confirmCancel.textContent = '取消';
      });
    }

    // 编辑按钮
    const editFromDetailBtn = document.getElementById('editFromDetailBtn');
    if (editFromDetailBtn) {
      editFromDetailBtn.addEventListener('click', () => {
        confirmModal.classList.remove('show');
        // 恢复原始内容
        confirmTitle.textContent = originalTitle;
        confirmMessage.innerHTML = originalMessage;
        confirmOk.style.display = '';
        confirmCancel.textContent = '取消';
        // 打开编辑弹窗
        this.openModal(todoId);
      });
    }

    confirmCancel.onclick = () => {
      confirmModal.classList.remove('show');
      // 恢复原始内容
      confirmTitle.textContent = originalTitle;
      confirmMessage.innerHTML = originalMessage;
      confirmOk.style.display = '';
      confirmCancel.textContent = '取消';
    };

    confirmModal.classList.add('show');
  },

  /**
   * 添加待办事项
   * @param {Object} todoData - 待办数据
   */
  async add(todoData) {
    const newTodo = {
      id: 'todo-' + Date.now(),
      text: todoData.text,
      priority: todoData.priority || 'normal',
      dueDate: todoData.dueDate || null,
      completed: false,
      createdAt: Date.now()
    };
    appData.todos.push(newTodo);
    await saveData();
    Toast.show('待办事项已添加', 'success');
  },

  /**
   * 更新待办事项
   * @param {string} id - 待办ID
   * @param {Object} todoData - 新的待办数据
   */
  async update(id, todoData) {
    const todo = appData.todos.find(t => t.id === id);
    if (todo) {
      todo.text = todoData.text;
      todo.priority = todoData.priority;
      todo.dueDate = todoData.dueDate || null;
      todo.updatedAt = Date.now();
      await saveData();
      Toast.show('待办事项已更新', 'success');
    }
  },

  /**
   * 删除待办事项
   * @param {string} id - 待办ID
   */
  async delete(id) {
    appData.todos = appData.todos.filter(t => t.id !== id);
    await saveData();
  },

  /**
   * 切换待办完成状态
   * @param {string} id - 待办ID
   * @param {boolean} completed - 是否完成
   */
  async toggle(id, completed) {
    const todo = appData.todos.find(t => t.id === id);
    if (todo) {
      todo.completed = completed;
      if (completed) {
        todo.completedAt = Date.now();
      } else {
        delete todo.completedAt;
      }
      await saveData();
    }
  },

  /**
   * 获取待办事项
   * @param {string} id - 待办ID
   * @returns {Object|null} 待办对象
   */
  get(id) {
    return appData.todos.find(t => t.id === id) || null;
  }
};

// 向后兼容 - 保留旧函数名
const renderTodos = (filter, searchQuery) => TodoManager.render(filter, searchQuery);
const initTodoEvents = () => TodoManager.initEvents();
const initTodoModal = () => TodoManager.initModal();
const openTodoModal = (todoId) => TodoManager.openModal(todoId);
const showTodoDetail = (todoId) => TodoManager.showDetail(todoId);
