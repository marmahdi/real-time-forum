package backend

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"strconv"
)

func GetUsersHandler(db *sql.DB, w http.ResponseWriter, r *http.Request) {
	userID, ok := GetUserIDFromSession(r, db)
	if !ok {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	rows, err := db.Query(`
		SELECT
			u.id,
			u.nickname,
			CASE WHEN s.id IS NOT NULL THEN 1 ELSE 0 END AS is_online,
			MAX(m.created_at) AS last_message
		FROM users u
		LEFT JOIN sessions s
			ON s.user_id = u.id
		   AND (s.expires_at IS NULL OR s.expires_at > CURRENT_TIMESTAMP)
		LEFT JOIN messages m
			ON (
				(m.sender_id = ? AND m.receiver_id = u.id)
			 OR
				(m.sender_id = u.id AND m.receiver_id = ?)
			)
		GROUP BY u.id
		ORDER BY
			last_message IS NULL,
			last_message DESC,
			u.nickname ASC
	`, userID, userID, userID)
	if err != nil {
		http.Error(w, "Database error", http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	type UserPresence struct {
		ID       int    `json:"id"`
		Nickname string `json:"nickname"`
		IsOnline bool   `json:"is_online"`
	}

	var users []UserPresence

	for rows.Next() {
		var u UserPresence
		var online int
		var lastMessage sql.NullString

		if err := rows.Scan(&u.ID, &u.Nickname, &online, &lastMessage); err != nil {
			http.Error(w, "Scan error", http.StatusInternalServerError)
			return
		}

		u.IsOnline = online == 1
		users = append(users, u)
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(users)
}

type MessageRequest struct {
	ReceiverID int    `json:"receiver_id"`
	Content    string `json:"content"`
}

// GET /api/messages?userId=xx&limit=xx&offset=xx
// Returns messages in OLDEST to NEWEST order (chronological)
func GetMessagesHandler(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		userID, ok := GetUserIDFromSession(r, db)
		if !ok {
			http.Error(w, "Unauthorized", http.StatusUnauthorized)
			return
		}

		otherIDStr := r.URL.Query().Get("userId")
		if otherIDStr == "" {
			http.Error(w, "Missing userId", http.StatusBadRequest)
			return
		}
		otherID, _ := strconv.Atoi(otherIDStr)

		limit := 10
		offset := 0
		if l, err := strconv.Atoi(r.URL.Query().Get("limit")); err == nil {
			limit = l
		}
		if o, err := strconv.Atoi(r.URL.Query().Get("offset")); err == nil {
			offset = o
		}

		// Get total count first (optional, for debugging)
		var totalCount int
		db.QueryRow(`
			SELECT COUNT(*)
			FROM messages
			WHERE (sender_id = ? AND receiver_id = ?) 
			   OR (sender_id = ? AND receiver_id = ?)
		`, userID, otherID, otherID, userID).Scan(&totalCount)

		// Strategy: Get the LATEST messages first, ordered DESC, with offset
		// Then reverse them in Go to get oldest->newest
		rows, err := db.Query(`
			SELECT m.sender_id, u.nickname, m.content, m.created_at
			FROM messages m
			JOIN users u ON u.id = m.sender_id
			WHERE (m.sender_id = ? AND m.receiver_id = ?) 
			   OR (m.sender_id = ? AND m.receiver_id = ?)
			ORDER BY m.created_at DESC
			LIMIT ? OFFSET ?
		`, userID, otherID, otherID, userID, limit, offset)

		if err != nil {
			http.Error(w, "DB error", http.StatusInternalServerError)
			return
		}
		defer rows.Close()

		type Message struct {
			SenderID int    `json:"sender_id"`
			Username string `json:"username"`
			Content  string `json:"content"`
			Created  string `json:"created"`
		}

		var messages []Message
		for rows.Next() {
			var m Message
			if err := rows.Scan(&m.SenderID, &m.Username, &m.Content, &m.Created); err != nil {
				http.Error(w, "Scan error", http.StatusInternalServerError)
				return
			}
			messages = append(messages, m)
		}

		// Reverse to get oldest -> newest (chronological order)
		for i, j := 0, len(messages)-1; i < j; i, j = i+1, j-1 {
			messages[i], messages[j] = messages[j], messages[i]
		}

		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(messages)
	}
}