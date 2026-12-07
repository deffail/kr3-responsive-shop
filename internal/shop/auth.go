package shop

import (
	"crypto/pbkdf2"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"net"
	"net/http"
	"net/mail"
	"slices"
	"strings"
	"time"
	"unicode/utf8"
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
	user := account{data.Email, salt, passwordHash(data.Password, salt)}
	token := randomToken()
	exists := false
	err := s.change(func(db *database) bool {
		if _, exists = db.Accounts[data.Email]; exists {
			return false
		}
		db.Accounts[data.Email] = user
		id := "user:" + data.Email
		c := collectionFor(db, id)
		c.Nickname = data.Name
		db.Collections[id] = c
		signIn(db, r, id, token)
		return true
	})
	if err != nil {
		internalError(w, err)
		return
	}
	if exists {
		fail(w, 409, "Аккаунт с такой почтой уже есть.")
		return
	}
	s.writeSession(w, r, token)
	s.sendCollection(w, "user:"+data.Email)
}

func (s *server) login(w http.ResponseWriter, r *http.Request) {
	data, ok := s.readCredentials(w, r)
	if !ok {
		return
	}

	s.mu.Lock()
	user, exists := s.db.Accounts[data.Email]
	s.mu.Unlock()
	valid := subtle.ConstantTimeCompare([]byte(passwordHash(data.Password, user.Salt)), []byte(user.Hash))
	if !exists || valid != 1 {
		fail(w, 401, "Неверная почта или пароль.")
		return
	}

	token := randomToken()
	id := "user:" + data.Email
	if err := s.change(func(db *database) bool {
		signIn(db, r, id, token)
		return true
	}); err != nil {
		internalError(w, err)
		return
	}
	s.writeSession(w, r, token)
	s.sendCollection(w, id)
}

func signIn(db *database, r *http.Request, id, token string) {
	old := owner(db, r)
	if strings.HasPrefix(old, "guest:") {
		guest := collectionFor(db, old)
		own := collectionFor(db, id)
		for product, qty := range guest.Cart {
			own.Cart[product] = min(20, own.Cart[product]+qty)
		}
		for _, product := range guest.Favorites {
			if !containsFavorite(own.Favorites, product) {
				own.Favorites = append(own.Favorites, product)
			}
		}
		own.History = append(guest.History, own.History...)
		db.Collections[id] = own
		delete(db.Collections, old)
		chat := append(db.Chats[id], db.Chats[old]...)
		if len(chat) > 0 {
			slices.SortStableFunc(chat, func(a, b message) int { return a.Time.Compare(b.Time) })
			db.Chats[id] = chat[max(0, len(chat)-150):]
			delete(db.Chats, old)
		}
	}
	delete(db.Sessions, sessionKey(r))
	makeSession(db, id, token)
}

func (s *server) logout(w http.ResponseWriter, r *http.Request) {
	if err := s.change(func(db *database) bool {
		delete(db.Sessions, sessionKey(r))
		return true
	}); err != nil {
		internalError(w, err)
		return
	}
	s.writeSession(w, r, "")
	sendJSON(w, 200, result{"ok": true})
}
