# ClassFlow 离线实施成果

## 运行

需要 Node.js 22 或以上版本。进入本目录执行

```sh
node serve.cjs
```

打开 http://127.0.0.1:4173 。服务器仅监听本机。停止服务使用 Ctrl+C。

## 验证

```sh
node --check classflow.js
node --check classflow-cloud.js
node --test enhancements.test.cjs
```

Windows 上安装 Edge 后可执行 `node browser-check.cjs`。其他安装位置可通过环境变量 `EDGE_PATH` 指定。脚本启动独立临时浏览器配置与本地服务器，保存名单及统计截图。运行前确保 4173 端口空闲。

## 功能与边界

- A1 在列映射后检查学号，重复行与非法行显示原因。追加模式同时检查已有名单。空专业填“未填写”，确认后显示成功和跳过数量。
- A4 根据有效答卷统计选项与正确率，过滤重复答卷编号，支持 CSV 导出。正确答案缺失时不计算正确率。重复身份的不同答卷仍按不同记录计算。
- 演示课堂号为 DEMO，教师演示口令为 DEMO。此口令仅用于模拟角色切换。
- 云端适配器和 GitHub 上传入口采用本地模拟与本地归档。当前版本不具备生产认证、跨设备实时同步或真实 GitHub 上传能力。接回正式环境需另行配置授权服务并核验权限。
- 本地模拟互动在单页面内存中保存，刷新后重置。名单保存在独立的演示存储键。
- 页面使用内容安全策略禁止网络连接。测试数据全部为虚构数据。

## 数据与来源

运行 `node generate-data.cjs` 可用固定种子 20261416 重新生成 40 条虚构名单、40 份答卷和含错误的导入 CSV。文件位于 `测试数据/`。

原型来源为 [ISAD 教师仓库](https://github.com/DSDH-ar/ISAD)，基线提交 `422684c2cceb7346cc148e7e08aa5b4f09b0e030`。课程材料使用范围见随附 LICENSE。XLSX 库来自原仓库，保留其文件内许可声明。

## 代码组织

`classflow.js` 保留并改造原界面入口。`classflow-enhancements.js` 提供可单独测试的校验与统计逻辑。`classflow-cloud.js` 为离线模拟适配器。`demo-data.js` 提供虚构数据。`实测证据/` 保存浏览器测试截图。
