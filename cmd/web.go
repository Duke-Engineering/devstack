package cmd

import (
	"bufio"
	"duke-services/internal/config"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"

	"github.com/gorilla/websocket"
	"github.com/spf13/cobra"
)

var webCmd = &cobra.Command{
	Use:   "web",
	Short: "Start the web interface for the microservice tester",
	Long:  `Starts an HTTP server to serve the web-based GUI.`,
	Run: func(cmd *cobra.Command, args []string) {
		// Load the compose directory path from the state file
		composeDir = LoadComposeDir()
		webDir := filepath.Join(".", "web", "dist")

		// Handler for serving static files
		fs := http.FileServer(http.Dir(webDir))
		http.Handle("/", fs)

		// Handler for serving service configurations
		http.HandleFunc("/api/config/services", handleGetServices)

		// Handler for serving service statuses
		http.HandleFunc("/api/services/status", handleGetServiceStatus)

		// Handler for starting a single service
		http.HandleFunc("/api/services/start", handleStartService)

		// Handler for stopping a single service
		http.HandleFunc("/api/services/stop", handleStopService)

		// Handler for starting all services
		http.HandleFunc("/api/services/startall", handleStartAllServices)

		// Handler for stopping all services
		http.HandleFunc("/api/services/stopall", handleStopAllServices)

		// WebSocket handler for logs
		http.HandleFunc("/ws/logs", handleLogsWebSocket)

		fmt.Println("Starting web server on http://localhost:8080")
		err := http.ListenAndServe(":8080", nil)
		if err != nil {
			log.Fatalf("Error starting web server: %v", err)
			os.Exit(1)
		}
	},
}

func handleGetServices(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	if cfgFile == "" {
		http.Error(w, "Configuration file not specified", http.StatusInternalServerError)
		return
	}

	cfg, err := config.LoadConfig(cfgFile)
	if err != nil {
		http.Error(w, fmt.Sprintf("Error loading configuration: %v", err), http.StatusInternalServerError)
		return
	}

	services := make(map[string]config.ServiceConfig)
	if cfg != nil && cfg.Services != nil {
		services = cfg.Services
	}

	w.Header().Set("Content-Type", "application/json")
	err = json.NewEncoder(w).Encode(services)
	if err != nil {
		log.Printf("Error encoding service configurations to JSON: %v", err)
		http.Error(w, "Internal server error", http.StatusInternalServerError)
	}
}

func handleGetServiceStatus(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	if composeDir == "" {
		http.Error(w, "Docker Compose environment not initialized", http.StatusInternalServerError)
		return
	}

	cfg, err := config.LoadConfig(cfgFile)
	if err != nil {
		http.Error(w, fmt.Sprintf("Error loading configuration: %v", err), http.StatusInternalServerError)
		return
	}

	statuses := make(map[string]string)
	projectName := filepath.Base(composeDir) // Get the project name from the directory

	for serviceName := range cfg.Services {
		containerName := fmt.Sprintf("%s-%s-1", projectName, serviceName) // Default Docker Compose naming convention
		cmd := exec.Command("docker", "inspect", "--format='{{.State.Status}}'", containerName)
		output, err := cmd.CombinedOutput()
		if err != nil {
			fmt.Printf("Error inspecting container %s: %v\n", containerName, err)
			statuses[serviceName] = "Not Found" // Or handle error more specifically
		} else {
			// Remove quotes from the output
			o := string(output)
			fo := strings.TrimSpace(o)
			status := strings.Trim(fo, "'")
			statuses[serviceName] = status
		}
	}

	w.Header().Set("Content-Type", "application/json")
	err = json.NewEncoder(w).Encode(statuses)
	if err != nil {
		log.Printf("Error encoding service statuses to JSON: %v", err)
		http.Error(w, "Internal server error", http.StatusInternalServerError)
	}
}

