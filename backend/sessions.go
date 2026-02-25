package backend

import (
	"database/sql"
	"net/http"
	"time"

	"github.com/google/uuid"
)

// Create session
func CreateSession(db *sql.DB, userID int) (string, error) {
	sessionID := uuid.New().String()

	_, err := db.Exec(`
		INSERT INTO sessions (id, user_id, expires_at)
		VALUES (?, ?, ?)
	`, sessionID, userID, time.Now().Add(24*time.Hour))

	return sessionID, err
}

// Validate session & return userID
func GetUserIDFromSession(r *http.Request, db *sql.DB) (int, bool) {
	sessionID := r.Header.Get("Authorization")
	if sessionID == "" {
		return 0, false
	}

	var userID int
	err := db.QueryRow(`
		SELECT user_id
		FROM sessions
		WHERE id = ?
		  AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP)
	`, sessionID).Scan(&userID)

	return userID, err == nil
}

// Delete session (logout)
func DeleteSession(db *sql.DB, sessionID string) {
	db.Exec(`DELETE FROM sessions WHERE id = ?`, sessionID)
}
