<p align="center"><img src="docs/logo.svg" alt="" width="68"></p>

<h1 align="center">放贷管家</h1>

<p align="center">借出去多少，收回多少，还剩多少？在安卓或本地浏览器里，按笔查看本金、利息、回款计划和资金来源。</p>

<p align="center">
  <a href="https://github.com/iamh90/lending-ledger/releases/latest"><img alt="GitHub Release" src="https://img.shields.io/github/v/release/iamh90/lending-ledger?color=2563a4"></a>
  <a href="#构建安卓应用"><img alt="Android 8.0+" src="https://img.shields.io/badge/Android-8.0%2B-197548"></a>
  <a href="https://github.com/iamh90/lending-ledger/actions/workflows/pages.yml"><img alt="GitHub Actions" src="https://img.shields.io/github/actions/workflow/status/iamh90/lending-ledger/pages.yml?branch=main&amp;label=tests"></a>
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-555c82"></a>
</p>

<p align="center"><strong>简体中文</strong> · <a href="README.en.md">English</a> · <a href="README.ko.md">한국어</a></p>

<p align="center"><strong><a href="https://iamh90.github.io/lending-ledger/">在线体验</a></strong> · <a href="https://github.com/iamh90/lending-ledger/releases/download/v1.2.0/lending-ledger-v1.2.0.apk">下载安卓版</a> · <a href="#快速开始">快速开始</a> · <a href="https://github.com/iamh90/lending-ledger/issues">反馈问题</a></p>

<p align="center">在线体验使用 14 笔虚构记录，刷新即重置。请勿输入真实信息。</p>

![出借明细、登记回款和按月还款计划。云朵归还 1,000 元本金后，应收余额从 16,100 元降至 15,100 元。](docs/demo.webp)

<p align="center">静态截图 · <a href="docs/screenshots/ledger.png">出借明细</a> · <a href="docs/screenshots/loan.png">资金来源与回款</a> · <a href="docs/screenshots/schedule.png">还款计划</a></p>

## 快速开始

**试记一笔回款**　打开[体验账本](https://iamh90.github.io/lending-ledger/)，选「云朵」→「登记回款」，在「本次收回本金」填入 `1000` ，点「保存回款」。应收余额从 16,100 元降到 15,100 元。返回列表，打开「松果」可以查看三期还款计划。体验站不支持导入或导出。

**保存自己的账本**　使用安卓版或[在电脑上运行](#在电脑上运行)本地网页版。两者都从空账本开始，无需注册，数据各自保存。换设备前请先[导出加密备份](#备份与隐私)。安装前可查看 [v1.2.0 发行说明与校验码](https://github.com/iamh90/lending-ledger/releases/tag/v1.2.0)。

## 从一笔出借开始

在「出借明细」选择「新增一笔」，只填借款人和本金就能保存。约定有变化时，在详情里编辑。每笔出借可选择多个类型，列表能按姓名、类型、资金来源、日期和金额查找。

- **约定**　填写月利率和日期可计算利息，也可反推月利率。整月按月计算，余日按每月 30 天折算。协商总额与原利率可以分别保留。
- **计划**　支持到期结息、按月结息和自定义。按月计划自动生成日期和金额，最后一期加上本金。短月取月末，之后恢复原定日期。
- **到账**　登记实际收到的本金和利息。利息默认从最早未收齐的一期抵扣，也可手动调整。收齐后仍要手动结清，结清不会增加实收。
- **来源**　一笔可以有多个资金来源。对方归还借款、自己归还来源方分别记账，互不冲抵。

打开出借详情即可查看约定、回款、应收余额和修改历史。首页按未结清记录汇总应收余额与累计回款。

## 在电脑上运行

使用 Node.js 24 或 26 和 npm。在仓库根目录运行

```sh
cd web
npm ci
npm run build
npm test
npm run preview -- --host 127.0.0.1 --port 5190 --strictPort
```

服务运行后访问 [本地账本](http://127.0.0.1:5190/)。全新浏览器环境从空账本开始。测试脚本使用独立测试数据，覆盖金额换算、月结、历史恢复、备份加解密和体验数据隔离。

要在本机查看虚构账本，请在已安装依赖的 web 目录另开终端运行

```sh
npm run build:demo
npm run preview:demo -- --host 127.0.0.1 --port 5192 --strictPort
```

[自动测试与部署](https://github.com/iamh90/lending-ledger/actions/workflows/pages.yml) 会检查两个版本。主分支测试通过后，仅将 web/demo-dist 发布到 GitHub Pages。

## 构建安卓应用

应用使用 Vue 3、TypeScript 和 Capacitor。支持 Android 8.0 及以上版本。准备 JDK 17、Android SDK 35 和 Gradle 8.13，配置 JAVA_HOME、ANDROID_HOME 和 Gradle 命令路径。先按上面的步骤生成 web/dist，再从仓库根目录运行

```sh
gradle -p mobile :app:assembleDebug
```

公开版包名为 cn.journal.jiechu.publicapp，调试版追加 .debug，两者的账本独立。正式构建使用 assembleRelease，需自行签名。仓库不包含发行密钥。

## 备份与隐私

- 本地网页版按浏览器配置和网站地址保存数据。安卓应用单独存储。两端不会自动同步。
- 在「设置 → 数据管理」导出加密备份，另存到安全位置并单独保管密码。清除浏览器数据、卸载应用或替换账本前，先在隔离环境验证备份可恢复。
- 支持账本格式 1 至 4。带新计息依据或多选类型的格式 4 备份需要相应版本的客户端。隐藏金额只影响界面显示。
- [报告问题](https://github.com/iamh90/lending-ledger/issues)时请仅提供虚构示例，不要提交个人截图、账本、备份、密码或签名文件。

[更新记录](docs/CHANGELOG.md) · [MIT 许可证](LICENSE)
