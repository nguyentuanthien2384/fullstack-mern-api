const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')
const { once } = require('node:events')
const { after, before, test } = require('node:test')

// Luôn cách ly dữ liệu thử và vô hiệu hóa gửi email thật, kể cả khi máy đã có .env.
const databaseName = `trello_test_${randomUUID()}`
Object.assign(process.env, {
  BUILD_MODE: 'dev',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/?serverSelectionTimeoutMS=3000',
  DATABASE_NAME: databaseName,
  WEBSITE_DOMAIN_DEVELOPMENT: 'http://localhost:5173',
  ACCESS_TOKEN_SECRET_SIGNATURE: randomUUID(),
  REFRESH_TOKEN_SECRET_SIGNATURE: randomUUID(),
  ACCESS_TOKEN_LIFE: '1h',
  REFRESH_TOKEN_LIFE: '14d',
  BREVO_API_KEY: ''
})

const { createServer } = require('../build/src/app')
const { CONNECT_DB, GET_DB, CLOSE_DB } = require('../build/src/config/mongodb')
const { server, io } = createServer()
let db
let baseUrl

before(async () => {
  await CONNECT_DB()
  db = GET_DB()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  baseUrl = `http://127.0.0.1:${server.address().port}/v1`
})

after(async () => {
  try {
    if (server.listening) await new Promise(resolve => io.close(resolve))
    if (db?.databaseName === databaseName) await db.dropDatabase()
  } finally {
    await CLOSE_DB()
  }
})

test('API nhận đúng origin của frontend và yêu cầu đăng nhập để xem bảng', async () => {
  const origin = process.env.WEBSITE_DOMAIN_DEVELOPMENT
  const status = await fetch(baseUrl + '/status', { headers: { origin } })
  assert.equal(status.status, 200)
  assert.equal(status.headers.get('access-control-allow-origin'), origin)
  const blocked = await fetch(baseUrl + '/status', { headers: { origin: 'https://example.org' } })
  assert.equal(blocked.status, 403)
  assert.equal((await fetch(baseUrl + '/boards')).status, 401)
})

test('Đăng ký, xác minh, đăng nhập và tạo bảng có cột và thẻ', async () => {
  const headers = { 'content-type': 'application/json' }
  const request = async (method, path, body, expectedStatus) => {
    const response = await fetch(baseUrl + path, { method, headers, body: JSON.stringify(body) })
    assert.equal(response.status, expectedStatus, `${method} ${path}`)
    return { data: await response.json(), headers: response.headers }
  }

  const account = { email: 'local@example.com', password: 'Test1234' }
  const { data: registered } = await request('POST', '/users/register', account, 201)
  assert.equal(registered.isActive, false)
  assert.equal(registered.verifyToken, undefined)
  await request('POST', '/users/login', account, 406)
  const { verifyToken } = await db.collection('users').findOne({ email: account.email })
  await request('PUT', '/users/verify', { email: account.email, token: verifyToken }, 200)
  const login = await request('POST', '/users/login', account, 200)
  headers.cookie = login.headers.get('set-cookie').split(';')[0]

  const { data: board } = await request('POST', '/boards', {
    title: 'Demo', description: 'Test board', type: 'private'
  }, 201)
  const { data: column } = await request('POST', '/columns', {
    title: 'Todo', boardId: board._id
  }, 201)
  const { data: card } = await request('POST', '/cards', {
    title: 'First card', boardId: board._id, columnId: column._id
  }, 201)
  const { data: details } = await request('GET', '/boards/' + board._id, undefined, 200)
  assert.equal(details.columns[0]._id, column._id)
  assert.equal(details.columns[0].cards[0]._id, card._id)
})
