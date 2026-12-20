package entity

type DBTarget struct {
	IP      string `json:"ip"`
	Port    string `json:"port"`
	Label   string `json:"label"`
	Service string `json:"service,omitempty"`
}

type UserRole struct {
	ID              string   `json:"id,omitempty"`
	Username        string   `json:"username"`
	Roles           []string `json:"roles"`
	Login           bool     `json:"login"`
	DatabaseIP      string   `json:"db_ip,omitempty"`
	DatabasePort    string   `json:"db_port,omitempty"`
	Service         string   `json:"service,omitempty"`
	Superuser       bool     `json:"superuser,omitempty"`
	CreateDatabase  bool     `json:"create_database,omitempty"`
	Replication     bool     `json:"replication,omitempty"`
	Inherit         bool     `json:"inherit,omitempty"`
	ConnectionLimit int      `json:"connection_limit,omitempty"`
	ValidUntil      string   `json:"valid_until,omitempty"`
}

type RoleView struct {
	Name       string   `json:"name"`
	Login      bool     `json:"login"`
	TfRoles    []string `json:"tf_roles"`
	StateRoles []string `json:"state_roles"`
}
