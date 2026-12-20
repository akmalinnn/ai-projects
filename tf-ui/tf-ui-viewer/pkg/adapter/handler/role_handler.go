package handler

import (
	"context"
	"fmt"
	"sort"
	"strconv"
	"strings"
	"time"

	"tf-ui-viewer/pkg/entity"
	appconfig "tf-ui-viewer/pkg/infrastructure/config"
	"tf-ui-viewer/pkg/module/state"

	"github.com/gofiber/fiber/v2"
)

type RoleHandler struct {
	storageHandler *StorageHandler
}

type Handler struct {
	storageHandler *StorageHandler
}

const noStorageConnectedMessage = "no storage backend configured; set TF_UI_STORAGE_* or STORAGE_* values in .env"

func NewRoleHandler(sh *StorageHandler) *RoleHandler {
	return &RoleHandler{storageHandler: sh}
}

func NewHandler(sh *StorageHandler) *Handler {
	return &Handler{storageHandler: sh}
}

// GET /api/roles?env=sit
func (h *RoleHandler) GetRoles(c *fiber.Ctx) error {
	env := c.Query("env", "sit")
	selection := readDBSelection(c, env)

	client := h.storageHandler.GetClient()
	if client == nil {
		return c.Status(503).JSON(fiber.Map{"error": noStorageConnectedMessage})
	}

	ctx, cancel := context.WithTimeout(c.Context(), 30*time.Second)
	defer cancel()

	tfState, err := client.GetLatestTFState(ctx, env)
	if err != nil {
		return writeStorageError(c, err)
	}

	return c.JSON(buildStateResult(tfState, selection))
}

// GET /api/roles/user?env=sit&username=alice
func (h *RoleHandler) GetUser(c *fiber.Ctx) error {
	env := c.Query("env", "sit")
	selection := readDBSelection(c, env)
	username := c.Query("username")

	if username == "" {
		return c.Status(400).JSON(fiber.Map{"error": "username is required"})
	}

	client := h.storageHandler.GetClient()
	if client == nil {
		return c.Status(503).JSON(fiber.Map{"error": noStorageConnectedMessage})
	}

	ctx, cancel := context.WithTimeout(c.Context(), 30*time.Second)
	defer cancel()

	tfState, err := client.GetLatestTFState(ctx, env)
	if err != nil {
		return writeStorageError(c, err)
	}

	users, _ := extractUserRolesFromTFState(tfState, selection)
	q := strings.ToLower(username)
	for _, u := range users {
		if strings.ToLower(u.Username) == q {
			return c.JSON(&u)
		}
	}
	return c.Status(404).JSON(fiber.Map{"error": fmt.Sprintf("user %q not found in env %q", username, env)})
}

// GET /api/search?env=sit&q=admin
func (h *Handler) Search(c *fiber.Ctx) error {
	env := c.Query("env")
	selection := readDBSelection(c, env)
	q := c.Query("q")
	sortBy := c.Query("sort", "name")
	order := c.Query("order", "asc")

	client := h.storageHandler.GetClient()
	if client == nil {
		return c.Status(503).JSON(fiber.Map{"error": noStorageConnectedMessage})
	}

	ctx, cancel := context.WithTimeout(c.Context(), 30*time.Second)
	defer cancel()

	tfState, err := client.GetLatestTFState(ctx, env)
	if err != nil {
		return writeStorageError(c, err)
	}

	users, _ := extractUserRolesFromTFState(tfState, selection)
	query := strings.ToLower(q)
	var filtered []entity.UserRole
	for _, u := range users {
		if strings.Contains(strings.ToLower(u.Username), query) ||
			containsRole(u.Roles, query) {
			filtered = append(filtered, u)
		}
	}
	state.SortUsers(filtered, sortBy, order)
	return c.JSON(filtered)
}

// GET /api/history?env=sit
func (h *Handler) History(c *fiber.Ctx) error {
	env := c.Query("env")

	client := h.storageHandler.GetClient()
	if client == nil {
		return c.Status(503).JSON(fiber.Map{"error": noStorageConnectedMessage})
	}

	ctx, cancel := context.WithTimeout(c.Context(), 30*time.Second)
	defer cancel()

	states, err := client.GetAllTFStates(ctx, env)
	if err != nil {
		return writeStorageError(c, err)
	}

	var metas []state.StateMeta
	for _, st := range states {
		metas = append(metas, state.StateMeta{
			Serial: st.Serial,
			Path:   st.SourceKey,
		})
	}
	return c.JSON(metas)
}

