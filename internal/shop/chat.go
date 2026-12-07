package shop

import (
	"crypto/subtle"
	"net/http"
	"slices"
	"strings"
	"time"
	"unicode/utf8"
)

func (s *server) readChat(w http.ResponseWriter, r *http.Request) {
	s.mu.Lock()
	defer s.mu.Unlock()
	list := s.db.Chats[owner(&s.db, r)]
	if list == nil {
		list = []message{}
	}
	sendJSON(w, 200, result{"messages": list, "available": s.supportToken != ""})
}

type chatInput struct {
	ID   string `json:"id"`
	Text string `json:"text"`
}

func readMessage(w http.ResponseWriter, r *http.Request) (chatInput, bool) {
	var input chatInput
	if !decode(w, r, &input) {
		return input, false
	}
	input.Text = strings.TrimSpace(input.Text)
	if input.Text == "" || utf8.RuneCountInString(input.Text) > 500 {
		fail(w, 400, "Введите сообщение до 500 символов.")
		return input, false
	}
	return input, true
}

func (s *server) writeChat(w http.ResponseWriter, r *http.Request) {
	if s.supportToken == "" {
		fail(w, 503, "Чат поддержки сейчас недоступен.")
		return
	}
	input, ok := readMessage(w, r)
	if !ok {
		return
	}
	id, ok := s.mutationOwner(w, r)
	if ok {
		s.saveMessage(w, r, id, "visitor", input.Text)
	}
}

// A random server-side token authorizes the separate operator panel.
func (s *server) authorizeSupport(w http.ResponseWriter, r *http.Request) bool {
	provided, ok := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
	if !ok || s.supportToken == "" || subtle.ConstantTimeCompare([]byte(tokenHash(provided)), []byte(tokenHash(s.supportToken))) != 1 {
		fail(w, 401, "Проверьте ключ оператора.")
		return false
	}
	return true
}

func (s *server) supportChats(w http.ResponseWriter, r *http.Request) {
	if !s.authorizeSupport(w, r) {
		return
	}
	type chat struct {
		ID       string    `json:"id"`
		Label    string    `json:"label"`
		Messages []message `json:"messages"`
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	list := []chat{}
	for id, messages := range s.db.Chats {
		label := "Гость " + tokenHash(id)[:6]
		if email, ok := strings.CutPrefix(id, "user:"); ok {
			label = email
		}
		list = append(list, chat{id, label, messages})
	}
	slices.SortFunc(list, func(a, b chat) int {
		return b.Messages[len(b.Messages)-1].Time.Compare(a.Messages[len(a.Messages)-1].Time)
	})
	sendJSON(w, 200, list)
}

func (s *server) supportReply(w http.ResponseWriter, r *http.Request) {
	if !s.authorizeSupport(w, r) {
		return
	}
	input, ok := readMessage(w, r)
	if ok {
		s.saveMessage(w, r, input.ID, "support", input.Text)
	}
}

func (s *server) saveMessage(w http.ResponseWriter, r *http.Request, id, from, text string) {
	var messages []message
	missing, expired := false, false
	err := s.change(func(db *database) bool {
		if from == "visitor" && sessionKey(r) != "" && owner(db, r) != id {
			expired = true
			return false
		}
		old := db.Chats[id]
		if from == "support" && len(old) == 0 {
			missing = true
			return false
		}
		if len(old) >= 150 {
			old = old[1:]
		}
		messages = append(old, message{from, text, time.Now()})
		db.Chats[id] = messages
		return true
	})
	if err != nil {
		internalError(w, err)
		return
	}
	if expired {
		fail(w, http.StatusUnauthorized, "Сессия истекла. Обновите страницу.")
		return
	}
	if missing {
		fail(w, 404, "Диалог больше недоступен. Обновите список.")
		return
	}
	sendJSON(w, 200, result{"messages": messages, "available": true})
}
