package sqlite

import (
	"database/sql"
	"errors"
	"time"

	"ottisk/internal/model"
)

func (t *Tx) Account(email string) (model.Account, error) {
	var account model.Account
	err := t.row("SELECT email, salt, password_hash FROM accounts WHERE email = ?", email).
		Scan(&account.Email, &account.Salt, &account.Hash)
	if errors.Is(err, sql.ErrNoRows) {
		return account, nil
	}
	return account, err
}

func (t *Tx) AddAccount(email string, account model.Account) error {
	return t.exec("INSERT INTO accounts VALUES (?, ?, ?)", email, account.Salt, account.Hash)
}

func (t *Tx) Owner(key string, now time.Time) (string, error) {
	if key == "" {
		return "", nil
	}
	var owner string
	err := t.row("SELECT owner FROM sessions WHERE token_hash = ? AND expires_at > ?", key, now.UnixNano()).Scan(&owner)
	if errors.Is(err, sql.ErrNoRows) {
		return "", nil
	}
	return owner, err
}

func (t *Tx) AddSession(key string, session model.Session) error {
	return t.exec("INSERT INTO sessions VALUES (?, ?, ?)", key, session.Owner, session.Expires.UnixNano())
}

func (t *Tx) DeleteSession(key string) error {
	return t.exec("DELETE FROM sessions WHERE token_hash = ?", key)
}

func (t *Tx) DeleteExpiredSessions(now time.Time) error {
	return t.exec("DELETE FROM sessions WHERE expires_at <= ?", now.UnixNano())
}
