import {readFile} from 'node:fs/promises'
import {pool} from './lib/db.mjs'
await pool.query(await readFile('schema.sql','utf8'))
await pool.end()