// GET /api/diff?env=sit&from=1&to=2
func (h *Handler) Diff(c *fiber.Ctx) error {
	env := c.Query("env")
	selection := readDBSelection(c, env)
	from, _ := strconv.Atoi(c.Query("from"))
	to, _ := strconv.Atoi(c.Query("to"))

	client := h.storageHandler.GetClient()
	if client == nil {
		return c.Status(503).JSON(fiber.Map{"error": noStorageConnectedMessage})
	}

	ctx, cancel := context.WithTimeout(c.Context(), 30*time.Second)
	defer cancel()

	fromState, err := client.GetTFStateBySerial(ctx, env, from)
	if err != nil {
		return writeStorageError(c, err)
	}
	toState, err := client.GetTFStateBySerial(ctx, env, to)
	if err != nil {
		return writeStorageError(c, err)
	}

	fromUsers, _ := extractUserRolesFromTFState(fromState, selection)
	toUsers, _ := extractUserRolesFromTFState(toState, selection)

	result := buildDiff(userRoleMap(fromUsers), userRoleMap(toUsers))
	return c.JSON(result)
}

// GET /api/users?env=sit&sort=roles&order=desc
func (h *Handler) Users(c *fiber.Ctx) error {
	env := c.Query("env", "sit")
	selection := readDBSelection(c, env)
	sortBy := c.Query("sort", "name")
	order := c.Query("order", "asc")

	client := h.storageHandler.GetClient()
	if client == nil {
		return c.Status(503).JSON(fiber.Map{"error": noStorageConnectedMessage})
	}

	ctx, cancel := context.WithTimeout(c.Context(), 30*time.Second)
	defer cancel()

	tfState, err := client.GetLatestTFState(ctx, env)
	if err != nil {
		return writeStorageError(c, err)
	}

	users, _ := extractUserRolesFromTFState(tfState, selection)
	state.SortUsers(users, sortBy, order)
	return c.JSON(users)
}

// GET /api/state?env=sit&serial=123
func (h *Handler) State(c *fiber.Ctx) error {
	env := c.Query("env", "sit")
	selection := readDBSelection(c, env)
	serial, err := strconv.Atoi(c.Query("serial"))
	if err != nil || serial <= 0 {
		return c.Status(400).JSON(fiber.Map{"error": "serial is required and must be positive"})
	}

	client := h.storageHandler.GetClient()
	if client == nil {
		return c.Status(503).JSON(fiber.Map{"error": noStorageConnectedMessage})
	}

	ctx, cancel := context.WithTimeout(c.Context(), 30*time.Second)
	defer cancel()

	tfState, err := client.GetTFStateBySerial(ctx, env, serial)
	if err != nil {
		return writeStorageError(c, err)
	}

	return c.JSON(buildStateResult(tfState, selection))
}

// GET /api/state/latest?env=sit
func (h *Handler) LatestState(c *fiber.Ctx) error {
	env := c.Query("env", "sit")

	client := h.storageHandler.GetClient()
	if client == nil {
		return c.Status(503).JSON(fiber.Map{"error": noStorageConnectedMessage})
	}

	ctx, cancel := context.WithTimeout(c.Context(), 30*time.Second)
	defer cancel()

	summary, err := client.GetLatestTFStateSummary(ctx, env)
	if err != nil {
		return writeStorageError(c, err)
	}

	return c.JSON(fiber.Map{
		"serial":      summary.Serial,
		"source_key":  summary.SourceKey,
		"source_name": summary.SourceName,
	})
}

// extractUserRolesFromTFState pulls postgresql_role users from a parsed TFState.
func extractUserRolesFromTFState(tfState *entity.TFState, selection dbSelection) ([]entity.UserRole, []entity.DBTarget) {
	var users []entity.UserRole
	targets := make(map[string]entity.DBTarget)
	serviceLabels := appconfig.LoadServiceLabelsFromEnv()

	for _, r := range tfState.Resources {
		if r.Type != "postgresql_role" {
			continue
		}

		target := extractDBTarget(r.Name, serviceLabels)
		if target.Label != "" {
			targets[target.Label] = target
		}
		if !matchesDBSelection(target, selection) {
			continue
		}

		for _, inst := range r.Instances {
			users = append(users, buildUserRoleFromTFAttributes(inst.Attributes, target))
		}
	}

	return users, sortedDBTargets(targets)
}

func buildUserRoleFromTFAttributes(attr map[string]interface{}, target entity.DBTarget) entity.UserRole {
	name, _ := attr["name"].(string)
	login, _ := attr["login"].(bool)
	superuser, _ := attr["superuser"].(bool)
	createDatabase, _ := attr["create_database"].(bool)
	replication, _ := attr["replication"].(bool)
	inherit, _ := attr["inherit"].(bool)
	validUntil, _ := attr["valid_until"].(string)

	return entity.UserRole{
		ID:              buildUserID(name, target),
		Username:        name,
		Roles:           readStringSlice(attr["roles"]),
		Login:           login,
		DatabaseIP:      target.IP,
		DatabasePort:    target.Port,
		Service:         target.Service,
		Superuser:       superuser,
		CreateDatabase:  createDatabase,
		Replication:     replication,
		Inherit:         inherit,
		ConnectionLimit: readConnectionLimit(attr["connection_limit"]),
		ValidUntil:      validUntil,
	}
}

func readStringSlice(value interface{}) []string {
	items, ok := value.([]interface{})
	if !ok {
		return nil
	}

	result := make([]string, 0, len(items))
	for _, item := range items {
		text, ok := item.(string)
		if ok {
			result = append(result, text)
		}
	}

	return result
}

