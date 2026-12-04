# ONLY ME · MP1.0

「仅自己可见」原生微信小程序基础工程。用微信开发者工具导入本目录（含 `project.config.json`）。配置使用 `touristappid` 作为本地开发占位。如需关联已注册的小程序，请在工具中填写自己的 AppID，且避免提交个人配置。工程无需安装 npm 依赖。

## 目录

- `src/app.*` — 应用入口、路由和全局样式。
- `src/pages/` — 动态、日历、搜索、回忆、我的，使用原生底部导航。
- `src/shared/theme.js` 和 `src/styles/themes.wxss` — 主题切换与配色。
- `src/sitemap.json` — 当前所有页面禁止被微信索引。

在「我的」可切换森林绿、奶油色、晚霞粉和深夜蓝。主题偏好存于小程序本地。动态页用文字占位标记小栖。日记、附件、搜索、日历联动、回忆、未来信、足迹、保险库和备份迁移均待实现。当前无登录、云服务、媒体或定位权限，也不访问网页版 IndexedDB。

## 开发入口

- [微信小程序官方文档](https://developers.weixin.qq.com/miniprogram/dev/framework/)
- [微信开发者工具稳定版](https://developers.weixin.qq.com/miniprogram/dev/devtools/stable.html)
- [微信公众平台](https://mp.weixin.qq.com/)
