import sharp from 'sharp'
import { readFileSync, mkdirSync } from 'node:fs'
const mark = readFileSync('public/mark.svg', 'utf8').replace(
  'width="48" height="48"',
  'x="144" y="144" width="736" height="736"',
)
const icon = `<svg width="1024" height="1024" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="40" width="944" height="944" rx="220" fill="#141519"/>${mark}</svg>`
mkdirSync('build', { recursive: true })
await sharp(Buffer.from(icon)).png().toFile('build/icon.png')