func readConnectionLimit(value interface{}) int {
	floatValue, ok := value.(float64)
	if !ok {
		return 0
	}

	return int(floatValue)
}

// containsRole checks if any role in the list contains the query substring.
func containsRole(roles []string, query string) bool {
	for _, r := range roles {
		if strings.Contains(strings.ToLower(r), query) {
			return true
		}
	}
	return false
}

// userRoleMap converts a slice of UserRole to a map keyed by username.
func userRoleMap(users []entity.UserRole) map[string]entity.UserRole {
	m := make(map[string]entity.UserRole, len(users))
	for _, u := range users {
		key := u.ID
		if key == "" {
			key = u.Username
		}
		m[key] = u
	}
	return m
}

// buildDiff computes added, removed, and changed users between two role maps.
func buildDiff(fromUsers, toUsers map[string]entity.UserRole) *state.DiffResult {
	result := &state.DiffResult{}

	for name, oldUser := range fromUsers {
		newUser, ok := toUsers[name]
		if !ok {
			result.RemovedUsers = append(result.RemovedUsers, oldUser)
			continue
		}

		added, removed := diffRoleSlices(oldUser.Roles, newUser.Roles)
		if len(added) > 0 || len(removed) > 0 {
			result.ChangedUsers = append(result.ChangedUsers, state.UserDiff{
				ID:           oldUser.ID,
				Username:     oldUser.Username,
				DatabaseIP:   oldUser.DatabaseIP,
				DatabasePort: oldUser.DatabasePort,
				Service:      oldUser.Service,
				Added:        added,
				Removed:      removed,
			})
		}
	}

	for name, newUser := range toUsers {
		if _, ok := fromUsers[name]; !ok {
			result.AddedUsers = append(result.AddedUsers, newUser)
		}
	}

	return result
}

type dbSelection struct {
	IP   string
	Port string
}

func buildStateResult(tfState *entity.TFState, selection dbSelection) *state.StateResult {
	users, targets := extractUserRolesFromTFState(tfState, selection)

	return &state.StateResult{
		Serial:    tfState.Serial,
		Users:     users,
		DBTargets: targets,
	}
}

func readDBSelection(c *fiber.Ctx, env string) dbSelection {
	if !strings.EqualFold(strings.TrimSpace(env), "prod") {
		return dbSelection{}
	}

	return dbSelection{
		IP:   strings.TrimSpace(c.Query("ip")),
		Port: strings.TrimSpace(c.Query("port")),
	}
}

func extractDBTarget(resourceName string, serviceLabels map[string]string) entity.DBTarget {
	parts := strings.Split(strings.TrimSpace(resourceName), "_")
	if len(parts) < 3 {
		return entity.DBTarget{}
	}

	ip := parts[len(parts)-2]
	port := parts[len(parts)-1]
	if !isDigitsOnly(ip) || !isDigitsOnly(port) {
		return entity.DBTarget{}
	}

	return entity.DBTarget{
		IP:      ip,
		Port:    port,
		Label:   ip + "_" + port,
		Service: strings.TrimSpace(serviceLabels[ip+"_"+port]),
	}
}

func matchesDBSelection(target entity.DBTarget, selection dbSelection) bool {
	if selection.IP == "" && selection.Port == "" {
		return true
	}
	if target.IP == "" && target.Port == "" {
		return false
	}
	if selection.IP != "" && target.IP != selection.IP {
		return false
	}
	if selection.Port != "" && target.Port != selection.Port {
		return false
	}

	return true
}

func sortedDBTargets(targets map[string]entity.DBTarget) []entity.DBTarget {
	if len(targets) == 0 {
		return nil
	}

	result := make([]entity.DBTarget, 0, len(targets))
	for _, target := range targets {
		result = append(result, target)
	}

	sort.Slice(result, func(i, j int) bool {
		if result[i].IP == result[j].IP {
			return result[i].Port < result[j].Port
		}
		return result[i].IP < result[j].IP
	})

	return result
}

func buildUserID(username string, target entity.DBTarget) string {
	if target.IP == "" || target.Port == "" {
		return username
	}

	return username + "@" + target.IP + ":" + target.Port
}

func isDigitsOnly(value string) bool {
	if value == "" {
		return false
	}

	for _, char := range value {
		if char < '0' || char > '9' {
			return false
		}
	}

	return true
}

// diffRoleSlices returns roles added and removed between old and new slices.
func diffRoleSlices(oldRoles, newRoles []string) (added, removed []string) {
	oldSet := make(map[string]bool, len(oldRoles))
	for _, r := range oldRoles {
		oldSet[r] = true
	}
	newSet := make(map[string]bool, len(newRoles))
	for _, r := range newRoles {
		newSet[r] = true
	}

	for _, r := range newRoles {
		if !oldSet[r] {
			added = append(added, r)
		}
	}
	for _, r := range oldRoles {
		if !newSet[r] {
			removed = append(removed, r)
		}
	}
	return
}
