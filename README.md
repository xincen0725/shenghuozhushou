# 生活助手工具箱

离线可用的生成与查询工具箱。生成 UUID、Hash、强密码、随机姓名与测试数据，查询 IP 归属、手机号归属和黄页，全部在本机完成，不联网、不埋点、不上传。

## 特性

- **零网络请求**：没有 CDN、没有外部字体、没有统计脚本。断网可用。
- **单文件交付**：`dist/index.html` 双击即开，可拷到 U 盘、内网机器、离线环境。
- **纯本地算法**：MD5、SHA-1/224/256/384/512、SHA-3、RIPEMD-160、CRC32、BLAKE2s、HMAC、PBKDF2、bcrypt、AES-GCM、RSA、TOTP 全部自带实现，不依赖任何库。
- **数据可核查**：IP 与手机号归属必须导入真实数据文件后才有结果；库内没有记录时明确显示“库内无记录”，不做任何推测填充。
- **国际方向**：249 个国家和地区的区号与货币、E.164 国际号码解析、76 个时区的世界时钟与跨时区换算，规则全部内置。

## 快速开始

### 直接用

双击 `dist/index.html`。所有功能立即可用，无需安装、无需服务器。

### 从源码构建

```bash
node build.mjs
```

产物写入 `dist/index.html`，同时生成 `dist/manifest.json`（每个内联文件的 SHA-256）。构建过程只用 Node 内置模块，无需 `npm install`。

### 命令行

```bash
node cli.js help
node cli.js uuid v4 --count 5
node cli.js hash sha256 --text abc
node cli.js password --length 20 --count 3
node cli.js name zh --count 5
```

## 功能

### 生成

| 页面 | 内容 |
|---|---|
| UUID 生成 | v1 / v3 / v4 / v5 / v7，ULID、NanoID、ObjectId，批量 1–1000，格式选项 |
| 哈希摘要 | 11 种算法、HMAC、文件哈希、批量按行哈希、哈希算法识别 |
| 密码生成 | 长度 8–128、四类字符集、自定义符号、排除易混淆、熵值与强度、口令短语、PIN、恢复码、掩码生成、规则变形、弱口令比对 |
| 英文姓名 | 名+姓、中间名、性别筛选、三种风格（人名 / 账号 / 用户名）、批量导出 |
| 中文姓名 | 单双姓、两字三字、固定中间字、避讳字、性别筛选、拼音输出 |
| 模拟数据 | 身份证、银行卡、统一社会信用代码、MAC + 厂商、IP、端口、UA、邮箱、公司名、地址 |
| 颜色工具 | HEX / RGB / HSL 互转、明暗色带、色板预览 |
| 单位与进制 | 长度、重量、存储、温度换算，2–36 进制互转 |
| 文本工具 | 大小写转换、Slug 化、行排序去重、字数统计、Lorem 占位文本 |

### 查询

| 页面 | 内容 |
|---|---|
| IP 归属查询 | 单条与批量查询、CIDR 计算、号段反查；需导入离线库 |
| 手机号归属 | 单条与批量、省市区、运营商、区号、号码类型；需导入离线库 |
| 国际区号 | 249 个国家和地区的中英文名、ISO 双字/三字/数字码、国际区号、货币，E.164 国际号码解析 |
| 时区换算 | 76 个常用时区的世界时钟、跨时区时刻换算、夏令时规则 |
| 本地黄页 | 商家名录与站点导航双视图、分类检索、导入导出 |
| 速查表 | HTTP 状态码、MIME 类型、端口、DNS 记录类型、车牌归属、区号、快递承运商 |

### 编码与加密

| 页面 | 内容 |
|---|---|
| 编码转换 | Base64 / Base64URL / Base32 / Base58 / Hex、URL、HTML 实体、Unicode 转义、Magic 自动识别、JWT 解析与签发、JSON 格式化与转 YAML、正则测试、文本 Diff、繁简转换、汉字转拼音 |
| 加密工具 | AES-GCM 加解密、RSA 密钥对与签验、TOTP 两步验证码、二维码生成 |
| 时间戳换算 | Unix 秒 / 毫秒与日期时间双向换算，本地与 UTC 多格式输出 |
| Cron 表达式 | 五段式表达式解析（含英文缩写与 7=周日），预览未来五次执行 |
| 网段计算 | CIDR 解析、子网拆分、范围转 CIDR、CIDR 聚合、归属判断、IPv6 规范化、UA 解析 |
| 数据管理 | 各数据源状态、导入导出、清空、运行环境自检 |

## 数据文件

