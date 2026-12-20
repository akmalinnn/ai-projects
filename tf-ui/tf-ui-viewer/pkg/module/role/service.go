package role

import (
	"fmt"
	"strings"

	"tf-ui-viewer/pkg/entity"
	"tf-ui-viewer/pkg/module/state"
)

type Service struct {
	basePath string
}

func NewService(basePath string) *Service {
	return &Service{basePath: basePath}
}

// GetByEnv returns all users for the given environment.
func (s *Service) GetByEnv(env string) (*state.StateResult, error) {
	dir := s.basePath + "/" + env
	return state.LoadLatestState(dir)
}

// GetUser returns a single user by username (case-insensitive) for the given env.
func (s *Service) GetUser(env, username string) (*entity.UserRole, error) {
	all, err := s.GetByEnv(env)
	if err != nil {
		return nil, err
	}

	q := strings.ToLower(username)
	for _, u := range all.Users {
		if strings.ToLower(u.Username) == q {
			return &u, nil
		}
	}

	return nil, fmt.Errorf("user %q not found in env %q", username, env)
}