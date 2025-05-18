package cmd

import (
	"duke-services/utils"
	"fmt"
	"log"
	"os"
	"os/exec"
	"path/filepath"

	"github.com/spf13/cobra"
)

var downCmd = &cobra.Command{
	Use:   "down",
	Short: "Stop the microservice environment using Docker Compose",
	Run: func(cmd *cobra.Command, args []string) {
		if !utils.IsCommandAvailable("docker-compose") {
			fmt.Println("Error: Docker Compose is not installed or not in your PATH.")
			fmt.Println("Please install Docker Compose to use this feature.")
			os.Exit(1)
			return
		}

		// Load the compose directory path from the state file
		utils.ComposeDir = LoadComposeDir()

		if utils.ComposeDir == "" {
			fmt.Println("No active Docker Compose environment found.")
			return
		}

		composeFile := filepath.Join(utils.ComposeDir, "docker-compose.yml")
		fmt.Println("Stopping microservices using Docker Compose...")
		dockerComposeDownCmd := exec.Command("docker-compose", "-f", composeFile, "down")
		dockerComposeDownCmd.Stdout = os.Stdout
		dockerComposeDownCmd.Stderr = os.Stderr
		err := dockerComposeDownCmd.Run()
		if err != nil {
			log.Fatalf("Error running docker-compose down: %v", err)
		}
		defer os.RemoveAll(utils.ComposeDir) // Clean up temporary directory
		utils.ComposeDir = ""                // Reset the compose directory

		// Clear the state file
		if err := ClearComposeDir(); err != nil {
			log.Printf("Warning: Failed to clear compose directory state: %v", err)
		}

		fmt.Println("Microservices stopped.")
	},
}

func init() {
	rootCmd.AddCommand(downCmd)
}
