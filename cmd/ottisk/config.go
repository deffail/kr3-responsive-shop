package main

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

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
