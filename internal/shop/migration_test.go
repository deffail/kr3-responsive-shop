package shop

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"ottisk/internal/model"
)

func TestLegacyMigrationPreservesSessionAndHistory(t *testing.T) {
	dir := t.TempDir()
	web := filepath.Join(dir, "docs")
	if err := os.Mkdir(web, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(web, "index.html"), []byte("shop"), 0600); err != nil {
		t.Fatal(err)
	}
	const email = "legacy@example.test"
	const owner = "user:" + email
	token := randomToken()
	legacy, err := json.Marshal(map[string]any{
		"Accounts": map[string]model.Account{
			email: {Email: email, Salt: "old-salt", Hash: passwordHash("testing-password", "old-salt")},
		},
		"Sessions": map[string]model.Session{
			tokenHash(token): {Owner: owner, Expires: time.Now().Add(time.Hour)},
		},
		"Collections": map[string]model.Collection{
			owner: {Cart: map[string]int{"0": 2}, Favorites: []string{"2", "1"}, History: []string{"Заявка"}, Nickname: "Старый профиль"},
		},
		"Chats": map[string][]model.Message{owner: {{From: "visitor", Text: "Старый чат", Time: time.Now()}}},
	})
	if err != nil {
		t.Fatal(err)
	}
	old := filepath.Join(dir, "ottisk.json")
	db := filepath.Join(dir, "ottisk.sqlite")
	if err := os.WriteFile(old, legacy, 0600); err != nil {
		t.Fatal(err)
	}
	open := func() (http.Handler, func()) {
		t.Helper()
		handler, closer, err := Open(db, web, "", false)
		if err != nil {
			t.Fatal(err)
		}
		return handler, func() {
			if err := closer.Close(); err != nil {
				t.Fatal(err)
			}
		}
	}
	request := func(h http.Handler, method, path, input string, want ...string) {
		t.Helper()
		r := httptest.NewRequest(method, path, strings.NewReader(input))
		r.AddCookie(&http.Cookie{Name: "ottisk_session", Value: token})
		if input != "" {
			r.Header.Set("Content-Type", "application/json")
		}
		res := httptest.NewRecorder()
		h.ServeHTTP(res, r)
		if res.Code != http.StatusOK {
			t.Fatalf("%s %s: %d %s", method, path, res.Code, res.Body)
		}
		for _, fragment := range want {
			if !strings.Contains(res.Body.String(), fragment) {
				t.Errorf("missing %q in %s", fragment, res.Body)
			}
		}
	}
	h, closeStore := open()
	request(h, "GET", "/api/session", "", email, `"total":3600`, `"favorites":["2","1"]`, "Заявка", "Старый профиль")
	request(h, "GET", "/api/chat", "", "Старый чат")
	request(h, "POST", "/api/collection", `{"action":"cart","product":"0","delta":-1}`, `"total":1800`)
	request(h, "POST", "/api/login", `{"email":"legacy@example.test","password":"testing-password"}`, email)
	closeStore()
	raw, err := os.ReadFile(old)
	if err != nil || string(raw) != string(legacy) {
		t.Fatal("legacy JSON must remain unchanged")
	}
	h, closeStore = open()
	defer closeStore()
	request(h, "POST", "/api/login", `{"email":"legacy@example.test","password":"testing-password"}`, email, `"total":1800`)
}
