package sqlite

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"ottisk/internal/model"
)

type legacyData struct {
	Accounts    map[string]model.Account
	Sessions    map[string]model.Session
	Collections map[string]model.Collection
	Chats       map[string][]model.Message
}

func LegacyPath(path string) string {
	return strings.TrimSuffix(path, filepath.Ext(path)) + ".json"
}

func (t *Tx) initialize(path string) error {
	var version int
	if err := t.row("PRAGMA user_version").Scan(&version); err != nil {
		return err
	}
	switch version {
	case 1:
		return nil
	case 0:
		if err := t.exec(schema); err != nil {
			return err
		}
		if err := t.importJSON(LegacyPath(path)); err != nil {
			return err
		}
		return t.exec("PRAGMA user_version = 1")
	default:
		return fmt.Errorf("неподдерживаемая версия базы: %d", version)
	}
}

func (t *Tx) importJSON(path string) error {
	raw, err := os.ReadFile(path)
	if errors.Is(err, os.ErrNotExist) {
		return nil
	}
	if err != nil {
		return err
	}
	var old legacyData
	if err := json.Unmarshal(raw, &old); err != nil {
		return fmt.Errorf("чтение прежней базы %s: %w", path, err)
	}
	for email, account := range old.Accounts {
		if err := t.AddAccount(email, account); err != nil {
			return err
		}
	}
	for key, session := range old.Sessions {
		if err := t.AddSession(key, session); err != nil {
			return err
		}
	}
	for owner, collection := range old.Collections {
		if err := t.ReplaceCollection(owner, collection); err != nil {
			return err
		}
	}
	for owner, messages := range old.Chats {
		if err := t.ReplaceMessages(owner, messages); err != nil {
			return err
		}
	}
	return nil
}
