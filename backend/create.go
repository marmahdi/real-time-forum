package backend

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"net/http"
)

type CreatePostRequest struct {
	Title      string   `json:"title"`
	Body       string   `json:"body"`
	Categories []string `json:"categories"`
}

// Handler to create a post
func CreateHandler(database *sql.DB, w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	userID, ok := GetUserIDFromSession(r, database)
	if !ok {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	// Parse JSON request body
	var req CreatePostRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(APIResponse{Success: false, Message: "Invalid request"})
		return
	}

	if req.Title == "" || req.Body == "" || len(req.Categories) == 0 {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(APIResponse{Success: false, Message: "Missing title, body, or categories"})
		return
	}

	// req.Title = breakLongWords(req.Title, 40)

	// req.Body = breakLongWords(req.Body, 40)

	// Convert categories to CSV string
	catString := ""
	for i, c := range req.Categories {
		if i > 0 {
			catString += ","
		}
		catString += c
	}

	// Insert post into database
	_, err := database.Exec(
		"INSERT INTO posts (user_id, title, body, categories) VALUES (?, ?, ?, ?)",
		userID, req.Title, req.Body, catString,
	)
	if err != nil {
		fmt.Println("DB insert error:", err)
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(APIResponse{Success: false, Message: "Failed to create post"})
		return
	}

	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(APIResponse{Success: true})
}

func GetPostsHandler(database *sql.DB, w http.ResponseWriter, r *http.Request) {
	_, ok := GetUserIDFromSession(r, database)
	if !ok {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	rows, err := database.Query(`
		SELECT p.id, p.title, p.body, p.categories, p.created_at, u.nickname
		FROM posts p
		JOIN users u ON p.user_id = u.id
		ORDER BY p.created_at DESC
	`)
	if err != nil {
		http.Error(w, "Database error", http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	type Post struct {
		ID         int    `json:"id"`
		Title      string `json:"title"`
		Body       string `json:"body"`
		Categories string `json:"categories"`
		CreatedAt  string `json:"created_at"`
		Author     string `json:"author"`
	}

	var posts []Post

	for rows.Next() {
		var p Post
		if err := rows.Scan(
			&p.ID,
			&p.Title,
			&p.Body,
			&p.Categories,
			&p.CreatedAt,
			&p.Author,
		); err != nil {
			http.Error(w, "Scan error", http.StatusInternalServerError)
			return
		}
		posts = append(posts, p)
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(posts)
}

// func breakLongWords(s string, max int) string {
// 	var result strings.Builder
// 	currentLen := 0

// 	for _, r := range s {
// 		if r == ' ' || r == '\n' || r == '\t' {
// 			currentLen = 0
// 			result.WriteRune(r)
// 			continue
// 		}

// 		if currentLen >= max {
// 			result.WriteRune('\n') // or ' ' if you prefer
// 			currentLen = 0
// 		}

// 		result.WriteRune(r)
// 		currentLen++
// 	}

// 	return result.String()
// }
