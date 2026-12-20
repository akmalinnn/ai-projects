package state

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"tf-ui-viewer/pkg/entity"
)

// ── types ────────────────────────────────────────────────────────────────────

type tfState struct {
	Serial    int `json:"serial"`
	Resources []struct {
		Type      string `json:"type"`
		Instances []struct {
			Attributes struct {
				Name            string   `json:"name"`
				Login           bool     `json:"login"`
				Roles           []string `json:"roles"`
				Superuser       bool     `json:"superuser"`
				CreateDatabase  bool     `json:"create_database"`
				Replication     bool     `json:"replication"`
				Inherit         bool     `json:"inherit"`
				ConnectionLimit int      `json:"connection_limit"`
				ValidUntil      string   `json:"valid_until"`
			} `json:"attributes"`
		} `json:"instances"`
	} `json:"resources"`
}

// ── Service interface ───────────────────────────────────────────────────────

type Service interface {
	LoadLatestState(dir string) (*StateResult, error)
	Read(ctx context.Context, path string) (map[string]entity.UserRole, map[string]interface{}, error)
	Search(env string, query string, sortBy string, order string) ([]entity.UserRole, error)
	GetStateBySerial(env string, serial int) (*StateResult, error)
	GetHistory(env string) ([]StateMeta, error)
	Diff(env string, from, to int) (*DiffResult, error)
}

// ── service struct (implements Service + Reader) ─────────────────────────────

type service struct {
	basePath string
}

func NewService(basePath string) Service {
	return &service{basePath: basePath}
}

func (s *service) Read(_ context.Context, path string) (map[string]entity.UserRole, map[string]interface{}, error) {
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
	for _, r := range resources {
		res, _ := r.(map[string]interface{})
		if res["type"] != "postgresql_role" {
			continue
		}

		instances, _ := res["instances"].([]interface{})
		for _, inst := range instances {
			instMap, _ := inst.(map[string]interface{})
			attr, _ := instMap["attributes"].(map[string]interface{})

			name, _ := attr["name"].(string)
			login, _ := attr["login"].(bool)
			superuser, _ := attr["superuser"].(bool)
			createDatabase, _ := attr["create_database"].(bool)
			replication, _ := attr["replication"].(bool)
			inherit, _ := attr["inherit"].(bool)
			validUntil, _ := attr["valid_until"].(string)

			var connLimit int
			if connLimitVal, ok := attr["connection_limit"]; ok {
				if fl, ok := connLimitVal.(float64); ok {
					connLimit = int(fl)
				}
			}

			var roleList []string
			if roles, ok := attr["roles"].([]interface{}); ok {
				for _, role := range roles {
					if rs, ok := role.(string); ok {
						roleList = append(roleList, rs)
					}
				}
			}

			result[name] = entity.UserRole{
				Username:        name,
				Login:           login,
				Roles:           roleList,
				Superuser:       superuser,
				CreateDatabase:  createDatabase,
				Replication:     replication,
				Inherit:         inherit,
				ConnectionLimit: connLimit,
				ValidUntil:      validUntil,
			}
		}
	}

	return result, raw, nil
}

func (s *service) LoadLatestState(dir string) (*StateResult, error) {
	return LoadLatestState(dir)
}

func (s *service) GetStateBySerial(env string, serial int) (*StateResult, error) {
	dir := s.basePath + "/" + env
	return LoadStateBySerial(dir, serial)
}

func (s *service) Search(env, query, sortBy, order string) ([]entity.UserRole, error) {
	r := &reader{}
	return r.Search(env, query, sortBy, order)
}

func (s *service) GetHistory(env string) ([]StateMeta, error) {
	r := &reader{}
	return r.GetHistory(env)
}

func (s *service) Diff(env string, from, to int) (*DiffResult, error) {
	r := &reader{}
	return r.Diff(env, from, to)
}

func LoadLatestState(dir string) (*StateResult, error) {
	latestFile, err := FindLatestState(dir)
	if err != nil {
		return nil, err
	}
	return ParseState(latestFile)
}

