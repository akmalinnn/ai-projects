package storage

import (
	"context"
	"errors"
	"fmt"
	"net/url"
	"strings"
	"sync"
	"time"

	"tf-ui-viewer/pkg/entity"
	appconfig "tf-ui-viewer/pkg/infrastructure/config"
)

var ErrInvalidConfig = errors.New("invalid storage config")
var ErrManualConnectionDisabled = errors.New("manual storage connection is disabled; configure storage via environment variables")

type ConnectionStatus struct {
	Connected bool               `json:"connected"`
	Saved     bool               `json:"saved"`
	Error     string             `json:"error,omitempty"`
	Type      entity.StorageType `json:"type,omitempty"`
	Endpoint  string             `json:"endpoint,omitempty"`
	AccessKey string             `json:"access_key,omitempty"`
	Bucket    string             `json:"bucket,omitempty"`
	Prefix    string             `json:"prefix,omitempty"`
	Region    string             `json:"region,omitempty"`
	UseSSL    bool               `json:"use_ssl"`
	HasSecret bool               `json:"has_secret"`
}

type ConnectionService interface {
	Client() *Client
	Connect(ctx context.Context, cfg entity.StorageConfig) (ConnectionStatus, error)
	Disconnect() error
	Status() ConnectionStatus
}

type connectionService struct {
	mu         sync.RWMutex
	client     *Client
	config     *entity.StorageConfig
	startupErr error
}

func NewConnectionService() ConnectionService {
	svc := &connectionService{}
	svc.restoreFromEnv()
	return svc
}

func (s *connectionService) Client() *Client {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return s.client
}

func (s *connectionService) Connect(ctx context.Context, cfg entity.StorageConfig) (ConnectionStatus, error) {
	_ = ctx
	_ = cfg
	return ConnectionStatus{}, ErrManualConnectionDisabled
}

func (s *connectionService) Disconnect() error {
	return ErrManualConnectionDisabled
}

func (s *connectionService) Status() ConnectionStatus {
	s.mu.RLock()
	defer s.mu.RUnlock()

	if s.config == nil {
		if s.startupErr != nil {
			return ConnectionStatus{Error: s.startupErr.Error()}
		}
		return ConnectionStatus{}
	}

	cfg := normalizeStorageConfig(*s.config)
	status := ConnectionStatus{
		Connected: s.client != nil,
		Saved:     true,
		Type:      cfg.Type,
		Endpoint:  cfg.Endpoint,
		AccessKey: cfg.AccessKey,
		Bucket:    cfg.Bucket,
		Prefix:    cfg.Prefix,
		Region:    cfg.Region,
		UseSSL:    cfg.UseSSL,
		HasSecret: cfg.SecretKey != "",
	}
	if s.startupErr != nil {
		status.Error = s.startupErr.Error()
	}

	return status
}

func (s *connectionService) restoreFromEnv() {
	cfg, configured, err := appconfig.LoadStorageConfigFromEnv()
	if err != nil {
		s.mu.Lock()
		s.startupErr = err
		s.mu.Unlock()
		return
	}
	if !configured {
		return
	}

	cfg = normalizeStorageConfig(cfg)
	s.mu.Lock()
	s.config = &cfg
	s.mu.Unlock()

	if err := ValidateConfig(cfg); err != nil {
		s.mu.Lock()
		s.startupErr = err
		s.mu.Unlock()
		return
	}

	client, err := NewClient(cfg)
	if err != nil {
		s.mu.Lock()
		s.startupErr = fmt.Errorf("failed to create client: %w", err)
		s.mu.Unlock()
		return
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	if err := client.TestConnection(ctx); err != nil {
		s.mu.Lock()
		s.startupErr = fmt.Errorf("connection test failed: %w", err)
		s.mu.Unlock()
		return
	}

	s.mu.Lock()
	s.client = client
	s.startupErr = nil
	s.mu.Unlock()
}

func ValidateConfig(cfg entity.StorageConfig) error {
	cfg = normalizeStorageConfig(cfg)

	if cfg.Type != entity.StorageTypeMinio && cfg.Type != entity.StorageTypeRustFS {
		return fmt.Errorf("%w: type must be \"minio\" or \"rustfs\"", ErrInvalidConfig)
	}
	if cfg.Endpoint == "" {
		return fmt.Errorf("%w: endpoint is required", ErrInvalidConfig)
	}
	if cfg.AccessKey == "" {
		return fmt.Errorf("%w: access_key is required", ErrInvalidConfig)
	}
	if cfg.SecretKey == "" {
		return fmt.Errorf("%w: secret_key is required", ErrInvalidConfig)
	}
	if cfg.Bucket == "" {
		return fmt.Errorf("%w: bucket is required", ErrInvalidConfig)
	}
	return nil
}

func normalizeStorageConfig(cfg entity.StorageConfig) entity.StorageConfig {
	if cfg.Type == "" {
		cfg.Type = entity.StorageTypeMinio
	}

	cfg.Endpoint = normalizeEndpoint(cfg.Endpoint)
	cfg.AccessKey = strings.TrimSpace(cfg.AccessKey)
	cfg.Bucket = strings.TrimSpace(cfg.Bucket)
	cfg.Region = strings.TrimSpace(cfg.Region)
	cfg.Prefix = strings.Trim(strings.TrimSpace(cfg.Prefix), "/")
	if len(cfg.EnvPrefix) > 0 {
		normalizedEnvPrefix := make(map[string]string, len(cfg.EnvPrefix))
		for key, value := range cfg.EnvPrefix {
			normalizedKey := strings.TrimSpace(strings.ToLower(key))
			normalizedValue := strings.Trim(strings.TrimSpace(value), "/")
			if normalizedKey == "" || normalizedValue == "" {
				continue
			}
			normalizedEnvPrefix[normalizedKey] = normalizedValue
		}
		cfg.EnvPrefix = normalizedEnvPrefix
	}

	return cfg
}

func normalizeEndpoint(endpoint string) string {
	endpoint = strings.TrimSpace(endpoint)
	if endpoint == "" {
		return ""
	}

	parsed, err := url.Parse(endpoint)
	if err != nil || parsed.Scheme == "" || parsed.Host == "" {
		return strings.TrimSuffix(endpoint, "/")
	}

	return strings.TrimSuffix(parsed.Host, "/")
}
