// ========== 版本迁移管理器 ==========

const MigrationManager = {
  // 当前数据版本
  currentVersion: '2.1.0',

  // 迁移历史记录
  migrations: [
    {
      version: '2.0.0',
      description: '初始版本',
      migrate: (data) => data // 无需迁移
    },
    {
      version: '2.1.0',
      description: '添加版本号、迁移支持、右键菜单、云端同步',
      migrate: (data) => {
        // 确保所有数据结构存在
        if (!data.checklists) data.checklists = [];
        if (!data.bugs) data.bugs = [];
        if (!data.tips) data.tips = [];
        if (!data.environments) data.environments = [];

        // 确保每个项目都有必要的字段
        data.checklists = data.checklists.map(cl => ({
          id: cl.id || `migrated-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`,
          title: cl.title || '未命名清单',
          category: cl.category || 'custom',
          items: Array.isArray(cl.items) ? cl.items : []
        }));

        data.bugs = data.bugs.map(bug => ({
          id: bug.id || `migrated-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`,
          title: bug.title || '未命名Bug',
          category: bug.category || 'form',
          description: bug.description || '',
          examples: Array.isArray(bug.examples) ? bug.examples : [],
          solution: bug.solution || ''
        }));

        data.tips = data.tips.map(tip => ({
          id: tip.id || `migrated-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`,
          title: tip.title || '未命名技巧',
          category: tip.category || 'network',
          content: tip.content || ''
        }));

        data.environments = data.environments.map(env => ({
          id: env.id || `migrated-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`,
          name: env.name || '未命名环境',
          url: env.url || '',
          account: env.account || '',
          notes: env.notes || ''
        }));

        return data;
      }
    }
  ],

  // 执行迁移
  async migrate() {
    const result = await chrome.storage.local.get([
      '_metadata',
      'checklists',
      'bugs',
      'tips',
      'environments'
    ]);

    // 获取当前版本，如果没有则认为是 2.0.0 之前的版本
    const metadata = result._metadata || { version: '2.0.0' };

    console.log(`当前数据版本: ${metadata.version}`);
    console.log(`目标版本: ${this.currentVersion}`);

    // 如果当前版本已经是最新版本，无需迁移
    if (this.compareVersions(metadata.version, this.currentVersion) >= 0) {
      console.log('数据已是最新版本，无需迁移');
      return false;
    }

    // 找到需要执行的迁移
    const pendingMigrations = this.migrations.filter(m =>
      this.compareVersions(m.version, metadata.version) > 0
    );

    if (pendingMigrations.length === 0) {
      console.log('没有需要执行的迁移');
      return false;
    }

    console.log(`发现 ${pendingMigrations.length} 个待执行的迁移`);

    // 准备数据
    let data = {
      checklists: result.checklists || [],
      bugs: result.bugs || [],
      tips: result.tips || [],
      environments: result.environments || []
    };

    // 按版本顺序执行迁移
    for (const migration of pendingMigrations) {
      console.log(`执行迁移: ${migration.version} - ${migration.description}`);

      try {
        data = migration.migrate(data);
        console.log(`迁移 ${migration.version} 完成`);
      } catch (error) {
        console.error(`迁移 ${migration.version} 失败:`, error);
        throw error;
      }
    }

    // 保存迁移后的数据和新的元数据
    await chrome.storage.local.set({
      checklists: data.checklists,
      bugs: data.bugs,
      tips: data.tips,
      environments: data.environments,
      _metadata: {
        version: this.currentVersion,
        migratedAt: Date.now()
      }
    });

    console.log('所有迁移执行完成');
    return true;
  },

  // 版本比较
  // 返回值: 1 表示 v1 > v2, -1 表示 v1 < v2, 0 表示相等
  compareVersions(v1, v2) {
    const parts1 = v1.split('.').map(p => parseInt(p, 10) || 0);
    const parts2 = v2.split('.').map(p => parseInt(p, 10) || 0);

    // 补齐长度
    while (parts1.length < 3) parts1.push(0);
    while (parts2.length < 3) parts2.push(0);

    for (let i = 0; i < 3; i++) {
      if (parts1[i] > parts2[i]) return 1;
      if (parts1[i] < parts2[i]) return -1;
    }
    return 0;
  }
};
