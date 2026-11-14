# 离线毛笔字体（Ma Shan Zheng 子集）

- `MaShanZheng-subset.woff2`：由 `scripts/build-font-subset.mjs` 生成，**已提交进仓库**，生产构建零外网字体请求。
- `brush-chars.txt`：子集字符清单，按区块注释维护；脚本自动去重并追加 ASCII 与常用中文标点。
- `OFL.txt`：SIL OFL 1.1 许可证（源字体 `@fontsource/ma-shan-zheng`，devDependency，不进运行时包）。

## 何时需要重新生成

新增/修改了**静态** brush 文案（`.brush-title`、`$font-brush` 上下文、CategoryCover 题字等）时，
把新字补进 `brush-chars.txt` 对应区块，然后：

```bash
npm run font:subset
```

未入清单的字符不会报错——浏览器按 `$font-brush` 栈逐字回退 LiSu/STKaiti；
动态文本（条目名、用户名、区县名）本就不做子集覆盖，依赖系统字体回退。

验收：`node scripts/font-verify.mjs`（像素签名证明子集真实参与渲染）。
