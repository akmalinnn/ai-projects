package main

import (
	"errors"
	"log"
	"os"
	"path/filepath"
	"strings"

	"github.com/gofiber/fiber/v2"
)

const defaultFrontendDistDir = "./public"

func registerFrontend(app *fiber.App) {
	distDir := strings.TrimSpace(os.Getenv("TF_UI_DIST_DIR"))
	if distDir == "" {
		distDir = defaultFrontendDistDir
	}

	indexPath := filepath.Join(distDir, "index.html")
	if _, err := os.Stat(indexPath); err != nil {
		if !errors.Is(err, os.ErrNotExist) {
			log.Printf("frontend disabled: %v", err)
		}
		return
	}

	app.Static("/", distDir, fiber.Static{
		Compress: true,
	})

	app.Get("*", func(c *fiber.Ctx) error {
		if strings.HasPrefix(c.Path(), "/api") {
			return fiber.ErrNotFound
		}

		return c.SendFile(indexPath)
	})
}
