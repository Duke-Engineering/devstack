package utils

import (
	"os"
	"os/exec"
	"path/filepath"
	"strings"
)

// isCommandAvailable checks if a command is available in the system's PATH.
func IsCommandAvailable(command string) bool {
	_, err := exec.LookPath(command)
	return err == nil
}

// findExistingComposeDir tries to find the temporary directory created by the 'up' command.
// This is a basic implementation and might need refinement for more robust tracking.
var FindExistingComposeDir = func() (string, error) {
	entries, err := os.ReadDir(os.TempDir())
	if err != nil {
		return "", err
	}
	for _, entry := range entries {
		if entry.IsDir() && strings.HasPrefix(entry.Name(), "tester-compose") {
			return filepath.Join(os.TempDir(), entry.Name()), nil
		}
	}
	return "", nil
}
