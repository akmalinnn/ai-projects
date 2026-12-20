package parser

import (
	"context"
	"tf-ui-viewer/pkg/entity"
)

type Service interface {
	Parse(ctx context.Context, path string) ([]entity.UserRole, error)
}