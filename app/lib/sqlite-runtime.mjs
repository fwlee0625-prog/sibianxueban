import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

process.umask(0o077);
const dataDirectory = resolve(process.env.DATA_DIR || "./data");
mkdirSync(dataDirectory, { recursive: true, mode: 0o700 });
const databasePath = join(dataDirectory, "sibian.sqlite");
const SCHEMA = `CREATE TABLE IF NOT EXISTS learning_records(owner_id TEXT NOT NULL,id TEXT NOT NULL,student_code TEXT NOT NULL,lesson_id INTEGER NOT NULL,payload TEXT NOT NULL,updated_at TEXT NOT NULL,PRIMARY KEY(owner_id,id));
CREATE TABLE IF NOT EXISTS learner_bindings(viewer_owner TEXT NOT NULL,student_code TEXT NOT NULL,source_owner TEXT NOT NULL,updated_at TEXT NOT NULL,PRIMARY KEY(viewer_owner,student_code));
CREATE TABLE IF NOT EXISTS learner_recovery(code_hash TEXT PRIMARY KEY,source_owner TEXT NOT NULL,student_code TEXT NOT NULL,expires_at TEXT NOT NULL,used_by TEXT,created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS chat_usage(owner_id TEXT NOT NULL,window_type TEXT NOT NULL,window_start TEXT NOT NULL,count INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(owner_id,window_type));`;

class Statement {
  constructor(engine, sql, parameters = []) {
    this.engine = engine;
    this.sql = sql;
    this.parameters = parameters;
  }
  bind(...parameters) {
    return new Statement(this.engine, this.sql, parameters);
  }
  async run() {
    return this.engine.run(this.sql, this.parameters);
  }
  execute() {
    return this.engine.execute(this.sql, this.parameters);
  }
  async all() {
    return this.execute();
  }
  async first(column) {
    const row = this.engine.execute(this.sql, this.parameters).results[0] ?? null;
    return column ? (row?.[column] ?? null) : row;
  }
}

function store(engine) {
  return {
    prepare(sql) {
      return new Statement(engine, sql);
    },
    async batch(statements) {
      engine.exec("BEGIN IMMEDIATE");
      try {
        const results = statements.map((statement) => statement.execute());
        engine.exec("COMMIT");
        engine.afterWrite();
        return results;
      } catch (error) {
        try {
          engine.exec("ROLLBACK");
        } catch {}
        throw error;
      }
    },
    close() {
      engine.close();
    },
  };
}

function nativeEngine(database) {
  return {
    run(sql, parameters) {
      const value = database.prepare(sql).run(...parameters);
      return {
        success: true,
        meta: { changes: Number(value.changes), last_row_id: Number(value.lastInsertRowid) },
      };
    },
    execute(sql, parameters) {
      return { success: true, results: database.prepare(sql).all(...parameters), meta: {} };
    },
    exec(sql) {
      database.exec(sql);
    },
    afterWrite() {},
    close() {
      database.close();
    },
  };
}

function wasmEngine(database) {
  const query = (sql, parameters) => {
    const statement = database.prepare(sql);
    try {
      if (parameters.length) statement.bind(parameters);
      const rows = [];
      while (statement.step()) rows.push(statement.getAsObject());
      return rows;
    } finally {
      statement.free();
    }
  };
  const persist = () => {
    const temporaryPath = databasePath + ".tmp";
    writeFileSync(temporaryPath, database.export(), { mode: 0o600 });
    renameSync(temporaryPath, databasePath);
    chmodSync(databasePath, 0o600);
  };
  return {
    run(sql, parameters) {
      if (parameters.length) database.run(sql, parameters);
      else database.run(sql);
      let lastRowId = 0;
      try {
        lastRowId = Number(database.exec("SELECT last_insert_rowid() AS id")[0]?.values?.[0]?.[0] ?? 0);
      } catch {}
      persist();
      return {
        success: true,
        meta: { changes: database.getRowsModified(), last_row_id: lastRowId },
      };
    },
    execute(sql, parameters) {
      return { success: true, results: query(sql, parameters), meta: {} };
    },
    exec(sql) {
      database.exec(sql);
    },
    afterWrite: persist,
    close() {
      persist();
      database.close();
    },
  };
}

async function createEngine() {
  try {
    const { DatabaseSync } = await import("node:sqlite");
    const database = new DatabaseSync(databasePath);
    chmodSync(databasePath, 0o600);
    database.exec(
      `PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;\n${SCHEMA}`,
    );
    return nativeEngine(database);
  } catch (error) {
    if (error?.code !== "ERR_UNKNOWN_BUILTIN_MODULE") throw error;
    const initSqlJs = (await import("sql.js")).default;
    const SQL = await initSqlJs();
    const database = new SQL.Database(
      existsSync(databasePath) ? readFileSync(databasePath) : undefined,
    );
    database.run("PRAGMA foreign_keys=ON;");
    database.exec(SCHEMA);
    const engine = wasmEngine(database);
    engine.afterWrite();
    return engine;
  }
}

const db = store(await createEngine());

export const DB = db;
export function closeDatabase() {
  db.close();
}
