module.exports = {
  appId: "com.resumetailor.app",
  productName: "Resume Tailor",
  directories: { output: "release" },
  files: ["dist/**/*", "electron/dist/**/*.js", "package.json"],
  win: {
    target: [{ target: "nsis", arch: ["x64"] }]
  },
  mac: {
    target: ["dmg"],
    category: "public.app-category.productivity"
  },
  linux: {
    target: ["AppImage"],
    category: "Office"
  },
  nsis: {
    oneClick: false,
    allowToChangeInstallationDirectory: true,
    createDesktopShortcut: true
  }
}
