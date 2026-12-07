package sqlite

import (
	"database/sql"
	"time"

	"ottisk/internal/model"
)

func (t *Tx) Messages(owner string) ([]model.Message, error) {
	list := []model.Message{}
	err := t.each("SELECT sender, body, sent_at FROM chat_messages WHERE owner = ? ORDER BY position", func(rows *sql.Rows) error {
		var m model.Message
		var sent int64
		if err := rows.Scan(&m.From, &m.Text, &sent); err != nil {
			return err
		}
		m.Time = time.Unix(0, sent).UTC()
		list = append(list, m)
		return nil
	}, owner)
	return list, err
}

func (t *Tx) AllMessages() (map[string][]model.Message, error) {
	chats := map[string][]model.Message{}
	err := t.each("SELECT owner, sender, body, sent_at FROM chat_messages ORDER BY owner, position", func(rows *sql.Rows) error {
		var owner string
		var m model.Message
		var sent int64
		if err := rows.Scan(&owner, &m.From, &m.Text, &sent); err != nil {
			return err
		}
		m.Time = time.Unix(0, sent).UTC()
		chats[owner] = append(chats[owner], m)
		return nil
	})
	return chats, err
}

func (t *Tx) ReplaceMessages(owner string, list []model.Message) error {
	if err := t.exec("DELETE FROM chat_messages WHERE owner = ?", owner); err != nil {
		return err
	}
	for i, m := range list {
		if err := t.exec("INSERT INTO chat_messages VALUES (?, ?, ?, ?, ?)", owner, i, m.From, m.Text, m.Time.UnixNano()); err != nil {
			return err
		}
	}
	return nil
}

func (t *Tx) AppendMessage(owner string, m model.Message, limit int) error {
	var position int
	if err := t.row("SELECT coalesce(max(position), -1) + 1 FROM chat_messages WHERE owner = ?", owner).Scan(&position); err != nil {
		return err
	}
	if err := t.exec("INSERT INTO chat_messages VALUES (?, ?, ?, ?, ?)", owner, position, m.From, m.Text, m.Time.UnixNano()); err != nil {
		return err
	}
	return t.exec("DELETE FROM chat_messages WHERE owner = ? AND position <= ?", owner, position-limit)
}
