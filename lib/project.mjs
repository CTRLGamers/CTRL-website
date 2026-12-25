// Public project configuration. Supabase checks the signed-in user on every private request.
export const url =
  process.env.SUPABASE_URL || 'https://bjmefvbetoyzcswwwzom.supabase.co'
export const publicKey =
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_lWYiOvULl0n2o-BlrZK-Xw_sotI1WWZ'
