package backend

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"strings"
)

type Comment struct {
	ID        int    `json:"id"`
	UserID    int    `json:"user_id"`
	Nickname  string `json:"nickname"`
	PostID    int    `json:"post_id"`
	Comment   string `json:"comment"`
	CreatedAt string `json:"created_at"`
}

func GetCommentsByPost(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		postID := strings.TrimPrefix(r.URL.Path, "/api/comments/")
		if postID == "" {
			http.Error(w, "missing post id", http.StatusBadRequest)
			return
		}

		rows, err := db.Query(`
			SELECT 
				c.id,
				c.user_id,
				u.nickname,
				c.post_id,
				c.comment,
				c.created_at
			FROM comments c
			JOIN users u ON c.user_id = u.id
			WHERE c.post_id = ?
			ORDER BY c.created_at ASC
		`, postID)

		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		defer rows.Close()

		comments := []Comment{}
		for rows.Next() {
			var c Comment
			if err := rows.Scan(
				&c.ID,
				&c.UserID,
				&c.Nickname,
				&c.PostID,
				&c.Comment,
				&c.CreatedAt,
			); err != nil {
				http.Error(w, err.Error(), http.StatusInternalServerError)
				return
			}

			comments = append(comments, c)
		}

		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(comments)
	}
}

func CreateComment(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		userID, ok := GetUserIDFromSession(r, db)
		if !ok {
			http.Error(w, "Unauthorized", http.StatusUnauthorized)
			return
		}

		var body struct {
			PostID  int    `json:"post_id"`
			Comment string `json:"comment"`
		}

		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			http.Error(w, "invalid request body", http.StatusBadRequest)
			return
		}

		if body.Comment == "" {
			http.Error(w, "comment cannot be empty", http.StatusBadRequest)
			return
		}

		_, err := db.Exec(`
			INSERT INTO comments (user_id, post_id, comment)
			VALUES (?, ?, ?)
		`, userID, body.PostID, body.Comment)

		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}

		w.WriteHeader(http.StatusCreated)
	}
}
