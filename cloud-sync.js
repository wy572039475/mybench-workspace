// ========== 云同步配置页面逻辑 ==========

// 页面元素
const elements = {
  statusDot: document.getElementById('statusDot'),
  statusText: document.getElementById('statusText'),
  statusMessage: document.getElementById('statusMessage'),
  token: document.getElementById('token'),
  owner: document.getElementById('owner'),
  repo: document.getElementById('repo'),
  testBtn: document.getElementById('testBtn'),
  createRepoBtn: document.getElementById('createRepoBtn'),
  autoSyncToggle: document.getElementById('autoSyncToggle'),
  backupBtn: document.getElementById('backupBtn'),
  restoreBtn: document.getElementById('restoreBtn'),
  historyBtn: document.getElementById('historyBtn'),
  backupsBtn: document.getElementById('backupsBtn'),
  cloudStatusSection: document.getElementById('cloudStatusSection'),
  cloudStatusContent: document.getElementById('cloudStatusContent'),
  confirmSection: document.getElementById('confirmSection'),
  confirmContent: document.getElementById('confirmContent'),
  confirmBtn: document.getElementById('confirmBtn'),
  cancelBtn: document.getElementById('cancelBtn')
};

let pendingAction = null;

// ========== 初始化 ==========

async function init() {
  // 加载已保存的配置
  const hasConfig = await GiteeStorage.loadConfig();

  if (hasConfig && GiteeStorage.isConfigured()) {
    // 填充表单
    elements.token.value = GiteeStorage.config.token;
    elements.owner.value = GiteeStorage.config.owner;
    elements.repo.value = GiteeStorage.config.repo;

    // 显示已连接状态
    updateConnectionStatus(true);

    // 加载自动同步设置
    const result = await chrome.storage.local.get(['autoSyncEnabled']);
    elements.autoSyncToggle.checked = result.autoSyncEnabled || false;
  } else {
    updateConnectionStatus(false);
  }

  // 绑定事件
  bindEvents();
}

function bindEvents() {
  // 测试连接
  elements.testBtn.addEventListener('click', testConnection);

  // 创建仓库
  elements.createRepoBtn.addEventListener('click', createRepo);

  // 自动同步开关
  elements.autoSyncToggle.addEventListener('change', toggleAutoSync);

  // 备份到云端
  elements.backupBtn.addEventListener('click', backupToCloud);

  // 从云端恢复
  elements.restoreBtn.addEventListener('click', restoreFromCloud);

  // 查看历史版本
  elements.historyBtn.addEventListener('click', showHistory);

  // 管理备份
  elements.backupsBtn.addEventListener('click', showBackups);

  // 确认操作
  elements.confirmBtn.addEventListener('click', executePendingAction);
  elements.cancelBtn.addEventListener('click', cancelPendingAction);

  // 监听配置变化
  elements.token.addEventListener('change', saveConfigOnChange);
  elements.owner.addEventListener('change', saveConfigOnChange);
  elements.repo.addEventListener('change', saveConfigOnChange);
}

// ========== UI 更新 ==========

function showStatus(message, type = 'info') {
  elements.statusMessage.className = 'status ' + type;
  elements.statusMessage.textContent = message;

  // 3秒后自动隐藏
  setTimeout(() => {
    elements.statusMessage.className = 'status hidden';
  }, 3000);
}

function updateConnectionStatus(connected) {
  if (connected) {
    elements.statusDot.className = 'status-dot connected';
    elements.statusText.textContent = `已连接 (${GiteeStorage.config.owner}/${GiteeStorage.config.repo})`;
  } else {
    elements.statusDot.className = 'status-dot disconnected';
    elements.statusText.textContent = '未连接';
  }
}

function showLoading(btnElement, originalText) {
  btnElement.disabled = true;
  btnElement.innerHTML = '<span class="loading"></span>' + originalText;
}

function hideLoading(btnElement, originalText) {
  btnElement.disabled = false;
  btnElement.textContent = originalText;
}

// ========== 配置操作 ==========

