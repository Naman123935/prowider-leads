import pg from 'pg'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
const connectionString = process.env.DATABASE_URL
const pooled = connectionString && new URL(connectionString).hostname.endsWith('.pooler.supabase.com')
export const pool = globalThis.prowiderPool ??= new pg.Pool({
 connectionString, max: 4, connectionTimeoutMillis: 10000,
 ...(pooled ? {ssl:{ca:readFileSync(join(process.cwd(),'supabase-ca.crt'),'utf8'),rejectUnauthorized:true}} : {})
})
export const query = async (sql, values=[]) => (await pool.query(sql, values)).rows
export function fail(message,status=400){ throw Object.assign(new Error(message),{status}) }

// All mutations acquire the same lock before reading capacity, including renewals.
export async function transaction(fn){
 const client = await pool.connect()
 try {
  await client.query('BEGIN')
  await client.query('SELECT pg_advisory_xact_lock(782134)')
  await client.query("UPDATE provider SET used=0,month_key=to_char(now() at time zone 'UTC','YYYY-MM') WHERE month_key < to_char(now() at time zone 'UTC','YYYY-MM')")
  const result = await fn(async (sql,args)=>(await client.query(sql,args)).rows)
  await client.query('COMMIT')
  return result
 } catch(e){
  await client.query('ROLLBACK')
  if(e.code==='23505') fail('This mobile number already requested that service.',409)
  throw e
 } finally {client.release()}
}
