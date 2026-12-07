package shop

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"sync"
	"time"
)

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
	public       *os.Root
	secureCookie bool
	supportToken string
	limitsMu     sync.Mutex
	limits       map[string]attempts
}

func openServer(path, supportToken string) (*server, error) {
	s := &server{
		path: path, supportToken: supportToken, limits: make(map[string]attempts),
		db: database{Accounts: map[string]account{}, Sessions: map[string]session{}, Collections: map[string]collection{}, Chats: map[string][]message{}},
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
	syncErr := tmp.Sync()
	closeErr := tmp.Close()
	if err := errors.Join(writeErr, syncErr, closeErr); err != nil {
		return err
	}
	if err := os.Rename(tmp.Name(), s.path); err != nil {
		return err
	}
	s.db = next
	return nil
}
