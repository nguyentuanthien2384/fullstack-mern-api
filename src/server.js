/* eslint-disable no-console */
/**
 * Updated by trungquandev.com's author on August 17 2023
 * YouTube: https://youtube.com/@trungquandev
 * "A bit of fragrance clings to the hand that gives flowers!"
 */

import exitHook from 'async-exit-hook'
import { createServer } from '~/app'
import { CONNECT_DB, CLOSE_DB } from '~/config/mongodb'
import { env } from '~/config/environment'

const start = async () => {
  await CONNECT_DB()
  console.log('Connected to MongoDB.')

  const { server, io } = createServer()
  const production = env.BUILD_MODE === 'production'
  const port = production ? env.PORT : env.LOCAL_DEV_APP_PORT
  const host = production ? undefined : env.LOCAL_DEV_APP_HOST

  server.listen({ host, port }, () => {
    console.log(`API (${env.BUILD_MODE}) listening on port ${server.address().port}`)
  })

  // Socket.IO đóng cả HTTP server trước khi ngắt kết nối MongoDB.
  exitHook(done => {
    io.close(() => {
      CLOSE_DB().catch(error => console.error(error.message)).finally(done)
    })
  })
}

start().catch(error => {
  console.error('Cannot start API:', error.message)
  process.exit(1)
})