func handleStartService(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	serviceName := r.URL.Query().Get("name")
	if serviceName == "" {
		http.Error(w, "Service name is required", http.StatusBadRequest)
		return
	}

	if composeDir == "" {
		http.Error(w, "Docker Compose environment not initialized", http.StatusInternalServerError)
		return
	}

	composeFile := filepath.Join(composeDir, "docker-compose.yml")
	cmd := exec.Command("docker-compose", "-f", composeFile, "start", serviceName)
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	err := cmd.Run()
	if err != nil {
		log.Printf("Error starting service '%s': %v", serviceName, err)
		http.Error(w, fmt.Sprintf("Error starting service '%s': %v", serviceName, err), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	fmt.Fprintf(w, "Service '%s' started", serviceName)
}

func handleStopService(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	serviceName := r.URL.Query().Get("name")
	if serviceName == "" {
		http.Error(w, "Service name is required", http.StatusBadRequest)
		return
	}

	if composeDir == "" {
		http.Error(w, "Docker Compose environment not initialized", http.StatusInternalServerError)
		return
	}

	composeFile := filepath.Join(composeDir, "docker-compose.yml")
	cmd := exec.Command("docker-compose", "-f", composeFile, "stop", serviceName)
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	err := cmd.Run()
	if err != nil {
		log.Printf("Error stopping service '%s': %v", serviceName, err)
		http.Error(w, fmt.Sprintf("Error stopping service '%s': %v", serviceName, err), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	fmt.Fprintf(w, "Service '%s' stopped", serviceName)
}

func handleStartAllServices(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	if composeDir == "" {
		http.Error(w, "Docker Compose environment not initialized", http.StatusInternalServerError)
		return
	}

	composeFile := filepath.Join(composeDir, "docker-compose.yml")
	cmd := exec.Command("docker-compose", "-f", composeFile, "up", "-d")
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	err := cmd.Run()
	if err != nil {
		log.Printf("Error starting all services: %v", err)
		http.Error(w, fmt.Sprintf("Error starting all services: %v", err), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	fmt.Fprint(w, "All services started")
}

func handleStopAllServices(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	if composeDir == "" {
		http.Error(w, "Docker Compose environment not initialized", http.StatusInternalServerError)
		return
	}

	composeFile := filepath.Join(composeDir, "docker-compose.yml")
	cmd := exec.Command("docker-compose", "-f", composeFile, "down")
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	err := cmd.Run()
	if err != nil {
		log.Printf("Error stopping all services: %v", err)
		http.Error(w, fmt.Sprintf("Error stopping all services: %v", err), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	fmt.Fprint(w, "All services stopped")
	composeDir = "" // Reset the compose directory after stopping all
}

func handleLogsWebSocket(w http.ResponseWriter, r *http.Request) {
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Printf("Error upgrading connection to WebSocket: %v", err)
		return
	}
	defer conn.Close()

	cfg, err := config.LoadConfig(cfgFile)
	if err != nil {
		log.Println("Error loading configuration for logs:", err)
		return
	}

	projectName := filepath.Base(composeDir)

	for serviceName := range cfg.Services {
		containerName := fmt.Sprintf("%s-%s-1", projectName, serviceName)
		cmd := exec.Command("docker", "logs", "--follow", containerName)
		stdout, err := cmd.StdoutPipe()
		if err != nil {
			log.Printf("Error creating stdout pipe for %s: %v", serviceName, err)
			continue
		}
		stderr, err := cmd.StderrPipe()
		if err != nil {
			log.Printf("Error creating stderr pipe for %s: %v", serviceName, err)
			continue
		}

		if err := cmd.Start(); err != nil {
			log.Printf("Error starting log command for %s: %v", serviceName, err)
			continue
		}

		go func(serviceName string, stdout, stderr io.ReadCloser, conn *websocket.Conn) {
			defer cmd.Wait()
			defer stdout.Close()
			defer stderr.Close()

			// Read from stdout
			reader := bufio.NewReader(stdout)
			for {
				line, err := reader.ReadString('\n')
				if err != nil {
					return
				}
				message := map[string]string{"service": serviceName, "level": "info", "message": strings.TrimSpace(line)}
				if err := conn.WriteJSON(message); err != nil {
					log.Println("Error writing to WebSocket:", err)
					return
				}
			}
		}(serviceName, stdout, stderr, conn)

		go func(serviceName string, stderr io.ReadCloser, conn *websocket.Conn) {
			defer stderr.Close()

			reader := bufio.NewReader(stderr)
			for {
				line, err := reader.ReadString('\n')
				if err != nil {
					return
				}
				message := map[string]string{"service": serviceName, "level": "error", "message": strings.TrimSpace(line)}
				if err := conn.WriteJSON(message); err != nil {
					log.Println("Error writing error to WebSocket:", err)
					return
				}
			}
		}(serviceName, stderr, conn)
	}

	// Keep the WebSocket connection open until the client closes it
	for {
		_, _, err := conn.ReadMessage()
		if err != nil {
			break
		}
	}
}

func init() {
	rootCmd.AddCommand(webCmd)
}
