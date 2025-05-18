package cmd

import (
	"fmt"
	"log"
	"net/http"
	"os"
	"path/filepath"

	"duke-services/internal/server"
	"duke-services/utils"

	"github.com/spf13/cobra"
)

var webCmd = &cobra.Command{
	Use:   "web",
	Short: "Start the web interface for the microservice tester",
	Long:  `Starts an HTTP server to serve the web-based GUI.`,
	Run: func(cmd *cobra.Command, args []string) {
		webDir := filepath.Join(".", "web", "dist")

		serverOpts := &utils.ServerOpts{
			Port:   8050,
			WebDir: webDir,
		}

		// Create a new HTTP server
		srv := &http.Server{
			Addr: fmt.Sprintf(":%d", serverOpts.Port),
		}

		// Set up a Mux to handle routes
		mux := server.NewServer(serverOpts)

		// Set up the server
		srv.Handler = mux

		fmt.Printf("Starting web server on http://localhost:%d\n", serverOpts.Port)
		if err := srv.ListenAndServe(); err != nil {
			log.Fatalf("Error starting web server: %v", err)
			os.Exit(1)
		}
	},
}

func init() {
	rootCmd.AddCommand(webCmd)
}
