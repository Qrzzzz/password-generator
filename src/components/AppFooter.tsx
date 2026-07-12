export function AppFooter() {
  return (
    <footer className="site-footer">
      <p>密码只存在于当前页面内存中。本工具不会上传、保存或记录生成结果。</p>
      <div className="footer-links">
        <a href="https://github.com/Qrzzzz/password-generator/blob/main/SECURITY.md">安全说明</a>
        <a href="https://github.com/Qrzzzz/password-generator">MIT · GitHub</a>
      </div>
      <p className="footer-boundary">
        本地处理无法阻止恶意浏览器扩展、受感染设备或系统级剪贴板工具读取页面内容。
      </p>
    </footer>
  );
}
