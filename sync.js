// ========== 云端同步管理器（Gitee 仓库） ==========

const SyncManager = {
  // 当前连接状态
  isConnected: false,

  // ========== 初始化 ==========

  // 初始化同步功能
  async init() {
    // 加载 Gitee 配置
    await GiteeStorage.loadConfig();

    // 填充表单字段
    this.fillFormFromConfig();

    // 更新连接状态显示
    this.updateConnectionUI();

    // 绑定事件
    this.bindEvents();

    // 加载自动同步设置
    const result = await chrome.storage.local.get(['autoSyncEnabled']);
    if (result.autoSyncEnabled) {
      document.getElementById('autoSyncToggle').checked = true;
      // 启动定时同步
      this.startScheduledSync();
    }
  },

  // 从配置填充表单
  fillFormFromConfig() {
    const tokenInput = document.getElementById('giteeToken');
    const ownerInput = document.getElementById('giteeOwner');
    const repoInput = document.getElementById('giteeRepo');

    if (tokenInput && GiteeStorage.config.token) {
      tokenInput.value = GiteeStorage.config.token;
    }
    if (ownerInput && GiteeStorage.config.owner) {
      ownerInput.value = GiteeStorage.config.owner;
    }
    if (repoInput && GiteeStorage.config.repo) {
      repoInput.value = GiteeStorage.config.repo;
    }
  },

  // 更新连接状态UI
  updateConnectionUI() {
    const statusDot = document.getElementById('syncStatusDot');
    const statusText = document.getElementById('syncStatusText');

    if (GiteeStorage.isConfigured()) {
      statusDot?.classList.add('connected');
      statusDot?.classList.remove('disconnected');
      if (statusText) {
        statusText.textContent = `已连接 (${GiteeStorage.config.owner}/${GiteeStorage.config.repo})`;
      }
      this.isConnected = true;
    } else {
      statusDot?.classList.remove('connected');
      statusDot?.classList.add('disconnected');
      if (statusText) {
        statusText.textContent = '未连接';
      }
      this.isConnected = false;
    }
  },

  // 绑定事件
  bindEvents() {
    // 测试连接
    document.getElementById('testGiteeConnection')?.addEventListener('click', () => {
      this.testConnection();
    });

    // 配置自动保存（输入框变化时）
    const tokenInput = document.getElementById('giteeToken');
    const ownerInput = document.getElementById('giteeOwner');
    const repoInput = document.getElementById('giteeRepo');

    tokenInput?.addEventListener('change', () => this.saveConfigOnChange());
    ownerInput?.addEventListener('change', () => this.saveConfigOnChange());
    repoInput?.addEventListener('change', () => this.saveConfigOnChange());

    // 创建仓库
    document.getElementById('createGiteeRepoBtn')?.addEventListener('click', () => {
      this.createRepo();
    });

    // 备份到云端
    document.getElementById('syncToGitee')?.addEventListener('click', () => {
      this.backupToCloud();
    });

    // 从云端恢复
    document.getElementById('syncFromGitee')?.addEventListener('click', () => {
      this.restoreFromCloud();
    });

    // 查看历史
    document.getElementById('viewGiteeHistory')?.addEventListener('click', () => {
      this.showHistory();
    });

    // 管理备份
    document.getElementById('viewGiteeBackups')?.addEventListener('click', () => {
      this.showBackups();
    });

    // 打开仓库
    document.getElementById('openGiteeRepo')?.addEventListener('click', () => {
      this.openRepo();
    });

    // 自动同步开关
    document.getElementById('autoSyncToggle')?.addEventListener('change', async (e) => {
      const enabled = e.target.checked;
      await chrome.storage.local.set({ autoSyncEnabled: enabled });

      if (enabled) {
        // 开启时立即进行一次备份
        if (GiteeStorage.isConfigured()) {
          this.showStatus('定时同步已开启，每天自动备份一次', 'info');
          await this.backupToCloud(true); // 首次备份
          this.startScheduledSync(); // 启动定时同步
        } else {
          this.showStatus('定时同步已开启，请先配置 Gitee 连接信息', 'warning');
        }
      } else {
        this.showStatus('定时同步已关闭', 'info');
      }
    });

    // 关闭历史面板
    document.getElementById('closeHistoryBtn')?.addEventListener('click', () => {
      document.getElementById('historyPanel').style.display = 'none';
    });

    // 关闭备份面板
    document.getElementById('closeBackupsBtn')?.addEventListener('click', () => {
      document.getElementById('backupsPanel').style.display = 'none';
    });
  },

  // ========== 自动同步方法 ==========

  // 静默备份（不显示加载状态）
  async backupToCloud(silent = false) {
    // 检查配置
    if (!GiteeStorage.isConfigured()) {
      if (!silent) this.showStatus('请先配置 Gitee 连接信息（Token、用户名、仓库名）', 'error');
      return { success: false, error: '未配置' };
    }

    // 确保配置已加载
    await GiteeStorage.loadConfig();

    if (!silent) {
      this.showLoading('syncToGitee', '备份中...');
    }

    try {
      // 读取本地数据
      const result = await chrome.storage.local.get([
        'checklists', 'bugs', 'tips', 'environments',
        'customCategories', 'quicklinks', 'theme',
        'todos', 'articles'
      ]);

      const data = {
        version: chrome.runtime.getManifest().version,
        timestamp: new Date().toISOString(),
        checklists: result.checklists || [],
        bugs: result.bugs || [],
        tips: result.tips || [],
        environments: result.environments || [],
        customCategories: result.customCategories || {},
        quicklinks: result.quicklinks || [],
        todos: result.todos || [],
        articles: result.articles || [],
        theme: result.theme || 'light'
      };

      // 写入 Gitee
      const writeResult = await GiteeStorage.write(data);

      if (writeResult.success) {
        // 更新最后同步时间
        await chrome.storage.local.set({ lastSyncTime: new Date().toISOString() });

        if (!silent) {
          const date = new Date(writeResult.commit.date).toLocaleString();
          this.showStatus('✅ 备份成功！最后更新：' + date, 'success');
        }

        // 显示自动同步指示器
        this.showAutoSyncIndicator();

        return { success: true };
      } else {
        if (!silent) {
          this.showStatus('❌ 备份失败：' + writeResult.error, 'error');
        }
        return { success: false, error: writeResult.error };
      }
    } catch (error) {
      console.error('备份异常:', error);
      if (!silent) {
        this.showStatus('❌ 备份失败：' + error.message, 'error');
      }
      return { success: false, error: error.message };
    } finally {
      if (!silent) {
        this.hideLoading('syncToGitee', '📤 备份到云端');
      }
    }
  },

  // 显示自动同步指示器
  showAutoSyncIndicator() {
    const indicator = document.getElementById('autoSyncIndicator');
    if (indicator) {
      indicator.style.display = 'flex';
      indicator.classList.add('synced');
      setTimeout(() => {
        indicator.classList.remove('synced');
      }, 2000);
    }
  },

  // ========== 定时同步管理 ==========

  // 启动定时同步（每天一次）
  async startScheduledSync() {
    // 检查是否需要同步（距离上次同步超过24小时）
    const result = await chrome.storage.local.get(['autoSyncEnabled', 'lastSyncTime']);
    if (!result.autoSyncEnabled) return;

    const lastSync = result.lastSyncTime ? new Date(result.lastSyncTime) : null;
    const now = new Date();
    const hoursSinceLastSync = lastSync ? (now - lastSync) / (1000 * 60 * 60) : 999;

    // 超过24小时或从未同步过，执行同步
    if (hoursSinceLastSync >= 24) {
      if (GiteeStorage.isConfigured()) {
        console.log('执行定时同步...');
        await this.backupToCloud(true);
        await this.cleanOldHistory(); // 同步后清理旧历史
      }
    }

    // 设置下次检查（1小时后）
    setTimeout(() => this.startScheduledSync(), 60 * 60 * 1000);
  },

  // 创建快照（关键操作时调用）
  async createSnapshot(snapshotName) {
    if (!GiteeStorage.isConfigured()) {
      return { success: false, error: '未配置 Gitee 连接' };
    }

    await GiteeStorage.loadConfig();

    try {
      const result = await chrome.storage.local.get([
        'checklists', 'bugs', 'tips', 'environments',
        'customCategories', 'quicklinks', 'theme',
        'todos', 'articles'
      ]);

      const data = {
        version: chrome.runtime.getManifest().version,
        timestamp: new Date().toISOString(),
        snapshot: snapshotName || '手动快照',
        checklists: result.checklists || [],
        bugs: result.bugs || [],
        tips: result.tips || [],
        environments: result.environments || [],
        customCategories: result.customCategories || {},
        quicklinks: result.quicklinks || [],
        todos: result.todos || [],
        articles: result.articles || [],
        theme: result.theme || 'light'
      };

      const message = `💾 快照: ${snapshotName || '手动快照'} - ${new Date().toLocaleString()}`;
      const writeResult = await GiteeStorage.write(data, message);

      if (writeResult.success) {
        await chrome.storage.local.set({ lastSyncTime: new Date().toISOString() });
        console.log('快照创建成功:', snapshotName);
        return { success: true };
      }

      return { success: false, error: writeResult.error };
    } catch (error) {
      console.error('创建快照失败:', error);
      return { success: false, error: error.message };
    }
  },

  // 清理旧历史记录（保留最近30天）
  async cleanOldHistory() {
    if (!GiteeStorage.isConfigured()) return;

    try {
      const result = await GiteeStorage.getHistory(50); // 获取最近50条
      if (!result.success) return;

      const now = new Date();
      const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      const toDelete = [];

      result.history.forEach((commit, index) => {
        const commitDate = new Date(commit.date);
        // 跳过最新的10条，只删除超过30天的旧记录
        if (index >= 10 && commitDate < thirtyDaysAgo) {
          toDelete.push(commit.sha);
        }
      });

      if (toDelete.length > 0) {
        console.log(`清理 ${toDelete.length} 条旧历史记录`);
        // 注意：Gitee API 不支持直接删除提交，这里只是记录
        // 真正的清理需要通过创建新仓库或使用 Git 操作
        await chrome.storage.local.set({ oldHistoryMarkedForCleanup: toDelete });
      }
    } catch (error) {
      console.error('清理历史失败:', error);
    }
  },

  // ========== 操作方法 ==========

  // 测试连接
  async testConnection() {
    const token = document.getElementById('giteeToken')?.value?.trim();
    const owner = document.getElementById('giteeOwner')?.value?.trim();

    if (!token) {
      this.showStatus('请输入 Token', 'error');
      return;
    }

    if (!owner) {
      this.showStatus('请输入仓库所有者用户名', 'error');
      return;
    }

    // 临时保存配置进行测试
    await GiteeStorage.saveConfig({
      token,
      owner,
      repo: document.getElementById('giteeRepo')?.value?.trim() || ''
    });

    this.showLoading('testGiteeConnection', '测试中...');

    try {
      const result = await GiteeStorage.testConnection();

      if (result.success) {
        this.showStatus(`连接成功！你好，${result.user.name || result.user.login}`, 'success');

        // 检查仓库
        const repoName = document.getElementById('giteeRepo')?.value?.trim();
        if (repoName) {
          const repoCheck = await GiteeStorage.checkRepo();
          if (repoCheck.exists) {
            this.showStatus(`连接成功！仓库 "${repoCheck.repo.name}" 已存在`, 'success');
          } else {
            this.showStatus(`连接成功！但仓库 "${repoName}" 不存在，请点击"新建"创建`, 'warning');
          }
        }

        this.updateConnectionUI();
      } else {
        // 显示详细错误和帮助信息
        let errorMsg = `❌ ${result.error}`;
        if (result.help) {
          errorMsg += `\n💡 ${result.help}`;
        }
        this.showStatus(errorMsg, 'error');
        this.updateConnectionUI();
      }
    } catch (error) {
      this.showStatus('连接失败：' + error.message, 'error');
      this.updateConnectionUI();
    }

    this.hideLoading('testGiteeConnection', '🔗 测试连接');
  },

  // 保存设置（输入框变化时自动保存）
  async saveConfigOnChange() {
    const token = document.getElementById('giteeToken')?.value?.trim();
    const owner = document.getElementById('giteeOwner')?.value?.trim();
    const repo = document.getElementById('giteeRepo')?.value?.trim();

    await GiteeStorage.saveConfig({ token, owner, repo });
    this.updateConnectionUI();

    // 如果配置完整，自动测试连接
    if (token && owner && repo) {
      // 可选：自动测试连接
      // this.testConnection(true); // true表示静默测试，不显示成功提示
    }
  },

  // 创建仓库
  async createRepo() {
    const repoName = document.getElementById('giteeRepo')?.value?.trim();

    if (!repoName) {
      this.showStatus('请输入仓库名称', 'error');
      return;
    }

    this.showLoading('createGiteeRepoBtn', '创建中...');

    try {
      const result = await GiteeStorage.createRepo(repoName, '测试知识库数据备份仓库');

      if (result.success) {
        this.showStatus(`仓库 "${repoName}" 创建成功！`, 'success');
        this.updateConnectionUI();
      } else {
        this.showStatus('创建失败：' + result.error, 'error');
      }
    } catch (error) {
      this.showStatus('创建失败：' + error.message, 'error');
    }

    this.hideLoading('createGiteeRepoBtn', '新建');
  },

  // 备份到云端
  async backupToCloud() {
    // 检查配置
    if (!GiteeStorage.isConfigured()) {
      this.showStatus('请先配置 Gitee 连接信息（Token、用户名、仓库名）', 'error');
      return;
    }

    // 确保配置已加载
    await GiteeStorage.loadConfig();

    console.log('开始备份到云端...');
    console.log('Gitee 配置:', {
      owner: GiteeStorage.config.owner,
      repo: GiteeStorage.config.repo,
      hasToken: !!GiteeStorage.config.token
    });

    this.showLoading('syncToGitee', '备份中...');

    try {
      // 读取本地数据
      const result = await chrome.storage.local.get([
        'checklists', 'bugs', 'tips', 'environments',
        'customCategories', 'quicklinks', 'theme',
        'todos', 'articles'
      ]);

      console.log('读取本地数据:', {
        checklists: (result.checklists || []).length,
        bugs: (result.bugs || []).length,
        tips: (result.tips || []).length,
        environments: (result.environments || []).length,
        todos: (result.todos || []).length,
        articles: (result.articles || []).length
      });

      const data = {
        version: chrome.runtime.getManifest().version,
        timestamp: new Date().toISOString(),
        checklists: result.checklists || [],
        bugs: result.bugs || [],
        tips: result.tips || [],
        environments: result.environments || [],
        customCategories: result.customCategories || {},
        quicklinks: result.quicklinks || [],
        todos: result.todos || [],
        articles: result.articles || [],
        theme: result.theme || 'light'
      };

      console.log('准备上传数据，大小:', JSON.stringify(data).length, '字节');

      // 写入 Gitee
      const writeResult = await GiteeStorage.write(data);

      console.log('写入结果:', writeResult);

      if (writeResult.success) {
        const date = new Date(writeResult.commit.date).toLocaleString();
        this.showStatus('✅ 备份成功！最后更新：' + date, 'success');
      } else {
        this.showStatus('❌ 备份失败：' + writeResult.error, 'error');
      }
    } catch (error) {
      console.error('备份异常:', error);
      this.showStatus('❌ 备份失败：' + error.message, 'error');
    }

    this.hideLoading('syncToGitee', '📤 备份到云端');
  },

  // 从云端恢复
  async restoreFromCloud() {
    if (!GiteeStorage.isConfigured()) {
      this.showStatus('请先配置 Gitee 连接信息', 'error');
      return;
    }

    this.showLoading('syncFromGitee', '读取中...');

    try {
      // 先获取本地数据，用于冲突检测
      const localData = await chrome.storage.local.get([
        'checklists', 'bugs', 'tips', 'environments',
        'customCategories', 'quicklinks', 'todos', 'articles', 'theme'
      ]);
      const localTimestamp = localData.lastSyncTime || '未知';

      const result = await GiteeStorage.read();

      if (result.success) {
        const cloudTimestamp = result.data.timestamp || '未知';
        const cloudVersion = result.data.version || '未知';
        const currentVersion = chrome.runtime.getManifest().version;

        // 检查版本兼容性
        if (cloudVersion !== '未知' && cloudVersion !== currentVersion) {
          console.warn('版本不匹配:', { cloud: cloudVersion, local: currentVersion });
        }

        // 统计数据对比
        const localCount = {
          checklists: (localData.checklists || []).length,
          bugs: (localData.bugs || []).length,
          tips: (localData.tips || []).length,
          todos: (localData.todos || []).length,
          articles: (localData.articles || []).length
        };
        const cloudCount = {
          checklists: (result.data.checklists || []).length,
          bugs: (result.data.bugs || []).length,
          tips: (result.data.tips || []).length,
          todos: (result.data.todos || []).length,
          articles: (result.data.articles || []).length
        };

        // 构建确认消息
        let confirmMsg = `📊 数据对比\n`;
        confirmMsg += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
        confirmMsg += `        本地数据    云端数据\n`;
        confirmMsg += `清单:     ${localCount.checklists.toString().padStart(4)}      ${cloudCount.checklists.toString().padStart(4)}\n`;
        confirmMsg += `Bug:      ${localCount.bugs.toString().padStart(4)}      ${cloudCount.bugs.toString().padStart(4)}\n`;
        confirmMsg += `技巧:     ${localCount.tips.toString().padStart(4)}      ${cloudCount.tips.toString().padStart(4)}\n`;
        confirmMsg += `待办:     ${localCount.todos.toString().padStart(4)}      ${cloudCount.todos.toString().padStart(4)}\n`;
        confirmMsg += `文章:     ${localCount.articles.toString().padStart(4)}      ${cloudCount.articles.toString().padStart(4)}\n`;
        confirmMsg += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
        confirmMsg += `云端版本：${cloudVersion}\n`;
        confirmMsg += `备份时间：${cloudTimestamp !== '未知' ? new Date(cloudTimestamp).toLocaleString() : '未知'}\n\n`;
        confirmMsg += `⚠️ 此操作将覆盖本地所有数据！\n`;
        confirmMsg += `💡 建议先备份本地数据`;

        const confirmed = await Confirm.warning(confirmMsg);

        if (confirmed) {
          // 先备份本地数据
          const backupKey = 'local_backup_' + Date.now();
          await chrome.storage.local.set({ [backupKey]: localData });
          console.log('本地数据已备份到:', backupKey);

          // 恢复云端数据
          await chrome.storage.local.set({
            checklists: result.data.checklists || [],
            bugs: result.data.bugs || [],
            tips: result.data.tips || [],
            environments: result.data.environments || [],
            customCategories: result.data.customCategories || {},
            quicklinks: result.data.quicklinks || [],
            todos: result.data.todos || [],
            articles: result.data.articles || [],
            theme: result.data.theme || 'light',
            lastSyncTime: new Date().toISOString()
          });

          this.showStatus('✅ 数据恢复成功！（本地数据已自动备份）', 'success');

          // 重新加载数据
          await loadData();
          renderAll();
        }
      } else {
        this.showStatus('读取失败：' + result.error, 'error');
      }
    } catch (error) {
      this.showStatus('读取失败：' + error.message, 'error');
    }

    this.hideLoading('syncFromGitee', '📥 从云端恢复');
  },

  // 查看历史
  async showHistory() {
    if (!GiteeStorage.isConfigured()) {
      this.showStatus('请先配置 Gitee 连接信息', 'error');
      return;
    }

    this.showLoading('viewGiteeHistory', '加载中...');

    try {
      const result = await GiteeStorage.getHistory(10);

      if (result.success) {
        const historyPanel = document.getElementById('historyPanel');
        const historyList = document.getElementById('historyList');

        if (result.history.length === 0) {
          historyList.innerHTML = '<div style="padding: 20px; text-align: center; color: var(--text-secondary);">暂无历史记录</div>';
        } else {
          historyList.innerHTML = result.history.map(commit => {
            const date = new Date(commit.date).toLocaleString();
            const dateStr = date.replace(/'/g, "\\'");
            return `
              <div class="history-item">
                <div style="flex:1;">
                  <div class="history-date">${date}</div>
                  <div class="history-message">${commit.message}</div>
                </div>
                <div style="display:flex; align-items:center; gap:8px;">
                  <div class="history-sha">${commit.sha.slice(0, 7)}</div>
                  <button class="btn-secondary small" onclick="SyncManager.restoreFromSha('${commit.sha}', '${dateStr}')" style="padding:4px 8px; font-size:11px;">恢复</button>
                </div>
              </div>
            `;
          }).join('');
        }

        // 显示历史面板
        historyPanel.style.display = 'block';
      } else {
        this.showStatus('获取历史失败：' + result.error, 'error');
      }
    } catch (error) {
      this.showStatus('获取历史失败：' + error.message, 'error');
    }

    this.hideLoading('viewGiteeHistory', '📜 查看历史');
  },

  // 从历史SHA恢复
  async restoreFromSha(sha, dateStr) {
    if (!GiteeStorage.isConfigured()) {
      this.showStatus('请先配置 Gitee 连接信息', 'error');
      return;
    }

    const confirmed = await Confirm.warning(
      `确认恢复到 ${dateStr} 的版本？\n\n此操作将覆盖本地数据`
    );

    if (!confirmed) return;

    this.showStatus('正在恢复...', 'info');

    try {
      const result = await GiteeStorage.readBySha(sha);

      if (result.success) {
        // 先备份本地数据
        const localData = await chrome.storage.local.get([
          'checklists', 'bugs', 'tips', 'environments',
          'customCategories', 'quicklinks', 'todos', 'articles', 'theme'
        ]);
        const backupKey = 'local_backup_' + Date.now();
        await chrome.storage.local.set({ [backupKey]: localData });

        // 恢复数据
        await chrome.storage.local.set({
          checklists: result.data.checklists || [],
          bugs: result.data.bugs || [],
          tips: result.data.tips || [],
          environments: result.data.environments || [],
          customCategories: result.data.customCategories || {},
          quicklinks: result.data.quicklinks || [],
          todos: result.data.todos || [],
          articles: result.data.articles || [],
          theme: result.data.theme || 'light',
          lastSyncTime: new Date().toISOString()
        });

        this.showStatus('✅ 历史版本恢复成功！（本地数据已自动备份）', 'success');

        // 重新加载数据
        await loadData();
        renderAll();
      } else {
        this.showStatus('恢复失败：' + result.error, 'error');
      }
    } catch (error) {
      this.showStatus('恢复失败：' + error.message, 'error');
    }
  },

  // 显示备份列表
  async showBackups() {
    if (!GiteeStorage.isConfigured()) {
      this.showStatus('请先配置 Gitee 连接信息', 'error');
      return;
    }

    this.showLoading('viewGiteeBackups', '加载中...');

    try {
      const result = await GiteeStorage.getBackups();

      if (result.success) {
        const backupsPanel = document.getElementById('backupsPanel');
        const backupsList = document.getElementById('backupsList');

        if (result.backups.length === 0) {
          backupsList.innerHTML = '<div style="padding: 20px; text-align: center; color: var(--text-secondary);">暂无备份文件</div>';
        } else {
          backupsList.innerHTML = result.backups.map(backup => {
            const size = (backup.size / 1024).toFixed(1) + ' KB';
            return `
              <div class="backup-item">
                <div class="backup-name">${backup.name}</div>
                <div class="backup-size">${size}</div>
                <button class="btn-secondary small" onclick="SyncManager.restoreFromBackup('${backup.name}')" style="padding:4px 8px; font-size:11px;">恢复</button>
              </div>
            `;
          }).join('');
        }

        // 显示备份面板
        backupsPanel.style.display = 'block';
      } else {
        this.showStatus('获取备份列表失败：' + result.error, 'error');
      }
    } catch (error) {
      this.showStatus('获取备份列表失败：' + error.message, 'error');
    }

    this.hideLoading('viewGiteeBackups', '🗂️ 管理备份');
  },

  // 从备份文件恢复
  async restoreFromBackup(backupName) {
    if (!GiteeStorage.isConfigured()) {
      this.showStatus('请先配置 Gitee 连接信息', 'error');
      return;
    }

    const confirmed = await Confirm.warning(
      `确认恢复备份文件 "${backupName}"？\n\n此操作将覆盖本地数据`
    );

    if (!confirmed) return;

    this.showStatus('正在恢复备份...', 'info');

    try {
      const result = await GiteeStorage.readBackup(backupName);

      if (result.success) {
        // 先备份本地数据
        const localData = await chrome.storage.local.get([
          'checklists', 'bugs', 'tips', 'environments',
          'customCategories', 'quicklinks', 'todos', 'articles', 'theme'
        ]);
        const backupKey = 'local_backup_' + Date.now();
        await chrome.storage.local.set({ [backupKey]: localData });

        // 恢复数据
        await chrome.storage.local.set({
          checklists: result.data.checklists || [],
          bugs: result.data.bugs || [],
          tips: result.data.tips || [],
          environments: result.data.environments || [],
          customCategories: result.data.customCategories || {},
          quicklinks: result.data.quicklinks || [],
          todos: result.data.todos || [],
          articles: result.data.articles || [],
          theme: result.data.theme || 'light',
          lastSyncTime: new Date().toISOString()
        });

        this.showStatus('✅ 备份恢复成功！（本地数据已自动备份）', 'success');

        // 重新加载数据
        await loadData();
        renderAll();
      } else {
        this.showStatus('恢复失败：' + result.error, 'error');
      }
    } catch (error) {
      this.showStatus('恢复失败：' + error.message, 'error');
    }
  },

  // 打开仓库
  openRepo() {
    if (!GiteeStorage.isConfigured()) {
      this.showStatus('请先配置 Gitee 连接信息', 'error');
      return;
    }

    chrome.tabs.create({ url: GiteeStorage.getRepoUrl() });
  },

  // ========== UI 辅助方法 ==========

  // 显示状态消息
  showStatus(message, type = 'info') {
    const statusEl = document.getElementById('giteeSyncStatus');
    if (!statusEl) return;

    // 确保显示
    statusEl.style.display = 'block';

    if (type === 'info' && message.includes('<div')) {
      // 显示HTML内容（如历史列表）
      statusEl.innerHTML = message;
      statusEl.className = 'sync-status show';
    } else {
      statusEl.textContent = message;
      statusEl.className = 'sync-status show ' + type;
    }
  },

  // 显示加载状态
  showLoading(btnId, text) {
    const btn = document.getElementById(btnId);
    if (btn) {
      btn.disabled = true;
      btn.dataset.originalText = btn.textContent;
      btn.innerHTML = `<span class="loading" style="display:inline-block;width:12px;height:12px;border:2px solid currentColor;border-top-color:transparent;border-radius:50%;animation:spin 1s linear infinite;vertical-align:middle;margin-right:4px;"></span>${text}`;
    }
  },

  // 隐藏加载状态
  hideLoading(btnId, originalText) {
    const btn = document.getElementById(btnId);
    if (btn) {
      btn.disabled = false;
      btn.textContent = originalText;
    }
  }
};

// 添加 loading 动画样式
if (!document.getElementById('syncLoadingStyle')) {
  const style = document.createElement('style');
  style.id = 'syncLoadingStyle';
  style.textContent = `
    @keyframes spin {
      to { transform: rotate(360deg); }
    }
  `;
  document.head.appendChild(style);
}

// ========== 初始化函数 ==========

function initSync() {
  SyncManager.init();
}
