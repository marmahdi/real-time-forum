package main

import (
	"database/sql"
	"log"
	"net/http"
	"os"
	"strings"

	"realForum/backend"
	"realForum/backend/db"
)

func routesSet(database *sql.DB) {
	// ================= API ROUTES =================

	http.HandleFunc("/api/register", func(w http.ResponseWriter, r *http.Request) {
		backend.RegisterHandler(database, w, r)
	})

	http.HandleFunc("/api/login", func(w http.ResponseWriter, r *http.Request) {
		backend.LoginHandler(database, w, r)
	})

	http.HandleFunc("/api/create", func(w http.ResponseWriter, r *http.Request) {
		backend.CreateHandler(database, w, r)
	})
	http.HandleFunc("/api/posts", func(w http.ResponseWriter, r *http.Request) {
		backend.GetPostsHandler(database, w, r)
	})
	http.HandleFunc("/api/comments/", backend.GetCommentsByPost(database))
	http.HandleFunc("/api/comments", backend.CreateComment(database))

	http.HandleFunc("/api/session", backend.SessionHandler(database))
	http.HandleFunc("/api/logout", backend.LogoutHandler(database))

	http.HandleFunc("/api/users", func(w http.ResponseWriter, r *http.Request) {
		backend.GetUsersHandler(database, w, r)
	})

	http.HandleFunc("/ws", backend.HandleWebSocket)
	// http.HandleFunc("/api/messages", backend.CreateMessageHandler(database))
	http.HandleFunc("/api/messages", backend.GetMessagesHandler(database))

}
func main() {
	database, err := db.DB()
	if err != nil {
		log.Fatal(err)
	}
	defer database.Close()

	backend.SetDB(database)

	routesSet(database)
	// ================= SPA HANDLER =================
	spaHandler := func(w http.ResponseWriter, r *http.Request) {
		// Ignore API routes
		if strings.HasPrefix(r.URL.Path, "/api/") {
			http.NotFound(w, r)
			return
		}

		// Serve static files first
		filePath := "./frontend" + r.URL.Path
		if r.URL.Path != "/" {
			if _, err := os.Stat(filePath); err == nil {
				http.ServeFile(w, r, filePath)
				return
			}
		}

		// SPA fallback
		http.ServeFile(w, r, "./frontend/index.html")
	}

	http.HandleFunc("/", spaHandler)

	log.Println("Server started on http://localhost:3000")
	log.Fatal(http.ListenAndServe(":3000", nil))
}
