package config

import (
	"errors"
	"fmt"
	"os"
	"strconv"
	"strings"
	"sync"

	"github.com/joho/godotenv"

	"tf-ui-viewer/pkg/entity"
)

var errInvalidStorageBool = errors.New("invalid storage boolean")

var (
	serviceLabelsOnce sync.Once
	serviceLabels     map[string]string
)

func LoadDotEnv() error {
	err := godotenv.Load()
	if err != nil && !errors.Is(err, os.ErrNotExist) {
		return fmt.Errorf("load .env: %w", err)
	}

	return nil
}

func LoadStorageConfigFromEnv() (entity.StorageConfig, bool, error) {
	cfg := entity.StorageConfig{
		Type:      entity.StorageType(getEnv("TF_UI_STORAGE_TYPE", "STORAGE_TYPE")),
		Endpoint:  getEnv("TF_UI_STORAGE_ENDPOINT", "STORAGE_ENDPOINT"),
		AccessKey: getEnv("TF_UI_STORAGE_ACCESS_KEY", "STORAGE_ACCESS_KEY"),
		SecretKey: getEnv("TF_UI_STORAGE_SECRET_KEY", "STORAGE_SECRET_KEY"),
		Bucket:    getEnv("TF_UI_STORAGE_BUCKET", "STORAGE_BUCKET"),
		Region:    getEnv("TF_UI_STORAGE_REGION", "STORAGE_REGION"),
		Prefix:    getEnv("TF_UI_STORAGE_PREFIX", "STORAGE_PREFIX"),
		EnvPrefix: getEnvMap("TF_UI_STORAGE_ENV_PREFIX_", "STORAGE_ENV_PREFIX_"),
	}

	useSSLValue := getEnv("TF_UI_STORAGE_USE_SSL", "STORAGE_USE_SSL")
	if useSSLValue != "" {
		useSSL, err := strconv.ParseBool(useSSLValue)
		if err != nil {
			return entity.StorageConfig{}, true, fmt.Errorf("%w: TF_UI_STORAGE_USE_SSL=%q", errInvalidStorageBool, useSSLValue)
		}
		cfg.UseSSL = useSSL
	}

	configured := cfg.Endpoint != "" || cfg.AccessKey != "" || cfg.SecretKey != "" || cfg.Bucket != "" || cfg.Region != "" || cfg.Prefix != "" || cfg.Type != ""
	if !configured {
		return entity.StorageConfig{}, false, nil
	}

	if cfg.Type == "" {
		cfg.Type = entity.StorageTypeMinio
	}

	return cfg, true, nil
}

func LoadServiceLabelsFromEnv() map[string]string {
	serviceLabelsOnce.Do(func() {
		serviceLabels = getEnvMap("TF_UI_SERVICE_LABEL_", "SERVICE_LABEL_")
	})

	return serviceLabels
}

func getEnv(keys ...string) string {
	for _, key := range keys {
		value, ok := os.LookupEnv(key)
		if ok {
			return strings.TrimSpace(value)
		}
	}

	return ""
}

func getEnvMap(prefixes ...string) map[string]string {
	result := map[string]string{}

	for _, env := range os.Environ() {
		parts := strings.SplitN(env, "=", 2)
		if len(parts) != 2 {
			continue
		}

		key := parts[0]
		value := strings.TrimSpace(parts[1])
		if value == "" {
			continue
		}

		for _, prefix := range prefixes {
			if !strings.HasPrefix(key, prefix) {
				continue
			}

			name := strings.TrimSpace(strings.ToLower(strings.TrimPrefix(key, prefix)))
			if name == "" {
				continue
			}

			result[name] = value
			break
		}
	}

	if len(result) == 0 {
		return nil
	}

	return result
}
