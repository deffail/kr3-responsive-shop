package shop

import (
	"net/http"
	"slices"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"
)

var products = [...]struct {
	name  string
	price int
}{
	{"Прилив", 1800}, {"Арка", 1200}, {"Орбита", 1800}, {"Каскад", 1200}, {"Дюна", 1800},
	{"Эхо", 1200}, {"Зенит", 1800}, {"Сад", 1200}, {"Горизонт", 1800},
}

func containsFavorite(list []string, id string) bool { return slices.Contains(list, id) }

func collectionFor(db *database, id string) collection {
	c := db.Collections[id]
	if c.Cart == nil {
		c.Cart = map[string]int{}
	}
	if c.Favorites == nil {
		c.Favorites = []string{}
	}
	if c.History == nil {
		c.History = []string{}
	}
	return c
}

func (s *server) sendCollection(w http.ResponseWriter, id string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	c := collectionFor(&s.db, id)
	total, count := 0, 0
	for key, q := range c.Cart {
		i, _ := strconv.Atoi(key)
		total += products[i].price * q
		count += q
	}
	sendJSON(w, 200, struct {
		collection
		Email string `json:"email"`
		Total int    `json:"total"`
		Count int    `json:"count"`
	}{c, s.db.Accounts[strings.TrimPrefix(id, "user:")].Email, total, count})
}

func (s *server) getCollection(w http.ResponseWriter, r *http.Request) {
	if id, ok := s.guest(w, r); ok {
		s.sendCollection(w, id)
	}
}

type collectionUpdate struct {
	Action  string `json:"action"`
	Product string `json:"product"`
	Delta   int    `json:"delta"`
	Text    string `json:"text"`
}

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

	id, ok := s.mutationOwner(w, r)
	if !ok {
		return
	}
	empty, expired := false, false
	err := s.change(func(db *database) bool {
		// If another request signed out while this request was running, do not update the old account.
		if key := sessionKey(r); key != "" && owner(db, r) != id {
			expired = true
			return false
		}
		c := collectionFor(db, id)
		switch data.Action {
		case "cart":
			q := min(20, c.Cart[data.Product]+data.Delta)
			if q < 1 {
				delete(c.Cart, data.Product)
			} else {
				c.Cart[data.Product] = q
			}
		case "favorite":
			if i := slices.Index(c.Favorites, data.Product); i >= 0 {
				c.Favorites = slices.Delete(c.Favorites, i, i+1)
			} else {
				c.Favorites = append(c.Favorites, data.Product)
			}
		case "nickname":
			c.Nickname = data.Text
		case "record":
			c.History = record(c.History, data.Text)
		case "checkout":
			if len(c.Cart) == 0 {
				empty = true
				return false
			}
			var items []string
			for i, product := range products {
				if q := c.Cart[strconv.Itoa(i)]; q > 0 {
					items = append(items, product.name+" × "+strconv.Itoa(q))
				}
			}
			c.History = record(c.History, strings.Join(items, ", ")+" · "+data.Text)
			clear(c.Cart)
		}
		db.Collections[id] = c
		return true
	})
	if err != nil {
		internalError(w, err)
		return
	}
	if expired {
		fail(w, http.StatusUnauthorized, "Сессия истекла. Обновите страницу.")
		return
	}
	if empty {
		fail(w, 409, "Корзина пуста.")
		return
	}
	s.sendCollection(w, id)
}

func record(history []string, note string) []string {
	return append([]string{time.Now().Format("02.01.2006") + " · " + note}, history[:min(99, len(history))]...)
}
