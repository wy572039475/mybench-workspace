# popup.js 模块拆分指南

## 已完成的拆分 (v2.9)

以下模块已从 popup.js 中提取并独立：

1. **checklist-manager.js** - 测试清单管理
2. **bug-manager.js** - Bug模式管理
3. **tip-manager.js** - 测试技巧管理
4. **environment-manager.js** - 测试环境管理
5. **article-manager.js** - 文章收藏管理
6. **todo-manager.js** - 待办事项管理
7. **quicklink-manager.js** - 快捷方式管理
8. **ui-manager.js** - UI交互管理
9. **tool-manager.js** - 工具箱管理
10. **modal-manager.js** - 弹窗管理

## 模块加载顺序

在 `popup.html` 中的加载顺序：

```html
<!-- 基础模块 -->
<script src="data.js"></script>
<script src="utils.js"></script>
<script src="secure-storage.js"></script>
<script src="error-handler.js"></script>
<script src="module-loader.js"></script>

<!-- 业务模块 -->
<script src="checklist-manager.js"></script>
<script src="bug-manager.js"></script>
<script src="tip-manager.js"></script>
<script src="environment-manager.js"></script>
<script src="sync.js"></script>
<script src="ai.js"></script>
<script src="gitee-storage.js"></script>
<script src="note-adapters.js"></script>

<!-- 新拆分模块 (v2.9) -->
<script src="article-manager.js"></script>
<script src="todo-manager.js"></script>
<script src="quicklink-manager.js"></script>
<script src="ui-manager.js"></script>
<script src="tool-manager.js"></script>
<script src="modal-manager.js"></script>

<!-- 主入口 -->
<script src="popup.js"></script>
```

## 注意事项

1. **依赖关系**
   - `utils.js` 必须最先加载，提供共享工具函数
   - 各模块通过全局 `appData` 对象通信
   - 使用 `saveData()` 保存数据到 chrome.storage.local

2. **向后兼容**
   - 每个模块都保留了旧函数名作为转发器
   - 例如：`renderArticles()` 调用 `ArticleManager.render()`
   - 这样确保旧代码调用不会出错

3. **模块化原则**
   - 每个模块使用 Manager 对象封装功能
   - 使用 JSDoc 注释说明函数用途
   - 保持模块文件简洁，聚焦单一职责

## 完成状态

- ✅ 所有高优先级模块已完成拆分
- ✅ popup.js 已大幅简化
- ✅ 代码结构清晰，易于维护
- ✅ 保持了向后兼容性
