package handler

import (
	"errors"
	"strings"

	"github.com/gofiber/fiber/v2"

	"tf-ui-viewer/pkg/module/storage"
)

func writeStorageError(c *fiber.Ctx, err error) error {
	status := fiber.StatusInternalServerError

	switch {
	case errors.Is(err, storage.ErrInvalidConfig):
		status = fiber.StatusBadRequest
	case errors.Is(err, storage.ErrManualConnectionDisabled):
		status = fiber.StatusMethodNotAllowed
	case errors.Is(err, storage.ErrNoTFStateFiles), errors.Is(err, storage.ErrNoValidTFStateFiles), errors.Is(err, storage.ErrStateSerialNotFound):
		status = fiber.StatusNotFound
	case strings.Contains(err.Error(), "connection test failed"):
		status = fiber.StatusBadRequest
	}

	message := err.Error()
	message = strings.TrimPrefix(message, storage.ErrInvalidConfig.Error()+": ")

	return c.Status(status).JSON(fiber.Map{"error": message})
}
