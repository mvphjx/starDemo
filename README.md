# starDemo

前端零散示例集合：大多是单个 HTML 文件，双击即可打开；部分依赖 CDN，需要联网。
`index.html` 是聚合入口：卡片式目录，支持按名称/说明搜索、按分类筛选，点击「预览」才加载对应 iframe。

## 运行

```bash
# 推荐用静态服务器打开（避免 file:// 下 ajax / module 受限）
python -m http.server 8000
# 浏览器访问 http://localhost:8000/
```

也可以直接打开某个具体页面，例如 `luckysheet/index.html`。

## 目录导览

### 入口与基础

- [index.html](index.html) —— 示例聚合入口（卡片目录 + 搜索/分类筛选 + 按需 iframe 预览）
- [css/](css/) —— CSS 布局、表格、fullpage 等（含 [css.md](css/css.md) 笔记）
- [colorpicker/](colorpicker/) —— 颜色选择器
- [canvas/](canvas/) —— canvas 画板、田字格、fabric.js / drawingboard 第三方示例
- [canvas-confetti/](canvas-confetti/) —— 彩带动画
- [rose/](rose/)、[star/](star/) —— 纯 CSS / 动画效果

### jQuery 插件与 UI 组件

- [jQueryTab/](jQueryTab/)、[jdTab/](jdTab/) —— Tab 切换
- [select/](select/) —— 下拉与搜索弹窗
- [table/](table/) —— abistable、layui 表格
- [dialog/](dialog/) —— artDialog、layer、iframe 高度自适应
- [sroller/](sroller/) —— 滚动插件收集
- [clipboard/](clipboard/) —— clipboard.js 相关
- [tool/](tool/) —— 工具栏组件、界面监听

### 图表与数据展示

- [eCharts/](eCharts/) —— 基础图表、北京地图/大屏、[统计页面](eCharts/mine/stat.html)
- [gift/](gift/)、[steps/](steps/) —— 动画/数据驱动页面
- [json/](json/) —— JSON 处理
- [form/](form/) —— 表单配置与详情页面（含 [readme.md](form/readme.md)）

### 文件与 IO

- [io/](io/) —— Excel（xlsx.full.min.js）、读取、ajax 上传
- [miniconsole/](miniconsole/) —— 迷你控制台（含 [README.md](miniconsole/README.md)）
- [mock/](mock/) —— jQuery mock 请求

### Vue 相关

- [shopping/](shopping/) —— Vue 购物示例
- [vueTest/](vueTest/) —— render / 文本插值等小例子
- [LearnAndTest/](LearnAndTest/) —— 事件循环、模块、上传、内存泄漏、layui、ztree、tailwind 等零碎试验

### luckysheet 模块化示例（新增）

- [luckysheet/index.html](luckysheet/index.html) —— **不使用 link/script 标签**，通过 importmap + esm.sh 以 ES Module 方式引入 luckysheet 及其依赖；CSS 由 JS fetch 后注入。
- 对应 Vue 组件封装见 [mvphjx/luckysheet-vue](https://github.com/mvphjx/luckysheet-vue)。

### 其他

- [algorithms/](algorithms/) —— 算法笔记（grokking algorithms）
- [api/](api/) —— afis.yaml
- [template/](template/) —— 组件模板
- [asycn/](asycn/)、[LearnAndTest/module/](LearnAndTest/module/) —— 异步与模块化试验

## 新增示例

1. 新建目录，例如 `foo/index.html`。
2. 在 `index.html` 的 `pages` 数组里追加一项：
   ```js
   { id: 'foo', url: 'foo/index.html', category: '交互与组件', desc: '一句话说明这个示例做什么。' }
   ```
   `category` 会自动出现在筛选栏，`desc` 会参与搜索；首页会自动更新计数。
3. 提交前确认页面在当前目录的相对路径下能正常打开（CDN 依赖请写明来源）。
