package storage

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/minio/minio-go/v7"
	"github.com/minio/minio-go/v7/pkg/credentials"

	"tf-ui-viewer/pkg/entity"
)

var (
	ErrNoTFStateFiles      = errors.New("no tfstate files found")
	ErrNoValidTFStateFiles = errors.New("no valid tfstate files found")
	ErrStateSerialNotFound = errors.New("state serial not found")
)

const envErrorFormat = "%w for env %q"

// Client wraps an S3-compatible object storage connection (MinIO or RustFS).
type Client struct {
	mc          *minio.Client
	config      entity.StorageConfig
	latestCache map[string]latestCacheEntry
	cacheMu     sync.RWMutex
}

type TFStateSummary struct {
	Serial     int
	SourceKey  string
	SourceName string
}

type latestCacheEntry struct {
	summary      TFStateSummary
	objectKey    string
	objectETag   string
	lastModified time.Time
}

type objectInfo struct {
	key          string
	etag         string
	lastModified time.Time
}

// NewClient creates a new storage client from the given config.
// Works with both MinIO and RustFS since both are S3-compatible.
func NewClient(cfg entity.StorageConfig) (*Client, error) {
	opts := &minio.Options{
		Creds:  credentials.NewStaticV4(cfg.AccessKey, cfg.SecretKey, ""),
		Secure: cfg.UseSSL,
	}

	if cfg.Region != "" {
		opts.Region = cfg.Region
	}

	mc, err := minio.New(cfg.Endpoint, opts)
	if err != nil {
		return nil, fmt.Errorf("failed to create storage client: %w", err)
	}

	return &Client{
		mc:          mc,
		config:      cfg,
		latestCache: make(map[string]latestCacheEntry),
	}, nil
}

// TestConnection verifies that the client can reach the storage backend
// and that the configured bucket exists.
func (c *Client) TestConnection(ctx context.Context) error {
	exists, err := c.mc.BucketExists(ctx, c.config.Bucket)
	if err != nil {
		return fmt.Errorf("connection failed: %w", err)
	}
	if !exists {
		return fmt.Errorf("bucket %q does not exist", c.config.Bucket)
	}
	return nil
}

// ListTFStateFiles lists all tfstate-style files under the configured prefix.
func (c *Client) ListTFStateFiles(ctx context.Context, env string) ([]string, error) {
	objects, err := c.listTFStateObjects(ctx, env)
	if err != nil {
		return nil, err
	}

	files := make([]string, 0, len(objects))
	for _, object := range objects {
		files = append(files, object.key)
	}

	return files, nil
}

// GetLatestTFState finds and returns the latest tfstate (by serial number)
// from the bucket under the given env prefix.
func (c *Client) GetLatestTFState(ctx context.Context, env string) (*entity.TFState, error) {
	summary, err := c.GetLatestTFStateSummary(ctx, env)
	if err != nil {
		return nil, err
	}

	return c.readTFState(ctx, summary.SourceKey)
}

// GetLatestTFStateSummary returns the newest tfstate metadata for an environment.
// It keeps an in-memory cache keyed by env and only rereads object bodies when
// the object metadata indicates the latest candidate may have changed.
func (c *Client) GetLatestTFStateSummary(ctx context.Context, env string) (*TFStateSummary, error) {
	objects, err := c.listTFStateObjects(ctx, env)
	if err != nil {
		return nil, err
	}
	if len(objects) == 0 {
		return nil, fmt.Errorf(envErrorFormat, ErrNoTFStateFiles, env)
	}

	if cached := c.cachedLatestSummary(env, objects); cached != nil {
		return cached, nil
	}

	latestSummary, cacheEntry, err := c.resolveLatestSummary(ctx, objects)
	if err != nil {
		return nil, fmt.Errorf(envErrorFormat, ErrNoValidTFStateFiles, env)
	}

	c.cacheMu.Lock()
	c.latestCache[env] = cacheEntry
	c.cacheMu.Unlock()

	return latestSummary, nil
}

// GetTFStateByKey downloads and parses a specific tfstate file by its object key.
func (c *Client) GetTFStateByKey(ctx context.Context, key string) (*entity.TFState, error) {
	return c.readTFState(ctx, key)
}

// GetAllTFStates downloads and parses all tfstate files for an env,
// returning them sorted by serial descending (newest first).
func (c *Client) GetAllTFStates(ctx context.Context, env string) ([]*entity.TFState, error) {
	files, err := c.ListTFStateFiles(ctx, env)
	if err != nil {
		return nil, err
	}
	if len(files) == 0 {
		return nil, fmt.Errorf(envErrorFormat, ErrNoTFStateFiles, env)
	}

	var states []*entity.TFState
	for _, key := range files {
		st, err := c.readTFState(ctx, key)
		if err != nil {
			continue
		}
		states = append(states, st)
	}

	if len(states) == 0 {
		return nil, fmt.Errorf(envErrorFormat, ErrNoValidTFStateFiles, env)
	}

	for i := 0; i < len(states); i++ {
		for j := i + 1; j < len(states); j++ {
			if states[j].Serial > states[i].Serial {
				states[i], states[j] = states[j], states[i]
			}
		}
	}

	return states, nil
}

// GetTFStateBySerial finds and returns the tfstate with the given serial number.
func (c *Client) GetTFStateBySerial(ctx context.Context, env string, serial int) (*entity.TFState, error) {
	files, err := c.ListTFStateFiles(ctx, env)
	if err != nil {
		return nil, err
	}

	for _, key := range files {
		st, err := c.readTFState(ctx, key)
		if err != nil {
			continue
		}
		if st.Serial == serial {
			return st, nil
		}
	}

	return nil, fmt.Errorf("%w: %d for env %q", ErrStateSerialNotFound, serial, env)
}

