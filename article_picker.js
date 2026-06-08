// 文章数据
// 默认分类使用 utils.js 中的 categoryMap.article

let articleData = {
  url: '',
  title: '',
  category: 'tech',
  notes: ''
};

// 初始化
function init() {
  // 从 URL 参数获取数据
  const urlParams = new URLSearchParams(window.location.search);
  articleData.url = urlParams.get('url') || '';
  articleData.title = urlParams.get('title') || '';

  // 显示 URL
  document.getElementById('urlDisplay').textContent = articleData.url || '未获取到链接';

  // 填充标题
  if (articleData.title) {
    document.getElementById('titleInput').value = articleData.title;
  }

  // 加载分类选项
  loadCategories();

  // 绑定事件
  document.getElementById('cancelBtn').addEventListener('click', () => {
    window.close();
  });

  document.getElementById('saveBtn').addEventListener('click', saveArticle);
}

// 加载分类选项
async function loadCategories() {
  try {
    const result = await chrome.storage.local.get(['customCategories']);
    const customCategories = result.customCategories?.article || {};

    const select = document.getElementById('categorySelect');
    select.innerHTML = '';

    // 添加默认分类（使用 utils.js 中的 categoryMap）
    for (const [key, name] of Object.entries(categoryMap.article)) {
      const option = document.createElement('option');
      option.value = key;
      option.textContent = name;
      select.appendChild(option);
    }

    // 添加自定义分类
    for (const [key, name] of Object.entries(customCategories)) {
      const option = document.createElement('option');
      option.value = key;
      option.textContent = name;
      select.appendChild(option);
    }
  } catch (error) {
    console.error('加载分类失败:', error);
  }
}

// 保存文章
async function saveArticle() {
  const title = document.getElementById('titleInput').value.trim();
  const category = document.getElementById('categorySelect').value;
  const notes = document.getElementById('notesInput').value.trim();

  if (!title) {
    showToast('请输入文章标题', 'error');
    return;
  }

  if (!articleData.url) {
    showToast('未获取到文章链接', 'error');
    return;
  }

  // 显示加载状态
  const saveBtn = document.getElementById('saveBtn');
  saveBtn.classList.add('loading');
  saveBtn.textContent = '保存中...';

  try {
    // 获取现有文章数据
    const result = await chrome.storage.local.get(['articles']);
    const articles = result.articles || [];

    // 创建新文章
    const newArticle = {
      id: 'article-' + Date.now(),
      title: title,
      url: articleData.url,
      category: category,
      notes: notes,
      createdAt: new Date().toISOString()
    };

    // 保存文章
    articles.push(newArticle);

    await chrome.storage.local.set({ articles });

    showToast('文章已添加到收藏', 'success');

    // 延迟关闭窗口
    setTimeout(() => {
      window.close();
    }, 1000);

  } catch (error) {
    console.error('保存文章失败:', error);
    showToast('保存失败，请重试', 'error');
    saveBtn.classList.remove('loading');
    saveBtn.textContent = '保存文章';
  }
}

// 显示提示
function showToast(message, type = 'success') {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className = `toast ${type}`;
  toast.classList.add('show');

  setTimeout(() => {
    toast.classList.remove('show');
  }, 3000);
}

// 页面加载时初始化
document.addEventListener('DOMContentLoaded', init);