async function testConnection() {
  const token = elements.token.value.trim();
  const owner = elements.owner.value.trim();

  if (!token) {
    showStatus('请输入 Token', 'error');
    return;
  }

  if (!owner) {
    showStatus('请输入仓库所有者用户名', 'error');
    return;
  }

  // 临时更新配置进行测试
  await GiteeStorage.saveConfig({ token, owner, repo: elements.repo.value.trim() });

  showLoading(elements.testBtn, '测试中...');

  try {
    const result = await GiteeStorage.testConnection();

    if (result.success) {
      showStatus(`连接成功！你好，${result.user.name || result.user.login}`, 'success');
      updateConnectionStatus(true);

      // 检查仓库
      if (elements.repo.value.trim()) {
        const repoCheck = await GiteeStorage.checkRepo();
        if (repoCheck.exists) {
          showStatus(`连接成功！仓库 "${repoCheck.repo.name}" 已存在`, 'success');
        } else {
          showStatus(`连接成功！但仓库 "${elements.repo.value}" 不存在，请点击"创建新仓库"`, 'warning');
        }
      }
    } else {
      showStatus('连接失败：' + result.error, 'error');
      updateConnectionStatus(false);
    }
  } catch (error) {
    showStatus('连接失败：' + error.message, 'error');
    updateConnectionStatus(false);
  } finally {
    hideLoading(elements.testBtn, '测试连接');
  }
}

async function createRepo() {
  const repoName = elements.repo.value.trim();

  if (!repoName) {
    showStatus('请输入仓库名称', 'error');
    return;
  }

  showLoading(elements.createRepoBtn, '创建中...');

  try {
    const result = await GiteeStorage.createRepo(repoName, '测试知识库数据备份仓库');

    if (result.success) {
      showStatus(`仓库 "${repoName}" 创建成功！`, 'success');
      updateConnectionStatus(true);
    } else {
      showStatus('创建失败：' + result.error, 'error');
    }
  } catch (error) {
    showStatus('创建失败：' + error.message, 'error');
  } finally {
    hideLoading(elements.createRepoBtn, '创建新仓库');
  }
}

async function saveConfigOnChange() {
  await GiteeStorage.saveConfig({
    token: elements.token.value.trim(),
    owner: elements.owner.value.trim(),
    repo: elements.repo.value.trim()
  });
}

async function toggleAutoSync() {
  await chrome.storage.local.set({
    autoSyncEnabled: elements.autoSyncToggle.checked
  });
  showStatus(
    elements.autoSyncToggle.checked ? '自动同步已开启' : '自动同步已关闭',
    'info'
  );
}

// ========== 数据操作 ==========

async function backupToCloud() {
  if (!GiteeStorage.isConfigured()) {
    showStatus('请先配置 Gitee 连接信息', 'error');
    return;
  }

  showLoading(elements.backupBtn, '备份中...');

  try {
    // 读取本地数据
    const result = await chrome.storage.local.get(['checklists', 'bugs', 'tips', 'environments', 'customCategories', 'quicklinks']);

    const data = {
      version: chrome.runtime.getManifest().version,
      timestamp: new Date().toISOString(),
      checklists: result.checklists || [],
      bugs: result.bugs || [],
      tips: result.tips || [],
      environments: result.environments || [],
      customCategories: result.customCategories || {},
      quicklinks: result.quicklinks || []
    };

    // 写入 Gitee
    const writeResult = await GiteeStorage.write(data);

    if (writeResult.success) {
      showStatus('备份成功！最后更新：' + new Date(writeResult.commit.date).toLocaleString(), 'success');

      // 更新云端状态显示
      await updateCloudStatus(data);
    } else {
      showStatus('备份失败：' + writeResult.error, 'error');
    }
  } catch (error) {
    showStatus('备份失败：' + error.message, 'error');
  } finally {
    hideLoading(elements.backupBtn, '💾 备份到云端');
  }
}

async function restoreFromCloud() {
  if (!GiteeStorage.isConfigured()) {
    showStatus('请先配置 Gitee 连接信息', 'error');
    return;
  }

  showLoading(elements.restoreBtn, '读取中...');

  try {
    const result = await GiteeStorage.read();

    if (result.success) {
      // 清除 loading 状态，显示确认对话框
      hideLoading(elements.restoreBtn, '📥 从云端恢复');

      // 显示确认界面
      showConfirmDialog(
        '从云端恢复数据',
        `云端数据版本：${result.data.version || '未知'}\n` +
        `备份时间：${result.data.timestamp ? new Date(result.data.timestamp).toLocaleString() : '未知'}\n\n` +
        `这将覆盖本地数据，确定要恢复吗？`,
        async () => {
          // 恢复数据
          showLoading(elements.restoreBtn, '恢复中...');
          try {
            await chrome.storage.local.set({
              checklists: result.data.checklists || [],
              bugs: result.data.bugs || [],
              tips: result.data.tips || [],
              environments: result.data.environments || [],
              customCategories: result.data.customCategories || {},
              quicklinks: result.data.quicklinks || []
            });

            showStatus('数据恢复成功！请刷新插件查看', 'success');
            hideConfirmDialog();
          } catch (error) {
            showStatus('恢复失败：' + error.message, 'error');
          } finally {
            hideLoading(elements.restoreBtn, '📥 从云端恢复');
          }
        }
      );
    } else {
      showStatus('读取失败：' + result.error, 'error');
      hideLoading(elements.restoreBtn, '📥 从云端恢复');
    }
  } catch (error) {
    showStatus('读取失败：' + error.message, 'error');
    hideLoading(elements.restoreBtn, '📥 从云端恢复');
  }
}

