package shop

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"log"
	"mime"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"ottisk/internal/storage/sqlite"
)

type attempts struct {
	count int
	until time.Time
}

type server struct {
	store        *sqlite.Store
	public       *os.Root
	secureCookie bool
	supportToken string
	limitsMu     sync.Mutex
	limits       map[string]attempts
}

func (s *server) Close() error {
	return errors.Join(s.store.Close(), s.public.Close())
}

// Open wires the store to the HTTP handlers and limits file serving to the public site.
func Open(dataPath, webDir, supportToken string, secureCookie bool) (http.Handler, io.Closer, error) {
	public, err := os.OpenRoot(webDir)
	if err != nil {
		return nil, nil, err
	}
	if _, err := public.Stat("index.html"); err != nil {
		public.Close()
		return nil, nil, fmt.Errorf("витрина в %s: %w", webDir, err)
	}
	store, err := sqlite.Open(dataPath)
	if err != nil {
		public.Close()
		return nil, nil, err
	}
	s := &server{
		store: store, public: public, secureCookie: secureCookie,
		supportToken: supportToken, limits: make(map[string]attempts),
	}
	return s.handler(), s, nil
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

	files := http.FileServerFS(s.public.FS())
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
			files.ServeHTTP(w, r)
			return
		}
		rootFile := strings.Count(p, "/") == 1
		staticPath := strings.HasPrefix(p, "/css/") || strings.HasPrefix(p, "/js/") ||
			strings.HasPrefix(p, "/images/") || strings.HasPrefix(p, "/lighthouse/")
		allowed := rootFile && (strings.HasSuffix(p, ".html") || p == "/robots.txt" || p == "/sitemap.xml") ||
			staticPath && filepath.Ext(p) != ""
		info, err := fs.Stat(s.public.FS(), strings.TrimPrefix(p, "/"))
		if allowed && !strings.Contains(p, "/.") && err == nil && info.Mode().IsRegular() {
			files.ServeHTTP(w, r)
			return
		}
		http.NotFound(w, r)
	})
	return mux
}

type result map[string]any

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