// Config returns a copy of the storage config (with secret key masked).
func (c *Client) Config() entity.StorageConfig {
	cfg := c.config
	if len(cfg.SecretKey) > 4 {
		cfg.SecretKey = cfg.SecretKey[:4] + "****"
	} else {
		cfg.SecretKey = "****"
	}
	return cfg
}

func (c *Client) cachedLatestSummary(env string, objects []objectInfo) *TFStateSummary {
	c.cacheMu.RLock()
	entry, ok := c.latestCache[env]
	c.cacheMu.RUnlock()
	if !ok {
		return nil
	}

	cachedStillPresent := false
	hasNewerCandidate := false

	for _, object := range objects {
		if object.key == entry.objectKey {
			cachedStillPresent = true
			if object.etag != entry.objectETag || !object.lastModified.Equal(entry.lastModified) {
				return nil
			}
			continue
		}

		if object.lastModified.After(entry.lastModified) || object.lastModified.Equal(entry.lastModified) {
			hasNewerCandidate = true
		}
	}

	if !cachedStillPresent || hasNewerCandidate {
		return nil
	}

	summary := entry.summary
	return &summary
}

func (c *Client) resolveLatestSummary(ctx context.Context, objects []objectInfo) (*TFStateSummary, latestCacheEntry, error) {
	sort.Slice(objects, func(i, j int) bool {
		return objects[i].lastModified.After(objects[j].lastModified)
	})

	var latestSummary *TFStateSummary
	var latestObject objectInfo
	maxSerial := -1

	for _, object := range objects {
		summary, err := c.readTFStateSummary(ctx, object.key)
		if err != nil {
			continue
		}
		if summary.Serial > maxSerial {
			maxSerial = summary.Serial
			latestSummary = summary
			latestObject = object
		}
	}

	if latestSummary == nil {
		return nil, latestCacheEntry{}, ErrNoValidTFStateFiles
	}

	return latestSummary, latestCacheEntry{
		summary:      *latestSummary,
		objectKey:    latestObject.key,
		objectETag:   latestObject.etag,
		lastModified: latestObject.lastModified,
	}, nil
}

func (c *Client) listTFStateObjects(ctx context.Context, env string) ([]objectInfo, error) {
	prefix := c.buildPrefix(env)

	objects := make([]objectInfo, 0)
	for obj := range c.mc.ListObjects(ctx, c.config.Bucket, minio.ListObjectsOptions{
		Prefix:    prefix,
		Recursive: true,
	}) {
		if obj.Err != nil {
			return nil, fmt.Errorf("listing objects failed: %w", obj.Err)
		}
		if !isTFStateObject(obj.Key) {
			continue
		}

		objects = append(objects, objectInfo{
			key:          obj.Key,
			etag:         obj.ETag,
			lastModified: obj.LastModified,
		})
	}

	return objects, nil
}

// readTFState downloads and parses a single tfstate file from storage.
func (c *Client) readTFState(ctx context.Context, key string) (*entity.TFState, error) {
	data, err := c.readObject(ctx, key)
	if err != nil {
		return nil, err
	}

	var state entity.TFState
	if err := json.Unmarshal(data, &state); err != nil {
		return nil, fmt.Errorf("failed to parse tfstate %q: %w", key, err)
	}

	state.SourceKey = key
	state.SourceName = filepath.Base(key)

	return &state, nil
}

func (c *Client) readTFStateSummary(ctx context.Context, key string) (*TFStateSummary, error) {
	data, err := c.readObject(ctx, key)
	if err != nil {
		return nil, err
	}

	var summary struct {
		Serial int `json:"serial"`
	}
	if err := json.Unmarshal(data, &summary); err != nil {
		return nil, fmt.Errorf("failed to parse tfstate summary %q: %w", key, err)
	}

	return &TFStateSummary{
		Serial:     summary.Serial,
		SourceKey:  key,
		SourceName: filepath.Base(key),
	}, nil
}

func (c *Client) readObject(ctx context.Context, key string) ([]byte, error) {
	obj, err := c.mc.GetObject(ctx, c.config.Bucket, key, minio.GetObjectOptions{})
	if err != nil {
		return nil, fmt.Errorf("failed to get object %q: %w", key, err)
	}
	defer obj.Close()

	data, err := io.ReadAll(obj)
	if err != nil {
		return nil, fmt.Errorf("failed to read object %q: %w", key, err)
	}

	return data, nil
}

// buildPrefix constructs the object key prefix for a given environment.
func (c *Client) buildPrefix(env string) string {
	parts := []string{}
	if c.config.Prefix != "" {
		parts = append(parts, strings.TrimSuffix(c.config.Prefix, "/"))
	}
	if env != "" {
		mappedEnv := strings.TrimSpace(env)
		if folder, ok := c.config.EnvPrefix[strings.ToLower(mappedEnv)]; ok && folder != "" {
			mappedEnv = folder
		}
		parts = append(parts, mappedEnv)
	}
	if len(parts) == 0 {
		return ""
	}
	return strings.Join(parts, "/") + "/"
}

func isTFStateObject(key string) bool {
	return strings.HasSuffix(key, ".tfstate") || strings.HasSuffix(key, ".tfstate.backup") || strings.HasSuffix(key, ".backup")
}
