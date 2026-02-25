package db

import (
	"database/sql"

	_ "github.com/mattn/go-sqlite3"
)

// DB initializes the SQLite database and applies schema.
func DB() (*sql.DB, error) {
	db, err := sql.Open("sqlite3", "./backend/db/forum.db")
	if err != nil {
		return nil, err
	}

	// Enable foreign keys
	if _, err := db.Exec("PRAGMA foreign_keys = ON;"); err != nil {
		_ = db.Close()
		return nil, err
	}

	// Create schema
	if _, err := db.Exec(schemaSQL); err != nil {
		_ = db.Close()
		return nil, err
	}

	return db, nil
}
