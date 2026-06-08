// ========== 笔记平台适配器 ==========

// 适配器基类（定义统一接口）
class BaseNoteAdapter {
  constructor(config) {
    this.config = config;
  }

  // 检查配置是否完整
  isConfigured() {
    throw new Error('必须实现 isConfigured 方法');
  }

  // 测试连接
  async testConnection() {
    throw new Error('必须实现 testConnection 方法');
  }

  // 保存笔记
  async saveNote(data) {
    throw new Error('必须实现 saveNote 方法');
  }

  // 将数据转换为 Markdown 格式
  convertToMarkdown(data) {
    let md = `# ${data.title}\n\n`;
    md += `**保存时间**: ${new Date().toLocaleString()}\n\n`;
    md += `---\n\n`;

    if (data.items && data.items.length > 0) {
      data.items.forEach((item, index) => {
        const checkbox = item.done ? '- [x]' : '- [ ]';
        md += `${checkbox} ${item.text}\n`;
      });
    }

    if (data.content) {
      md += data.content;
    }

    return md;
  }
}

// ========== 为知笔记适配器 ==========

class WizNoteAdapter extends BaseNoteAdapter {
  constructor(config) {
    super(config);
    this.name = 'wiz';
    this.displayName = '为知笔记';
    this.baseUrl = 'https://api.wiz.cn';
  }

  isConfigured() {
    return !!(this.config.token);
  }

  async testConnection() {
    try {
      const url = `${this.baseUrl}/api?method=token&type=user&token=${this.config.token}`;
      const res = await fetch(url);

      if (!res.ok) {
        return { success: false, error: 'Token 无效' };
      }

      const data = await res.json();
      if (data.code === 200) {
        return {
          success: true,
          user: {
            name: data.result?.name || '未知用户',
            email: data.result?.email || ''
          }
        };
      }

      return { success: false, error: data.message || '连接失败' };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async saveNote(data) {
    try {
      const markdown = this.convertToMarkdown(data);

      // 创建笔记文档
      const url = `${this.baseUrl}/ks/note/create?token=${this.config.token}`;
      const folder = this.config.folder || '/My Notes/';

      const body = {
        html: markdownToHtml(markdown),
        title: data.title,
        category: folder,
        tags: data.tags || ['测试知识库']
      };

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        const errorMsg = errorData.error_message || errorData.message || errorData.error || '保存失败';
        throw new Error(errorMsg);
      }

      const result = await res.json();
      return {
        success: true,
        noteId: result.result?.docGuid || result.noteId,
        url: result.result?.url
      };
    } catch (error) {
      return { success: false, error: error.message || '保存失败' };
    }
  }

  convertToMarkdown(data) {
    let md = `# ${data.title}\n\n`;
    md += `> 保存时间: ${new Date().toLocaleString()}\n\n`;

    if (data.category) {
      md += `**分类**: ${data.category}\n\n`;
    }

    md += `---\n\n`;

    if (data.items && data.items.length > 0) {
      const doneCount = data.items.filter(i => i.done).length;
      md += `**进度**: ${doneCount} / ${data.items.length}\n\n`;

      data.items.forEach((item, index) => {
        const checkbox = item.done ? '- [x]' : '- [ ]';
        md += `${checkbox} ${item.text}\n`;
      });
    }

    if (data.content) {
      md += `\n${data.content}\n`;
    }

    md += `\n---\n\n*本笔记由测试知识库插件自动生成*`;

    return md;
  }
}

// ========== 语雀适配器 ==========

class YuqueAdapter extends BaseNoteAdapter {
  constructor(config) {
    super(config);
    this.name = 'yuque';
    this.displayName = '语雀';
    this.baseUrl = 'https://www.yuque.com/api/v2';
  }

  isConfigured() {
    return !!(this.config.token);
  }

