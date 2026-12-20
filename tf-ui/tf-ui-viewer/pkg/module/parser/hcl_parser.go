package parser

import (
	"fmt"

	"tf-ui-viewer/pkg/entity"

	"github.com/hashicorp/hcl/v2"
	"github.com/hashicorp/hcl/v2/hclparse"
)

func ParseUserRoles(filePath string) ([]entity.UserRole, error) {
	parser := hclparse.NewParser()

	file, diags := parser.ParseHCLFile(filePath)
	if diags.HasErrors() {
		return nil, fmt.Errorf(diags.Error())
	}

	// Define schema for Terraform resource
	schema := &hcl.BodySchema{
		Blocks: []hcl.BlockHeaderSchema{
			{
				Type:       "resource",
				LabelNames: []string{"type", "name"},
			},
		},
	}

	content, diags := file.Body.Content(schema)
	if diags.HasErrors() {
		return nil, fmt.Errorf(diags.Error())
	}

	var results []entity.UserRole

	for _, block := range content.Blocks {
		if block.Labels[0] != "postgresql_role" {
			continue
		}
		results = append(results, parseUserRoleBlock(block))
	}

	return results, nil
}

func parseUserRoleBlock(block *hcl.Block) entity.UserRole {
	attrs, _ := block.Body.JustAttributes()

	username := block.Labels[1]
	if attr, ok := attrs["name"]; ok {
		val, _ := attr.Expr.Value(nil)
		username = val.AsString()
	}

	var login bool
	if attr, ok := attrs["login"]; ok {
		val, _ := attr.Expr.Value(nil)
		login = val.True()
	}

	var roles []string
	if attr, ok := attrs["roles"]; ok {
		val, _ := attr.Expr.Value(nil)
		if val.Type().IsTupleType() || val.Type().IsListType() {
			for _, v := range val.AsValueSlice() {
				roles = append(roles, v.AsString())
			}
		}
	}

	return entity.UserRole{
		Username: username,
		Roles:    roles,
		Login:    login,
	}
}
