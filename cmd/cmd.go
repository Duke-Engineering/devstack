package cmd

import (
	"encoding/json"
	"os"

	"duke-services/utils"
)

// SaveComposeDir saves the compose directory path to a state file
func SaveComposeDir(dir string) error {
	state := struct {
		ComposeDir string `json:"compose_dir"`
	}{
		ComposeDir: dir,
	}

	data, err := json.Marshal(state)
	if err != nil {
		return err
	}

	return os.WriteFile(utils.StateFile, data, 0644)
}

// LoadComposeDir loads the compose directory path from the state file
func LoadComposeDir() string {
	data, err := os.ReadFile(utils.StateFile)
	if err != nil {
		return ""
	}

	var state struct {
		ComposeDir string `json:"compose_dir"`
	}

	if err := json.Unmarshal(data, &state); err != nil {
		return ""
	}

	return state.ComposeDir
}

// ClearComposeDir removes the state file
func ClearComposeDir() error {
	return os.Remove(utils.StateFile)
}
