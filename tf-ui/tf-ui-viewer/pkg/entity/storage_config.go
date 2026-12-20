package entity

// StorageType represents the type of object storage backend.
type StorageType string

const (
	StorageTypeMinio  StorageType = "minio"
	StorageTypeRustFS StorageType = "rustfs"
)

// StorageConfig holds the credentials and connection info for an object storage backend.
type StorageConfig struct {
	Type      StorageType       `json:"type"`     // "minio" or "rustfs"
	Endpoint  string            `json:"endpoint"` // e.g. "minio.example.com:9000"
	AccessKey string            `json:"access_key"`
	SecretKey string            `json:"secret_key"`
	Bucket    string            `json:"bucket"`
	Region    string            `json:"region,omitempty"` // required for rustfs, optional for minio
	UseSSL    bool              `json:"use_ssl"`
	Prefix    string            `json:"prefix,omitempty"` // optional path prefix inside the bucket
	EnvPrefix map[string]string `json:"env_prefix,omitempty"`
}
