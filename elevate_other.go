//go:build !linux

package main

// ensureRawCapable — no-op вне Linux. На Windows/macOS права на raw-сокет
// решаются иначе (UAC / запуск под root); здесь не вмешиваемся.
func ensureRawCapable() error { return nil }
