package main

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"log"
	"mime"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

type result map[string]any

type collection struct {
	Cart      map[string]int `json:"cart"`
	Favorites []string       `json:"favorites"`
	History   []string       `json:"history"`
	Nickname  string         `json:"nickname"`
}

type account struct {
	Email string
	Salt  string
	Hash  string
}

type session struct {
	Owner   string
	Expires time.Time
}

type message struct {
	From string    `json:"from"`
	Text string    `json:"text"`
	Time time.Time `json:"time"`
}

type database struct {
	Accounts    map[string]account
	Sessions    map[string]session
	Collections map[string]collection
	Chats       map[string][]message
}

type server struct {
	mu           sync.Mutex
	db           database
	path         string
	supportToken string
	limitsMu     sync.Mutex
	limits       map[string]attempts
}

type attempts struct {
	count int
	until time.Time
}

func openServer(path, supportToken string) (*server, error) {
	s := &server{
		path: path, supportToken: supportToken, limits: make(map[string]attempts),
		db: database{map[string]account{}, map[string]session{}, map[string]collection{}, map[string][]message{}},
	}
	raw, err := os.ReadFile(path)
	if err == nil {
		err = json.Unmarshal(raw, &s.db)
	}
	if err != nil && !errors.Is(err, os.ErrNotExist) {
		return nil, err
	}
	return s, nil
}

// Mutations are serialized and committed to disk before they become visible.
func (s *server) change(fn func(*database) bool) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	raw, err := json.Marshal(s.db)
	if err != nil {
		return err
	}
	var next database
	if err := json.Unmarshal(raw, &next); err != nil {
		return err
	}
	if !fn(&next) {
		return nil
	}
	raw, err = json.Marshal(next)
	if err != nil {
		return err
	}
	dir := filepath.Dir(s.path)
	if err := os.MkdirAll(dir, 0700); err != nil {
		return err
	}
	tmp, err := os.CreateTemp(dir, ".ottisk-*")
	if err != nil {
		return err
	}
	defer os.Remove(tmp.Name())
	_, writeErr := tmp.Write(raw)
	closeErr := tmp.Close()
	if err := errors.Join(writeErr, closeErr); err != nil {
		return err
	}
	if err := os.Rename(tmp.Name(), s.path); err != nil {
		return err
	}
	s.db = next
	return nil
}

func randomToken() string {
	return hex.EncodeToString(randBytes(32))
}

func randBytes(n int) []byte {
	b := make([]byte, n)
	if _, err := rand.Read(b); err != nil {
		panic(err)
	}
	return b
}

func tokenHash(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}

func sessionKey(r *http.Request) string {
	c, err := r.Cookie("ottisk_session")
	if err != nil || len(c.Value) != 64 {
		return ""
	}
	return tokenHash(c.Value)
}

func owner(db *database, r *http.Request) string {
	sess := db.Sessions[sessionKey(r)]
	if time.Now().Before(sess.Expires) {
		return sess.Owner
	}
	return ""
}

func makeSession(db *database, id, token string) {
	now := time.Now()
	for key, sess := range db.Sessions {
		if !now.Before(sess.Expires) {
			delete(db.Sessions, key)
		}
	}
	db.Sessions[tokenHash(token)] = session{id, now.Add(30 * 24 * time.Hour)}
}

func writeSession(w http.ResponseWriter, r *http.Request, token string) {
	age := 30 * 24 * 60 * 60
	if token == "" {
		age = -1
	}
	http.SetCookie(w, &http.Cookie{
		Name: "ottisk_session", Value: token, Path: "/", MaxAge: age,
		HttpOnly: true, Secure: r.TLS != nil || os.Getenv("OTTISK_SECURE_COOKIE") == "1", SameSite: http.SameSiteLaxMode,
	})
}

