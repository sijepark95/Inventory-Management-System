import { drizzle, NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

const PROD_DB_NAME = 'cloud_sql_production_database';

// Global connection pool caching to persist across hot-reloads
declare global {
  var _postgresPool: Pool | undefined;
  var _postgresProdPool: Pool | undefined;
  var _sharedProdAvailable: boolean | null | undefined;
  var _sharedProdProbePromise: Promise<boolean> | undefined;
}

export const createPool = () => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool({
      host: process.env.SQL_HOST,
      user: process.env.SQL_USER,
      password: process.env.SQL_PASSWORD,
      database: process.env.SQL_DB_NAME,
      max: 10,
      connectionTimeoutMillis: 15000,
    });

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const createProdPool = (): Pool | null => {
  if (!process.env.SQL_HOST || process.env.SQL_DB_NAME === PROD_DB_NAME) {
    return null;
  }
  if (!global._postgresProdPool) {
    global._postgresProdPool = new Pool({
      host: process.env.SQL_HOST,
      user: process.env.SQL_USER,
      password: process.env.SQL_PASSWORD,
      database: PROD_DB_NAME,
      max: 10,
      connectionTimeoutMillis: 15000,
    });

    global._postgresProdPool.on('error', (err) => {
      console.error('Unexpected error on idle production SQL pool client:', err);
    });
  }
  return global._postgresProdPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });

const prodPool = createProdPool();
const prodDb = prodPool ? drizzle(prodPool, { schema }) : null;

async function isSharedProdAvailable(): Promise<boolean> {
  if (!prodPool || !prodDb) return false;
  if (typeof global._sharedProdAvailable === 'boolean') {
    return global._sharedProdAvailable;
  }
  if (!global._sharedProdProbePromise) {
    global._sharedProdProbePromise = (async () => {
      try {
        await prodPool.query('SELECT 1 FROM app_documents LIMIT 1');
        global._sharedProdAvailable = true;
        return true;
      } catch {
        global._sharedProdAvailable = false;
        return false;
      }
    })();
  }
  return global._sharedProdProbePromise;
}

/**
 * Returns the canonical live database for reads so AI Studio preview and the
 * deployed app always read the exact same live workspace records.
 */
export async function getReadDb(): Promise<NodePgDatabase<typeof schema>> {
  if (prodDb && (await isSharedProdAvailable())) {
    return prodDb;
  }
  return db;
}

/**
 * Returns all active databases to write to (canonical production DB + dev mirror DB when in preview)
 * so both environments stay 100% synchronized in real time.
 */
export async function getWriteDbs(): Promise<NodePgDatabase<typeof schema>[]> {
  if (prodDb && (await isSharedProdAvailable())) {
    return [prodDb, db];
  }
  return [db];
}
