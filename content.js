// 内容脚本 - 在网页中注入

// 可选：在页面上添加一个小图标或快捷操作
// 这里作为预留扩展点，未来可以：
// 1. 右键菜单快速查看测试点
// 2. 页面元素高亮提示潜在问题
// 3. 自动识别表单并推荐测试点

// 监听来自插件的消息
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getPageInfo') {
    const pageInfo = {
      title: document.title,
      url: window.location.href,
      hasForms: document.forms.length > 0,
      hasInputs: document.querySelectorAll('input').length > 0,
      hasButtons: document.querySelectorAll('button').length > 0
    };
    sendResponse(pageInfo);
  }
});

// 右键菜单 - 未来扩展
// 可以添加：选中文本后搜索测试知识库、快速创建测试点等
