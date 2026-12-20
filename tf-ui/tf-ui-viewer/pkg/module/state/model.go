package state

import "tf-ui-viewer/pkg/entity"

type StateSnapshot struct {
	Users  map[string]entity.UserRole `json:"users"`
	Serial int                        `json:"serial"`
}

type StateMeta struct {
	Serial int    `json:"serial"`
	Path   string `json:"path"`
}

type StateResult struct {
	Serial    int               `json:"serial"`
	Users     []entity.UserRole `json:"users"`
	DBTargets []entity.DBTarget `json:"db_targets,omitempty"`
}

type DiffResult struct {
	AddedUsers   []entity.UserRole `json:"added_users"`
	RemovedUsers []entity.UserRole `json:"removed_users"`
	ChangedUsers []UserDiff        `json:"changed_users"`
}

type UserDiff struct {
	ID           string   `json:"id,omitempty"`
	Username     string   `json:"username"`
	DatabaseIP   string   `json:"db_ip,omitempty"`
	DatabasePort string   `json:"db_port,omitempty"`
	Service      string   `json:"service,omitempty"`
	Added        []string `json:"added_roles"`
	Removed      []string `json:"removed_roles"`
}