IP 归属库与手机号号段库的体积较大，仓库本身不携带原始数据文件。构建时若 `data/` 下存在 `ipv4.json`、`phone.json`，会把它们压缩后内联进产物；不存在时构建照常进行，页面显示“库内无记录”。

**数据与来源都不入库**：`.gitignore` 排除了 `data/ipv4.json`、`data/phone.json`、`data/*.dat`、`.cache/`，以及带具体来源的取数脚本。仓库里能看到的只有读取契约与导入通道，没有任何一份具体来源的归属数据。

**为什么要这样**：归属数据有时效性和来源归属问题。与其内置一份无法说清来源和日期的数据，不如把导入通道做扎实，让每个人用自己信任的数据源。库没导入时界面就显示“库内无记录”，不会给出错误答案。

黄页页面内置了少量示例数据，界面上明确标注“示例数据”，仅供了解数据格式与检索效果。

### 通用要求

- 必须有真实来源：`meta.source` 写明数据源名称与口径，`meta.updatedAt` 写明数据日期（`YYYY-MM-DD`）。
- 数据文件缺失时一律返回“库内无记录”，不猜测归属。
- 编码 UTF-8，BOM 会自动忽略。
- 内联数据在首次查询时解压，不拖慢页面打开；用户在数据管理页点过“清空全部数据”后，本次会话不再自动解回。

### ipv4.json

```json
{
  "meta": { "source": "数据源名称", "updatedAt": "2026-01-01", "count": 1 },
  "ranges": [
    { "s": 16777216, "e": 16777471, "cc": "CN", "prov": "省", "city": "市", "isp": "运营商" }
  ]
}
```

| 字段 | 类型 | 说明 |
|---|---|---|
| `ranges[].s` | number | 段起始地址的无符号 32 位整数，闭区间 |
| `ranges[].e` | number | 段结束地址的无符号 32 位整数，闭区间 |
| `ranges[].cc` | string | 国家/地区二字码，可空 |
| `ranges[].prov` | string | 省级归属，可空 |
| `ranges[].city` | string | 市级归属，可空 |
| `ranges[].isp` | string | 运营商/机构，可空 |

匹配方式：按 `s` 升序排序后二分查找定位最后一条 `s <= ip` 的记录，再判断 `ip <= e`。记录之间允许存在空隙，落在空隙内返回未命中。

导入通道三种：契约 JSON；CSV（表头 `s,e,cc,prov,city,isp`，前两列写点分十进制 IP，`e` 留空表示单 IP）；二进制段库（变长记录格式，依赖运行环境的 GBK 解码能力，不支持时返回明确错误，改用前两种通道）。

### phone.json

```json
{
  "meta": { "source": "数据源名称", "updatedAt": "2026-01-01", "count": 1 },
  "segs": [
    { "seg": "1380013", "prov": "省", "city": "市", "carrier": "运营商", "areaCode": "010", "type": "mobile" }
  ]
}
```

| 字段 | 类型 | 说明 |
|---|---|---|
| `segs[].seg` | string | 号段前缀，3–7 位数字 |
| `segs[].prov` / `city` / `carrier` / `areaCode` | string | 归属与运营商信息 |
| `segs[].type` | string | 枚举：`mobile` `virtual` `iot` `landline` `unknown` |

匹配方式：取号码前 7 位查找，未命中依次回退到 6、5、4、3 位。类型不在枚举内的记录按 `unknown` 处理，不会被丢弃。

**携号转网口径**：查询结果只表示号段原始归属，每条结果固定附带“携号转网后归属可能已变更”。

### 黄页数据

`yellow-biz.json`（企业名录）与 `yellow-site.json`（站点导航）的 `meta.source` 固定写“示例数据”，条目全部为占位名（“示例…”“样例…”）与保留域名，仅用于验证渲染、筛选与检索逻辑，不代表任何真实主体。

CSV 导入表头：企业名录 `name,category,city,phone,address,tags,desc`；站点导航 `name,category,url,tags,desc`。支持 BOM、双引号包裹、字段内双引号转义与逗号；坏行只记入错误列表，不中断后续行。

### 生成数据文件

`tools/gen-data.mjs` 把各种格式的源文件转成上面的契约 JSON。它不含任何具体数据源，来源与日期由调用者通过参数传入。

```bash
# IP：CSV（s,e,cc,prov,city,isp）、契约 JSON、竖线分隔文本、二进制地址库
node tools/gen-data.mjs --ip 源文件.txt --source "数据源名称" --date 2026-01-01

# 号码：CSV（seg,prov,city,carrier,areaCode,type）、契约 JSON、号段二进库
node tools/gen-data.mjs --phone 源文件.dat --source "数据源名称" --date 2026-01-01
```

