package shop

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestShopFlow(t *testing.T) {
	root := t.TempDir()
	web := filepath.Join(root, "docs")
	if err := os.Mkdir(web, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(web, "index.html"), []byte("<h1>Оттиск</h1>"), 0600); err != nil {
		t.Fatal(err)
	}
	db := filepath.Join(root, "data", "ottisk.sqlite")
	const token = "test-operator-key-not-a-production-key"
	handler, public, err := Open(db, web, token, false)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { public.Close() })

	var cookie *http.Cookie
	request := func(method, path, body string, status int, operator bool) *httptest.ResponseRecorder {
		t.Helper()
		req := httptest.NewRequest(method, path, strings.NewReader(body))
		if body != "" {
			req.Header.Set("Content-Type", "application/json")
		}
		if operator {
			req.Header.Set("Authorization", "Bearer "+token)
		} else if cookie != nil {
			req.AddCookie(cookie)
		}
		response := httptest.NewRecorder()
		handler.ServeHTTP(response, req)
		if response.Code != status {
			t.Fatalf("%s %s: got %d, want %d: %s", method, path, response.Code, status, response.Body)
		}
		if cookies := response.Result().Cookies(); len(cookies) > 0 {
			cookie = cookies[0]
		}
		return response
	}
	check := func(body *httptest.ResponseRecorder, want string) {
		t.Helper()
		if !bytes.Contains(body.Body.Bytes(), []byte(want)) {
			t.Fatalf("want %q in %s", want, body.Body)
		}
	}

	check(request("GET", "/", "", 200, false), "Оттиск")
	request("GET", "/data/ottisk.json", "", 404, false)
	request("GET", "/data/ottisk.sqlite", "", 404, false)
	check(request("GET", "/js/backend-mode.js", "", 200, false), "ottiskBackend = true")
	request("GET", "/api/session", "", 200, false)
	guestCookie := cookie
	check(request("POST", "/api/collection", `{"action":"cart","product":"0","delta":1}`, 200, false), `"total":1800`)
	request("POST", "/api/collection", `{"action":"favorite","product":"1"}`, 200, false)
	check(request("POST", "/api/register", `{"email":"shop@example.test","password":"testing-password","name":"Тест"}`, 200, false), `"favorites":["1"]`)
	userCookie := cookie
	cookie = guestCookie
	request("POST", "/api/collection", `{"action":"cart","product":"0","delta":1}`, 401, false)
	request("POST", "/api/chat", `{"text":"Чат со старой сессией"}`, 401, false)
	cookie = userCookie
	check(request("GET", "/api/session", "", 200, false), `"count":1`)
	request("POST", "/api/chat", `{"text":"Есть А3?"}`, 200, false)
	request("GET", "/api/support", "", 401, false)
	var chats []struct {
		ID string `json:"id"`
	}
	if err := json.Unmarshal(request("GET", "/api/support", "", 200, true).Body.Bytes(), &chats); err != nil || len(chats) != 1 {
		t.Fatalf("expected one support thread: %v, %v", chats, err)
	}
	payload, _ := json.Marshal(chatInput{ID: chats[0].ID, Text: "Да, есть."})
	request("POST", "/api/support", string(payload), 200, true)
	check(request("GET", "/api/chat", "", 200, false), "Да, есть.")

	if err := public.Close(); err != nil {
		t.Fatal(err)
	}
	reopened, files, err := Open(db, web, token, false)
	if err != nil {
		t.Fatal(err)
	}
	defer files.Close()
	handler = reopened
	check(request("GET", "/api/session", "", 200, false), `"total":1800`)
	check(request("GET", "/api/chat", "", 200, false), "Да, есть.")
	check(request("POST", "/api/collection", `{"action":"checkout","text":"Самовывоз"}`, 200, false), "Прилив × 1")
	request("POST", "/api/logout", `{}`, 200, false)
	cookie = userCookie
	request("POST", "/api/collection", `{"action":"favorite","product":"2"}`, 401, false)
	check(request("GET", "/api/session", "", 200, false), `"email":""`)
	check(request("GET", "/api/chat", "", 200, false), `"messages":[]`)
	check(request("POST", "/api/login", `{"email":"shop@example.test","password":"testing-password"}`, 200, false), `"favorites":["1"]`)
}
