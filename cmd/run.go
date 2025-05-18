package cmd

import (
	"duke-services/utils"
	"fmt"
	"log"
	"os"
	"os/signal"
	"syscall"

	"github.com/spf13/cobra"
)

var runCmd = &cobra.Command{
	Use:   "run",
	Short: "Start the web interface and manage Docker Compose environment",
	Long: `This command orchestrates the microservice environment:
- If Docker Compose services are not running, it will run 'up'.
- Then, it starts the web interface.
- On Ctrl+C, it gracefully stops the web server and then runs 'down' to stop and clean up services.`,
	Run: func(cmd *cobra.Command, args []string) {

		servicesAlreadyUp := false
		fmt.Println("compose dir: ", utils.ComposeDir)
		utils.ComposeDir = LoadComposeDir()
		fmt.Println("compose dir: ", utils.ComposeDir)
		if utils.ComposeDir != "" {
			// Check if containers from this project are actually running
			// This is more robust than just checking if composeDir exists.
			if utils.CheckDockerComposeStatus(utils.ComposeDir) {
				fmt.Println("Docker Compose services appear to be already running.")
				servicesAlreadyUp = true
			} else {
				fmt.Println("Existing Docker Compose environment found but services are not running. Attempting to bring them up...")
				// Force cleanup before bringing up if it's not truly active
				if err := os.RemoveAll(utils.ComposeDir); err != nil {
					log.Printf("Warning: Could not clean up old compose directory %s: %v", utils.ComposeDir, err)
				}
				utils.ComposeDir = "" // Reset to trigger new 'up'
			}
		}
		// if services are not already up, run the up command
		if !servicesAlreadyUp {
			upCmd.Run(upCmd, args) // Call the Run function of upCmd
			// after up, run the web command
			webCmd.Run(webCmd, args) // Call the Run function of webCmd
		}

		// if services are already up, run the web command
		if servicesAlreadyUp {
			webCmd.Run(webCmd, args) // Call the Run function of webCmd
		}

		// if ctrl+c, run the down command
		c := make(chan os.Signal, 1)
		signal.Notify(c, os.Interrupt, syscall.SIGTERM)

		// wait for the signal
		<-c
		// --- Run the `down` command logic ---
		fmt.Println("Stopping and cleaning up Docker Compose services...")
		downCmd.Run(downCmd, args) // Call the Run function of downCmd

		fmt.Println("All services stopped and environment cleaned up.")
	},
}

func init() {
	rootCmd.AddCommand(runCmd)
}
