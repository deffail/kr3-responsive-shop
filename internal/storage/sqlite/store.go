package sqlite

import (
	"context"
	"database/sql"
	_ "embed"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	_ "modernc.org/sqlite"

	"ottisk/internal/model"
)

//go:embed schema.sql
var schema string

type Store struct {
	db *sql.DB
}

type Tx struct {
	tx  *sql.Tx
	ctx context.Context
}

func Open(path string) (*Store, error) {
	path, err := filepath.Abs(path)
	if err != nil {
		return nil, err
	}
	if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
		return nil, err
	}
	file, err := os.OpenFile(path, os.O_CREATE|os.O_RDWR, 0600)
	if err != nil {
		return nil, err
	}
	if err := file.Close(); err != nil {
		return nil, err
	}
	db, err := sql.Open("sqlite", path)
	if err != nil {
		return nil, err
	}
	// Serialize transactions so reading and then writing can use one consistent snapshot.
	db.SetMaxOpenConns(1)
	store := &Store{db: db}
	if err := store.Run(context.Background(), func(tx *Tx) error {
		return tx.initialize(path)
	}); err != nil {
		db.Close()
		return nil, fmt.Errorf("инициализация SQLite: %w", err)
	}
	return store, nil
}

func (s *Store) Close() error {
	return s.db.Close()
}

func (s *Store) Run(ctx context.Context, fn func(*Tx) error) error {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if err := fn(&Tx{tx: tx, ctx: ctx}); err != nil {
		return err
	}
	return tx.Commit()
}

func (t *Tx) exec(query string, args ...any) error {
	_, err := t.tx.ExecContext(t.ctx, query, args...)
	return err
}

func (t *Tx) row(query string, args ...any) *sql.Row {
	return t.tx.QueryRowContext(t.ctx, query, args...)
}

func (t *Tx) each(query string, read func(*sql.Rows) error, args ...any) error {
	rows, err := t.tx.QueryContext(t.ctx, query, args...)
	if err != nil {
		return err
	}
	defer rows.Close()
	for rows.Next() {
		if err := read(rows); err != nil {
			return err
		}
	}
	return rows.Err()
}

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