  async testConnection() {
    try {
      const url = `${this.baseUrl}/user?user-token=${this.config.token}`;
      const res = await fetch(url);

      if (!res.ok) {
        if (res.status === 401) {
          return { success: false, error: 'Token 无效或已过期' };
        }
        return { success: false, error: '连接失败: ' + res.status };
      }

      const data = await res.json();
      if (data.data) {
        return {
          success: true,
          user: {
            name: data.data.name || data.data.login,
            avatar: data.data.avatar_url
          }
        };
      }

      return { success: false, error: '认证失败' };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async saveNote(data) {
    try {
      const markdown = this.convertToMarkdown(data);

      // 获取知识库列表（如果没有指定）
      let repoId = this.config.repoId;
      if (!repoId) {
        const repos = await this.getRepos();
        if (repos.success && repos.repos.length > 0) {
          repoId = repos.repos[0].id;
        } else {
          throw new Error('请先指定知识库 ID');
        }
      }

      // 创建文档
      const url = `${this.baseUrl}/repos/${repoId}/docs?user-token=${this.config.token}`;
      const body = {
        title: data.title,
        slug: data.slug || `test-kb-${Date.now()}`,
        format: 'markdown',
        body: markdown
      };

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        const errorMsg = errorData.message || errorData.error?.message || '保存失败';
        throw new Error(errorMsg);
      }

      const result = await res.json();
      return {
        success: true,
        docId: result.data?.id,
        url: result.data?.url
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async getRepos() {
    try {
      const url = `${this.baseUrl}/repos?user-token=${this.config.token}`;
      const res = await fetch(url);

      if (!res.ok) {
        return { success: false, error: '获取知识库失败' };
      }

      const data = await res.json();
      return {
        success: true,
        repos: (data.data || []).map(repo => ({
          id: repo.id,
          name: repo.name,
          namespace: repo.namespace
        }))
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  convertToMarkdown(data) {
    let md = `# ${data.title}\n\n`;
    md += `<blockquote><p>保存时间: ${new Date().toLocaleString()}</p></blockquote>\n\n`;

    if (data.category) {
      md += `<p><strong>分类</strong>: ${data.category}</p>\n\n`;
    }

    md += `---\n\n`;

    if (data.items && data.items.length > 0) {
      const doneCount = data.items.filter(i => i.done).length;
      md += `<p><strong>进度</strong>: ${doneCount} / ${data.items.length}</p>\n\n<ul>\n`;

      data.items.forEach(item => {
        const checked = item.done ? ' [x]' : ' [ ]';
        md += `<li>${checked} ${item.text}</li>\n`;
      });

      md += `</ul>\n`;
    }

    if (data.content) {
      md += `\n${data.content}\n`;
    }

    md += `\n---\n\n<p><em>本笔记由测试知识库插件自动生成</em></p>`;

    return md;
  }
}

// ========== Notion 适配器 ==========

class NotionAdapter extends BaseNoteAdapter {
  constructor(config) {
    super(config);
    this.name = 'notion';
    this.displayName = 'Notion';
    this.baseUrl = 'https://api.notion.com/v1';
    this.apiVersion = '2022-06-28';
  }

  isConfigured() {
    return !!(this.config.token && this.config.pageId);
  }

  async testConnection() {
    try {
      const url = `${this.baseUrl}/pages/${this.config.pageId}`;
      const res = await fetch(url, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${this.config.token}`,
          'Notion-Version': this.apiVersion
        }
      });

      if (!res.ok) {
        if (res.status === 401) {
          return { success: false, error: 'Token 无效或已过期' };
        }
        if (res.status === 404) {
          return { success: false, error: '页面不存在，请检查 Page ID' };
        }
        return { success: false, error: `连接失败: ${res.status}` };
      }

      const data = await res.json();
      if (data.id) {
        return {
          success: true,
          page: {
            id: data.id,
            title: this.extractPageTitle(data)
          }
        };
      }

      return { success: false, error: '认证失败' };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  extractPageTitle(pageData) {
    try {
      const titleProp = pageData.properties?.title || pageData.properties?.Name || pageData.properties?.name;
      if (titleProp && titleProp.title && titleProp.title.length > 0) {
        return titleProp.title[0].plain_text || 'Untitled';
      }
      return 'Untitled';
    } catch {
      return 'Untitled';
    }
  }

  async saveNote(data) {
    try {
      // Notion API 需要特定的块结构
      const blocks = this.markdownToBlocks(data.content || data.title);

      // 首先创建页面
      const pageUrl = `${this.baseUrl}/pages`;
      const pageBody = {
        parent: {
          type: 'page_id',
          page_id: this.config.pageId
        },
        properties: {
          title: {
            title: [
              {
                type: 'text',
                text: {
                  content: data.title || '未命名笔记'
                }
              }
            ]
          }
        }
      };

      const pageRes = await fetch(pageUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.config.token}`,
          'Notion-Version': this.apiVersion,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(pageBody)
      });

      if (!pageRes.ok) {
        const errorData = await pageRes.json().catch(() => ({}));
        const errorMsg = errorData.message || errorData.error?.message || '创建页面失败';
        throw new Error(errorMsg);
      }

      const pageData = await pageRes.json();
      const newPageId = pageData.id;

      // 添加内容块
      if (blocks.length > 0) {
        const appendUrl = `${this.baseUrl}/blocks/${newPageId}/children`;
        // Notion API 限制每次最多添加 100 个块
        const chunkSize = 100;
        for (let i = 0; i < blocks.length; i += chunkSize) {
          const chunk = blocks.slice(i, i + chunkSize);
          const appendRes = await fetch(appendUrl, {
            method: 'PATCH',
            headers: {
              'Authorization': `Bearer ${this.config.token}`,
              'Notion-Version': this.apiVersion,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ children: chunk })
          });

          if (!appendRes.ok) {
            const errorData = await appendRes.json().catch(() => ({}));
            const errorMsg = errorData.message || errorData.error?.message || '添加内容失败';
            throw new Error(errorMsg);
          }
        }
      }

      return {
        success: true,
        pageId: newPageId,
        url: pageData.url
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  // 简单的 Markdown 转 Notion Blocks
  markdownToBlocks(markdown) {
    const blocks = [];
    const lines = markdown.split('\n');
    let inCodeBlock = false;
    let codeContent = [];
    let codeLanguage = '';

    for (let line of lines) {
      // 处理代码块
      if (line.startsWith('```')) {
        if (!inCodeBlock) {
          inCodeBlock = true;
          codeLanguage = line.substring(3).trim() || 'plain text';
          codeContent = [];
        } else {
          // 结束代码块
          blocks.push({
            object: 'block',
            type: 'code',
            code: {
              rich_text: [{
                type: 'text',
                text: { content: codeContent.join('\n') }
              }],
              language: this.normalizeLanguage(codeLanguage)
            }
          });
          inCodeBlock = false;
        }
        continue;
      }

      if (inCodeBlock) {
        codeContent.push(line);
        continue;
      }

      // 处理标题
      const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
      if (headingMatch) {
        const level = headingMatch[1].length;
        const text = headingMatch[2];
        blocks.push({
          object: 'block',
          type: `heading_${level}`.replace('heading_1', 'heading_1').replace('heading_2', 'heading_2').replace('heading_3', 'heading_3'),
          [`heading_${level}`]: {
            rich_text: [{
              type: 'text',
              text: { content: text }
            }]
          }
        });
        continue;
      }

      // 处理分隔线
      if (line.match(/^---+$/)) {
        blocks.push({
          object: 'block',
          type: 'divider',
          divider: {}
        });
        continue;
      }

      // 处理列表
      if (line.startsWith('- ')) {
        const text = line.substring(2);
        // 检查是否是复选框
        const checkboxMatch = text.match(/^\[([ x])\]\s+(.+)$/);
        if (checkboxMatch) {
          blocks.push({
            object: 'block',
            type: 'to_do',
            to_do: {
              rich_text: [{
                type: 'text',
                text: { content: checkboxMatch[2] }
              }],
              checked: checkboxMatch[1] === 'x'
            }
          });
        } else {
          blocks.push({
            object: 'block',
            type: 'bulleted_list_item',
            bulleted_list_item: {
              rich_text: [{
                type: 'text',
                text: { content: text }
              }]
            }
          });
        }
        continue;
      }

      // 处理引用
      if (line.startsWith('> ')) {
        blocks.push({
          object: 'block',
          type: 'quote',
          quote: {
            rich_text: [{
              type: 'text',
              text: { content: line.substring(2) }
            }]
          }
        });
        continue;
      }

      // 处理链接
      const linkMatch = line.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (linkMatch) {
        blocks.push({
          object: 'block',
          type: 'paragraph',
          paragraph: {
            rich_text: [{
              type: 'text',
              text: { content: linkMatch[1], link: { url: linkMatch[2] } }
            }]
          }
        });
        continue;
      }

      // 处理加粗
      if (line.match(/\*\*.+?\*\*/)) {
        const richText = this.parseInlineFormatting(line);
        blocks.push({
          object: 'block',
          type: 'paragraph',
          paragraph: { rich_text: richText }
        });
        continue;
      }

      // 普通段落
      if (line.trim()) {
        blocks.push({
          object: 'block',
          type: 'paragraph',
          paragraph: {
            rich_text: [{
              type: 'text',
              text: { content: line }
            }]
          }
        });
      }
    }

    return blocks;
  }

  parseInlineFormatting(text) {
    const richText = [];
    let remaining = text;

    while (remaining.length > 0) {
      // 检查加粗
      const boldMatch = remaining.match(/^(.+?)\*\*(.+?)\*\*(.*)$/);
      if (boldMatch) {
        if (boldMatch[1]) {
          richText.push({ type: 'text', text: { content: boldMatch[1] } });
        }
        richText.push({
          type: 'text',
          text: { content: boldMatch[2] },
          annotations: { bold: true }
        });
        remaining = boldMatch[3];
        continue;
      }

      // 没有特殊格式，全部作为普通文本
      if (remaining) {
        richText.push({ type: 'text', text: { content: remaining } });
        break;
      }
    }

    return richText;
  }

  normalizeLanguage(lang) {
    const supported = ['abap', 'arduino', 'bash', 'c', 'clojure', 'coffeescript',
      'cpp', 'csharp', 'css', 'dart', 'dockerfile', 'elixir', 'elm', 'erlang',
      'glsl', 'go', 'graphql', 'groovy', 'haskell', 'html', 'java', 'javascript',
      'json', 'kotlin', 'latex', 'lua', 'makefile', 'markdown', 'matlab', 'mysql',
      'nginx', 'objective-c', 'perl', 'php', 'python', 'r', 'ruby', 'rust',
      'scala', 'scss', 'shell', 'sql', 'swift', 'typescript', 'verilog', 'vhdl',
      'visual basic', 'yaml'];

    if (supported.includes(lang.toLowerCase())) {
      return lang.toLowerCase();
    }

    // 常见语言映射
    const map = {
      'js': 'javascript',
      'ts': 'typescript',
      'py': 'python',
      'c++': 'cpp',
      'c#': 'csharp',
      'sh': 'bash',
      'yml': 'yaml'
    };

    return map[lang.toLowerCase()] || 'plain text';
  }

  convertToMarkdown(data) {
    let md = `# ${data.title}\n\n`;
    md += `> 保存时间: ${new Date().toLocaleString()}\n\n`;

    if (data.category) {
      md += `**分类**: ${data.category}\n\n`;
    }

    md += `---\n\n`;

    if (data.items && data.items.length > 0) {
      const doneCount = data.items.filter(i => i.done).length;
      md += `**进度**: ${doneCount} / ${data.items.length}\n\n`;

      data.items.forEach(item => {
        const checkbox = item.done ? '- [x]' : '- [ ]';
        md += `${checkbox} ${item.text}\n`;
      });
    }

    if (data.content) {
      md += `\n${data.content}\n`;
    }

    md += `\n---\n\n*本笔记由测试知识库插件自动生成*`;

    return md;
  }
}

// ========== 适配器工厂 ==========

const NoteAdapters = {
  // 支持的适配器列表
  adapters: {
    wiz: WizNoteAdapter,
    yuque: YuqueAdapter,
    notion: NotionAdapter
  },

  // 获取支持的适配器列表
  getSupportedAdapters() {
    return Object.keys(this.adapters).map(key => ({
      id: key,
      name: this.adapters[key].prototype.displayName
    }));
  },

  // 创建适配器实例
  create(platform, config) {
    const AdapterClass = this.adapters[platform];
    if (!AdapterClass) {
      throw new Error(`不支持的平台: ${platform}`);
    }
    return new AdapterClass(config);
  },

  // 保存笔记配置
  async saveConfig(platform, config) {
    await chrome.storage.local.set({
      notePlatform: platform,
      noteConfig: config
    });
  },

  // 加载笔记配置
  async loadConfig() {
    const result = await chrome.storage.local.get(['notePlatform', 'noteConfig']);
    return {
      platform: result.notePlatform || null,
      config: result.noteConfig || {}
    };
  },

  // 清除笔记配置
  async clearConfig() {
    await chrome.storage.local.remove(['notePlatform', 'noteConfig']);
  }
};

// 简单的 Markdown 转 HTML 工具函数
function markdownToHtml(markdown) {
  let html = markdown
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^> (.+)$/gm, '<blockquote>$1</blockquote>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/^- \[x\] (.+)$/gm, '<li><input type="checkbox" checked disabled> $1</li>')
    .replace(/^- \[ \] (.+)$/gm, '<li><input type="checkbox" disabled> $1</li>')
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    .replace(/^---$/gm, '<hr>')
    .replace(/\n\n/g, '</p><p>')
    .replace(/\n/g, '<br>');

  return `<p>${html}</p>`;
}

// 导出
if (typeof module !== 'undefined' && module.exports) {
  module.exports = NoteAdapters;
}
