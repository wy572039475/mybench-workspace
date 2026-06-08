// ========== Gitee 仓库存储模块 ==========

const GiteeStorage = {
  // 配置信息（从 chrome.storage.local 读取）
  config: {
    token: '',      // Gitee 个人访问令牌
    owner: '',      // 仓库所有者用户名
    repo: '',       // 仓库名称
    branch: 'main', // 分支名称
    filePath: 'data.json'  // 数据文件路径
  },

  // ========== 初始化 ==========

  // 加载配置
  async loadConfig() {
    const result = await chrome.storage.local.get(['giteeConfig']);
    if (result.giteeConfig) {
      this.config = { ...this.config, ...result.giteeConfig };
      // 从安全存储加载 token
      if (typeof SecureStorage !== 'undefined') {
        const secureToken = await SecureStorage.getItem('gitee_token');
        if (secureToken) {
          this.config.token = secureToken;
        }
      }
      return true;
    }
    return false;
  },

  // 保存配置
  async saveConfig(config) {
    this.config = { ...this.config, ...config };

    // 将 token 分离出来保存到安全存储
    const token = this.config.token;
    const configToSave = { ...this.config };
    delete configToSave.token;

    await chrome.storage.local.set({ giteeConfig: configToSave });

    // 保存 token 到安全存储
    if (typeof SecureStorage !== 'undefined' && token) {
      await SecureStorage.setItem('gitee_token', token);
    }
  },

  // 清除配置
  async clearConfig() {
    this.config = {
      token: '',
      owner: '',
      repo: '',
      branch: 'main',
      filePath: 'data.json'
    };
    await chrome.storage.local.remove(['giteeConfig']);
    // 清除安全存储中的 token
    if (typeof SecureStorage !== 'undefined') {
      await SecureStorage.removeItem('gitee_token');
    }
  },

  // 检查配置是否完整
  isConfigured() {
    return !!(this.config.token && this.config.owner && this.config.repo);
  },

  // ========== 仓库操作 ==========

  // 测试连接
  async testConnection() {
    try {
      const url = `https://gitee.com/api/v5/user?access_token=${this.config.token}`;
      const res = await fetch(url);

      if (!res.ok) {
        if (res.status === 401) {
          return {
            success: false,
            error: 'Token 无效或已过期',
            errorType: 'token_expired',
            help: '请前往 Gitee → 设置 → 私人令牌，重新生成新令牌'
          };
        }
        if (res.status === 403) {
          return {
            success: false,
            error: 'Token 权限不足',
            errorType: 'token_permission',
            help: '请确保令牌勾选了 projects 和 repository 权限'
          };
        }
        return {
          success: false,
          error: '连接失败',
          errorType: 'network',
          help: `状态码：${res.status}，请检查网络连接`
        };
      }

      const user = await res.json();
      return {
        success: true,
        user: {
          login: user.login,
          name: user.name,
          avatar: user.avatar_url
        }
      };
    } catch (error) {
      return {
        success: false,
        error: '网络连接失败',
        errorType: 'network',
        help: error.message
      };
    }
  },

  // 检查仓库是否存在
  async checkRepo() {
    try {
      const url = `https://gitee.com/api/v5/repos/${this.config.owner}/${this.config.repo}?access_token=${this.config.token}`;
      const res = await fetch(url);

      if (res.status === 404) {
        return { exists: false, error: '仓库不存在' };
      }

      if (!res.ok) {
        return { exists: false, error: '检查失败：' + res.status };
      }

      const repo = await res.json();
      return {
        exists: true,
        repo: {
          name: repo.name,
          description: repo.description,
          private: repo.private,
          url: repo.html_url
        }
      };
    } catch (error) {
      return { exists: false, error: error.message };
    }
  },

  // 创建仓库（如果不存在）
  async createRepo(repoName, description = '测试知识库数据备份仓库') {
    try {
      const url = `https://gitee.com/api/v5/user/repos`;
      const res = await fetch(url + `?access_token=${this.config.token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: repoName,
          description: description,
          private: true,
          has_issues: false,
          has_wiki: false,
          auto_init: true
        })
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || '创建仓库失败');
      }

      const repo = await res.json();
      this.config.repo = repoName;
      await this.saveConfig();

      return { success: true, repo };
    } catch (error) {
      return { success: false, error: error.message };
    }
  },

  // ========== 文件操作 ==========

  // 读取数据
  async read() {
    try {
      const url = `https://gitee.com/api/v5/repos/${this.config.owner}/${this.config.repo}/contents/${this.config.filePath}?ref=${this.config.branch}`;
      const res = await fetch(url + `&access_token=${this.config.token}`);

      if (res.status === 404) {
        return { success: false, error: '数据文件不存在，请先进行备份' };
      }

      if (!res.ok) {
        throw new Error('读取失败：' + res.status);
      }

      const file = await res.json();

      // Gitee API 返回的 content 是 base64 编码
      const content = this.base64Decode(file.content);

      try {
        const data = JSON.parse(content);
        return {
          success: true,
          data: data,
          sha: file.sha,
          commit: {
            sha: file.commit?.sha,
            message: file.commit?.message,
            date: file.commit?.date
          }
        };
      } catch (e) {
        return { success: false, error: '数据格式错误' };
      }
    } catch (error) {
      return { success: false, error: error.message };
    }
  },

  // 按SHA读取历史版本的文件内容
  async readBySha(sha) {
    try {
      const url = `https://gitee.com/api/v5/repos/${this.config.owner}/${this.config.repo}/git/blobs/${sha}`;
      const res = await fetch(url + `?access_token=${this.config.token}`);

      if (!res.ok) {
        throw new Error('读取历史版本失败：' + res.status);
      }

      const blob = await res.json();

      // Gitee API 返回的 content 是 base64 编码
      const content = this.base64Decode(blob.content);

      try {
        const data = JSON.parse(content);
        return {
          success: true,
          data: data,
          sha: sha
        };
      } catch (e) {
        return { success: false, error: '数据格式错误' };
      }
    } catch (error) {
      return { success: false, error: error.message };
    }
  },

  // 写入数据
  async write(data, commitMessage = null) {
    try {
      const url = `https://gitee.com/api/v5/repos/${this.config.owner}/${this.config.repo}/contents/${this.config.filePath}`;

      // 先获取当前文件的 sha（用于更新）
      let sha = '';
      let fileExists = false;
      const readResult = await this.read();
      if (readResult.success) {
        sha = readResult.sha;
        fileExists = true;
      }

      // 准备提交数据
      const content = this.base64Encode(JSON.stringify(data, null, 2));
      const message = commitMessage || `更新测试知识库数据 - ${new Date().toLocaleString()}`;

      // 构建请求体（注意：access_token 不在请求体中）
      const body = {
        content: content,
        message: message,
        branch: this.config.branch
      };

      // 如果文件存在，需要添加 sha
      if (fileExists) {
        body.sha = sha;
      }

      // 新建文件用 POST，更新文件用 PUT
      const method = fileExists ? 'PUT' : 'POST';

      // 构建带 access_token 的 URL
      const urlWithToken = `${url}?access_token=${this.config.token}`;

      console.log('Gitee 写入:', { url: urlWithToken, method, fileExists });

      const res = await fetch(urlWithToken, {
        method: method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      if (!res.ok) {
        const errorText = await res.text();
        console.error('Gitee API 错误:', res.status, errorText);
        let errorMsg = '写入失败';
        try {
          const errorJson = JSON.parse(errorText);
          errorMsg = errorJson.message || errorJson.message || '写入失败';
        } catch (e) {
          errorMsg = `写入失败 (${res.status}): ${errorText.substring(0, 100)}`;
        }
        throw new Error(errorMsg);
      }

      const result = await res.json();
      console.log('Gitee 写入成功:', result);
      return {
        success: true,
        sha: result.content.sha,
        commit: {
          sha: result.commit.sha,
          message: result.commit.message,
          date: result.commit.committer.date
        }
      };
    } catch (error) {
      console.error('Gitee 写入异常:', error);
      return { success: false, error: error.message };
    }
  },

  // 创建历史备份文件
  async createBackup(data) {
    const timestamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const backupPath = `backups/${timestamp}.json`;

    try {
      const url = `https://gitee.com/api/v5/repos/${this.config.owner}/${this.config.repo}/contents/${backupPath}`;

      const content = this.base64Encode(JSON.stringify(data, null, 2));
      const message = `创建备份 - ${new Date().toLocaleString()}`;

      // 构建请求体
      const body = {
        content: content,
        message: message,
        branch: this.config.branch
      };

      // 构建带 access_token 的 URL
      const urlWithToken = `${url}?access_token=${this.config.token}`;

      const res = await fetch(urlWithToken, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || '创建备份失败');
      }

      return { success: true, path: backupPath };
    } catch (error) {
      return { success: false, error: error.message };
    }
  },

  // ========== 历史记录 ==========

  // 获取文件历史版本
  async getHistory(limit = 10) {
    try {
      const url = `https://gitee.com/api/v5/repos/${this.config.owner}/${this.config.repo}/commits`;
      const params = new URLSearchParams({
        access_token: this.config.token,
        path: this.config.filePath,
        sha: this.config.branch,
        per_page: limit.toString()
      });

      const res = await fetch(url + '?' + params);

      if (!res.ok) {
        throw new Error('获取历史失败：' + res.status);
      }

      const commits = await res.json();

      return {
        success: true,
        history: commits.map(commit => ({
          sha: commit.sha,
          message: commit.commit.message,
          date: commit.commit.committer.date,
          author: commit.commit.author.name
        }))
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  },

  // 获取备份文件列表
  async getBackups() {
    try {
      const url = `https://gitee.com/api/v5/repos/${this.config.owner}/${this.config.repo}/contents/backups`;
      const params = new URLSearchParams({
        access_token: this.config.token,
        ref: this.config.branch
      });

      const res = await fetch(url + '?' + params);

      if (res.status === 404) {
        return { success: true, backups: [] };
      }

      if (!res.ok) {
        throw new Error('获取备份列表失败：' + res.status);
      }

      const files = await res.json();

      return {
        success: true,
        backups: files.map(file => ({
          name: file.name,
          path: file.path,
          size: file.size,
          date: new Date(parseInt(file.name.replace('.json', '').replace(/-/g, '').slice(0, 8))).toISOString()
        })).sort((a, b) => b.name.localeCompare(a.name))
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  },

  // 读取备份文件
  async readBackup(backupName) {
    try {
      const backupPath = `backups/${backupName}`;
      const url = `https://gitee.com/api/v5/repos/${this.config.owner}/${this.config.repo}/contents/${backupPath}?ref=${this.config.branch}`;

      const res = await fetch(url + `&access_token=${this.config.token}`);

      if (!res.ok) {
        throw new Error('读取备份失败：' + res.status);
      }

      const file = await res.json();
      const content = this.base64Decode(file.content);

      return {
        success: true,
        data: JSON.parse(content)
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  },

  // ========== 工具函数 ==========

  // Base64 编码（处理中文）
  base64Encode(str) {
    // 使用 TextEncoder 处理 UTF-8
    const encoder = new TextEncoder();
    const data = encoder.encode(str);
    return btoa(String.fromCharCode(...data));
  },

  // Base64 解码（处理中文）
  base64Decode(str) {
    const binaryStr = atob(str);
    const bytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
      bytes[i] = binaryStr.charCodeAt(i);
    }
    const decoder = new TextDecoder();
    return decoder.decode(bytes);
  },

  // 获取仓库访问地址
  getRepoUrl() {
    return `https://gitee.com/${this.config.owner}/${this.config.repo}`;
  },

  // 获取文件访问地址
  getFileUrl() {
    return `https://gitee.com/${this.config.owner}/${this.config.repo}/blob/${this.config.branch}/${this.config.filePath}`;
  }
};

// 导出
if (typeof module !== 'undefined' && module.exports) {
  module.exports = GiteeStorage;
}
