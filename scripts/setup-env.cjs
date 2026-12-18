/* eslint-disable no-console */
const { randomBytes } = require('node:crypto')
const { readFileSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')

const root = join(__dirname, '..')
const template = readFileSync(join(root, '.env.example'), 'utf8')
const config = template.replace(/^(ACCESS|REFRESH)_TOKEN_SECRET_SIGNATURE=(?=\r?$)/gm,
  key => key + randomBytes(32).toString('hex'))

try {
  writeFileSync(join(root, '.env'), config, { flag: 'wx', mode: 0o600 })
  console.log('Đã tạo .env với cấu hình MongoDB cục bộ và hai khóa JWT riêng.')
} catch (error) {
  if (error.code !== 'EEXIST') throw error
  console.log('.env đã tồn tại. Giữ nguyên cấu hình hiện tại.')
}