func FindLatestState(dir string) (string, error) {
	files, err := os.ReadDir(dir)
	if err != nil {
		return "", err
	}

	var latestFile string
	maxSerial := -1

	for _, f := range files {
		if f.IsDir() {
			continue
		}

		name := f.Name()
		if !(filepath.Ext(name) == ".tfstate" || strings.HasSuffix(name, ".tfstate.backup") || filepath.Ext(name) == ".backup") {
			continue
		}

		fullPath := filepath.Join(dir, name)
		data, err := os.ReadFile(fullPath)
		if err != nil {
			continue
		}

		var meta struct {
			Serial int `json:"serial"`
		}
		if err := json.Unmarshal(data, &meta); err != nil {
			continue
		}

		if meta.Serial > maxSerial {
			maxSerial = meta.Serial
			latestFile = fullPath
		}
	}

	if latestFile == "" {
		return "", os.ErrNotExist
	}

	return latestFile, nil
}

func LoadStateBySerial(dir string, serial int) (*StateResult, error) {
	stateFile, err := FindStateBySerial(dir, serial)
	if err != nil {
		return nil, err
	}
	return ParseState(stateFile)
}

func FindStateBySerial(dir string, serial int) (string, error) {
	files, err := os.ReadDir(dir)
	if err != nil {
		return "", err
	}

	for _, f := range files {
		if f.IsDir() {
			continue
		}

		name := f.Name()
		if !(filepath.Ext(name) == ".tfstate" || strings.HasSuffix(name, ".tfstate.backup") || filepath.Ext(name) == ".backup") {
			continue
		}

		fullPath := filepath.Join(dir, name)
		data, err := os.ReadFile(fullPath)
		if err != nil {
			continue
		}

		var raw struct {
			Serial int `json:"serial"`
		}
		if err := json.Unmarshal(data, &raw); err != nil {
			continue
		}

		if raw.Serial == serial {
			return fullPath, nil
		}
	}

	return "", fmt.Errorf("state serial %d not found in %s", serial, dir)
}

func ParseState(filePath string) (*StateResult, error) {
	file, err := os.ReadFile(filePath)
	if err != nil {
		return nil, err
	}

	var st tfState
	if err := json.Unmarshal(file, &st); err != nil {
		return nil, err
	}

	var users []entity.UserRole
	for _, r := range st.Resources {
		if r.Type != "postgresql_role" {
			continue
		}
		for _, inst := range r.Instances {
			attr := inst.Attributes
			users = append(users, entity.UserRole{
				Username:        attr.Name,
				Roles:           attr.Roles,
				Login:           attr.Login,
				Superuser:       attr.Superuser,
				CreateDatabase:  attr.CreateDatabase,
				Replication:     attr.Replication,
				Inherit:         attr.Inherit,
				ConnectionLimit: attr.ConnectionLimit,
				ValidUntil:      attr.ValidUntil,
			})
		}
	}

	return &StateResult{Serial: st.Serial, Users: users}, nil
}

func SortUsers(users []entity.UserRole, sortBy, order string) {
	sortBy = strings.ToLower(sortBy)
	order = strings.ToLower(order)

	sort.Slice(users, func(i, j int) bool {
		switch sortBy {
		case "name":
			if users[i].Username == users[j].Username {
				return len(users[i].Roles) > len(users[j].Roles)
			}
			if order == "desc" {
				return users[i].Username > users[j].Username
			}
			return users[i].Username < users[j].Username
		case "roles":
			if len(users[i].Roles) == len(users[j].Roles) {
				return users[i].Username < users[j].Username
			}
			if order == "asc" {
				return len(users[i].Roles) < len(users[j].Roles)
			}
			return len(users[i].Roles) > len(users[j].Roles)
		default:
			if len(users[i].Roles) == len(users[j].Roles) {
				return users[i].Username < users[j].Username
			}
			return len(users[i].Roles) > len(users[j].Roles)
		}
	})
}
