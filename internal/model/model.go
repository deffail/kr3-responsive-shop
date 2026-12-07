package model

import "time"

type Collection struct {
	Cart      map[string]int `json:"cart"`
	Favorites []string       `json:"favorites"`
	History   []string       `json:"history"`
	Nickname  string         `json:"nickname"`
}

func EmptyCollection() Collection {
	return Collection{Cart: map[string]int{}, Favorites: []string{}, History: []string{}}
}

type Account struct {
	Email string
	Salt  string
	Hash  string
}

type Session struct {
	Owner   string
	Expires time.Time
}

type Message struct {
	From string    `json:"from"`
	Text string    `json:"text"`
	Time time.Time `json:"time"`
}