竖线分隔文本按 `起始IP|结束IP|国家|省|市|运营商[|国家码]` 解析，与常见开源归属库的导出格式一致；`Reserved` 与全空占位段会跳过并单独计数，不写成空记录。

号段二进库按小端序解析：头部 8 字节为 `uint32 版本码` 与 `uint32 首个索引偏移`，索引区每 9 字节一条（`uint32 7 位号段` + `uint32 记录偏移` + `uint8 类型码`），记录区为 `省|市|邮编|区号` 以 `\0` 分隔。记录偏移是相对文件头的绝对偏移。

生成后运行 `node build.mjs`，构建会把归属库转成紧凑二进制再内联。

### 内联存储格式

归属库体积大，内联时不用契约 JSON，改用固定 16 字节/条加字符串池：

```
头 4 字节   uint32 条目数
记录区      uint32 s | uint32 e | uint16 cc | uint16 prov | uint16 city | uint16 isp
字符串池    接在记录区之后，\0 分隔的 UTF-8 文本；索引 0xffff 表示空串
```

号码库的区号与类型共用一个 uint16：低 13 位是区号池索引，高 3 位是类型枚举。

实测 51.7 万条 IP 段：契约 JSON 首次解析约 1012 ms，紧凑二进制约 293 ms；产物 7.6 MB 对 13.0 MB。解压在首次查询时才发生，打开页面不做。

## 目录结构

```
├─ index.html            页面骨架
├─ assets/app.css        样式与主题
├─ src/
│  ├─ boot.js            浏览器启动入口
│  ├─ core/              纯计算模块，无 DOM 依赖
│  │   ├─ hash-core.js      MD5 / SHA 家族 / RIPEMD-160 / CRC32
│  │   ├─ keccak.js         SHA-3 (FIPS 202)
│  │   ├─ blake2s.js        BLAKE2s (RFC 7693)
│  │   ├─ hash.js           摘要门面、HMAC、文件哈希、算法识别
│  │   ├─ id.js             UUID 各版本、ULID、NanoID、ObjectId
│  │   ├─ crypt.js          PBKDF2、bcrypt、AES-GCM、RSA、TOTP
│  │   ├─ codec.js          各类编解码、JWT、JSON/YAML、正则、Diff
│  │   ├─ password.js       密码生成与强度评估
│  │   ├─ wordlist.js       口令短语词表（2048 词）
│  │   ├─ names.js          中英文姓名生成
│  │   ├─ names-data.js     姓氏与名用字表
│  │   ├─ hanconv-data.js   繁简对照表
│  │   ├─ random.js         测试数据生成与校验位算法
│  │   ├─ random-data.js    OUI、行政区划等基础表
│  │   ├─ netcalc.js        CIDR 运算与 UA 解析
│  │   ├─ lookup.js         速查表查询
│  │   ├─ lookup-data.js    速查表数据
│  │   ├─ ipdb.js           IP 归属库解析与查询
│  │   ├─ phoneloc.js       手机号号段解析与查询
│  │   ├─ world.js          国家地区表与 E.164 国际号码解析
│  │   ├─ tz.js             时区偏移与夏令时规则
│  │   ├─ conv.js           时间戳、Cron、颜色、文本与单位换算
│  │   ├─ magic.js          编码自动识别（Magic）
│  │   ├─ binpack.js        归属库紧凑二进制编解码
│  │   ├─ inflate.js        raw deflate 解压与 Base64 解码
│  │   ├─ yellow.js         黄页双模型检索
│  │   └─ dataio.js         本地存储与脱敏导出
│  └─ ui/                界面层
│     ├─ shell.js           路由、侧栏、命令面板、主题
│     ├─ components/        表格、虚拟滚动、表单控件、二维码等
│     └─ pages/             21 个工具页
├─ data/                 数据文件与格式说明
├─ tools/                自检与验证脚本
└─ build.mjs             单文件打包器
```

## 设计原则

**计算与界面分离。** `src/core/` 全是纯函数，不碰 DOM、不读 localStorage，可以直接 `require` 在 Node 里跑，也可以被 CLI 复用。界面层只负责取值、调用、渲染。

**构建即拼接。** `build.mjs` 按手工维护的顺序把每个模块内联进一个 `<script>`。`file://` 协议下外链 ES Module 会被 CORS 拦截，所以单文件产物必须内联。源码用 IIFE 包装挂到 `window.SHT`，同时保留 `module.exports` 让 Node 能直接 require 同一份文件。

