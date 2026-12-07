package shop

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"net/http"
	"time"
)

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

func (s *server) writeSession(w http.ResponseWriter, r *http.Request, token string) {
	age := 30 * 24 * 60 * 60
	if token == "" {
		age = -1
	}
	http.SetCookie(w, &http.Cookie{
		Name: "ottisk_session", Value: token, Path: "/", MaxAge: age,
		HttpOnly: true, Secure: r.TLS != nil || s.secureCookie, SameSite: http.SameSiteLaxMode,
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
	s.writeSession(w, r, token)
	return id, true
}

func (s *server) mutationOwner(w http.ResponseWriter, r *http.Request) (string, bool) {
	s.mu.Lock()
	id := owner(&s.db, r)
	s.mu.Unlock()
	if id != "" {
		return id, true
	}
	if sessionKey(r) != "" {
		fail(w, http.StatusUnauthorized, "Сессия истекла. Обновите страницу.")
		return "", false
	}
	return s.guest(w, r)
}
