// 后台服务脚本

// 导入默认数据和迁移模块
importScripts('data.js');
importScripts('migration.js');
importScripts('secure-storage.js');
importScripts('error-handler.js');

// ========== 启动时创建右键菜单 ==========
createContextMenus();

// ========== 快捷键命令 ==========
chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'add-current-page') {
    // 获取当前活动标签页
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab && tab.url) {
      // 将页面信息保存到临时存储
      chrome.storage.local.set({
        pendingArticle: {
          url: tab.url,
          title: tab.title,
          favicon: tab.favIconUrl,
          timestamp: Date.now()
        }
      });

      // 打开添加文章弹窗
      const url = chrome.runtime.getURL('article_picker.html') +
        `?url=${encodeURIComponent(tab.url)}` +
        `&title=${encodeURIComponent(tab.title)}`;

      chrome.windows.create({
        url: url,
        type: 'popup',
        width: 500,
        height: 380
      });
    }
  }
});

// ========== 安装和更新处理 ==========

chrome.runtime.onInstalled.addListener(async (details) => {
  // 创建右键菜单
  createContextMenus();

  if (details.reason === 'install') {
    // 首次安装，导入默认数据
    await chrome.storage.local.set(defaultData);
    await chrome.storage.local.set({ _metadata: { version: MigrationManager.currentVersion } });
  } else if (details.reason === 'update') {
    // 执行版本迁移
    const migrated = await MigrationManager.migrate();
    if (migrated) {
      console.log('数据迁移完成');
    }
  }
});

// ========== 右键菜单 ==========

function createContextMenus() {
  // 清除现有菜单（避免重复创建）
  chrome.contextMenus.removeAll(() => {
    // 主菜单 - 添加到测试清单
    chrome.contextMenus.create({
      id: 'addChecklistItem',
      title: '添加到测试清单',
      contexts: ['selection', 'link', 'image']
    });

    // 子菜单 - 按分类
    const categories = [
      { id: 'user', title: '用户模块' },
      { id: 'order', title: '订单模块' },
      { id: 'product', title: '商品模块' },
      { id: 'payment', title: '支付模块' },
      { id: 'system', title: '系统通用' }
    ];

    categories.forEach(cat => {
      chrome.contextMenus.create({
        id: `addChecklistItem-${cat.id}`,
        parentId: 'addChecklistItem',
        title: cat.title,
        contexts: ['selection', 'link', 'image']
      });
    });

    // 分隔线
    chrome.contextMenus.create({
      id: 'separator1',
      parentId: 'addChecklistItem',
      type: 'separator',
      contexts: ['selection', 'link', 'image']
    });

    // 添加为Bug模式
    chrome.contextMenus.create({
      id: 'addBugPattern',
      title: '添加为Bug模式',
      contexts: ['selection', 'link', 'image']
    });

    // 添加为测试技巧
    chrome.contextMenus.create({
      id: 'addTip',
      title: '添加为测试技巧',
      contexts: ['selection', 'link', 'image']
    });

    // 添加待办事项
    chrome.contextMenus.create({
      id: 'addTodo',
      title: '✅ 添加待办事项',
      contexts: ['selection']
    });

    // 添加到文章收藏
    chrome.contextMenus.create({
      id: 'addArticle',
      title: '📰 添加到文章收藏',
      contexts: ['link', 'selection']
    });
  });
}

