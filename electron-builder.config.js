module.exports = {
  appId: "com.resumetailor.app",
  productName: "Resume Tailor",
  directories: { output: "release" },
  files: ["dist/**/*", "electron/**/*.js"],
  win: {
    target: [{ target: "nsis", arch: ["x64"] }],
    icon: "assets/icon.ico"
  },
  nsis: {
    oneClick: false,
    allowToChangeInstallationDirectory: true,
    createDesktopShortcut: true
  }
}
