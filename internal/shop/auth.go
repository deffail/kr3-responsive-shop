package shop

import (
	"crypto/pbkdf2"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"errors"
	"net"
	"net/http"
	"net/mail"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	"ottisk/internal/model"
	"ottisk/internal/storage/sqlite"
)

type credentials struct {
	Email    string `json:"email"`
	Password string `json:"password"`
	Name     string `json:"name"`
}

func passwordHash(password, salt string) string {
	key, err := pbkdf2.Key(sha256.New, password, []byte(salt), 600_000, 32)
	if err != nil {
		panic(err)
	}
	return hex.EncodeToString(key)
}

func (s *server) allowAuth(r *http.Request) bool {
	ip, _, _ := net.SplitHostPort(r.RemoteAddr)
	now := time.Now()
	s.limitsMu.Lock()
	defer s.limitsMu.Unlock()
	for key, limit := range s.limits {
		if now.After(limit.until) {
			delete(s.limits, key)
		}
	}
	limit := s.limits[ip]
	if limit.count >= 12 {
		return false
	}
	if limit.count == 0 {
		limit.until = now.Add(time.Minute)
	}
	limit.count++
	s.limits[ip] = limit
	return true
}

func (s *server) readCredentials(w http.ResponseWriter, r *http.Request) (credentials, bool) {
	var data credentials
	if !decode(w, r, &data) {
		return data, false
	}
	if !s.allowAuth(r) {
		fail(w, 429, "Слишком много попыток. Попробуйте через минуту.")
		return data, false
	}
	data.Email = strings.ToLower(strings.TrimSpace(data.Email))
	data.Name = strings.TrimSpace(data.Name)
	address, err := mail.ParseAddress(data.Email)
	if err != nil || address.Address != data.Email || len(data.Email) > 254 || len(data.Password) > 256 {
		fail(w, 400, "Проверьте почту и пароль.")
		return data, false
	}
	return data, true
}

var errAccountExists = errors.New("account exists")

func (s *server) register(w http.ResponseWriter, r *http.Request) {
	data, ok := s.readCredentials(w, r)
	if !ok {
		return
	}
	if utf8.RuneCountInString(data.Password) < 8 || data.Name == "" || utf8.RuneCountInString(data.Name) > 60 {
		fail(w, 400, "Укажите имя до 60 символов и пароль от 8 символов.")
		return
	}

	salt := randomToken()
	user := model.Account{Email: data.Email, Salt: salt, Hash: passwordHash(data.Password, salt)}
	token := randomToken()
	id := "user:" + user.Email
	c := model.EmptyCollection()
	c.Nickname = data.Name
	err := s.store.Run(r.Context(), func(tx *sqlite.Tx) error {
		existing, err := tx.Account(user.Email)
		if err != nil {
			return err
		}
		if existing.Email != "" {
			return errAccountExists
		}
		if err := tx.AddAccount(user.Email, user); err != nil {
			return err
		}
		return signIn(tx, r, id, token, &c)
	})
	if errors.Is(err, errAccountExists) {
		fail(w, 409, "Аккаунт с такой почтой уже есть.")
		return
	}
	if err != nil {
		internalError(w, err)
		return
	}
	s.writeSession(w, r, token)
	sendCollection(w, id, c)
}

func (s *server) login(w http.ResponseWriter, r *http.Request) {
	data, ok := s.readCredentials(w, r)
	if !ok {
		return
	}

	var user model.Account
	if err := s.store.Run(r.Context(), func(tx *sqlite.Tx) error {
		var err error
		user, err = tx.Account(data.Email)
		return err
	}); err != nil {
		internalError(w, err)
		return
	}
	valid := subtle.ConstantTimeCompare([]byte(passwordHash(data.Password, user.Salt)), []byte(user.Hash))
	if user.Email == "" || valid != 1 {
		fail(w, 401, "Неверная почта или пароль.")
		return
	}

	token := randomToken()
	id := "user:" + data.Email
	var c model.Collection
	if err := s.store.Run(r.Context(), func(tx *sqlite.Tx) error {
		var err error
		c, err = tx.Collection(id)
		if err != nil {
			return err
		}
		return signIn(tx, r, id, token, &c)
	}); err != nil {
		internalError(w, err)
		return
	}
	s.writeSession(w, r, token)
	sendCollection(w, id, c)
}

func signIn(tx *sqlite.Tx, r *http.Request, id, token string, own *model.Collection) error {
	key := sessionKey(r)
	old, err := tx.Owner(key, time.Now())
	if err != nil {
		return err
	}
	if strings.HasPrefix(old, "guest:") {
		guest, err := tx.Collection(old)
		if err != nil {
			return err
		}
		for product, qty := range guest.Cart {
			own.Cart[product] = min(20, own.Cart[product]+qty)
		}
		for _, product := range guest.Favorites {
			if !slices.Contains(own.Favorites, product) {
				own.Favorites = append(own.Favorites, product)
			}
		}
		own.History = append(guest.History, own.History...)
		if err := tx.DeleteCollection(old); err != nil {
			return err
		}
		if err := mergeGuestChat(tx, old, id); err != nil {
			return err
		}
	}
	if err := tx.ReplaceCollection(id, *own); err != nil {
		return err
	}
	if err := tx.DeleteSession(key); err != nil {
		return err
	}
	return makeSession(tx, id, token)
}

func (s *server) logout(w http.ResponseWriter, r *http.Request) {
	if err := s.store.Run(r.Context(), func(tx *sqlite.Tx) error {
		return tx.DeleteSession(sessionKey(r))
	}); err != nil {
		internalError(w, err)
		return
	}
	s.writeSession(w, r, "")
	sendJSON(w, 200, result{"ok": true})
}

const (
	sessionCookie         = "ottisk_session"
	sessionDuration       = 30 * 24 * time.Hour
	expiredSessionMessage = "Сессия истекла. Обновите страницу."
)

func randomToken() string {
	var token [32]byte
	if _, err := rand.Read(token[:]); err != nil {
		panic(err)
	}
	return hex.EncodeToString(token[:])
}

func tokenHash(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}

func sessionKey(r *http.Request) string {
	c, err := r.Cookie(sessionCookie)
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
	return tx.AddSession(tokenHash(token), model.Session{Owner: id, Expires: now.Add(sessionDuration)})
}

func (s *server) writeSession(w http.ResponseWriter, r *http.Request, token string) {
	age := int(sessionDuration / time.Second)
	if token == "" {
		age = -1
	}
	http.SetCookie(w, &http.Cookie{
		Name: sessionCookie, Value: token, Path: "/", MaxAge: age,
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
