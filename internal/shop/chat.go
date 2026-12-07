package shop

import (
	"crypto/subtle"
	"errors"
	"net/http"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	"ottisk/internal/model"
	"ottisk/internal/storage/sqlite"
)

const chatLimit = 150

func (s *server) readChat(w http.ResponseWriter, r *http.Request) {
	var list []model.Message
	if err := s.store.Run(r.Context(), func(tx *sqlite.Tx) error {
		id, err := tx.Owner(sessionKey(r), time.Now())
		if err != nil {
			return err
		}
		list, err = tx.Messages(id)
		return err
	}); err != nil {
		internalError(w, err)
		return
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
	var messages []model.Message
	err := s.withOwner(w, r, false, func(tx *sqlite.Tx, id string) error {
		var err error
		messages, err = appendMessage(tx, id, "visitor", input.Text)
		return err
	})
	sendMessages(w, messages, err)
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
		ID       string          `json:"id"`
		Label    string          `json:"label"`
		Messages []model.Message `json:"messages"`
	}
	var chats map[string][]model.Message
	if err := s.store.Run(r.Context(), func(tx *sqlite.Tx) error {
		var err error
		chats, err = tx.AllMessages()
		return err
	}); err != nil {
		internalError(w, err)
		return
	}
	list := []chat{}
	for id, messages := range chats {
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
	if !ok {
		return
	}
	var messages []model.Message
	err := s.store.Run(r.Context(), func(tx *sqlite.Tx) error {
		thread, err := tx.Messages(input.ID)
		if err != nil {
			return err
		}
		if len(thread) == 0 {
			return errMissingChat
		}
		messages, err = appendMessage(tx, input.ID, "support", input.Text)
		return err
	})
	sendMessages(w, messages, err)
}

var errMissingChat = errors.New("missing chat")

func sendMessages(w http.ResponseWriter, messages []model.Message, err error) {
	switch {
	case errors.Is(err, errExpiredSession):
		fail(w, http.StatusUnauthorized, "Сессия истекла. Обновите страницу.")
	case errors.Is(err, errMissingChat):
		fail(w, 404, "Диалог больше недоступен. Обновите список.")
	case err != nil:
		internalError(w, err)
	default:
		sendJSON(w, 200, result{"messages": messages, "available": true})
	}
}

func appendMessage(tx *sqlite.Tx, id, from, text string) ([]model.Message, error) {
	m := model.Message{From: from, Text: text, Time: time.Now()}
	if err := tx.AppendMessage(id, m, chatLimit); err != nil {
		return nil, err
	}
	return tx.Messages(id)
}

func mergeGuestChat(tx *sqlite.Tx, guest, user string) error {
	old, err := tx.Messages(guest)
	if err != nil || len(old) == 0 {
		return err
	}
	current, err := tx.Messages(user)
	if err != nil {
		return err
	}
	merged := append(current, old...)
	slices.SortStableFunc(merged, func(a, b model.Message) int { return a.Time.Compare(b.Time) })
	if err := tx.ReplaceMessages(user, merged[max(0, len(merged)-chatLimit):]); err != nil {
		return err
	}
	return tx.ReplaceMessages(guest, nil)
}
