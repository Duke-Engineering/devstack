package controllers

import (
	"bufio"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"

	"duke-services/internal/config"
	"duke-services/utils"

	"github.com/gorilla/websocket"
)

type SpaHandler struct {
	StaticPath string
	IndexPath  string
}

var (
	upgrader = websocket.Upgrader{
		CheckOrigin: func(r *http.Request) bool {
			return true // Allow all origins for now (for local development)
		},
	}

	logClients      = make(map[string]*websocket.Conn)
	logClientsMutex sync.Mutex
)

func GetServices(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	if utils.CfgFile == "" {
		http.Error(w, "Configuration file not specified", http.StatusInternalServerError)
		return
	}

	cfg, err := config.LoadConfig(utils.CfgFile)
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

func GetServiceStatus(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	if utils.ComposeDir == "" {
		http.Error(w, "Docker Compose environment not initialized", http.StatusInternalServerError)
		return
	}

	cfg, err := config.LoadConfig(utils.CfgFile)
	if err != nil {
		http.Error(w, fmt.Sprintf("Error loading configuration: %v", err), http.StatusInternalServerError)
		return
	}

	statuses := make(map[string]string)
	projectName := filepath.Base(utils.ComposeDir) // Get the project name from the directory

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

func StartService(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	serviceName := r.URL.Query().Get("name")
	if serviceName == "" {
		http.Error(w, "Service name is required", http.StatusBadRequest)
		return
	}

	if utils.ComposeDir == "" {
		http.Error(w, "Docker Compose environment not initialized", http.StatusInternalServerError)
		return
	}

	composeFile := filepath.Join(utils.ComposeDir, "docker-compose.yml")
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

func StopService(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	serviceName := r.URL.Query().Get("name")
	if serviceName == "" {
		http.Error(w, "Service name is required", http.StatusBadRequest)
		return
	}

	if utils.ComposeDir == "" {
		http.Error(w, "Docker Compose environment not initialized", http.StatusInternalServerError)
		return
	}

	composeFile := filepath.Join(utils.ComposeDir, "docker-compose.yml")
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

func StartAllServices(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	if utils.ComposeDir == "" {
		http.Error(w, "Docker Compose environment not initialized", http.StatusInternalServerError)
		return
	}

	composeFile := filepath.Join(utils.ComposeDir, "docker-compose.yml")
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

func StopAllServices(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	if utils.ComposeDir == "" {
		http.Error(w, "Docker Compose environment not initialized", http.StatusInternalServerError)
		return
	}

	composeFile := filepath.Join(utils.ComposeDir, "docker-compose.yml")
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
	utils.ComposeDir = "" // Reset the compose directory after stopping all
}

func LogsWebSocket(w http.ResponseWriter, r *http.Request) {
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Printf("Error upgrading connection to WebSocket: %v", err)
		return
	}
	defer conn.Close()

	cfg, err := config.LoadConfig(utils.CfgFile)
	if err != nil {
		log.Println("Error loading configuration for logs:", err)
		return
	}

	projectName := filepath.Base(utils.ComposeDir)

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

func GetConfig(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	if utils.CfgFile == "" {
		http.Error(w, "Configuration file not specified", http.StatusInternalServerError)
		return
	}

	content, err := os.ReadFile(utils.CfgFile)
	if err != nil {
		http.Error(w, fmt.Sprintf("Error reading configuration file: %v", err), http.StatusInternalServerError)
		return
	}

	// Determine content type based on file extension
	ext := strings.ToLower(filepath.Ext(utils.CfgFile))
	if ext == ".yaml" || ext == ".yml" {
		w.Header().Set("Content-Type", "application/x-yaml")
	} else if ext == ".json" {
		w.Header().Set("Content-Type", "application/json")
	} else {
		w.Header().Set("Content-Type", "text/plain") // Fallback
	}
	_, err = w.Write(content)
	if err != nil {
		log.Printf("Error writing configuration content: %v", err)
	}
}

func SaveConfig(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	if utils.CfgFile == "" {
		http.Error(w, "Configuration file not specified", http.StatusInternalServerError)
		return
	}

	body, err := io.ReadAll(r.Body)
	if err != nil {
		http.Error(w, "Error reading request body", http.StatusBadRequest)
		return
	}
	defer r.Body.Close()

	err = os.WriteFile(utils.CfgFile, body, 0644)
	if err != nil {
		http.Error(w, fmt.Sprintf("Error writing configuration file: %v", err), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	fmt.Fprint(w, "Configuration saved successfully")
}

// ServeHTTP inspects the URL path to locate a file within the static dir
// on the local file system. If the file cannot be found, the request is
// redirected to the index.html file.
func (h SpaHandler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	// Join the static path with the requested path to form a full path
	path := filepath.Join(h.StaticPath, r.URL.Path)

	// Check if the file exists and is not a directory
	_, err := os.Stat(path)
	if os.IsNotExist(err) || strings.Contains(r.URL.Path, "favicon.ico") {
		// File does not exist, or it's a favicon request that we don't handle explicitly.
		// Serve the index.html fallback.
		http.ServeFile(w, r, filepath.Join(h.StaticPath, h.IndexPath))
		return
	} else if err != nil {
		// Other error (e.g., permissions)
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	// File exists, serve it
	http.FileServer(http.Dir(h.StaticPath)).ServeHTTP(w, r)
}
