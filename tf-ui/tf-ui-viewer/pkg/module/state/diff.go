package state

import (
	"context"
	"fmt"
)

func (r *reader) Diff(env string, from, to int) (*DiffResult, error) {
	history, err := r.GetHistory(env)
	if err != nil {
		return nil, err
	}

	var fromPath, toPath string

	for _, h := range history {
		if h.Serial == from {
			fromPath = h.Path
		}
		if h.Serial == to {
			toPath = h.Path
		}
	}

	if fromPath == "" || toPath == "" {
		return nil, fmt.Errorf("state not found")
	}

	fromState, _, _ := r.Read(context.Background(), fromPath)
	toState, _, _ := r.Read(context.Background(), toPath)

	result := &DiffResult{}

	for name, oldUser := range fromState {
		newUser, ok := toState[name]

		if !ok {
			result.RemovedUsers = append(result.RemovedUsers, oldUser)
			continue
		}

		added, removed := diffRoles(oldUser.Roles, newUser.Roles)

		if len(added) > 0 || len(removed) > 0 {
			result.ChangedUsers = append(result.ChangedUsers, UserDiff{
				Username: name,
				Added:    added,
				Removed:  removed,
			})
		}
	}

	for name, newUser := range toState {
		if _, ok := fromState[name]; !ok {
			result.AddedUsers = append(result.AddedUsers, newUser)
		}
	}

	return result, nil
}