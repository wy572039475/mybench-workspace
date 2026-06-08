// ========== 工具箱管理模块 ==========

/**
 * 工具箱管理器对象
 */
const ToolManager = {
  // 计时器状态
  timerSeconds: 0,
  timerInterval: null,
  timerRunning: false,

  /**
   * 初始化工具箱
   */
  init() {
    // 工具卡片点击
    document.querySelectorAll('.tool-card').forEach(card => {
      card.addEventListener('click', () => {
        const tool = card.dataset.tool;
        switch (tool) {
          case 'dataGenerator':
            this.openDataGenerator();
            break;
          case 'elementPicker':
            this.openElementPicker();
            break;
          case 'formAnalyzer':
            this.analyzeForm();
            break;
          case 'apiList':
            this.extractApiList();
            break;
          case 'colorPicker':
            this.pickColors();
            break;
          case 'timer':
            this.openTimer();
            break;
        }
      });
    });

    // 数据生成器
    document.querySelectorAll('.data-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.generateData(btn.dataset.type);
      });
    });

    document.getElementById('copyGeneratedBtn').addEventListener('click', () => {
      const data = document.getElementById('generatedData').textContent;
      if (data && data !== '点击上方按钮生成数据') {
        navigator.clipboard.writeText(data);
        Toast.success('已复制', 1500);
      }
    });

    document.getElementById('closeDataGenBtn').addEventListener('click', () => {
      document.getElementById('dataGeneratorModal').classList.remove('show');
    });

    // 元素选择器
    document.getElementById('startPickerBtn').addEventListener('click', () => this.startElementPicker());
    document.getElementById('stopPickerBtn').addEventListener('click', () => this.stopElementPicker());
    document.getElementById('copySelectorBtn').addEventListener('click', () => this.copySelectors());
    document.getElementById('closePickerBtn').addEventListener('click', () => {
      document.getElementById('elementPickerModal').classList.remove('show');
      this.stopElementPicker();
    });

    // 计时器
    document.getElementById('startTimerBtn').addEventListener('click', () => this.startTimer());
    document.getElementById('pauseTimerBtn').addEventListener('click', () => this.pauseTimer());
    document.getElementById('resumeTimerBtn').addEventListener('click', () => this.resumeTimer());
    document.getElementById('stopTimerBtn').addEventListener('click', () => this.stopTimer());
    document.getElementById('closeTimerBtn').addEventListener('click', () => {
      document.getElementById('timerModal').classList.remove('show');
      this.stopTimer();
    });

    // 监听来自内容脚本的消息
    window.addEventListener('message', (e) => {
      if (e.data.type === 'ELEMENT_PICKED') {
        document.getElementById('cssSelector').value = e.data.css;
        document.getElementById('xpathSelector').value = e.data.xpath;
        document.getElementById('pickerResult').style.display = 'block';
        document.getElementById('startPickerBtn').style.display = 'inline-block';
        document.getElementById('stopPickerBtn').style.display = 'none';
      }
    });
  },

  /**
   * 打开数据生成器
   */
  openDataGenerator() {
    document.getElementById('dataGeneratorModal').classList.add('show');
  },

  /**
   * 生成测试数据
   * @param {string} type - 数据类型
   */
  generateData(type) {
    let result = '';

    switch (type) {
      case 'phone':
        result = '13' + Math.floor(Math.random() * 10) +
                 Math.floor(Math.random() * 1000000000).toString().padStart(9, '0');
        break;
      case 'idcard':
        result = this.generateIDCard();
        break;
      case 'email':
        const names = ['test', 'demo', 'user', 'sample'];
        const domains = ['qq.com', '163.com', 'gmail.com', 'outlook.com'];
        result = names[Math.floor(Math.random() * names.length)] +
                 Math.floor(Math.random() * 1000) + '@' +
                 domains[Math.floor(Math.random() * domains.length)];
        break;
      case 'name':
        const surnames = ['张', '李', '王', '刘', '陈', '杨', '赵', '黄', '周', '吴'];
        const names2 = ['伟', '芳', '娜', '敏', '静', '强', '磊', '洋', '艳', '勇'];
        result = surnames[Math.floor(Math.random() * surnames.length)] +
                 names2[Math.floor(Math.random() * names2.length)];
        break;
      case 'address':
        const cities = ['北京市', '上海市', '广州市', '深圳市', '杭州市'];
        const districts = ['朝阳区', '海淀区', '浦东新区', '南山区', '西湖区'];
        result = cities[Math.floor(Math.random() * cities.length)] +
                 districts[Math.floor(Math.random() * districts.length)] +
                 Math.floor(Math.random() * 100 + 1) + '号';
        break;
      case 'company':
        const prefixes = ['北京', '上海', '深圳', '杭州'];
        const types = ['科技有限公司', '网络科技有限公司', '信息技术有限公司'];
        const companyNames = ['创新', '未来', '智慧', '云端', '数字'];
        result = prefixes[Math.floor(Math.random() * prefixes.length)] +
                 companyNames[Math.floor(Math.random() * companyNames.length)] +
                 types[Math.floor(Math.random() * types.length)];
        break;
      case 'date':
        const date = new Date();
        date.setDate(date.getDate() + Math.floor(Math.random() * 365));
        result = date.toISOString().split('T')[0];
        break;
      case 'number':
        result = Math.floor(Math.random() * 10000).toString();
        break;
      case 'uuid':
        result = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
          const r = Math.random() * 16 | 0;
          return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
        });
        break;
      case 'ip':
        result = Math.floor(Math.random() * 255) + '.' +
                 Math.floor(Math.random() * 255) + '.' +
                 Math.floor(Math.random() * 255) + '.' +
                 Math.floor(Math.random() * 255);
        break;
    }

    document.getElementById('generatedData').textContent = result;
  },

  /**
   * 生成身份证号（简化版，仅用于测试）
   * @returns {string} 身份证号
   */
  generateIDCard() {
    const area = Math.floor(Math.random() * 900000 + 100000); // 地区码
    const birth = new Date(Math.random() * (Date.now() - 18 * 365 * 24 * 60 * 60 * 1000));
    const year = birth.getFullYear();
    const month = (birth.getMonth() + 1).toString().padStart(2, '0');
    const day = birth.getDate().toString().padStart(2, '0');
    const seq = Math.floor(Math.random() * 1000).toString().padStart(3, '0');

    // 确保年份是4位数字
    const yearStr = year.toString().padStart(4, '0');
    const base = area.toString() + yearStr + month + day + seq;

    // 简单校验码计算
    let sum = 0;
    const weights = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
    for (let i = 0; i < 17; i++) {
      const digit = parseInt(base[i]);
      if (!isNaN(digit)) {
        sum += digit * weights[i];
      }
    }
    const checkCodes = ['1', '0', 'X', '9', '8', '7', '6', '5', '4', '3', '2'];
    const checkCode = checkCodes[sum % 11] || '1';

    return base + checkCode;
  },

  /**
   * 打开元素选择器
   */
  openElementPicker() {
    document.getElementById('elementPickerModal').classList.add('show');
  },

  /**
   * 启动元素选择器
   */
  async startElementPicker() {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tabs[0]) {
      Toast.error('无法获取当前标签页');
      return;
    }
    const success = await safeExecuteScript(tabs[0].id, this.getElementPickerScript());
    if (success) {
      document.getElementById('startPickerBtn').style.display = 'none';
      document.getElementById('stopPickerBtn').style.display = 'inline-block';
    }
  },

  /**
   * 停止元素选择器
   */
  stopElementPicker() {
    chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
      if (!tabs[0]) return;
      await safeExecuteScript(tabs[0].id, () => {
        if (window.stopElementPicker) {
          window.stopElementPicker();
        }
      });
      document.getElementById('startPickerBtn').style.display = 'inline-block';
      document.getElementById('stopPickerBtn').style.display = 'none';
    });
  },

  /**
   * 复制选择器
   */
  copySelectors() {
    const css = document.getElementById('cssSelector').value;
    const xpath = document.getElementById('xpathSelector').value;

    if (css || xpath) {
      navigator.clipboard.writeText(`CSS: ${css}\nXPath: ${xpath}`);
      Toast.success('已复制选择器');
    }
  },

  /**
   * 获取元素选择器注入脚本
   * @returns {string} 注入脚本
   */
  getElementPickerScript() {
    return `
      window.testingKnowledgePickerActive = true;
      window.testingKnowledgeOverlay = document.createElement('div');
      window.testingKnowledgeOverlay.style.cssText =
        'position: fixed; top: 0; left: 0; width: 100%; height: 100%; pointer-events: none; z-index: 999999;';
      document.body.appendChild(window.testingKnowledgeOverlay);

      function handleMouseOver(e) {
        if (!window.testingKnowledgePickerActive) return;
        e.preventDefault();
        e.stopPropagation();
        const target = e.target;
        target.style.outline = '2px solid #4A90D9';
        target.style.outlineOffset = '2px';
      }

      function handleMouseOut(e) {
        if (!window.testingKnowledgePickerActive) return;
        e.target.style.outline = '';
        e.target.style.outlineOffset = '';
      }

      function handleClick(e) {
        if (!window.testingKnowledgePickerActive) return;
        e.preventDefault();
        e.stopPropagation();

        const target = e.target;
        const css = getCssSelector(target);
        const xpath = getXPath(target);

        window.testingPickerResult = { css: css, xpath: xpath };
        window.postMessage({ type: 'ELEMENT_PICKED', css: css, xpath: xpath }, '*');

        stopPicker();
      }

      function getCssSelector(el) {
        if (el.id) return '#' + el.id;
        const path = [];
        while (el && el.nodeType === Node.ELEMENT_NODE) {
          let selector = el.nodeName.toLowerCase();
          if (el.className) {
            selector += '.' + el.className.toString().split(' ').join('.');
          }
          path.unshift(selector);
          el = el.parentElement;
        }
        return path.join(' > ');
      }

      function getXPath(el) {
        const parts = [];
        while (el && el.nodeType === Node.ELEMENT_NODE) {
          let index = 1;
          let sibling = el.previousSibling;
          while (sibling) {
            if (sibling.nodeType === Node.ELEMENT_NODE && sibling.nodeName === el.nodeName) {
              index++;
            }
            sibling = sibling.previousSibling;
          }
          parts.push(el.nodeName.toLowerCase() + '[' + index + ']');
          el = el.parentElement;
        }
        return '/' + parts.reverse().join('/');
      }

      function stopPicker() {
        window.testingKnowledgePickerActive = false;
        document.removeEventListener('mouseover', handleMouseOver, true);
        document.removeEventListener('mouseout', handleMouseOut, true);
        document.removeEventListener('click', handleClick, true);

        document.querySelectorAll('[style*="outline"]').forEach(function(el) {
          el.style.outline = '';
          el.style.outlineOffset = '';
        });

        if (window.testingKnowledgeOverlay) {
          window.testingKnowledgeOverlay.remove();
        }
      }

      document.addEventListener('mouseover', handleMouseOver, true);
      document.addEventListener('mouseout', handleMouseOut, true);
      document.addEventListener('click', handleClick, true);

      window.stopElementPicker = stopPicker;
    `;
  },

  /**
   * 分析页面表单
   */
  analyzeForm() {
    chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
      if (!tabs[0]) {
        Toast.error('无法获取当前标签页');
        return;
      }
      const result = await safeExecuteScript(tabs[0].id, () => {
        const forms = document.querySelectorAll('form');
        const inputs = document.querySelectorAll('input, textarea, select');
        const buttons = document.querySelectorAll('button, input[type="submit"], input[type="button"]');

        return {
          formCount: forms.length,
          inputCount: inputs.length,
          buttonCount: buttons.length
        };
      });

      if (result) {
        Toast.info(`表单数量: ${result.formCount} | 输入元素: ${result.inputCount} | 按钮: ${result.buttonCount}`);
      }
    });
  },

  /**
   * 提示查看API列表
   */
  extractApiList() {
    Toast.info('请按F12打开开发者工具，在Network标签查看接口请求', 4000);
  },

  /**
   * 提取页面颜色
   */
  pickColors() {
    chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
      if (!tabs[0]) {
        Toast.error('无法获取当前标签页');
        return;
      }
      const result = await safeExecuteScript(tabs[0].id, () => {
        const colors = new Set();
        document.querySelectorAll('*').forEach(el => {
          const computed = window.getComputedStyle(el);
          const color = computed.color;
          const bg = computed.backgroundColor;
          const border = computed.borderColor;

          if (color && color !== 'rgba(0, 0, 0, 0)') colors.add(color);
          if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') colors.add(bg);
          if (border && border !== 'rgba(0, 0, 0, 0)' && border !== 'rgb(0, 0, 0)') colors.add(border);
        });

        const colorArray = Array.from(colors).slice(0, 20);
        return {
          count: colorArray.length,
          colors: colorArray
        };
      });

      if (result) {
        Toast.success(`提取到 ${result.count} 个颜色`, 2000);
      }
    });
  },

  /**
   * 打开计时器
   */
  openTimer() {
    this.timerSeconds = 0;
    this.timerRunning = false;
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
    this.updateTimerDisplay();
    this.resetTimerButtons();
    document.getElementById('timerModal').classList.add('show');
  },

  /**
   * 更新计时器显示
   */
  updateTimerDisplay() {
    const hours = Math.floor(this.timerSeconds / 3600);
    const minutes = Math.floor((this.timerSeconds % 3600) / 60);
    const secs = this.timerSeconds % 60;
    document.getElementById('timerDisplay').textContent =
      `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  },

  /**
   * 重置计时器按钮
   */
  resetTimerButtons() {
    document.getElementById('startTimerBtn').style.display = 'inline-block';
    document.getElementById('pauseTimerBtn').style.display = 'none';
    document.getElementById('resumeTimerBtn').style.display = 'none';
    document.getElementById('stopTimerBtn').style.display = 'none';
  },

  /**
   * 启动计时器
   */
  startTimer() {
    this.timerRunning = true;
    this.timerInterval = setInterval(() => {
      this.timerSeconds++;
      this.updateTimerDisplay();
    }, 1000);
    document.getElementById('startTimerBtn').style.display = 'none';
    document.getElementById('pauseTimerBtn').style.display = 'inline-block';
    document.getElementById('stopTimerBtn').style.display = 'inline-block';
  },

  /**
   * 暂停计时器
   */
  pauseTimer() {
    this.timerRunning = false;
    clearInterval(this.timerInterval);
    document.getElementById('pauseTimerBtn').style.display = 'none';
    document.getElementById('resumeTimerBtn').style.display = 'inline-block';
  },

  /**
   * 恢复计时器
   */
  resumeTimer() {
    this.timerRunning = true;
    this.timerInterval = setInterval(() => {
      this.timerSeconds++;
      this.updateTimerDisplay();
    }, 1000);
    document.getElementById('resumeTimerBtn').style.display = 'none';
    document.getElementById('pauseTimerBtn').style.display = 'inline-block';
  },

  /**
   * 停止计时器
   */
  stopTimer() {
    this.timerRunning = false;
    clearInterval(this.timerInterval);
    this.timerInterval = null;
    document.getElementById('timerModal').classList.remove('show');
    const hours = Math.floor(this.timerSeconds / 3600);
    const minutes = Math.floor((this.timerSeconds % 3600) / 60);
    const secs = this.timerSeconds % 60;
    const timeStr = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    Toast.success(`计时结束！总用时: ${timeStr}`);
  }
};

// 向后兼容 - 保留旧函数名
// 注意: 以下函数在 popup.js 中有完整实现，此处不导出以避免冲突
// initTools, openDataGenerator, generateData, generateIDCard, openElementPicker,
// startElementPicker, stopElementPicker, copySelectors, analyzeForm, extractApiList,
// pickColors, openTimer, startTimer, pauseTimer, resumeTimer, stopTimer
