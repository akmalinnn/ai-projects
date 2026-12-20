package state

import (
	"context"
	"encoding/json"
	"os"
	"tf-ui-viewer/pkg/entity"
)

// Reader is used internally by history.go / search.go / diff.go
type Reader interface {
	Read(ctx context.Context, path string) (map[string]entity.UserRole, map[string]interface{}, error)
}

type reader struct{}

func NewStateReader() Reader {
	return &reader{}
}

func (r *reader) Read(_ context.Context, path string) (map[string]entity.UserRole, map[string]interface{}, error) {
	file, err := os.ReadFile(path)
	if err != nil {
		return nil, nil, err
	}

	var raw map[string]interface{}
	if err := json.Unmarshal(file, &raw); err != nil {
		return nil, nil, err
	}

	result := map[string]entity.UserRole{}

	resources, _ := raw["resources"].([]interface{})
	for _, res := range resources {
		resMap, _ := res.(map[string]interface{})
		if resMap["type"] != "postgresql_role" {
			continue
		}

		instances, _ := resMap["instances"].([]interface{})
		for _, inst := range instances {
			instMap, _ := inst.(map[string]interface{})
			attr, _ := instMap["attributes"].(map[string]interface{})

			name, _ := attr["name"].(string)
			login, _ := attr["login"].(bool)

			var roleList []string
			if roles, ok := attr["roles"].([]interface{}); ok {
				for _, role := range roles {
					if rs, ok := role.(string); ok {
						roleList = append(roleList, rs)
					}
				}
			}

			result[name] = entity.UserRole{
				Username: name,
				Login:    login,
				Roles:    roleList,
			}
		}
	}

	return result, raw, nil
}