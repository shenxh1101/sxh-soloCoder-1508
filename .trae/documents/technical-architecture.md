## 1. 架构设计

```mermaid
graph TD
    A["浏览器 (HTML/CSS/JS)"] --> B["页面层 (SPA单页应用)"]
    B --> C["业务逻辑层"]
    C --> D["数据存储层 (localStorage)"]
    E["Excel导入导出"] --> C
    F["打印功能"] --> B
```

## 2. 技术说明

- **前端技术栈**：原生 HTML5 + CSS3 + JavaScript (ES6+)
- **架构模式**：单页应用 (SPA)，通过JavaScript动态切换页面内容
- **数据存储**：localStorage 本地存储，数据持久化
- **Excel处理**：SheetJS (xlsx) - 第三方库，通过CDN引入
- **打印功能**：浏览器原生 window.print() + 打印样式
- **拖拽功能**：HTML5 Drag and Drop API
- **字体**：Google Fonts (Noto Serif SC + Noto Sans SC)

## 3. 页面结构

### 3.1 单页应用结构
| 页面ID | 页面名称 | 说明 |
|--------|----------|------|
| #page-home | 首页看板 | 默认页面，数据概览 + 逾期提醒 |
| #page-register | 收衣登记 | 衣物录入表单 + 小票预览 |
| #page-board | 状态看板 | 五列拖拽看板 |
| #page-query | 客户查询 | 搜索 + 结果展示 |
| #page-report | 日结报表 | 统计数据 + 明细列表 |
| #page-data | 数据管理 | 导入导出功能 |

### 3.2 导航方式
- 顶部导航栏，点击切换页面
- 页面切换使用 CSS display 控制显隐
- URL hash 可选，方便刷新后保持页面

## 4. 数据模型

### 4.1 衣物数据模型

```javascript
{
  id: "string",           // 唯一标识
  pickupCode: "string",   // 取衣码（6位数字/字母）
  type: "string",         // 衣物类型：外套/西服/裙装/羽绒服/衬衫/裤装
  color: "string",        // 颜色
  quantity: number,       // 数量
  phone: "string",        // 客户电话
  pickupDate: "string",   // 约定取衣日期 (YYYY-MM-DD)
  price: number,          // 单价（元）
  totalPrice: number,     // 总价
  status: "string",       // 当前状态：received/washing/ironing/inspection/ready/picked
  statusHistory: [        // 状态流转历史
    {
      status: "string",
      timestamp: "string",
      operator: "string"
    }
  ],
  receivedAt: "string",   // 收衣时间
  pickedAt: "string",     // 取衣时间
  isPaid: boolean,        // 是否已付款
  remark: "string"        // 备注
}
```

### 4.2 衣物类型与单价配置

| 类型 | 标识 | 参考单价 |
|------|------|----------|
| 外套 | coat | 35元 |
| 西服 | suit | 50元 |
| 裙装 | dress | 30元 |
| 羽绒服 | downcoat | 60元 |
| 衬衫 | shirt | 20元 |
| 裤装 | pants | 25元 |
| 毛衣 | sweater | 30元 |

### 4.3 状态定义

| 状态值 | 状态名称 | 顺序 | 说明 |
|--------|----------|------|------|
| received | 收衣 | 1 | 已收衣待洗涤 |
| washing | 洗涤 | 2 | 洗涤中 |
| ironing | 熨烫 | 3 | 熨烫中 |
| inspection | 质检 | 4 | 质检中 |
| ready | 待取 | 5 | 等待客户取衣 |
| picked | 已取 | 6 | 客户已取走 |

### 4.4 日结统计数据模型

```javascript
{
  date: "string",              // 日期
  receivedCount: number,       // 当日收衣数量
  pickedCount: number,         // 当日取衣数量
  totalReceivable: number,     // 应收总金额
  totalReceived: number,       // 实收总金额
}
```

## 5. 核心功能实现方案

### 5.1 取衣码生成
- 生成规则：6位大写字母+数字组合
- 确保唯一性：生成后校验是否已存在
- 算法：随机生成 + 本地校验

### 5.2 拖拽功能
- 使用 HTML5 Drag and Drop API
- 拖拽开始：设置拖拽数据，添加半透明效果
- 拖拽经过：目标区域高亮
- 放置：更新衣物状态，重渲染

### 5.3 批量操作
- 复选框模式选择多件衣物
- 批量操作按钮：批量标记为下一状态
- 确认弹窗防止误操作

### 5.4 逾期提醒
- 每日首次加载时计算逾期状态
- 逾期条件：status === 'ready' 且 pickupDate < 今天
- 逾期天数：今天日期 - pickupDate
- 红色高亮 + 逾期天数徽章

### 5.5 Excel导入导出
- 使用 SheetJS (xlsx) 库
- 导出：将衣物数组转换为Excel工作簿并下载
- 导入：读取Excel文件，解析为衣物对象数组
- 导入校验：必填字段检查、格式验证

### 5.6 打印小票
- 使用 CSS 打印媒体查询
- 小票尺寸：80mm 宽，标准热敏纸
- window.print() 触发打印
- 打印样式隐藏导航等无关元素

### 5.7 数据持久化
- 使用 localStorage 存储所有衣物数据
- 数据键名：drycleaning_clothes
- 页面加载时从 localStorage 读取
- 数据变更时自动保存到 localStorage

## 6. 文件结构

```
project/
├── index.html              # 主页面（所有页面结构）
├── css/
│   ├── style.css           # 主样式文件
│   └── print.css           # 打印样式
├── js/
│   ├── app.js              # 主应用入口
│   ├── data.js             # 数据管理（localStorage）
│   ├── clothes.js          # 衣物业务逻辑
│   ├── ui.js               # UI渲染与交互
│   └── excel.js            # Excel导入导出
└── assets/
    └── (可选图片资源)
```

## 7. 关键技术点

### 7.1 性能考虑
- 数据量预计在数千条以内，localStorage 完全够用
- 页面渲染采用事件委托减少事件绑定
- 状态看板使用虚拟滚动（数据量大时）

### 7.2 兼容性
- 支持现代浏览器（Chrome、Firefox、Safari、Edge）
- IE 不支持
- 移动端浏览器适配

### 7.3 数据安全
- 数据仅存储在本地浏览器
- 重要操作有确认提示
- 导入数据做格式校验
