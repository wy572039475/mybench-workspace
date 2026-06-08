/**
 * 模块加载器
 * 统一管理各个功能模块的加载和初始化
 */

const ModuleLoader = {
  // 已加载的模块
  loadedModules: new Set(),

  /**
   * 加载模块（通过 script 标签）
   * @param {string} moduleName - 模块名称
   * @returns {Promise<boolean>} 是否成功加载
   */
  async loadModule(moduleName) {
    if (this.loadedModules.has(moduleName)) {
      return true;
    }

    return new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = `${moduleName}.js`;
      script.onload = () => {
        this.loadedModules.add(moduleName);
        resolve(true);
      };
      script.onerror = () => {
        console.error(`Failed to load module: ${moduleName}`);
        resolve(false);
      };
      document.head.appendChild(script);
    });
  },

  /**
   * 加载所有功能模块
   */
  async loadAllModules() {
    const modules = [
      'checklist-manager',
      'bug-manager',
      'tip-manager',
      'environment-manager'
      // 后续可以添加更多模块
    ];

    const results = await Promise.all(
      modules.map(m => this.loadModule(m))
    );

    const failed = modules.filter((_, i) => !results[i]);
    if (failed.length > 0) {
      console.warn('Failed to load modules:', failed);
    }

    return results.every(r => r);
  },

  /**
   * 检查模块是否已加载
   */
  isLoaded(moduleName) {
    return this.loadedModules.has(moduleName);
  }
};

// 在 popup 环境中自动加载
if (typeof window !== 'undefined' && !ModuleLoader.isLoaded('module-loader')) {
  // 不自动加载，由主程序调用
}

// 导出
if (typeof module !== 'undefined' && module.exports) {
  module.exports = ModuleLoader;
}
