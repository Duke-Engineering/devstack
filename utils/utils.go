package utils

import (
	"fmt"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
)

var (
	ComposeDir string
	CfgFile    string
	StateFile  = filepath.Join(os.TempDir(), "duke-compose-state.json")
)

type ServerOpts struct {
	Port   int
	WebDir string
}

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

// checkDockerComposeStatus checks if Docker Compose services are running within the given directory.
// It does this by checking if the project's containers are 'running'.
func CheckDockerComposeStatus(composeProjectDir string) bool {
	// Derive project name from directory, similar to docker-compose's default
	projectName := filepath.Base(composeProjectDir)

	fmt.Println("Project name:", projectName)

	// List containers belonging to this project and check their status
	cmd := exec.Command("docker-compose", "-f", filepath.Join(composeProjectDir, "docker-compose.yml"), "ps", "-q")
	output, err := cmd.Output()
	if err != nil {
		// If `docker-compose ps` fails, it likely means services are not up or compose file is invalid.
		// log.Printf("Debug: docker-compose ps -q failed: %v", err) // Uncomment for debugging
		return false
	}
	containerIDs := strings.Fields(string(output))
	if len(containerIDs) == 0 {
		return false // No containers found for this project
	}

	// For each container ID, check its status
	for _, id := range containerIDs {
		// docker inspect -f '{{.State.Status}}' <container_id>
		inspectCmd := exec.Command("docker", "inspect", "-f", "{{.State.Status}}", id)
		statusOutput, err := inspectCmd.Output()
		if err != nil {
			log.Printf("Warning: Could not inspect container %s: %v", id, err)
			continue // Skip this container if inspection fails
		}
		status := strings.TrimSpace(string(statusOutput))
		if status == "running" {
			return true // At least one service is running, consider project up
		}
	}
	return false // No running containers found for the project
}
