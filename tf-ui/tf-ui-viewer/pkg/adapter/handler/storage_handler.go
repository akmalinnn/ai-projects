package handler

import (
	"context"
	"time"

	"github.com/gofiber/fiber/v2"

	"tf-ui-viewer/pkg/entity"
	"tf-ui-viewer/pkg/module/storage"
)

// StorageHandler handles API requests for object storage connections.
type StorageHandler struct {
	service storage.ConnectionService
}

// NewStorageHandler creates a new StorageHandler.
func NewStorageHandler() *StorageHandler {
	return &StorageHandler{service: storage.NewConnectionService()}
}

// GetClient returns the current storage client, or nil if not connected.
func (h *StorageHandler) GetClient() *storage.Client {
	return h.service.Client()
}

// Connect validates and stores storage credentials.
// POST /api/storage/connect
func (h *StorageHandler) Connect(c *fiber.Ctx) error {
	return c.Status(fiber.StatusMethodNotAllowed).JSON(fiber.Map{
		"error": storage.ErrManualConnectionDisabled.Error(),
	})
}

// Disconnect removes the current storage connection.
// POST /api/storage/disconnect
func (h *StorageHandler) Disconnect(c *fiber.Ctx) error {
	return c.Status(fiber.StatusMethodNotAllowed).JSON(fiber.Map{
		"error": storage.ErrManualConnectionDisabled.Error(),
	})
}

// Status returns the current storage connection status.
// GET /api/storage/status
func (h *StorageHandler) Status(c *fiber.Ctx) error {
	return c.JSON(h.service.Status())
}

// ListFiles lists tfstate files in the connected storage for a given env.
// GET /api/storage/files?env=sit
func (h *StorageHandler) ListFiles(c *fiber.Ctx) error {
	client := h.service.Client()

	if client == nil {
		return c.Status(400).JSON(fiber.Map{
			"error": "no storage backend configured; set TF_UI_STORAGE_* or STORAGE_* values in .env",
		})
	}

	env := c.Query("env", "")

	ctx, cancel := context.WithTimeout(c.Context(), 30*time.Second)
	defer cancel()

	files, err := client.ListTFStateFiles(ctx, env)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{
			"error": err.Error(),
		})
	}

	return c.JSON(fiber.Map{
		"files": files,
		"count": len(files),
	})
}

// GetRolesFromStorage parses the latest tfstate from storage and returns roles.
// GET /api/storage/roles?env=sit
func (h *StorageHandler) GetRolesFromStorage(c *fiber.Ctx) error {
	client := h.service.Client()

	if client == nil {
		return c.Status(400).JSON(fiber.Map{
			"error": "no storage backend configured; set TF_UI_STORAGE_* or STORAGE_* values in .env",
		})
	}

	env := c.Query("env", "sit")

	ctx, cancel := context.WithTimeout(c.Context(), 30*time.Second)
	defer cancel()

	state, err := client.GetLatestTFState(ctx, env)
	if err != nil {
		return c.Status(500).JSON(fiber.Map{
			"error": err.Error(),
		})
	}

	users := extractUserRoles(state)

	return c.JSON(fiber.Map{
		"serial":      state.Serial,
		"source_key":  state.SourceKey,
		"source_name": state.SourceName,
		"users":       users,
	})
}

// extractUserRoles pulls postgresql_role users from a parsed TFState.
func extractUserRoles(state *entity.TFState) []entity.UserRole {
	var users []entity.UserRole

	for _, r := range state.Resources {
		if r.Type != "postgresql_role" {
			continue
		}

		for _, inst := range r.Instances {
			users = append(users, buildUserRole(inst.Attributes))
		}
	}

	return users
}

func buildUserRole(attributes map[string]interface{}) entity.UserRole {
	name, _ := attributes["name"].(string)
	login, _ := attributes["login"].(bool)

	return entity.UserRole{
		Username: name,
		Roles:    readStringList(attributes["roles"]),
		Login:    login,
	}
}

func readStringList(value interface{}) []string {
	items, ok := value.([]interface{})
	if !ok {
		return nil
	}

	roles := make([]string, 0, len(items))
	for _, item := range items {
		role, ok := item.(string)
		if ok {
			roles = append(roles, role)
		}
	}

	return roles
}

// validateConfig checks that required fields are present.
