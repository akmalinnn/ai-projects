package state

func diffRoles(oldRoles, newRoles []string) ([]string, []string) {
	oldMap := map[string]bool{}
	newMap := map[string]bool{}

	for _, r := range oldRoles {
		oldMap[r] = true
	}
	for _, r := range newRoles {
		newMap[r] = true
	}

	var added, removed []string

	for r := range newMap {
		if !oldMap[r] {
			added = append(added, r)
		}
	}

	for r := range oldMap {
		if !newMap[r] {
			removed = append(removed, r)
		}
	}

	return added, removed
}