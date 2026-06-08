/**
 * 安全存储模块 - 使用 AES-GCM 加密敏感信息
 * 使用 Web Crypto API 进行客户端加密
 */

const SecureStorage = {
  // 加密密钥（从设备指纹派生，实际应用中应该由用户设置密码）
  _cryptoKey: null,
  _keyInitialized: false,

  /**
   * 初始化加密密钥
   * 使用基于扩展ID的密钥派生
   */
  async _initKey() {
    if (this._keyInitialized) return;

    try {
      // 使用扩展ID作为密钥种子
      const extensionId = chrome.runtime.id;
      const encoder = new TextEncoder();
      const keyMaterial = await crypto.subtle.importKey(
        'raw',
        encoder.encode(extensionId),
        'PBKDF2',
        false,
        ['deriveKey']
      );

      // 派生 AES-GCM 密钥
      this._cryptoKey = await crypto.subtle.deriveKey(
        {
          name: 'PBKDF2',
          salt: encoder.encode('testing-knowledge-base-salt'),
          iterations: 100000,
          hash: 'SHA-256'
        },
        keyMaterial,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
      );

      this._keyInitialized = true;
    } catch (error) {
      console.error('初始化加密密钥失败:', error);
      // 降级到明文存储（仅开发环境）
      this._keyInitialized = 'fallback';
    }
  },

  /**
   * 加密数据
   * @param {string} plaintext - 要加密的文本
   * @returns {Promise<string>} Base64 编码的加密数据
   */
  async encrypt(plaintext) {
    await this._initKey();

    if (this._keyInitialized === 'fallback') {
      // 降级模式：返回明文
      return btoa(plaintext);
    }

    try {
      const encoder = new TextEncoder();
      const data = encoder.encode(plaintext);

      // 生成随机 IV
      const iv = crypto.getRandomValues(new Uint8Array(12));

      // 加密
      const encrypted = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        this._cryptoKey,
        data
      );

      // 组合 IV 和密文
      const combined = new Uint8Array(iv.length + encrypted.byteLength);
      combined.set(iv);
      combined.set(new Uint8Array(encrypted), iv.length);

      // 返回 Base64
      return btoa(String.fromCharCode(...combined));
    } catch (error) {
      console.error('加密失败:', error);
      throw new Error('数据加密失败');
    }
  },

  /**
   * 解密数据
   * @param {string} ciphertext - Base64 编码的加密数据
   * @returns {Promise<string>} 解密后的文本
   */
  async decrypt(ciphertext) {
    await this._initKey();

    if (this._keyInitialized === 'fallback') {
      // 降级模式：直接解码
      return atob(ciphertext);
    }

    try {
      // 解析 Base64
      const combined = Uint8Array.from(atob(ciphertext), c => c.charCodeAt(0));

      // 提取 IV 和密文
      const iv = combined.slice(0, 12);
      const encrypted = combined.slice(12);

      // 解密
      const decrypted = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv },
        this._cryptoKey,
        encrypted
      );

      const decoder = new TextDecoder();
      return decoder.decode(decrypted);
    } catch (error) {
      console.error('解密失败:', error);
      throw new Error('数据解密失败');
    }
  },

  /**
   * 安全保存敏感数据
   * @param {string} key - 存储键名
   * @param {string} value - 敏感数据
   */
  async setItem(key, value) {
    const encrypted = await this.encrypt(value);
    await chrome.storage.local.set({ [`secure_${key}`]: encrypted });
  },

  /**
   * 安全获取敏感数据
   * @param {string} key - 存储键名
   * @returns {Promise<string|null>} 敏感数据
   */
  async getItem(key) {
    const result = await chrome.storage.local.get([`secure_${key}`]);
    if (!result[`secure_${key}`]) return null;

    try {
      return await this.decrypt(result[`secure_${key}`]);
    } catch (error) {
      console.error('获取敏感数据失败:', error);
      return null;
    }
  },

  /**
   * 删除敏感数据
   * @param {string} key - 存储键名
   */
  async removeItem(key) {
    await chrome.storage.local.remove([`secure_${key}`]);
  },

  /**
   * 检查是否有敏感数据
   * @param {string} key - 存储键名
   * @returns {Promise<boolean>}
   */
  async hasItem(key) {
    const result = await chrome.storage.local.get([`secure_${key}`]);
    return !!result[`secure_${key}`];
  }
};

// 导出（如果使用模块系统）
if (typeof module !== 'undefined' && module.exports) {
  module.exports = SecureStorage;
}
