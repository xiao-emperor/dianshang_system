import initSqlJs from 'sql.js';
import fs from 'fs';
import config from './config.js';

// ── Database 封装类 ─────────────────────────────────────────────────────

class Database {
  #raw = null;

  /** SELECT → array of plain objects */
  query(sql, params = []) {
    const stmt = this.#raw.prepare(sql);
    if (params.length) stmt.bind(params);
    const rows = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    stmt.free();
    return rows;
  }

  /** SELECT → first row or null */
  queryOne(sql, params = []) {
    const rows = this.query(sql, params);
    return rows.length ? rows[0] : null;
  }

  /** SELECT COUNT(*) → number */
  count(sql, params = []) {
    const row = this.queryOne(sql, params);
    if (!row) return 0;
    return Object.values(row)[0];
  }

  /** INSERT / UPDATE / DELETE */
  run(sql, params = []) {
    this.#raw.run(sql, params);
  }

  /** Returns last inserted rowid */
  lastInsertId() {
    return this.queryOne('SELECT last_insert_rowid() as id').id;
  }

  /** Persist to disk */
  save() {
    if (!this.#raw) return;
    const data = this.#raw.export();
    fs.writeFileSync(config.db.path, Buffer.from(data));
  }

  /** Execute write + auto‑save */
  runAndSave(sql, params = []) {
    this.run(sql, params);
    this.save();
  }

  /** Transaction helper */
  transaction(fn) {
    this.run('BEGIN');
    try {
      const result = fn();
      this.run('COMMIT');
      this.save();
      return result;
    } catch (err) {
      this.run('ROLLBACK');
      throw err;
    }
  }

  /** Initialise connection + schema */
  async init() {
    if (this.#raw) return;

    const SQL = await initSqlJs();

    if (fs.existsSync(config.db.path)) {
      const buffer = fs.readFileSync(config.db.path);
      this.#raw = new SQL.Database(buffer);
    } else {
      this.#raw = new SQL.Database();
    }

    this.#raw.run('PRAGMA journal_mode = WAL');
    this.#raw.run('PRAGMA foreign_keys = ON');

    this.#createTables();
    this.save();
  }

  #createTables() {
    this.run(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        nickname TEXT DEFAULT '',
        avatar TEXT DEFAULT '',
        email TEXT DEFAULT '',
        role TEXT DEFAULT 'user',
        status INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    this.run(`
      CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT DEFAULT '',
        price REAL NOT NULL DEFAULT 0,
        stock INTEGER DEFAULT 0,
        category TEXT DEFAULT '',
        image TEXT DEFAULT '',
        status INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    this.run(`
      CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_no TEXT UNIQUE NOT NULL,
        user_id INTEGER NOT NULL,
        total_amount REAL NOT NULL DEFAULT 0,
        status TEXT DEFAULT 'pending',
        address TEXT DEFAULT '',
        phone TEXT DEFAULT '',
        receiver TEXT DEFAULT '',
        remark TEXT DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id)
      )
    `);

    this.run(`
      CREATE TABLE IF NOT EXISTS order_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id INTEGER NOT NULL,
        product_id INTEGER NOT NULL,
        product_name TEXT NOT NULL,
        product_image TEXT DEFAULT '',
        price REAL NOT NULL,
        quantity INTEGER NOT NULL DEFAULT 1,
        FOREIGN KEY (order_id) REFERENCES orders(id),
        FOREIGN KEY (product_id) REFERENCES products(id)
      )
    `);

    this.run(`
      CREATE TABLE IF NOT EXISTS posts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        content TEXT DEFAULT '',
        images TEXT DEFAULT '[]',
        like_count INTEGER DEFAULT 0,
        comment_count INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id)
      )
    `);

    this.run(`
      CREATE TABLE IF NOT EXISTS post_likes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        post_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(post_id, user_id),
        FOREIGN KEY (post_id) REFERENCES posts(id),
        FOREIGN KEY (user_id) REFERENCES users(id)
      )
    `);

    this.run(`
      CREATE TABLE IF NOT EXISTS comments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        post_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        content TEXT NOT NULL,
        parent_id INTEGER DEFAULT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (post_id) REFERENCES posts(id),
        FOREIGN KEY (user_id) REFERENCES users(id)
      )
    `);
  }
}

// ── 单例导出 ────────────────────────────────────────────────────────────
const db = new Database();
export default db;
