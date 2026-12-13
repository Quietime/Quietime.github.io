# 双语影像作品集

一个可以从零开始的中英双语摄影站。首页、作品、画廊、短片、关于和联系页由同一份内容生成。空站可以直接运行，无需账户、照片、邮箱或地图坐标。增加首个系列后，首页会自动生成胶片预览和系列入口。

## 在本机启动

使用 Node.js 22.12 或更新的受支持版本。在仓库根目录执行以下命令，然后打开终端显示的本地地址。

```sh
npm ci
npm run dev
```

内容文件在启动时读取。修改 JSON 或替换照片后，重启开发服务器即可看到更新。构建产物在 `dist/`，无需手改生成的 HTML。

## 放入第一组照片

1. 在 `content/settings.json` 填写工作室名称、简介和以 `/` 结尾的 HTTPS 站点地址。正式发布前请替换 `https://example.com/`。如果托管在子目录，地址须包含完整路径，例如 `https://example.org/portfolio/`。
2. 创建 `content/series/first-roll/`，放入有权公开的照片 `frame.jpg`。
3. 在同一目录新建 `index.json`，保存下方内容。再运行 `npm run build` 和 `npm run preview` 查看效果。

```json
{
  "title_zh": "第一卷",
  "title_en": "First Roll",
  "order": 1,
  "draft": false,
  "frames": [
    { "image": "frame.jpg", "caption_zh": "晨光", "caption_en": "Morning light", "layout": "wide" }
  ]
}
```

系列目录名决定页面地址，仅使用小写字母、数字和连字符。每组第一张照片用作分享图。英文缺省时沿用中文，`order` 越小越靠前。把 `draft` 切到 `true` 会让下次构建移除这个系列的页面和不再引用的派生图。

**公开仓库中的原图、草稿、分支和旧提交都可以被读取。** 发布前请检查照片的定位、版权和画面中的个人信息。需要保密的作品请放在仓库外的私有存储中。忽略规则和草稿开关都无法清除已经推送的文件历史。

## 可选内容

| 功能 | 设置方法 |
| --- | --- |
| 短片 | 在 `content/films.json` 的 `films` 数组里填写 `title_zh`、可选的 `bvid` 和 `cover`。支持 BV 号、av 号和分 P 链接。封面放在 `content/films/`。外部服务不可用时优先使用有效缓存或本地内容。 |
| 自制封面 | 指定 `still` 底图和视频编号，安装 Chromium 后执行 `npm run covers`。生成器离线渲染，本地底图应与封面分开存放。分 P 链接会生成独立文件，第二部分的文件名以 `-p2.jpg` 结尾。把输出的图片文件名填到该短片的 `cover` 字段。 |
| 联系方式 | `email` 会打开访客的邮件客户端，`form_endpoint` 可填写公开的 HTTPS 表单地址，优先于邮件。两项都为空时隐藏表单。不要在前端填写密钥。 |
| 天气 | 同时填写 `studio_lat` 和 `studio_lon` 后启用。坐标会出现在页面并用于获取天气，建议只用城市级坐标。默认关闭。 |
| 音乐 | 在 `content/uploads/` 放置允许发布的音频，填写 `music_file` 并开启 `music_on`。关闭音乐后重新构建会移除生成的音频。 |
| 后台 | 在 `site/public/admin/config.yml` 中替换 `OWNER/REPOSITORY`、分支、`site_url` 和 `display_url`。配置后访问 `/admin/`。后台保存会直接提交到指定的 GitHub 分支。切勿提交访问令牌。 |

## 检查与发布

```sh
node --test tests/*.test.mjs
npm run build
npm run check
npx playwright install chromium
npm run smoke
```

前三步覆盖内容、图片、视频数据、页面链接和动效计算。最后两步在 Chromium 中验证离线封面生成及桌面和移动流程。

向 `main` 推送时会执行构建和校验，线上站点保持原样。需要正式更新时，在仓库 **Settings → Pages** 选择 **GitHub Actions**，确认站点地址与内容正确后，在 **Actions → Deploy site → Run workflow** 选择要发布的分支。手动发布将替换该仓库当前的 Pages 站点。

也可以把 `dist/` 作为静态目录交给自己的托管服务。发布前请检查 `site/public/` 中的所有文件，这个目录会原样复制到网站。
