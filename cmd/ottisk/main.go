package main

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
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

func setting(name, fallback string) string {
	if value := os.Getenv(name); value != "" {
		return value
	}
	return fallback
}

func keyFromFile(path string) (string, error) {
	raw, err := os.ReadFile(path)
	if err == nil {
		return strings.TrimSpace(string(raw)), nil
	}
	if !errors.Is(err, os.ErrNotExist) {
		return "", err
	}
	if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
		return "", err
	}
	var random [24]byte
	if _, err := rand.Read(random[:]); err != nil {
		return "", err
	}
	key := hex.EncodeToString(random[:])
	file, err := os.OpenFile(path, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
	if errors.Is(err, os.ErrExist) {
		raw, err = os.ReadFile(path)
		return strings.TrimSpace(string(raw)), err
	}
	if err != nil {
		return "", err
	}
	_, err = file.WriteString(key + "\n")
	return key, errors.Join(err, file.Close())
}

func checkPrivate(web, path string) error {
	abs, err := filepath.Abs(path)
	if err != nil {
		return err
	}
	// Compare resolved existing ancestors as well, so symlinks cannot place data under the public site.
	resolved := abs
	for parent := abs; ; parent = filepath.Dir(parent) {
		base, err := filepath.EvalSymlinks(parent)
		if err == nil {
			tail, err := filepath.Rel(parent, abs)
			if err != nil {
				return err
			}
			resolved = filepath.Join(base, tail)
			break
		}
		if !errors.Is(err, os.ErrNotExist) || filepath.Dir(parent) == parent {
			return err
		}
	}
	rel, err := filepath.Rel(web, resolved)
	if err != nil {
		// Different volumes cannot be nested.
		if !strings.EqualFold(filepath.VolumeName(web), filepath.VolumeName(resolved)) {
			return nil
		}
		return err
	}
	if rel != ".." && !strings.HasPrefix(rel, ".."+string(filepath.Separator)) {
		return fmt.Errorf("закрытый файл %s должен находиться вне папки витрины", path)
	}
	return nil
}
