package cmd

import (
	"context"
	"duke-services/internal/server"
	"duke-services/utils"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"syscall"
	"time"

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
		serverOpts := &utils.ServerOpts{
			Port:   8050,
			WebDir: filepath.Join(".", "web", "dist"),
		}

		servicesAlreadyUp := false
		fmt.Println("compose dir: ", utils.ComposeDir)
		utils.ComposeDir = LoadComposeDir()
		fmt.Println("compose dir: ", utils.ComposeDir)
		if utils.ComposeDir != "" {
			// Check if containers from this project are actually running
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

		// Create a new HTTP server
		srv := &http.Server{
			Addr: fmt.Sprintf(":%d", serverOpts.Port),
		}

		// Set up a Mux to handle routes
		mux := server.NewServer(serverOpts)

		// Set up the server
		srv.Handler = mux

		// if services are not already up, run the up command
		if !servicesAlreadyUp {
			upCmd.Run(upCmd, args) // Call the Run function of upCmd
		}

		// Channel to listen for OS signals
		quit := make(chan os.Signal, 1)
		// Register to receive interrupt and terminate signals
		signal.Notify(quit, os.Interrupt, syscall.SIGTERM)

		// Goroutine to start the server
		go func() {
			fmt.Printf("Starting web server on http://localhost:%d\n", serverOpts.Port)
			if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
				log.Fatalf("Error starting web server: %v", err)
			}
		}()

		// Block until we receive a signal
		<-quit
		log.Println("Shutting down gracefully...")

		// Create a context with a timeout for graceful shutdown
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()

		// Attempt to gracefully shut down the server
		if err := srv.Shutdown(ctx); err != nil {
			log.Printf("Web server forced to shutdown: %v", err)
		}

		log.Println("Web server stopped. Stopping Docker Compose services...")

		// Run the down command to stop Docker Compose services
		downCmd.Run(downCmd, args)

		log.Println("All services stopped and environment cleaned up.")
	},
}

func init() {
	rootCmd.AddCommand(runCmd)
}
