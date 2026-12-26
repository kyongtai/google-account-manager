import Foundation
import CSQLite
final class AccountDatabase {
    private var db: OpaquePointer?
    init() throws {
        let folder = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("GoogleAccountManager", isDirectory: true)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let url = folder.appendingPathComponent("accounts.sqlite")
        guard sqlite3_open(url.path, &db) == SQLITE_OK else { throw failure() }
        try execute("""
        CREATE TABLE IF NOT EXISTS accounts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT NOT NULL UNIQUE COLLATE NOCASE,
            alias TEXT NOT NULL DEFAULT '',
            created_at REAL,
            status TEXT NOT NULL DEFAULT '사용 중',
            memo TEXT NOT NULL DEFAULT ''
        );
        """)
    }
    deinit { sqlite3_close(db) }
    func all() throws -> [Account] {
        var stmt: OpaquePointer?
        let sql = "SELECT id,email,alias,created_at,status,memo FROM accounts ORDER BY email COLLATE NOCASE"
        guard sqlite3_prepare_v2(db, sql, -1, &stmt, nil) == SQLITE_OK else { throw failure() }
        defer { sqlite3_finalize(stmt) }
        var result: [Account] = []
        while sqlite3_step(stmt) == SQLITE_ROW {
            let date = sqlite3_column_type(stmt, 3) == SQLITE_NULL ? nil : Date(timeIntervalSince1970: sqlite3_column_double(stmt, 3))
            result.append(Account(id: sqlite3_column_int64(stmt, 0), email: value(stmt, 1),
                alias: value(stmt, 2), createdAt: date, status: value(stmt, 4), memo: value(stmt, 5)))
        }
        return result
    }
    func save(_ a: Account) throws {
        let sql = """
        INSERT INTO accounts(email,alias,created_at,status,memo) VALUES(?,?,?,?,?)
        ON CONFLICT(email) DO UPDATE SET alias=excluded.alias,created_at=excluded.created_at,
        status=excluded.status,memo=excluded.memo
        """
        var stmt: OpaquePointer?
        guard sqlite3_prepare_v2(db, sql, -1, &stmt, nil) == SQLITE_OK else { throw failure() }
        defer { sqlite3_finalize(stmt) }
        bind(a.email, 1, stmt); bind(a.alias, 2, stmt)
        if let date = a.createdAt { sqlite3_bind_double(stmt, 3, date.timeIntervalSince1970) } else { sqlite3_bind_null(stmt, 3) }
        bind(a.status, 4, stmt); bind(a.memo, 5, stmt)
        guard sqlite3_step(stmt) == SQLITE_DONE else { throw failure() }
    }
    func delete(id: Int64) throws {
        var stmt: OpaquePointer?
        guard sqlite3_prepare_v2(db, "DELETE FROM accounts WHERE id=?", -1, &stmt, nil) == SQLITE_OK else { throw failure() }
        defer { sqlite3_finalize(stmt) }
        sqlite3_bind_int64(stmt, 1, id)
        guard sqlite3_step(stmt) == SQLITE_DONE else { throw failure() }
    }
    private func execute(_ sql: String) throws {
        guard sqlite3_exec(db, sql, nil, nil, nil) == SQLITE_OK else { throw failure() }
    }
    private func bind(_ string: String, _ index: Int32, _ stmt: OpaquePointer?) {
        sqlite3_bind_text(stmt, index, string, -1, unsafeBitCast(-1, to: sqlite3_destructor_type.self))
    }
    private func value(_ stmt: OpaquePointer?, _ column: Int32) -> String {
        guard let p = sqlite3_column_text(stmt, column) else { return "" }
        return String(cString: p)
    }
    private func failure() -> DatabaseError {
        DatabaseError.message(db.map { String(cString: sqlite3_errmsg($0)) } ?? "SQLite 오류")
    }
}
enum DatabaseError: LocalizedError {
    case message(String)
    var errorDescription: String? { if case .message(let s) = self { return s }; return nil }
}
