package backend

import (
	"database/sql"
	"net/http"
	"sync"
	"time"

	"github.com/gorilla/websocket"
)

var db *sql.DB

func SetDB(database *sql.DB) {
	db = database
}

type Client struct {
	UserID int
	Conn   *websocket.Conn
}

var (
	clients   = make(map[int]*Client)
	clientsMu sync.Mutex
)

func broadcastPresence(userID int, online bool) {
	clientsMu.Lock()
	defer clientsMu.Unlock()

	msg := map[string]any{
		"type":      "presence",
		"userId":    userID,
		"is_online": online,
	}

	for _, client := range clients {
		client.Conn.WriteJSON(msg)
	}
}

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool {
		return true // tighten later
	},
}

type WSMessage struct {
	Type    string `json:"type"`
	To      int    `json:"to"`
	Content string `json:"content"`
}

func HandleWebSocket(w http.ResponseWriter, r *http.Request) {
	// 👇 get session from query (WebSocket-safe)
	sessionID := r.URL.Query().Get("session")
	if sessionID == "" {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}

	// 👇 adapt to existing auth function
	r.Header.Set("Authorization", sessionID)

	// 👇 reuse your existing validation
	userID, ok := GetUserIDFromSession(r, db)
	if !ok {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}

	var username string
	db.QueryRow(
		"SELECT nickname FROM users WHERE id = ?",
		userID,
	).Scan(&username)

	// 👇 everything below stays the same
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		return
	}

	client := &Client{UserID: userID, Conn: conn}

	clientsMu.Lock()
	clients[userID] = client
	clientsMu.Unlock()
	broadcastPresence(userID, true)

	defer func() {
		clientsMu.Lock()
		delete(clients, userID)
		clientsMu.Unlock()
		broadcastPresence(userID, false)

		conn.Close()
	}()

	for {
		var msg WSMessage
		if err := conn.ReadJSON(&msg); err != nil {
			return
		}

		if msg.Type == "typing_start" || msg.Type == "typing_stop" {

			clientsMu.Lock()
			receiver, ok := clients[msg.To]
			clientsMu.Unlock()

			if ok {
				receiver.Conn.WriteJSON(map[string]any{
					"type":     msg.Type,
					"userId":   userID,
					"username": username,
				})
			}

			continue
		}

		if msg.Type == "message" {

			saveMessage(userID, msg.To, msg.Content)

			clientsMu.Lock()
			receiver, ok := clients[msg.To]
			clientsMu.Unlock()

			if ok {
				receiver.Conn.WriteJSON(map[string]any{
					"type":     "message",
					"from":     userID,
					"userId":   userID,
					"username": username,
					"content":  msg.Content,
					"created":  time.Now().Format(time.RFC3339),
				})
			}
		}
	}
}

func saveMessage(senderID, receiverID int, content string) error {
	_, err := db.Exec(`
		INSERT INTO messages (sender_id, receiver_id, content)
		VALUES (?, ?, ?)
	`, senderID, receiverID, content)
	return err
}
