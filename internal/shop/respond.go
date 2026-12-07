package shop

import (
	"encoding/json"
	"io"
	"log"
	"mime"
	"net/http"
)

type result map[string]any

func sendJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(value); err != nil {
		log.Print(err)
	}
}

func fail(w http.ResponseWriter, status int, message string) {
	sendJSON(w, status, result{"error": message})
}

func internalError(w http.ResponseWriter, err error) {
	log.Print(err)
	fail(w, 500, "Ошибка сервера. Попробуйте ещё раз.")
}

func decode(w http.ResponseWriter, r *http.Request, value any) bool {
	kind, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type"))
	if kind != "application/json" {
		fail(w, 415, "Ожидается JSON.")
		return false
	}
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192))
	dec.DisallowUnknownFields()
	if err := dec.Decode(value); err != nil || dec.Decode(new(any)) != io.EOF {
		fail(w, 400, "Проверьте данные запроса.")
		return false
	}
	return true
}