async function showHistory() {
  if (!GiteeStorage.isConfigured()) {
    showStatus('请先配置 Gitee 连接信息', 'error');
    return;
  }

  showLoading(elements.historyBtn, '加载中...');

  try {
    const result = await GiteeStorage.getHistory(10);

    if (result.success) {
      let html = '<div class="section-title">历史版本（最近10条）</div>';
      html += '<div class="history-list">';

      if (result.history.length === 0) {
        html += '<div style="padding: 20px; text-align: center; color: #888;">暂无历史记录</div>';
      } else {
        result.history.forEach(commit => {
          const date = new Date(commit.date).toLocaleString();
          html += `
            <div class="history-item">
              <div>
                <div class="history-date">${date}</div>
                <div class="history-message">${commit.message}</div>
              </div>
              <div class="history-sha">${commit.sha.slice(0, 7)}</div>
            </div>
          `;
        });
      }

      html += '</div>';
      elements.cloudStatusContent.innerHTML = html;
      elements.cloudStatusSection.style.display = 'block';
    } else {
      showStatus('获取历史失败：' + result.error, 'error');
    }
  } catch (error) {
    showStatus('获取历史失败：' + error.message, 'error');
  } finally {
    hideLoading(elements.historyBtn, '📜 查看历史版本');
  }
}

async function showBackups() {
  if (!GiteeStorage.isConfigured()) {
    showStatus('请先配置 Gitee 连接信息', 'error');
    return;
  }

  showLoading(elements.backupsBtn, '加载中...');

  try {
    const result = await GiteeStorage.getBackups();

    if (result.success) {
      let html = '<div class="section-title">历史备份</div>';

      if (result.backups.length === 0) {
        html += '<div style="padding: 20px; text-align: center; color: #888;">暂无备份文件</div>';
      } else {
        html += '<div class="backup-list">';
        result.backups.forEach(backup => {
          const size = (backup.size / 1024).toFixed(1) + ' KB';
          html += `
            <div class="backup-item">
              <div>
                <div class="backup-name">${backup.name}</div>
              </div>
              <div class="backup-size">${size}</div>
            </div>
          `;
        });
        html += '</div>';

        html += '<div style="margin-top: 12px; font-size: 12px; color: #888;">提示：备份文件可在 Gitee 仓库中直接查看</div>';
      }

      elements.cloudStatusContent.innerHTML = html;
      elements.cloudStatusSection.style.display = 'block';
    } else {
      showStatus('获取备份列表失败：' + result.error, 'error');
    }
  } catch (error) {
    showStatus('获取备份列表失败：' + error.message, 'error');
  } finally {
    hideLoading(elements.backupsBtn, '🗂️ 管理备份');
  }
}

async function updateCloudStatus(data) {
  const size = (JSON.stringify(data).length / 1024).toFixed(1) + ' KB';
  const time = new Date().toLocaleString();

  let html = `
    <div style="font-size: 13px; color: #666;">
      <div>数据大小：${size}</div>
      <div>最后同步：${time}</div>
      <div>仓库地址：<a href="${GiteeStorage.getRepoUrl()}" target="_blank">${GiteeStorage.getRepoUrl()}</a></div>
    </div>
  `;

  elements.cloudStatusContent.innerHTML = html;
  elements.cloudStatusSection.style.display = 'block';
}

// ========== 确认对话框 ==========

function showConfirmDialog(title, message, onConfirm) {
  let html = `<h3 style="margin-bottom: 12px; font-size: 16px;">${title}</h3>`;
  html += `<p style="white-space: pre-wrap; font-size: 13px; color: #666;">${message}</p>`;

  elements.confirmContent.innerHTML = html;
  elements.confirmSection.style.display = 'block';

  pendingAction = onConfirm;
}

function hideConfirmDialog() {
  elements.confirmSection.style.display = 'none';
  pendingAction = null;
}

function executePendingAction() {
  if (pendingAction) {
    pendingAction();
  }
}

function cancelPendingAction() {
  hideConfirmDialog();
}

// ========== 启动 ==========

init();
