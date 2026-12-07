package main

import (
	"errors"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"ottisk/internal/shop"
	"ottisk/internal/storage/sqlite"
)

func main() {
	data := setting("OTTISK_DATA", "data/ottisk.sqlite")
	if ext := filepath.Ext(data); strings.EqualFold(ext, ".json") {
		data = strings.TrimSuffix(data, ext) + ".sqlite"
	}
	addr := setting("OTTISK_ADDR", "127.0.0.1:8080")
	webDir, err := filepath.EvalSymlinks(setting("OTTISK_WEB", "docs"))
	if err != nil {
		log.Fatal(err)
	}
	webDir, err = filepath.Abs(webDir)
	if err != nil {
		log.Fatal(err)
	}
	for _, path := range []string{data, sqlite.LegacyPath(data), data + "-journal"} {
		if err := checkPrivate(webDir, path); err != nil {
			log.Fatal(err)
		}
	}
	token := os.Getenv("OTTISK_SUPPORT_TOKEN")
	if token == "" {
		key := setting("OTTISK_SUPPORT_TOKEN_FILE", filepath.Join(filepath.Dir(data), "support-key.txt"))
		if err := checkPrivate(webDir, key); err != nil {
			log.Fatal(err)
		}
		token, err = keyFromFile(key)
		if err != nil {
			log.Fatal(err)
		}
	}
	if len(token) < 24 {
		log.Fatal("Ключ оператора должен содержать не менее 24 символов")
	}
	handler, store, err := shop.Open(data, webDir, token, os.Getenv("OTTISK_SECURE_COOKIE") == "1")
	if err != nil {
		log.Fatal(err)
	}
	httpServer := &http.Server{Addr: addr, Handler: handler, ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout: 10 * time.Second, WriteTimeout: 15 * time.Second, IdleTimeout: 60 * time.Second}
	log.Printf("Оттиск: http://%s", addr)
	err = httpServer.ListenAndServe()
	if err := errors.Join(err, store.Close()); err != nil && !errors.Is(err, http.ErrServerClosed) {
		log.Fatal(err)
	}
}