func (s *server) guest(w http.ResponseWriter, r *http.Request) (string, bool) {
	s.mu.Lock()
	id := owner(&s.db, r)
	s.mu.Unlock()
	if id != "" {
		return id, true
	}

	token := randomToken()
	id = "guest:" + randomToken()
	err := s.change(func(db *database) bool {
		makeSession(db, id, token)
		return true
	})
	if err != nil {
		internalError(w, err)
		return "", false
	}
	writeSession(w, r, token)
	return id, true
}

func sendJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(value); err != nil {
		log.Print(err)
	}
}

func fail(w http.ResponseWriter, status int, message string) {
	sendJSON(w, status, result{"error": message})
}

func internalError(w http.ResponseWriter, err error) {
	log.Print(err)
	fail(w, 500, "Ошибка сервера. Попробуйте ещё раз.")
}

func decode(w http.ResponseWriter, r *http.Request, value any) bool {
	kind, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type"))
	if kind != "application/json" {
		fail(w, 415, "Ожидается JSON.")
		return false
	}
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192))
	dec.DisallowUnknownFields()
	if err := dec.Decode(value); err != nil || dec.Decode(new(any)) != io.EOF {
		fail(w, 400, "Проверьте данные запроса.")
		return false
	}
	return true
}

func (s *server) handler() http.Handler {
	api := http.NewServeMux()
	api.HandleFunc("GET /api/session", s.getCollection)
	api.HandleFunc("POST /api/register", s.register)
	api.HandleFunc("POST /api/login", s.login)
	api.HandleFunc("POST /api/logout", s.logout)
	api.HandleFunc("POST /api/collection", s.updateCollection)
	api.HandleFunc("GET /api/chat", s.readChat)
	api.HandleFunc("POST /api/chat", s.writeChat)
	api.HandleFunc("GET /api/support", s.supportChats)
	api.HandleFunc("POST /api/support", s.supportReply)

	files := http.FileServer(http.Dir("."))
	mux := http.NewServeMux()
	mux.Handle("/api/", http.NewCrossOriginProtection().Handler(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		api.ServeHTTP(w, r)
	})))
	mux.HandleFunc("GET /js/backend-mode.js", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/javascript; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		io.WriteString(w, "window.ottiskBackend = true;")
	})
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			w.Header().Set("Allow", "GET, HEAD")
			http.Error(w, "Method Not Allowed", http.StatusMethodNotAllowed)
			return
		}
		p := r.URL.Path
		if p == "/" {
			http.ServeFile(w, r, "index.html")
			return
		}
		rootFile := strings.Count(p, "/") == 1
		staticPath := strings.HasPrefix(p, "/css/") || strings.HasPrefix(p, "/js/") ||
			strings.HasPrefix(p, "/images/") || strings.HasPrefix(p, "/lighthouse/")
		if rootFile && (strings.HasSuffix(p, ".html") || p == "/robots.txt" || p == "/sitemap.xml") ||
			staticPath && filepath.Ext(p) != "" && !strings.Contains(p, "/.") {
			files.ServeHTTP(w, r)
			return
		}
		http.NotFound(w, r)
	})
	return mux
}

func main() {
	data := os.Getenv("OTTISK_DATA")
	if data == "" {
		data = "data/ottisk.json"
	}
	addr := os.Getenv("OTTISK_ADDR")
	if addr == "" {
		addr = "127.0.0.1:8080"
	}
	token := os.Getenv("OTTISK_SUPPORT_TOKEN")
	if token != "" && len(token) < 24 {
		log.Fatal("OTTISK_SUPPORT_TOKEN должен содержать не менее 24 символов")
	}
	s, err := openServer(data, token)
	if err != nil {
		log.Fatal(err)
	}
	httpServer := &http.Server{Addr: addr, Handler: s.handler(), ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout: 10 * time.Second, WriteTimeout: 15 * time.Second, IdleTimeout: 60 * time.Second}
	log.Printf("Оттиск: http://%s", addr)
	log.Fatal(httpServer.ListenAndServe())
}
