package router

import (
	"tf-ui-viewer/pkg/adapter/handler"

	"github.com/gofiber/fiber/v2"
)

func Setup(app *fiber.App, roleHandler *handler.RoleHandler, h *handler.Handler, storageHandler *handler.StorageHandler) {
	api := app.Group("/api")

	// Role routes
	api.Get("/roles", roleHandler.GetRoles)     // all users in env
	api.Get("/roles/user", roleHandler.GetUser) // single user by username

	// State routes
	api.Get("/search", h.Search)
	api.Get("/history", h.History)
	api.Get("/diff", h.Diff)

	// Users route with sorting
	// Example: /api/users?env=sit&sort=roles&order=desc
	api.Get("/users", h.Users)

	// State route by snapshot
	// Example: /api/state?env=sit&serial=42
	api.Get("/state", h.State)
	api.Get("/state/latest", h.LatestState)

	// Storage backend configured from environment variables.
	storage := api.Group("/storage")
	storage.Get("/status", storageHandler.Status)
	storage.Get("/files", storageHandler.ListFiles)
	storage.Get("/roles", storageHandler.GetRolesFromStorage)
}
