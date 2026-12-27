import { readFileSync, writeFileSync, copyFileSync } from 'node:fs'
const packages = [
  'electron',
  'react',
  'react-dom',
  'scheduler',
  'lucide-react',
  'zod',
  'yauzl',
  'pend',
  '@fontsource/ma-shan-zheng',
  '@fontsource-variable/space-grotesk',
]
export function buildNotices(repo) {
  const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
  const source = 'https://github.com/' + repo + '/tree/v' + version
  const notices = packages.map((name) => {
    const path = 'node_modules/' + name
    const meta = JSON.parse(readFileSync(path + '/package.json', 'utf8'))
    return name + ' ' + meta.version + '\n\n' + readFileSync(path + '/LICENSE', 'utf8').trim()
  })
  copyFileSync('LICENSE', 'public/OpenGame-LICENSE.txt')
  writeFileSync(
    'public/OpenGame-NOTICES.txt',
    [
      'OpenGame ' +
        version +
        '\nCopyright (C) 2026 OpenGame contributors\nSPDX-License-Identifier: GPL-3.0-only\nSource: ' +
        source +
        '\nThis program comes with ABSOLUTELY NO WARRANTY. See OpenGame-LICENSE.txt.\n\nThird-party components retain their own licenses.',
      ...notices,
    ].join('\n\n----------------------------------------\n\n') + '\n',
  )
}
