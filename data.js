// ========== 默认数据 ==========
// 此文件包含所有默认数据，供 popup.js 和 sidepanel.js 共享

const defaultData = {
  // ========== 测试清单 ==========
  checklists: [
    {
      id: 'user-register',
      title: '用户注册',
      category: 'user',
      items: [
        { id: 1, text: '手机号格式校验（11位数字）', done: false },
        { id: 2, text: '验证码格式校验', done: false },
        { id: 3, text: '密码强度要求（长度、复杂度）', done: false },
        { id: 4, text: '密码确认一致性', done: false },
        { id: 5, text: '手机号已注册提示', done: false },
        { id: 6, text: '验证码倒计时（60秒）', done: false },
        { id: 7, text: '协议勾选才能注册', done: false },
        { id: 8, text: '注册成功后自动登录', done: false }
      ]
    },
    {
      id: 'user-login',
      title: '用户登录',
      category: 'user',
      items: [
        { id: 1, text: '手机号/账号登录', done: false },
        { id: 2, text: '密码错误提示', done: false },
        { id: 3, text: '账号不存在提示', done: false },
        { id: 4, text: '记住密码功能', done: false },
        { id: 5, text: '登录失败次数限制', done: false },
        { id: 6, text: '验证码登录', done: false }
      ]
    },
    {
      id: 'order-create',
      title: '创建订单',
      category: 'order',
      items: [
        { id: 1, text: '库存校验（库存不足禁止下单）', done: false },
        { id: 2, text: '价格计算（单价×数量）', done: false },
        { id: 3, text: '优惠券抵扣金额正确', done: false },
        { id: 4, text: '运费计算', done: false },
        { id: 5, text: '订单金额计算无误', done: false },
        { id: 6, text: '收货地址必填', done: false },
        { id: 7, text: '重复点击防抖（防止多次下单）', done: false },
        { id: 8, text: '超时未支付自动取消', done: false }
      ]
    },
    {
      id: 'form-validation',
      title: '表单验证通用',
      category: 'system',
      items: [
        { id: 1, text: '必填项校验', done: false },
        { id: 2, text: '长度限制（最大/最小长度）', done: false },
        { id: 3, text: '格式校验（邮箱、手机号、身份证）', done: false },
        { id: 4, text: '特殊字符处理（SQL注入、XSS）', done: false },
        { id: 5, text: '空格处理（首尾空格）', done: false },
        { id: 6, text: '错误提示清晰明确', done: false }
      ]
    }
  ],

  // ========== Bug模式 ==========
  bugs: [
    {
      id: 'form-submit-duplicate',
      title: '重复提交问题',
      category: 'form',
      description: '用户快速点击提交按钮多次，导致产生多条重复数据',
      examples: [
        '订单重复创建',
        '表单重复提交',
        '评论重复发送'
      ],
      solution: '提交时禁用按钮，显示loading，返回后恢复'
    },
    {
      id: 'loading-missing',
      title: 'Loading状态缺失',
      category: 'api',
      description: '接口请求时没有loading提示，用户不知道系统在处理，可能重复操作',
      examples: [
        '点击保存后无反应',
        '上传文件没有进度',
        '导出数据无提示'
      ],
      solution: '所有异步操作都要加loading状态'
    },
    {
      id: 'error-handling',
      title: '错误处理缺失',
      category: 'api',
      description: '接口报错时没有提示或直接崩溃，用户体验差',
      examples: [
        '500错误导致白屏',
        '超时没有提示',
        '网络断开没有检测'
      ],
      solution: '统一错误处理机制，友好提示'
    },
    {
      id: 'cache-not-refresh',
      title: '缓存未更新',
      category: 'data',
      description: '数据更新后页面显示的还是旧数据',
      examples: [
        '修改个人信息后首页还是旧信息',
        '下单后购物车数量没变',
        '状态更新后列表没刷新'
      ],
      solution: '数据更新后同步更新缓存，或重新请求'
    },
    {
      id: 'permission-bypass',
      title: '前端权限绕过',
      category: 'security',
      description: '前端隐藏了按钮，但后端没有校验权限',
      examples: [
        '普通用户可以通过API调用管理员接口',
        '未登录状态下可以直接调用需要登录的接口',
        '越权查看他人数据'
      ],
      solution: '后端必须做权限校验，前端只是UI优化'
    },
    {
      id: 'boundary-value',
      title: '边界值问题',
      category: 'form',
      description: '输入边界值时出现异常',
      examples: [
        '最大长度+1导致崩溃',
        '输入0或负数报错',
        '日期选择超过范围'
      ],
      solution: '严格校验输入范围，包括最小值、最大值'
    },
    {
      id: 'special-char',
      title: '特殊字符问题',
      category: 'form',
      description: '输入特殊字符时出现异常',
      examples: [
        '输入emoji保存失败',
        '输入<script>导致XSS',
        '输入单引号导致SQL报错'
      ],
      solution: '过滤或转义特殊字符，使用参数化查询'
    },
    {
      id: 'concurrent-order',
      title: '并发超卖',
      category: 'order',
      description: '多人同时下单库存变成负数',
      examples: [
        '秒杀商品超卖',
        '优惠券超额领取',
        '库存扣减负数'
      ],
      solution: '使用分布式锁或数据库乐观锁'
    }
  ],

  // ========== 测试技巧 ==========
  tips: [
    {
      id: 'weak-network',
      title: '弱网测试方法',
      category: 'network',
      content: 'Chrome DevTools → Network → Throttling → 选择 "Fast 3G" 或 "Slow 3G"\n\n测试要点：\n1. 按钮是否可以重复点击\n2. loading状态是否正常\n3. 超时是否有提示\n4. 断网重连是否正常'
    },
    {
      id: 'capture-packet',
      title: '抓包技巧',
      category: 'debug',
      content: '常用工具：\n1. Chrome DevTools - F12 → Network\n2. Fiddler/Charles - 系统代理抓包\n3. mitmproxy - 命令行工具\n\n技巧：\n1. 使用过滤器快速定位请求\n2. 搜索关键参数找到接口\n3. 查看Response验证返回数据\n4. 复制为cURL命令方便分享'
    },
    {
      id: 'element-locate',
      title: '元素定位技巧',
      category: 'automation',
      content: 'CSS选择器优先级：\n1. ID > class > tag > 属性\n2. 尽量使用唯一属性定位\n3. 避免使用复杂层级\n4. 动态ID用其他属性替代\n\n常用方法：\n- 右键 → Copy → Copy selector\n- $x('//*[@id="xxx"]') 控制台测试XPath'
    },
    {
      id: 'api-test',
      title: '接口测试方法',
      category: 'api',
      content: '工具选择：\n1. Postman - 最常用\n2. Apifox - 国产好工具\n3. curl - 命令行\n\n测试要点：\n1. 正常参数返回正确\n2. 缺少参数的响应\n3. 参数类型错误\n4. 超长/超大数据\n5. 并发请求测试'
    },
    {
      id: 'performance-test',
      title: '性能测试入门',
      category: 'performance',
      content: '关键指标：\n1. FCP（首次内容绘制）< 1.8s\n2. LCP（最大内容绘制）< 2.5s\n3. FID（首次输入延迟）< 100ms\n4. CLS（累积布局偏移）< 0.1\n\n工具：\n- Lighthouse（Chrome内置）\n- WebPageTest\n- Performance API'
    },
    {
      id: 'xss-test',
      title: 'XSS测试方法',
      category: 'security',
      content: '测试Payload：\n1. <script>alert(1)</script>\n2. <img src=x onerror=alert(1)>\n3. "onfocus=alert(1) autofocus="\n4. javascript:alert(1)\n\n测试位置：\n- 搜索框\n- 评论框\n- 个人信息\n- 上传文件名'
    },
    {
      id: 'sql-injection-test',
      title: 'SQL注入测试',
      category: 'security',
      content: '测试Payload：\n1. \' OR \'1\'=\'1\n2. \' OR 1=1--\n3. \' UNION SELECT NULL--\n4. \'; DROP TABLE--\n\n防御：\n- 使用参数化查询\n- 输入验证\n- 最小权限原则'
    }
  ],

  // ========== 测试环境（默认空，由用户添加） ==========
  environments: [],

  // ========== 快捷方式（默认空，由用户添加） ==========
  quicklinks: [],

  // ========== 文章收藏（默认空，由用户添加） ==========
  articles: [],

  // ========== 待办事项（默认空，由用户添加） ==========
  todos: [],

  // ========== AI配置 ==========
  aiSettings: {
    provider: 'openai',
    apiKey: '',
    model: 'gpt-4o',
    baseUrl: '',
    configExpanded: false
  }
};
