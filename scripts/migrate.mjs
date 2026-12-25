import { client, migration } from '../lib/database.mjs'
const sql = client(process.env.DATABASE_URL)
try {
  await sql.unsafe(await migration()).simple()
  console.log('CTRL schema installed')
} catch (e) {
  console.error('Migration failed', e.code || e.name)
  process.exitCode = 1
} finally {
  await sql.end()
}
