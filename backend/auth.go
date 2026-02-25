package backend

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"net/mail"
	"unicode"

	"golang.org/x/crypto/bcrypt"
)

// sessionID -> username
// var sessions = make(map[string]string)

type RegisterRequest struct {
	Nickname string `json:"nickname"`
	Age      int    `json:"age"`
	Gender   string `json:"gender"`
	Fname    string `json:"fname"`
	Lname    string `json:"lname"`
	Email    string `json:"email"`
	Password string `json:"pass"`
}

type LoginRequest struct {
	Ename    string `json:"ename"`
	Password string `json:"pass"`
}

type APIResponse struct {
	Success bool   `json:"success"`
	Message string `json:"message,omitempty"`
}

// ---------------- REGISTER ----------------
func RegisterHandler(database *sql.DB, w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var req RegisterRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(APIResponse{Success: false, Message: "Invalid request"})
		return
	}

	if req.Nickname == "" || req.Age <= 0 || req.Gender == "" || req.Fname == "" || req.Lname == "" || req.Email == "" || req.Password == "" {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(APIResponse{Success: false, Message: "All fields are required"})
		return
	}

	if len(req.Nickname) > 20 {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(APIResponse{Success: false, Message: "Long nickname!"})
		return
	}

	if _, err := mail.ParseAddress(req.Email); err != nil {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(APIResponse{Success: false, Message: "Invalid email format"})
		return
	}

	if ok, msg := isValidPassword(req.Password); !ok {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(APIResponse{Success: false, Message: msg})
		return
	}

	hashedPass, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(APIResponse{Success: false, Message: "Failed to hash password"})
		return
	}

	_, err = database.Exec(
		`INSERT INTO users (nickname, age, gender, first_name, last_name, email, password_hash)
		 VALUES (?, ?, ?, ?, ?, ?, ?)`,
		req.Nickname, req.Age, req.Gender, req.Fname, req.Lname, req.Email, hashedPass,
	)
	if err != nil {
		w.WriteHeader(http.StatusConflict)
		json.NewEncoder(w).Encode(APIResponse{Success: false, Message: "Nickname or email already exists"})
		return
	}

	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(APIResponse{Success: true})
}

// ---------------- LOGIN ----------------
func LoginHandler(database *sql.DB, w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var req LoginRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(APIResponse{Success: false, Message: "Invalid request"})
		return
	}

	if req.Ename == "" || req.Password == "" {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(APIResponse{Success: false, Message: "All fields are required"})
		return
	}

	var passwordHash string
	var nickname string
	err := database.QueryRow(
		`SELECT nickname, password_hash FROM users WHERE nickname = ? OR email = ?`,
		req.Ename, req.Ename,
	).Scan(&nickname, &passwordHash)

	if err != nil {
		if err == sql.ErrNoRows {
			w.WriteHeader(http.StatusUnauthorized)
			json.NewEncoder(w).Encode(APIResponse{Success: false, Message: "User not found"})
		} else {
			w.WriteHeader(http.StatusInternalServerError)
			json.NewEncoder(w).Encode(APIResponse{Success: false, Message: "Database error"})
		}
		return
	}

	if bcrypt.CompareHashAndPassword([]byte(passwordHash), []byte(req.Password)) != nil {
		w.WriteHeader(http.StatusUnauthorized)
		json.NewEncoder(w).Encode(APIResponse{Success: false, Message: "Incorrect password"})
		return
	}

	// generate session
	// generate sessionID
	var userID int
	err = database.QueryRow(
		`SELECT id FROM users WHERE nickname = ? OR email = ?`,
		req.Ename, req.Ename,
	).Scan(&userID)

	if err != nil {
		http.Error(w, "User lookup failed", http.StatusInternalServerError)
		return
	}

	sessionID, err := CreateSession(database, userID)
	if err != nil {
		http.Error(w, "Failed to create session", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]interface{}{
		"success":   true,
		"sessionID": sessionID,
		"userID":    userID,
	})

}

// ---------------- SESSION CHECK ----------------
func SessionHandler(database *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ok := false
		if _, ok = GetUserIDFromSession(r, database); !ok {
			http.Error(w, "Unauthorized", http.StatusUnauthorized)
			return
		}


	
	
		w.WriteHeader(http.StatusOK)
	}
}

func LogoutHandler(database *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		sessionID := r.Header.Get("Authorization")
		if sessionID != "" {
			DeleteSession(database, sessionID)
		}

		w.WriteHeader(http.StatusOK)
		json.NewEncoder(w).Encode(map[string]bool{"success": true})
	}
}


// ---------------- PASSWORD VALIDATION ----------------
func isValidPassword(p string) (bool, string) {
	if len(p) < 8 {
		return false, "Password must be at least 8 characters"
	}

	var hasNumber, hasSymbol, hasLower, hasUpper bool
	for _, c := range p {
		switch {
		case unicode.IsLower(c):
			hasLower = true
		case unicode.IsUpper(c):
			hasUpper = true
		case unicode.IsNumber(c):
			hasNumber = true
		case unicode.IsPunct(c):
			hasSymbol = true
		case unicode.IsSpace(c):
			return false, "Password must not contain spaces"
		default:
			return false, "Unsupported character"
		}
	}

	if !hasLower {
		return false, "Password must contain at least one small letter"
	}
	if !hasUpper {
		return false, "Password must contain at least one capital letter"
	}
	if !hasNumber {
		return false, "Password must contain at least one number"
	}
	if !hasSymbol {
		return false, "Password must contain at least one symbol"
	}

	return true, ""
}
