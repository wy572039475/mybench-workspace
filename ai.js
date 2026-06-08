// ========== AI识别模块 ==========

const AIManager = {
  // 当前识别结果
  currentResult: null,

  // 历史记录
  scanHistory: [],

  // 最大历史记录数
  maxHistory: 50,

  // 错误类型枚举
  ErrorTypes: {
    NETWORK: 'network',
    API_KEY: 'api_key',
    QUOTA: 'quota',
    PARSE: 'parse',
    TIMEOUT: 'timeout',
    UNKNOWN: 'unknown'
  },

  // 获取错误类型和友好消息
  parseError(error) {
    const msg = error.message || error.toString();

    // 网络错误
    if (msg.includes('fetch') || msg.includes('network') || msg.includes('Failed to fetch') || msg.includes('ECONNREFUSED')) {
      return { type: this.ErrorTypes.NETWORK, message: '网络连接失败，请检查网络设置' };
    }

    // API Key错误
    if (msg.includes('401') || msg.includes('403') || msg.includes('Unauthorized') || msg.includes('Invalid') || msg.includes('authentication')) {
      return { type: this.ErrorTypes.API_KEY, message: 'API Key 无效或已过期，请检查配置' };
    }

    // 配额错误
    if (msg.includes('429') || msg.includes('quota') || msg.includes('rate limit') || msg.includes('credits')) {
      return { type: this.ErrorTypes.QUOTA, message: 'API 配额已用完或请求过于频繁，请稍后重试' };
    }

    // 超时错误
    if (msg.includes('timeout') || msg.includes('Timeout')) {
      return { type: this.ErrorTypes.TIMEOUT, message: '请求超时，请检查网络连接或稍后重试' };
    }

    // 解析错误
    if (msg.includes('解析') || msg.includes('parse') || msg.includes('JSON')) {
      return { type: this.ErrorTypes.PARSE, message: 'AI返回结果解析失败，请重试或联系支持' };
    }

    return { type: this.ErrorTypes.UNKNOWN, message: msg || '未知错误，请重试' };
  },

  // 验证API Key格式
  validateApiKey(key, provider) {
    // 去除首尾空格
    const trimmedKey = key ? key.trim() : '';

    if (!trimmedKey || trimmedKey.length === 0) {
      return { valid: false, message: 'API Key 不能为空' };
    }

    const patterns = {
      openai: /^sk-[a-zA-Z0-9]{32,}$/,
      claude: /^sk-ant-[a-zA-Z0-9_-]{50,}$/,
      // 智谱 Key 格式：id.secret，id和secret都是字母数字，总长度约48位，中间有一个点号
      zhipu: /^[a-zA-Z0-9]{20,40}\.[a-zA-Z0-9]{10,30}$/,
      custom: /^.+$/
    };

    const pattern = patterns[provider] || patterns.openai;

    if (pattern.test(trimmedKey)) {
      return { valid: true };
    }

    // 智谱特殊处理：检查是否有点号且总长度合理
    if (provider === 'zhipu') {
      if (trimmedKey.includes('.') && trimmedKey.length >= 40 && trimmedKey.length <= 60) {
        // 检查是否只包含字母数字和一个点号
        const parts = trimmedKey.split('.');
        if (parts.length === 2 && /^[a-zA-Z0-9]+$/.test(parts[0]) && /^[a-zA-Z0-9]+$/.test(parts[1])) {
          return { valid: true };
        }
      }
    }

    const hints = {
      openai: 'OpenAI Key 格式: sk-开头的48位字符',
      claude: 'Claude Key 格式: sk-ant-开头',
      zhipu: '智谱Key格式: id.secret (如: xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx.xxxxxxxxxxxxx)',
      custom: '请输入有效的API Key'
    };

    return { valid: false, message: hints[provider] || 'API Key 格式不正确' };
  },

  // 验证API地址（自定义模式）
  validateBaseUrl(url) {
    if (!url) return { valid: true }; // 可选

    try {
      const parsed = new URL(url);
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        return { valid: false, message: '请使用 http:// 或 https://' };
      }
      return { valid: true };
    } catch {
      return { valid: false, message: '请输入有效的URL地址' };
    }
  },

  // AI提供商配置
  providers: {
    openai: {
      name: 'OpenAI',
      models: ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo', 'gpt-3.5-turbo'],
      baseUrl: 'https://api.openai.com/v1',
      headers: (key) => ({
        'Authorization': `Bearer ${key}`,
        'Content-Type': 'application/json'
      }),
      endpoint: '/chat/completions',
      visionSupport: ['gpt-4o', 'gpt-4-turbo'], // 支持图片的模型
      buildBody: (model, messages, imageBase64) => {
        // 如果有图片且模型支持视觉
        if (imageBase64 && ['gpt-4o', 'gpt-4-turbo'].includes(model)) {
          // 构建带图片的消息格式
          const userMsg = messages.find(m => m.role === 'user');
          if (userMsg) {
            return {
              model,
              messages: [
                { role: 'system', content: messages.find(m => m.role === 'system')?.content || '' },
                {
                  role: 'user',
                  content: [
                    { type: 'text', text: userMsg.content },
                    { type: 'image_url', image_url: { url: imageBase64 } }
                  ]
                }
              ],
              max_tokens: 2000,
              temperature: 0.7
            };
          }
        }
        return {
          model,
          messages,
          max_tokens: 2000,
          temperature: 0.7
        };
      },
      parseResponse: (data) => data.choices[0].message.content
    },
    claude: {
      name: 'Claude',
      models: ['claude-3-5-sonnet-20241022', 'claude-3-5-haiku-20241022', 'claude-3-opus-20240229'],
      baseUrl: 'https://api.anthropic.com',
      headers: (key) => ({
        'x-api-key': key,
        'Content-Type': 'application/json',
        'anthropic-version': '2023-06-01'
      }),
      endpoint: '/v1/messages',
      visionSupport: ['claude-3-5-sonnet-20241022', 'claude-3-opus-20240229'], // 支持图片的模型
      buildBody: (model, messages, imageBase64) => {
        const systemMsg = messages.find(m => m.role === 'system');
        const userMsgs = messages.filter(m => m.role !== 'system');

        // 如果有图片且模型支持视觉
        if (imageBase64 && ['claude-3-5-sonnet-20241022', 'claude-3-opus-20240229'].includes(model)) {
          const userMsg = userMsgs.find(m => m.role === 'user');
          if (userMsg) {
            return {
              model,
              max_tokens: 2000,
              system: systemMsg ? systemMsg.content : '',
              messages: [
                {
                  role: 'user',
                  content: [
                    { type: 'text', text: userMsg.content },
                    { type: 'image', source: { type: 'base64', media_type: 'image/png', data: imageBase64.split(',')[1] || imageBase64 } }
                  ]
                }
              ]
            };
          }
        }

        return {
          model,
          max_tokens: 2000,
          system: systemMsg ? systemMsg.content : '',
          messages: userMsgs
        };
      },
      parseResponse: (data) => data.content[0].text
    },
    zhipu: {
      name: '智谱AI',
      models: ['glm-4-flash', 'glm-4-plus', 'glm-4-air', 'glm-4v'],
      baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
      headers: (key) => ({
        'Authorization': `Bearer ${key}`,
        'Content-Type': 'application/json'
      }),
      endpoint: '/chat/completions',
      visionSupport: ['glm-4v'], // 支持图片的模型
      buildBody: (model, messages, imageBase64) => {
        // 如果有图片且是glm-4v模型
        if (imageBase64 && model === 'glm-4v') {
          const userMsg = messages.find(m => m.role === 'user');
          if (userMsg) {
            return {
              model,
              messages: [
                { role: 'system', content: messages.find(m => m.role === 'system')?.content || '' },
                {
                  role: 'user',
                  content: [
                    { type: 'text', text: userMsg.content },
                    { type: 'image_url', image_url: { url: imageBase64 } }
                  ]
                }
              ],
              max_tokens: 2000,
              temperature: 0.7
            };
          }
        }
        return {
          model,
          messages,
          max_tokens: 2000,
          temperature: 0.7
        };
      },
      parseResponse: (data) => data.choices[0].message.content
    },
    custom: {
      name: '自定义',
      models: [],
      baseUrl: '',
      headers: (key) => ({
        'Authorization': `Bearer ${key}`,
        'Content-Type': 'application/json'
      }),
      endpoint: '/chat/completions',
      visionSupport: [], // 默认不支持，用户可在配置中指定
      buildBody: (model, messages, imageBase64) => ({
        model,
        messages,
        max_tokens: 2000
      }),
      parseResponse: (data) => {
        // 兼容OpenAI格式
        if (data.choices && data.choices[0]) {
          return data.choices[0].message.content;
        }
        return JSON.stringify(data);
      }
    }
  },

  // 获取AI设置
  async getSettings() {
    const result = await chrome.storage.local.get(['aiSettings']);
    const settings = result.aiSettings || defaultData.aiSettings;

    // 从安全存储获取 API Key
    if (typeof SecureStorage !== 'undefined') {
      const secureKey = await SecureStorage.getItem('ai_api_key');
      if (secureKey) {
        settings.apiKey = secureKey;
      }
    }

    return settings;
  },

  // 保存AI设置
  async saveSettings(settings) {
    // 将 API Key 分离保存到安全存储
    const apiKey = settings.apiKey;
    const settingsToSave = { ...settings };
    delete settingsToSave.apiKey;

    await chrome.storage.local.set({ aiSettings: settingsToSave });

    // 保存 API Key 到安全存储
    if (typeof SecureStorage !== 'undefined' && apiKey) {
      await SecureStorage.setItem('ai_api_key', apiKey);
    }
  },

  // 获取历史记录
  async getHistory() {
    const result = await chrome.storage.local.get(['aiScanHistory']);
    this.scanHistory = result.aiScanHistory || [];
    return this.scanHistory;
  },

  // 添加历史记录
  async addHistory(record) {
    const history = await this.getHistory();
    const newRecord = {
      id: Date.now().toString(),
      timestamp: Date.now(),
      ...record
    };
    history.unshift(newRecord);
    // 限制历史记录数量
    if (history.length > this.maxHistory) {
      history.splice(this.maxHistory);
    }
    this.scanHistory = history;
    await chrome.storage.local.set({ aiScanHistory: history });
    return newRecord;
  },

  // 删除历史记录
  async deleteHistory(id) {
    const history = await this.getHistory();
    const filtered = history.filter(h => h.id !== id);
    this.scanHistory = filtered;
    await chrome.storage.local.set({ aiScanHistory: filtered });
  },

  // 清空历史记录
  async clearHistory() {
    this.scanHistory = [];
    await chrome.storage.local.set({ aiScanHistory: [] });
  },

  // 获取已有知识库内容用于增强
  async getKnowledgeBase() {
    const result = await chrome.storage.local.get(['checklists', 'bugs', 'tips']);
    return {
      checklists: result.checklists || [],
      bugs: result.bugs || [],
      tips: result.tips || []
    };
  },

  // 提取页面信息
  async extractPageInfo() {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tabs[0]) {
      throw new Error('无法获取当前标签页');
    }

    const tab = tabs[0];

    // 检查是否是特殊页面
    const specialPrefixes = [
      'chrome://', 'chrome-extension://', 'about:', 'edge://', 'brave://',
      'opera://', 'vivaldi://', 'safari://', 'devtools://', 'view-source:',
      'chrome-error://', 'chrome-warning://'
    ];
    if (specialPrefixes.some(prefix => tab.url.startsWith(prefix))) {
      throw new Error('无法识别系统页面');
    }

    // 截图
    const screenshot = await chrome.tabs.captureVisibleTab(null, { format: 'png' });

    // 提取DOM信息
    const domInfo = await this.extractDomInfo(tab.id);

    return {
      url: tab.url,
      title: tab.title,
      favicon: tab.favIconUrl,
      screenshot: screenshot,  // captureVisibleTab已返回完整的data URL
      domInfo: domInfo
    };
  },

  // 提取DOM信息
  async extractDomInfo(tabId) {
    const result = await chrome.scripting.executeScript({
      target: { tabId },
      func: function() {
        // 提取表单信息
        const forms = Array.from(document.querySelectorAll('form')).map(form => {
          const fields = Array.from(form.querySelectorAll('input, select, textarea')).map(field => ({
            type: field.type || field.tagName.toLowerCase(),
            name: field.name || field.id || '',
            placeholder: field.placeholder || '',
            required: field.required || false,
            label: field.labels.length > 0 ? field.labels[0].textContent.trim() : ''
          }));

          const submitBtn = form.querySelector('button[type="submit"], input[type="submit"]');
          return {
            fields,
            submitButton: submitBtn ? submitBtn.textContent.trim() : ''
          };
        });

        // 提取按钮和链接
        const buttons = Array.from(document.querySelectorAll('button:not([type="submit"])')).map(btn => ({
          text: btn.textContent.trim().substring(0, 50),
          type: 'button'
        }));

        const links = Array.from(document.querySelectorAll('a[href]')).map(link => ({
          text: link.textContent.trim().substring(0, 50),
          href: link.href.substring(0, 100),
          type: 'link'
        })).slice(0, 20); // 限制数量

        // 提取标题和主要文本
        const headings = Array.from(document.querySelectorAll('h1, h2, h3')).map(h => ({
          tag: h.tagName,
          text: h.textContent.trim()
        }));

        // 提取页面路径
        const path = window.location.pathname;

        return {
          path,
          forms,
          buttons: buttons.slice(0, 15),
          links,
          headings
        };
      }
    });

    if (result && result[0]) {
      return result[0].result;
    }
    return null;
  },

  // 构建提示词（增强版）
  buildPrompt(pageInfo, knowledgeBase = null, options = {}) {
    const { level = 'standard', existingPoints = [], hasImage = false } = options;

    let systemPrompt = `你是一位资深的软件测试工程师，拥有10年以上测试经验，擅长分析Web应用并设计全面的测试方案。

【核心能力】
- 功能测试：边界值、等价类、决策表、状态迁移
- 非功能测试：性能、安全、兼容性、可访问性
- 测试类型：冒烟测试、回归测试、探索性测试

【输出格式要求】
请严格以JSON格式输出，不要有任何其他文字说明：
{
  "featureName": "功能名称（简短，如：用户注册、商品搜索）",
  "category": "分类（user/order/product/payment/system/custom之一）",
  "description": "功能描述（1-2句话）",
  "pageType": "页面类型（form/list/detail/dashboard/search/other）",
  "priority": "优先级（high/medium/low）",
  "testPoints": {
    "must": ["必测项1", "必测项2", ...],
    "should": ["建议测试项1", ...],
    "could": ["探索性测试项1", ...]
  },
  "dimensions": {
    "functional": ["功能测试点1", ...],
    "ui": ["UI测试点1", ...],
    "security": ["安全测试点1", ...],
    "performance": ["性能测试点1", ...],
    "compatibility": ["兼容性测试点1", ...]
  },
  "risks": ["潜在风险1", "潜在风险2"],
  "suggestions": ["改进建议1", ...]
}`;

    let userPrompt = `【分析级别：${level === 'quick' ? '快速' : level === 'deep' ? '深度' : '标准'}】\n`;

    // 如果有现有测试点，需要细化或补充
    if (existingPoints.length > 0) {
      userPrompt += `【已有测试点（共${existingPoints.length}条）】\n`;
      userPrompt += `⚠️ 请注意：以下测试点已经存在，请不要重复生成相同内容！\n\n`;
      existingPoints.forEach((p, i) => {
        userPrompt += `${i + 1}. ${p}\n`;
      });
      userPrompt += `\n【细化任务】请基于上述已有测试点，提供补充和细化的测试建议：\n`;
      userPrompt += `1. 🆕 新增：识别已有测试点遗漏的场景（边界值、异常流程、边界条件）\n`;
      userPrompt += `2. 🔍 细化：将笼统的测试点拆分为更具体的可执行步骤\n`;
      userPrompt += `3. 🛡️ 安全：补充安全性测试建议（注入、越权、敏感数据）\n`;
      userPrompt += `4. ⚡ 性能：补充性能测试考量点\n`;
      userPrompt += `5. 🔧 兼容：补充兼容性测试建议\n\n`;
      userPrompt += `输出格式要求：新增的测试点请在testPoints中区分标注，已有的不要重复出现！\n\n`;
    }

    userPrompt += `【页面信息】
URL: ${pageInfo.url}
标题: ${pageInfo.title}
路径: ${pageInfo.domInfo?.path || ''}${hasImage ? '\n（注：已包含页面截图，可结合视觉分析UI布局、样式、视觉层次等问题）' : ''}

【页面结构分析】
${this.formatDomInfo(pageInfo.domInfo)}

【测试分析要求】
1. 识别页面主要功能模块
2. 根据页面类型设计专项测试（表单验证/列表分页/搜索过滤等）
3. 按优先级分层设计测试点（must/should/could）
4. 从多个维度考虑（功能/UI/安全/性能/兼容性）
5. 识别潜在风险和改进建议`;

    // 如果有知识库，添加上下文
    if (knowledgeBase) {
      const relevantChecklists = this.findRelevantChecklists(pageInfo, knowledgeBase.checklists);
      if (relevantChecklists.length > 0) {
        userPrompt += `\n\n【相关参考】以下是类似的测试清单供参考：\n`;
        relevantChecklists.slice(0, 2).forEach(cl => {
          userPrompt += `- ${cl.title}: ${cl.items.slice(0, 3).map(i => i.text).join(', ')}...\n`;
        });
      }
    }

    userPrompt += `\n\n请以JSON格式输出分析结果。`;

    return {
      system: systemPrompt,
      user: userPrompt
    };
  },

  // 查找相关清单
  findRelevantChecklists(pageInfo, checklists) {
    const url = pageInfo.url.toLowerCase();
    const title = pageInfo.title.toLowerCase();

    return checklists.filter(cl => {
      const clTitle = cl.title.toLowerCase();
      // 简单匹配：URL或标题包含关键词
      return url.includes(clTitle) || title.includes(clTitle) ||
             clTitle.includes(url.split('/')[0]) || clTitle.includes(title.split(' ')[0]);
    });
  },

  // 格式化DOM信息
  formatDomInfo(domInfo) {
    if (!domInfo) return '无DOM信息';

    let info = '';

    if (domInfo.headings && domInfo.headings.length > 0) {
      info += '页面标题:\n';
      domInfo.headings.forEach(h => {
        info += `  ${h.tag}: ${h.text}\n`;
      });
    }

    if (domInfo.forms && domInfo.forms.length > 0) {
      info += '\n表单信息:\n';
      domInfo.forms.forEach((form, i) => {
        info += `  表单${i + 1}:\n`;
        form.fields.forEach(field => {
          info += `    ${field.type}: ${field.name || field.label || '未命名'}${field.required ? '(必填)' : ''}\n`;
        });
        if (form.submitButton) {
          info += `    提交按钮: ${form.submitButton}\n`;
        }
      });
    }

    if (domInfo.buttons && domInfo.buttons.length > 0) {
      info += '\n操作按钮:\n';
      domInfo.buttons.forEach(btn => {
        info += `  - ${btn.text}\n`;
      });
    }

    if (domInfo.links && domInfo.links.length > 0) {
      info += '\n相关链接:\n';
      domInfo.links.forEach(link => {
        info += `  - ${link.text}\n`;
      });
    }

    return info || '无详细DOM信息';
  },

  // 调用AI API（通过background.js避免CORS）
  async callAI(prompt, settings, imageBase64 = null) {
    const provider = this.providers[settings.provider] || this.providers.openai;
    // 只有custom提供商才使用自定义baseUrl，否则使用provider默认baseUrl
    const baseUrl = (settings.provider === 'custom' && settings.baseUrl) ? settings.baseUrl : provider.baseUrl;

    const messages = [
      { role: 'system', content: prompt.system },
      { role: 'user', content: prompt.user }
    ];

    const body = provider.buildBody(settings.model, messages, imageBase64);

    try {
      // 通过background发送请求避免CORS问题
      const response = await chrome.runtime.sendMessage({
        action: 'aiRequest',
        url: `${baseUrl}${provider.endpoint}`,
        method: 'POST',
        headers: provider.headers(settings.apiKey),
        body: body
      });

      if (response.error) {
        throw new Error(response.error);
      }

      if (!response.success) {
        throw new Error('API请求失败');
      }

      return provider.parseResponse(response.data);
    } catch (error) {
      throw new Error(`AI调用失败: ${error.message}`);
    }
  },

  // 解析AI返回结果（增强版，更强大的容错性）
  parseResult(text) {
    try {
      // 清理文本，移除可能的问题字符
      let cleanedText = text.trim();

      // 尝试多种提取方式
      let jsonStr = cleanedText;

      // 方法1: 提取 ```json ... ``` 中的内容
      const jsonCodeMatch = cleanedText.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
      if (jsonCodeMatch) {
        jsonStr = jsonCodeMatch[1];
      } else {
        // 方法2: 提取 { ... } 中的内容（最外层的JSON对象）
        const braceMatch = cleanedText.match(/\{[\s\S]*\}/);
        if (braceMatch) {
          jsonStr = braceMatch[0];
        }
      }

      // 尝试解析JSON
      let result;
      try {
        result = JSON.parse(jsonStr);
      } catch (e) {
        // 尝试修复常见的JSON问题
        jsonStr = this.fixCommonJsonIssues(jsonStr);
        result = JSON.parse(jsonStr);
      }

      // 兼容新旧格式和不同的字段名
      result = this.normalizeResult(result);

      // 展开testPoints为单一数组（用于兼容）
      const allPoints = [
        ...(result.testPoints.must || []),
        ...(result.testPoints.should || []),
        ...(result.testPoints.could || [])
      ];
      result._allPoints = allPoints;
      result._totalPoints = allPoints.length;

      // 验证结果格式（宽松）
      if (!result.featureName && !result.functionName && !result.name) {
        throw new Error('返回结果缺少功能名称');
      }

      return result;
    } catch (error) {
      console.error('解析AI结果失败:', error);
      console.error('原始响应:', text);

      // 尝试从文本中提取测试点列表（容错模式）
      const fallbackResult = this.tryParseFallback(text);
      if (fallbackResult) {
        return fallbackResult;
      }

      // 截取原始响应的前200字符用于调试
      const preview = text.substring(0, 200);
      throw new Error(`无法解析AI返回结果。原始响应预览: ${preview}...`);
    }
  },

  // 修复常见的JSON问题
  fixCommonJsonIssues(str) {
    let fixed = str;

    // 移除注释（虽然JSON标准不支持注释，但有些AI会返回）
    fixed = fixed.replace(/\/\/.*$/gm, '');
    fixed = fixed.replace(/\/\*[\s\S]*?\*\//g, '');

    // 修复尾随逗号
    fixed = fixed.replace(/,\s*([}\]])/g, '$1');

    // 修复单引号为双引号
    fixed = fixed.replace(/'([^']*)'/g, '"$1"');

    // 修复未引用的键名
    fixed = fixed.replace(/\{\]\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*:/g, '{"$1":');

    return fixed;
  },

  // 标准化结果格式
  normalizeResult(result) {
    // 兼容不同的功能名称字段
    if (!result.featureName) {
      result.featureName = result.functionName || result.name || result.title || '未命名功能';
    }

    // 兼容testPoints格式
    if (Array.isArray(result.testPoints)) {
      result.testPoints = {
        must: result.testPoints.slice(0, Math.ceil(result.testPoints.length / 2)),
        should: result.testPoints.slice(Math.ceil(result.testPoints.length / 2)),
        could: []
      };
    } else if (!result.testPoints || typeof result.testPoints !== 'object') {
      // 如果testPoints不存在或不是对象/数组，创建空对象
      result.testPoints = { must: [], should: [], could: [] };
    }

    // 确保各个层级存在
    result.testPoints.must = result.testPoints.must || [];
    result.testPoints.should = result.testPoints.should || [];
    result.testPoints.could = result.testPoints.could || [];

    // 确保有category
    if (!result.category) {
      result.category = result.module || result.type || 'custom';
    }

    // 确保有pageType
    if (!result.pageType) {
      result.pageType = result.page_type || result.pageType || 'other';
    }

    // 确保有priority
    if (!result.priority) {
      result.priority = result.level || 'medium';
    }

    // 确保description存在
    if (!result.description) {
      result.description = result.desc || result.summary || '';
    }

    // 确保risks和suggestions是数组
    result.risks = result.risks || result.risk || [];
    result.suggestions = result.suggestions || result.suggestion || [];
    if (!Array.isArray(result.risks)) result.risks = [result.risks];
    if (!Array.isArray(result.suggestions)) result.suggestions = [result.suggestions];

    // 确保dimensions存在
    result.dimensions = result.dimensions || {};

    return result;
  },

  // 容错模式：尝试从非JSON文本中提取信息
  tryParseFallback(text) {
    // 尝试提取列表项
    const listPattern = /(?:^|\n)[\-\*\d\.]+\s*([^\n]+)/g;
    const matches = [...text.matchAll(listPattern)];

    if (matches.length >= 3) {
      const points = matches.map(m => m[1].trim()).filter(p => p.length > 0);

      if (points.length > 0) {
        return {
          featureName: 'AI识别结果（容错解析）',
          category: 'custom',
          pageType: 'other',
          priority: 'medium',
          description: '由于返回格式异常，此结果是从文本中提取的',
          testPoints: {
            must: points.slice(0, Math.ceil(points.length / 2)),
            should: points.slice(Math.ceil(points.length / 2)),
            could: []
          },
          dimensions: {},
          risks: [],
          suggestions: ['返回格式可能不规范，建议重新扫描']
        };
      }
    }

    return null;
  },

  // 执行完整识别流程（增强版）
  async recognize(options = {}) {
    const settings = await this.getSettings();

    if (!settings.apiKey) {
      throw new Error('请先配置API Key');
    }

    const { level = 'standard', existingPoints = [], useKnowledgeBase = true } = options;

    // 1. 提取页面信息
    const pageInfo = await this.extractPageInfo();

    // 2. 获取知识库（如果启用）
    let knowledgeBase = null;
    if (useKnowledgeBase) {
      knowledgeBase = await this.getKnowledgeBase();
    }

    // 3. 检查模型是否支持图片
    const provider = this.providers[settings.provider] || this.providers.openai;
    const visionSupported = provider.visionSupport && provider.visionSupport.includes(settings.model);
    const screenshotBase64 = visionSupported ? pageInfo.screenshot : null;

    // 4. 构建提示词（如果有图片，在提示词中说明）
    const prompt = this.buildPrompt(pageInfo, knowledgeBase, { level, existingPoints, hasImage: !!screenshotBase64 });

    // 5. 调用AI（传递截图）
    const aiResponse = await this.callAI(prompt, settings, screenshotBase64);

    // 5. 解析结果
    const result = this.parseResult(aiResponse);

    this.currentResult = {
      ...result,
      pageInfo: pageInfo,
      scanLevel: level,
      timestamp: Date.now()
    };

    // 6. 保存到历史记录（保存完整结果）
    await this.addHistory({
      featureName: result.featureName,
      category: result.category,
      url: pageInfo.url,
      pageTitle: pageInfo.title,
      pageType: result.pageType,
      priority: result.priority,
      pointsCount: result._totalPoints,
      hasDimensions: !!result.dimensions,
      risksCount: result.risks?.length || 0,
      // 保存完整的分析结果（用于历史详情查看）
      fullResult: {
        featureName: result.featureName,
        category: result.category,
        description: result.description,
        pageType: result.pageType,
        priority: result.priority,
        testPoints: result.testPoints,
        _allPoints: result._allPoints,
        _totalPoints: result._totalPoints,
        dimensions: result.dimensions,
        risks: result.risks,
        suggestions: result.suggestions
      }
    });

    return this.currentResult;
  },

  // 细化已有测试点
  async refinePoints(points, pageInfo = null) {
    const settings = await this.getSettings();

    if (!settings.apiKey) {
      throw new Error('请先配置API Key');
    }

    // 如果没有提供pageInfo，使用当前页面
    if (!pageInfo) {
      pageInfo = await this.extractPageInfo();
    }

    const prompt = this.buildPrompt(pageInfo, null, { existingPoints: points });

    const aiResponse = await this.callAI(prompt, settings);
    const result = this.parseResult(aiResponse);

    return result;
  },

  // 批量分析多个URL（高级功能）
  async analyzeMultiple(urls) {
    const results = [];
    for (const url of urls) {
      try {
        // 注意：这需要切换到对应标签页，这里只是接口定义
        const result = await this.recognize();
        results.push({ url, success: true, result });
      } catch (error) {
        results.push({ url, success: false, error: error.message });
      }
    }
    return results;
  },

  // 测试API连接
  async testConnection(settings) {
    // 先验证格式
    const keyValidation = this.validateApiKey(settings.apiKey, settings.provider);
    if (!keyValidation.valid) {
      return { success: false, error: keyValidation.message };
    }

    if (settings.provider === 'custom') {
      const urlValidation = this.validateBaseUrl(settings.baseUrl);
      if (!urlValidation.valid) {
        return { success: false, error: urlValidation.message };
      }
    }

    // 发送测试请求
    try {
      const provider = this.providers[settings.provider] || this.providers.openai;
      const baseUrl = (settings.provider === 'custom' && settings.baseUrl) ? settings.baseUrl : provider.baseUrl;

      // 构建简单的测试消息
      const testMessages = [
        { role: 'system', content: 'You are a helpful assistant.' },
        { role: 'user', content: 'Hi' }
      ];

      const body = provider.buildBody(settings.model, testMessages);

      // 使用更短的token限制进行测试
      if (body.max_tokens) {
        body.max_tokens = 10;
      }

      const response = await chrome.runtime.sendMessage({
        action: 'aiRequest',
        url: `${baseUrl}${provider.endpoint}`,
        method: 'POST',
        headers: provider.headers(settings.apiKey),
        body: body,
        timeout: 10000 // 10秒超时
      });

      if (response.error) {
        const errorInfo = this.parseError(new Error(response.error));
        return { success: false, error: errorInfo.message, type: errorInfo.type };
      }

      if (!response.success) {
        return { success: false, error: '连接失败，请检查设置' };
      }

      return { success: true, message: '连接成功！' };
    } catch (error) {
      const errorInfo = this.parseError(error);
      return { success: false, error: errorInfo.message, type: errorInfo.type };
    }
  },

  // 增强的AI调用，带重试机制
  async callAIWithRetry(prompt, settings, maxRetries = 2) {
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await this.callAI(prompt, settings);
      } catch (error) {
        const errorInfo = this.parseError(error);

        // 某些错误不应重试
        if ([this.ErrorTypes.API_KEY, this.ErrorTypes.PARSE, this.ErrorTypes.QUOTA].includes(errorInfo.type)) {
          throw error;
        }

        // 最后一次尝试失败
        if (attempt === maxRetries) {
          throw new Error(`${errorInfo.message}（已重试${maxRetries}次）`);
        }

        // 等待后重试
        await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
      }
    }
  }
};
