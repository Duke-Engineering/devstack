package cmd

import (
	"duke-services/internal/config"
	"duke-services/utils"
	"fmt"
	"log"
	"os"
	"os/exec"
	"path/filepath"

	"github.com/spf13/cobra"
)

var upCmd = &cobra.Command{
	Use:   "up",
	Short: "Spin up the microservice environment using Docker Compose",
	Run: func(cmd *cobra.Command, args []string) {
		if !utils.IsCommandAvailable("docker") {
			fmt.Println("Error: Docker is not installed or not in your PATH.")
			fmt.Println("Please install Docker to use this feature.")
			os.Exit(1)
			return
		}

		if !utils.IsCommandAvailable("docker-compose") {
			fmt.Println("Error: Docker Compose is not installed or not in your PATH.")
			fmt.Println("Please install Docker Compose to use this feature.")
			os.Exit(1)
			return
		}

		if utils.CfgFile == "" {
			fmt.Println("Please specify a configuration file using the --config flag.")
			return
		}
		cfg, err := config.LoadConfig(utils.CfgFile)
		if err != nil {
			log.Fatalf("Error loading configuration: %v", err)
		}

		yamlContent, err := cfg.GenerateDockerComposeYAML()
		if err != nil {
			log.Fatalf("Error generating docker-compose.yml: %v", err)
		}

		tempDir, err := os.MkdirTemp("", "tester-compose")
		if err != nil {
			log.Fatalf("Error creating temporary directory: %v", err)
		}

		utils.ComposeDir = tempDir // Store the temporary directory path

		// Save the compose directory path to the state file
		if err := SaveComposeDir(utils.ComposeDir); err != nil {
			log.Printf("Warning: Failed to save compose directory path: %v", err)
		}

		fmt.Println("Compose directory:", utils.ComposeDir) // Debugging line

		composeFile := filepath.Join(tempDir, "docker-compose.yml")
		err = os.WriteFile(composeFile, []byte(yamlContent), 0644)
		if err != nil {
			log.Fatalf("Error writing docker-compose.yml: %v", err)
		}

		fmt.Println("Starting microservices using Docker Compose...")
		dockerComposeUpCmd := exec.Command("docker-compose", "-f", composeFile, "up", "-d")
		dockerComposeUpCmd.Stdout = os.Stdout
		dockerComposeUpCmd.Stderr = os.Stderr
		err = dockerComposeUpCmd.Run()
		if err != nil {
			log.Fatalf("Error running docker-compose up: %v", err)
		}
		fmt.Println("Microservices started in the background.")
	},
}

func init() {
	rootCmd.AddCommand(upCmd)
}
