package main

import (
	"log"
	"os"

	"github.com/gofiber/fiber/v2"

	"tf-ui-viewer/pkg/adapter/handler"
	"tf-ui-viewer/pkg/adapter/router"
	appconfig "tf-ui-viewer/pkg/infrastructure/config"
)

func main() {
	if err := appconfig.LoadDotEnv(); err != nil {
		log.Fatal(err)
	}

	app := fiber.New()

	// Storage backend handler configured from environment variables.
	storageHandler := handler.NewStorageHandler()

	roleHandler := handler.NewRoleHandler(storageHandler)
	rootHandler := handler.NewHandler(storageHandler)

	router.Setup(app, roleHandler, rootHandler, storageHandler)
	registerFrontend(app)

	port := os.Getenv("PORT")
	if port == "" {
		port = "7001"
	}

	log.Fatal(app.Listen(":" + port))
}
