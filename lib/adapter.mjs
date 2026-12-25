export function database(transaction) {
  return {
    transaction: async (fn) =>
      transaction(async (query) => {
        await query('SET LOCAL search_path = ctrl, pg_catalog', [])
        const stmt = (s, ...args) => {
          let i = 0
          const sql = s.replace(/\?/g, () => '$' + ++i)
          const run = async () => query(sql, args)
          return { run, first: async () => (await run())[0] }
        }
        return fn({
          stmt,
          all: (s, ...a) => stmt(s, ...a).run(),
          one: (s, ...a) => stmt(s, ...a).first(),
          async batch(writes) {
            for (const w of writes) await w.run()
          },
        })
      }),
  }
}
export const pgDatabase = (sql) =>
  database((work) => sql.begin((tx) => work((s, args) => tx.unsafe(s, args))))
export const embeddedDatabase = (db) =>
  database((work) =>
    db.transaction((tx) =>
      work(async (s, args) => (await tx.query(s, args)).rows),
    ),
  )
