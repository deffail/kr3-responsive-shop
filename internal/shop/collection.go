package shop

import (
	"errors"
	"net/http"
	"slices"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"ottisk/internal/model"
	"ottisk/internal/storage/sqlite"
)

var products = [...]struct {
	name  string
	price int
}{
	{"Прилив", 1800}, {"Арка", 1200}, {"Орбита", 1800}, {"Каскад", 1200}, {"Дюна", 1800},
	{"Эхо", 1200}, {"Зенит", 1800}, {"Сад", 1200}, {"Горизонт", 1800},
}

func sendCollection(w http.ResponseWriter, id string, c model.Collection) {
	total, count := 0, 0
	for key, q := range c.Cart {
		if i, err := strconv.Atoi(key); err == nil && i >= 0 && i < len(products) {
			total += products[i].price * q
			count += q
		}
	}
	email, signedIn := strings.CutPrefix(id, "user:")
	if !signedIn {
		email = ""
	}
	sendJSON(w, 200, struct {
		model.Collection
		Email string `json:"email"`
		Total int    `json:"total"`
		Count int    `json:"count"`
	}{c, email, total, count})
}

func (s *server) getCollection(w http.ResponseWriter, r *http.Request) {
	var id string
	var c model.Collection
	if err := s.withOwner(w, r, true, func(tx *sqlite.Tx, owner string) error {
		id = owner
		var err error
		c, err = tx.Collection(id)
		return err
	}); err != nil {
		internalError(w, err)
		return
	}
	sendCollection(w, id, c)
}

type collectionUpdate struct {
	Action  string `json:"action"`
	Product string `json:"product"`
	Delta   int    `json:"delta"`
	Text    string `json:"text"`
}

var errEmptyCart = errors.New("empty cart")

func (s *server) updateCollection(w http.ResponseWriter, r *http.Request) {
	var data collectionUpdate
	if !decode(w, r, &data) {
		return
	}
	data.Text = strings.TrimSpace(data.Text)
	switch data.Action {
	case "cart", "favorite":
		i, err := strconv.Atoi(data.Product)
		if err != nil || i < 0 || i >= len(products) || strconv.Itoa(i) != data.Product ||
			data.Action == "cart" && data.Delta != -1 && data.Delta != 1 {
			fail(w, 400, "Проверьте товар и количество.")
			return
		}
	case "nickname":
		if utf8.RuneCountInString(data.Text) > 60 {
			fail(w, 400, "Имя должно быть не длиннее 60 символов.")
			return
		}
	case "record":
		if data.Text == "" || utf8.RuneCountInString(data.Text) > 300 {
			fail(w, 400, "Проверьте описание заявки.")
			return
		}
	case "checkout":
		if data.Text != "Самовывоз" && data.Text != "Курьер" {
			fail(w, 400, "Выберите способ получения.")
			return
		}
	default:
		fail(w, 400, "Неизвестное действие.")
		return
	}

	var id string
	var c model.Collection
	err := s.withOwner(w, r, false, func(tx *sqlite.Tx, owner string) error {
		id = owner
		var err error
		c, err = tx.Collection(id)
		if err != nil {
			return err
		}
		switch data.Action {
		case "cart":
			q := min(20, c.Cart[data.Product]+data.Delta)
			if q < 1 {
				delete(c.Cart, data.Product)
			} else {
				c.Cart[data.Product] = q
			}
			return tx.SetCartItem(id, data.Product, q)
		case "favorite":
			if i := slices.Index(c.Favorites, data.Product); i >= 0 {
				c.Favorites = slices.Delete(c.Favorites, i, i+1)
			} else {
				c.Favorites = append(c.Favorites, data.Product)
			}
			return tx.ReplaceFavorites(id, c.Favorites)
		case "nickname":
			c.Nickname = data.Text
			return tx.SetNickname(id, c.Nickname)
		case "record":
			c.History = record(c.History, data.Text)
			return tx.ReplaceHistory(id, c.History)
		case "checkout":
			if len(c.Cart) == 0 {
				return errEmptyCart
			}
			var items []string
			for i, product := range products {
				if q := c.Cart[strconv.Itoa(i)]; q > 0 {
					items = append(items, product.name+" × "+strconv.Itoa(q))
				}
			}
			c.History = record(c.History, strings.Join(items, ", ")+" · "+data.Text)
			clear(c.Cart)
			if err := tx.ReplaceHistory(id, c.History); err != nil {
				return err
			}
			return tx.ClearCart(id)
		}
		return errors.New("unhandled collection action")
	})
	switch {
	case errors.Is(err, errExpiredSession):
		fail(w, http.StatusUnauthorized, "Сессия истекла. Обновите страницу.")
	case errors.Is(err, errEmptyCart):
		fail(w, 409, "Корзина пуста.")
	case err != nil:
		internalError(w, err)
	default:
		sendCollection(w, id, c)
	}
}

func record(history []string, note string) []string {
	return append([]string{time.Now().Format("02.01.2006") + " · " + note}, history[:min(99, len(history))]...)
}
