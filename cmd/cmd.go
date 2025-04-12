package cmd

import (
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"sync"

	"github.com/gorilla/websocket"
)

var (
	composeDir string
	cfgFile    string
	stateFile  = filepath.Join(os.TempDir(), "duke-compose-state.json")
	upgrader   = websocket.Upgrader{
		CheckOrigin: func(r *http.Request) bool {
			return true // Allow all origins for now (for local development)
		},
	}

	logClients      = make(map[string]*websocket.Conn)
	logClientsMutex sync.Mutex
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

	return os.WriteFile(stateFile, data, 0644)
}

// LoadComposeDir loads the compose directory path from the state file
func LoadComposeDir() string {
	data, err := os.ReadFile(stateFile)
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
	return os.Remove(stateFile)
}
