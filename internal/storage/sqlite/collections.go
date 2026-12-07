package sqlite

import (
	"database/sql"
	"errors"

	"ottisk/internal/model"
)

func (t *Tx) Collection(owner string) (model.Collection, error) {
	c := model.EmptyCollection()
	err := t.row("SELECT nickname FROM profiles WHERE owner = ?", owner).Scan(&c.Nickname)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return c, err
	}
	if err := t.each("SELECT product, quantity FROM cart_items WHERE owner = ?", func(rows *sql.Rows) error {
		var product string
		var quantity int
		if err := rows.Scan(&product, &quantity); err != nil {
			return err
		}
		c.Cart[product] = quantity
		return nil
	}, owner); err != nil {
		return c, err
	}
	readOrdered := func(query string, dest *[]string) error {
		return t.each(query, func(rows *sql.Rows) error {
			var value string
			if err := rows.Scan(&value); err != nil {
				return err
			}
			*dest = append(*dest, value)
			return nil
		}, owner)
	}
	if err := readOrdered("SELECT product FROM favorites WHERE owner = ? ORDER BY position", &c.Favorites); err != nil {
		return c, err
	}
	err = readOrdered("SELECT description FROM order_history WHERE owner = ? ORDER BY position", &c.History)
	return c, err
}

func (t *Tx) ReplaceCollection(owner string, c model.Collection) error {
	if err := t.SetNickname(owner, c.Nickname); err != nil {
		return err
	}
	if err := t.ClearCart(owner); err != nil {
		return err
	}
	for product, qty := range c.Cart {
		if err := t.SetCartItem(owner, product, qty); err != nil {
			return err
		}
	}
	if err := t.ReplaceFavorites(owner, c.Favorites); err != nil {
		return err
	}
	return t.ReplaceHistory(owner, c.History)
}

func (t *Tx) SetNickname(owner, nickname string) error {
	if nickname == "" {
		return t.exec("DELETE FROM profiles WHERE owner = ?", owner)
	}
	return t.exec("INSERT INTO profiles VALUES (?, ?) ON CONFLICT(owner) DO UPDATE SET nickname = excluded.nickname", owner, nickname)
}

func (t *Tx) SetCartItem(owner, product string, quantity int) error {
	if quantity < 1 {
		return t.exec("DELETE FROM cart_items WHERE owner = ? AND product = ?", owner, product)
	}
	return t.exec(`INSERT INTO cart_items VALUES (?, ?, ?)
		ON CONFLICT(owner, product) DO UPDATE SET quantity = excluded.quantity`, owner, product, quantity)
}

func (t *Tx) ClearCart(owner string) error {
	return t.exec("DELETE FROM cart_items WHERE owner = ?", owner)
}

func (t *Tx) ReplaceFavorites(owner string, favorites []string) error {
	if err := t.exec("DELETE FROM favorites WHERE owner = ?", owner); err != nil {
		return err
	}
	for position, product := range favorites {
		if err := t.exec("INSERT INTO favorites VALUES (?, ?, ?)", owner, position, product); err != nil {
			return err
		}
	}
	return nil
}

func (t *Tx) ReplaceHistory(owner string, history []string) error {
	if err := t.exec("DELETE FROM order_history WHERE owner = ?", owner); err != nil {
		return err
	}
	for position, description := range history {
		if err := t.exec("INSERT INTO order_history VALUES (?, ?, ?)", owner, position, description); err != nil {
			return err
		}
	}
	return nil
}

func (t *Tx) DeleteCollection(owner string) error {
	return t.ReplaceCollection(owner, model.EmptyCollection())
}
