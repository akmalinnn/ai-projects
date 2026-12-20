package entity

// TFState represents a parsed Terraform state file.
type TFState struct {
	Serial     int              `json:"serial"`
	Resources  []TFResource     `json:"resources"`
	SourceKey  string           `json:"source_key,omitempty"`
	SourceName string           `json:"source_name,omitempty"`
}

// TFResource represents a single resource in a Terraform state file.
type TFResource struct {
	Type      string       `json:"type"`
	Name      string       `json:"name"`
	Instances []TFInstance  `json:"instances"`
}

// TFInstance represents an instance of a Terraform resource.
type TFInstance struct {
	Attributes map[string]interface{} `json:"attributes"`
}
