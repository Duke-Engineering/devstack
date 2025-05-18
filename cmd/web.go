package cmd

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"syscall"
	"time"

	"duke-services/internal/controllers"
	"duke-services/utils"

	"github.com/spf13/cobra"
)

var webCmd = &cobra.Command{
	Use:   "web",
	Short: "Start the web interface for the microservice tester",
	Long:  `Starts an HTTP server to serve the web-based GUI.`,
	Run: func(cmd *cobra.Command, args []string) {
		// Load the compose directory path from the state file
		utils.ComposeDir = LoadComposeDir()
		webDir := filepath.Join(".", "web", "dist")

		// Create a new HTTP server
		srv := &http.Server{
			Addr: ":8050",
		}

		// Set up a Mux to handle routes
		mux := http.NewServeMux()

		// Handler for serving static files
		spa := controllers.SpaHandler{StaticPath: webDir, IndexPath: "index.html"}
		mux.Handle("/", spa)

		// Handler for serving service configurations
		mux.HandleFunc("/api/config/services", controllers.GetServices)

		// Handler for serving service statuses
		mux.HandleFunc("/api/services/status", controllers.GetServiceStatus)

		// Handler for starting a single service
		mux.HandleFunc("/api/services/start", controllers.StartService)

		// Handler for stopping a single service
		mux.HandleFunc("/api/services/stop", controllers.StopService)

		// Handler for starting all services
		mux.HandleFunc("/api/services/startall", controllers.StartAllServices)

		// Handler for stopping all services
		mux.HandleFunc("/api/services/stopall", controllers.StopAllServices)

		// Handler for getting the configuration file
		mux.HandleFunc("/api/config/get", controllers.GetConfig)

		// Handler for saving the configuration file
		mux.HandleFunc("/api/config/save", controllers.SaveConfig)

		// WebSocket handler for logs
		mux.HandleFunc("/ws/logs", controllers.LogsWebSocket)

		// Set up the server
		srv.Handler = mux

		// Channel to listen for OS signals
		quit := make(chan os.Signal, 1)
		// Register to receive interrupt and terminate signals
		signal.Notify(quit, os.Interrupt, syscall.SIGTERM)

		// Goroutine to start the server
		go func() {
			fmt.Println("Starting web server on http://localhost:8050")
			if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
				log.Fatalf("Error starting web server: %v", err)
			}
		}()

		// Block until we receive a signal
		// Block until a signal is received
		<-quit
		log.Println("Shutting down web server...")

		// Create a context with a timeout for graceful shutdown
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel() // Release resources associated with the context

		// Attempt to gracefully shut down the server
		if err := srv.Shutdown(ctx); err != nil {
			log.Fatalf("Web server forced to shutdown: %v", err)
		}

		log.Println("Web server exited gracefully.")
	},
}

func init() {
	rootCmd.AddCommand(webCmd)
}
