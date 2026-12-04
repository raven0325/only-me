# ONLY ME · MP1.1.5

「仅自己可见」原生微信小程序基础工程。用微信开发者工具导入本目录（含 `project.config.json`）。配置使用 `touristappid` 作为本地开发占位。如需关联已注册的小程序，请在工具中填写自己的 AppID，且避免提交个人配置。工程无需安装 npm 依赖。

## 目录

- `src/app.*` — 应用入口、路由和全局样式。
- `src/pages/` — 动态、日历、搜索、回忆、我的，使用原生底部导航。
- `src/shared/theme.js` 和 `src/styles/themes.wxss` — 主题切换与配色。
- `src/sitemap.json` — 当前所有页面禁止被微信索引。

在「我的」可切换森林绿、奶油色、晚霞粉和深夜蓝。主题偏好存于小程序本地。动态页用文字占位标记小栖。动态页支持写文字、选择心情和保存到本机。从同一小程序重新打开可查看此前保存的记录。每条文字最多 2000 字。可修改正文和心情，保留原记录日期；删除需要确认。可以给日记添加标签，搜索可组合使用标签与文字或心情，日历可按日期查看记录。可从相册为每条日记添加最多 4 张照片（压缩后每张最多 5 MB），保存在小程序本机文件中。每条日记也可从相册添加一个不超过 15 MB 的本机视频。语音、回忆、未来信、足迹、保险库和备份迁移待实现。当前无登录、云服务或定位权限，也不访问网页版 IndexedDB。

## 开发入口

- [微信小程序官方文档](https://developers.weixin.qq.com/miniprogram/dev/framework/)
- [微信开发者工具稳定版](https://developers.weixin.qq.com/miniprogram/dev/devtools/stable.html)
- [微信公众平台](https://mp.weixin.qq.com/)
