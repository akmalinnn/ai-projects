package state

import (
	"encoding/json"
	"os"
	"path/filepath"
	"sort"
	"strings"
)

func (r *reader) GetHistory(env string) ([]StateMeta, error) {
	dir := "data/" + env

	files, err := os.ReadDir(dir)
	if err != nil {
		return nil, err
	}

	var states []StateMeta

	for _, f := range files {
		if !strings.Contains(f.Name(), "tfstate") {
			continue
		}

		path := filepath.Join(dir, f.Name())

		raw, err := os.ReadFile(path)
		if err != nil {
			continue
		}

		var data map[string]interface{}
		json.Unmarshal(raw, &data)

		serial := int(data["serial"].(float64))

		states = append(states, StateMeta{
			Serial: serial,
			Path:   path,
		})
	}

	sort.Slice(states, func(i, j int) bool {
		return states[i].Serial > states[j].Serial
	})

	return states, nil
}