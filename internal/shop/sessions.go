package shop

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"net/http"
	"time"

	"ottisk/internal/model"
	"ottisk/internal/storage/sqlite"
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

func makeSession(tx *sqlite.Tx, id, token string) error {
	now := time.Now()
	if err := tx.DeleteExpiredSessions(now); err != nil {
		return err
	}
	return tx.AddSession(tokenHash(token), model.Session{Owner: id, Expires: now.Add(30 * 24 * time.Hour)})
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

var errExpiredSession = errors.New("expired session")

// withOwner validates or creates a session in the same transaction as the action.
func (s *server) withOwner(w http.ResponseWriter, r *http.Request, refresh bool, action func(*sqlite.Tx, string) error) error {
	key := sessionKey(r)
	var newToken string
	err := s.store.Run(r.Context(), func(tx *sqlite.Tx) error {
		id, err := tx.Owner(key, time.Now())
		if err != nil {
			return err
		}
		if id == "" {
			if key != "" && !refresh {
				return errExpiredSession
			}
			id = "guest:" + randomToken()
			newToken = randomToken()
			if err := makeSession(tx, id, newToken); err != nil {
				return err
			}
		}
		return action(tx, id)
	})
	if err == nil && newToken != "" {
		s.writeSession(w, r, newToken)
	}
	return err
}