// 处理右键菜单点击
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const { menuItemId, selectionText, linkUrl, srcUrl } = info;

  // 处理"添加到文章收藏"菜单
  if (menuItemId === 'addArticle') {
    let articleUrl = linkUrl;
    let articleTitle = selectionText || tab.title;

    // 如果是选中的文本且包含URL，尝试提取URL
    if (!linkUrl && selectionText) {
      const urlMatch = selectionText.match(/(https?:\/\/[^\s]+)/);
      if (urlMatch) {
        articleUrl = urlMatch[1];
        articleTitle = selectionText.replace(urlMatch[0], '').trim() || tab.title;
      }
    }

    if (!articleUrl) {
      chrome.notifications.create({
        type: 'basic',
        iconUrl: 'icons/icon48.png',
        title: '测试知识库',
        message: '请右键点击链接或选中包含URL的文本'
      });
      return;
    }

    // 将文章信息保存到临时存储
    chrome.storage.local.set({
      pendingArticle: {
        url: articleUrl,
        title: articleTitle,
        sourceUrl: tab.url,
        timestamp: Date.now()
      }
    });

    // 打开添加文章弹窗
    const url = chrome.runtime.getURL('article_picker.html') +
      `?url=${encodeURIComponent(articleUrl)}` +
      `&title=${encodeURIComponent(articleTitle)}`;

    chrome.windows.create({
      url: url,
      type: 'popup',
      width: 500,
      height: 380
    });
    return;
  }

  // 处理"添加待办事项"菜单
  if (menuItemId === 'addTodo') {
    const content = selectionText || '';
    if (!content) {
      chrome.notifications.create({
        type: 'basic',
        iconUrl: 'icons/icon48.png',
        title: '测试知识库',
        message: '请先选中要添加为待办的文字'
      });
      return;
    }

    // 直接将待办事项保存到存储
    chrome.storage.local.get(['todos'], (result) => {
      const todos = result.todos || [];
      const newTodo = {
        id: 'todo-' + Date.now(),
        text: content,
        priority: 'normal',
        completed: false,
        createdAt: Date.now()
      };
      todos.push(newTodo);
      chrome.storage.local.set({ todos }, () => {
        chrome.notifications.create({
          type: 'basic',
          iconUrl: 'icons/icon48.png',
          title: '测试知识库',
          message: '已添加待办事项: ' + content.substring(0, 30) + (content.length > 30 ? '...' : '')
        });
      });
    });
    return;
  }

  const content = selectionText || linkUrl || srcUrl;

  if (!content) {
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icons/icon48.png',
      title: '测试知识库',
      message: '无法获取内容，请选中文字或点击链接/图片'
    });
    return;
  }

  // 打开选择弹窗
  let type = 'checklist';
  if (menuItemId === 'addBugPattern') {
    type = 'bug';
  } else if (menuItemId === 'addTip') {
    type = 'tip';
  }

  const url = chrome.runtime.getURL(`picker.html`) +
    `?content=${encodeURIComponent(content)}` +
    `&sourceUrl=${encodeURIComponent(tab.url)}` +
    `&type=${type}`;

  chrome.windows.create({
    url: url,
    type: 'popup',
    width: 360,
    height: 500
  });
});

// ========== 消息监听 ==========

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  // 使用标志确保只调用一次sendResponse
  let responseSent = false;

  const safeSendResponse = (response) => {
    if (!responseSent) {
      responseSent = true;
      try {
        sendResponse(response);
      } catch (e) {
        // 忽略已关闭的消息通道错误
        console.debug('Message channel closed:', e);
      }
    }
  };

  if (request.action === 'getData') {
    chrome.storage.local.get(['checklists', 'bugs', 'tips'], (result) => {
      safeSendResponse(result);
    });
    return true; // 保持消息通道开放
  }

  if (request.action === 'saveData') {
    chrome.storage.local.set(request.data, () => {
      if (chrome.runtime.lastError) {
        safeSendResponse({ success: false, error: chrome.runtime.lastError.message });
      } else {
        safeSendResponse({ success: true });
      }
    });
    return true;
  }

  // AI API请求
  if (request.action === 'aiRequest') {
    // 使用Promise.resolve确保异步操作正确处理
    Promise.resolve().then(() => handleAIRequest(request))
      .then(result => safeSendResponse(result))
      .catch(error => {
        ErrorHandler.handleError(error, { type: 'api', action: 'aiRequest' });
        safeSendResponse({ error: error.message });
      });
    return true; // 保持消息通道开放用于异步响应
  }
});

// 处理AI API请求
async function handleAIRequest(request) {
  const { url, method, headers, body, timeout = 60000 } = request;

  // 创建超时Promise
  const timeoutPromise = new Promise((_, reject) => {
    setTimeout(() => reject(new Error('请求超时')), timeout);
  });

  try {
    // 使用Promise.race实现超时
    const response = await Promise.race([
      fetch(url, {
        method: method || 'POST',
        headers: headers || {},
        body: body ? JSON.stringify(body) : undefined
      }),
      timeoutPromise
    ]);

    const text = await response.text();

    if (!response.ok) {
      // 提取更详细的错误信息
      let errorDetail = text;
      try {
        const errorData = JSON.parse(text);
        if (errorData.error) {
          errorDetail = errorData.error.message || errorData.error;
        }
      } catch {}
      throw new Error(`API请求失败 (${response.status}): ${errorDetail}`);
    }

    try {
      const data = JSON.parse(text);
      return { success: true, data };
    } catch {
      return { success: true, text };
    }
  } catch (error) {
    if (error.message === '请求超时') {
      throw new Error('请求超时，请检查网络连接或稍后重试');
    }
    throw new Error(`AI调用失败: ${error.message}`);
  }
}
