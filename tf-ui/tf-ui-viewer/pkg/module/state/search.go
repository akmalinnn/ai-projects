package state

import (
	"strings"
	"tf-ui-viewer/pkg/entity"
)

func (r *reader) Search(env string, query string, sortBy string, order string) ([]entity.UserRole, error) {
	dir := "data/" + env

	state, err := LoadLatestState(dir)
	if err != nil {
		return nil, err
	}

	q := strings.ToLower(query)
	var result []entity.UserRole

	for _, u := range state.Users {
		if strings.Contains(strings.ToLower(u.Username), q) {
			result = append(result, u)
			continue
		}

		for _, role := range u.Roles {
			if strings.Contains(strings.ToLower(role), q) {
				result = append(result, u)
				break
			}
		}
	}

	SortUsers(result, sortBy, order)

	return result, nil
}
