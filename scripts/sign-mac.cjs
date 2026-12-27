const { execFileSync } = require('node:child_process')
const path = require('node:path')
// Local builds need a valid ad-hoc signature on Apple Silicon.
// Public distribution requires separate Developer ID signing and notarization.
module.exports = async ({ electronPlatformName, appOutDir, packager }) => {
  if (electronPlatformName !== 'darwin') return
  const bundle = path.join(appOutDir, packager.appInfo.productFilename + '.app')
  execFileSync('/usr/bin/codesign', ['--force', '--deep', '--sign', '-', bundle], { stdio: 'inherit' })
  execFileSync('/usr/bin/codesign', ['--verify', '--strict', '--deep', bundle], { stdio: 'inherit' })
}
