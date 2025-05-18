package server

import (
	"net/http"

	"duke-services/internal/controllers"
	"duke-services/utils"
)

type Server struct{}

func NewServer(opts *utils.ServerOpts) *http.ServeMux {
	mux := http.NewServeMux()

	// Handler for serving static files
	spa := controllers.SpaHandler{StaticPath: opts.WebDir, IndexPath: "index.html"}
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

	return mux
}
