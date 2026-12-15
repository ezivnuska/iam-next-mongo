import { config } from 'dotenv'
import { expand } from 'dotenv-expand'
import path from 'path'

export function loadEnv(opts?: { staging?: boolean }) {
  const envFile = process.env.NODE_ENV === 'production' ? '.env.production' : '.env.development'
  expand(config({ path: path.resolve(process.cwd(), envFile) }))
  config({ path: path.resolve(process.cwd(), '.env') })
  if (process.env.NODE_ENV !== 'production') {
    config({ path: path.resolve(process.cwd(), '.env.local'), override: true })
  }
  if (opts?.staging && process.env.APP_ENV === 'staging') {
    config({ path: path.resolve(process.cwd(), '.env.staging'), override: true })
  }
}