**数据缺失就说缺失。** 任何归属类查询在数据源缺失时返回明确的“库内无记录”，不猜测、不用随机值填充。这是这个工具的立身之本。

**导出脱敏。** 本地存储导出时会递归剔除键名匹配 `pass`、`secret`、`token`、`key`、`salt`、`iv`、`credential`、`private`、`signature`、`pwd`、`pin`、`seed`、`otp` 的字段。

**长列表用虚拟滚动。** 黄页这类列表用「占位层撑开总高度 + 列表层绝对定位平移」的结构，只渲染可视区上下各 6 行，并按实测行高校正偏移。节点数与数据总量无关：导入 500 条时 DOM 里只有十来个卡片，滚到底仍能看到最后一条。

**数据内联先压缩。** `data/*.json` 在构建时经 raw deflate 再 Base64 内联，体积约为原文的 2 成。运行时用手写的约 200 行纯 ES5 inflate 解压，不依赖 `DecompressionStream`——该接口要求 Chrome 103+，内置浏览器内核版本参差时会直接不可用。inflate 覆盖 stored / fixed / dynamic / huffman-only 四种 deflate 块类型。

**输入分段不用正则。** 批量输入按字符扫描切分，而不是用正则匹配数字串。正则会在 `12580138000 12012345678` 这类输入上跨空格拼出一个并不存在的号码，与本项目「不造假」的前提冲突。

## 自检

```bash
node tools/selfcheck-all.mjs        # 核心模块功能与标准向量
node tools/route-check.mjs          # 21 个页面在 Chrome 里的渲染
node tools/inspect-dist.mjs         # 产物是否含外链 / ESM / eval
node tools/registry-check.mjs       # 页面模块、构建顺序、侧栏分组是否对齐
node tools/e2e.mjs                  # 全部页面、按钮、标签页的端到端点击测试
node tools/verify-func.mjs          # 端到端契约：空库不造假、虚拟滚动、分类计数、ID 格式
```

端到端测试通过 CDP 驱动 headless Chrome，逐页点击侧栏导航、全部标签页与每个按钮，断言输出内容：UUID 六个版本格式、哈希标准向量、密码六种生成器、AES 往返、TOTP 六位码、RSA 签名验签、二维码 SVG、CIDR 计算与 IPv6 压缩、国际号码 E.164 解析、时区夏令时偏移、时间戳换算、Cron 解析、颜色互转、单位与进制、文本工具、Magic 识别、编码 14 个面板、速查 7 个面板。共 197 项断言，同时收集页面运行时异常，任一失败即退出码 1。需要本机装有 Chrome，或设 `CHROME_PATH` 指定路径。

哈希实现全部对照 Node 的 `crypto` 模块逐字节验证：7 种算法 × 10 组输入（含空串、55/56/64 字节块边界、中文长串、1000 字节）、SHA-3 与 BLAKE2s 对照标准输出、HMAC 覆盖 6 种密钥长度。TOTP 命中 RFC 6238 附录 B 的标准向量，PBKDF2 命中标准向量，UUID v3/v5 命中 RFC 4122 附录的标准值。

## 浏览器要求

Chrome / Edge 90+、Firefox 90+、Safari 15+。AES-GCM 与 RSA 依赖 WebCrypto；不具备时对应功能会明确提示不可用，其余功能不受影响。

命令行需要 Node 18+（使用 Node 24 开发验证）。

## 已知边界

- 手机号归属只表示**号段原归属**，携号转网后实际运营商可能已变更，结果中固定附带此提示。
- 黄页内置数据是示例数据，用于演示格式与检索，不代表真实机构。
- 二进制 IP 库导入依赖运行环境的 GBK 解码能力；不支持时请改用 CSV 或 JSON 通道。
- 中文姓名生成基于常用字表组合，不构成任何命理判断。
- 密码强度是本地启发式评分，估算的破解耗时按固定猜测速率计算，仅作量级参考。
- 国际号码解析只按区号最长前缀与长度区间做格式校验，**不判断号码是否真实存在**。国内格式剥离干线前缀 0 的规则不适用于所有地区（如意大利、圣马力诺保留前导 0）；日本等地的国内号码可能因此提示长度不符，此时按国际格式填写即可。
- 时区偏移按内置的夏令时规则表计算，覆盖 76 个常用时区。规则以「当月第几个星期日」描述，不处理个别国家临时调整或历史变更；需要精确历史时刻换算时请以 IANA 数据库为准。

## 许可

本仓库代码可自由使用与修改。第三方数据文件（IP 库、号段库）的使用请遵守其各自的授权条款。
