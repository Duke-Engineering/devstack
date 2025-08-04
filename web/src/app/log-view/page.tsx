import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import {
  MagnifyingGlassIcon,
  PauseIcon,
  PlayIcon,
  TrashIcon,
  WifiIcon,
  NoSymbolIcon,
} from "@heroicons/react/24/outline";

interface LogMessage {
  service: string;
  level: string;
  message: string;
  timestamp?: string;
}

type LogLevel = "debug" | "info" | "warn" | "error" | "fatal";

interface ConnectionStatus {
  connected: boolean;
  reconnecting: boolean;
  error: string | null;
}

const MAX_LOGS_PER_SERVICE = 1000;
const RECONNECT_DELAY = 3000;

function LogView() {
  const [searchParams] = useSearchParams();
  const [logs, setLogs] = useState<Record<string, LogMessage[]>>({});
  const [services, setServices] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>({
    connected: false,
    reconnecting: false,
    error: null,
  });

  const ws = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<number | null>(null);
  const logContainerRef = useRef<HTMLDivElement | null>(null);
  const shouldAutoScrollRef = useRef(true);

  const [filterLevels, setFilterLevels] = useState<Record<LogLevel, boolean>>({
    debug: true,
    info: true,
    warn: true,
    error: true,
    fatal: true,
  });

  // WebSocket connection management
  const connectWebSocket = useCallback(() => {
    if (ws.current?.readyState === WebSocket.OPEN) {
      return;
    }

    setConnectionStatus({ connected: false, reconnecting: true, error: null });

    try {
      ws.current = new WebSocket("ws://localhost:8080/ws/logs");

      ws.current.onopen = () => {
        setConnectionStatus({
          connected: true,
          reconnecting: false,
          error: null,
        });
        if (reconnectTimeoutRef.current) {
          clearTimeout(reconnectTimeoutRef.current);
          reconnectTimeoutRef.current = null;
        }
      };

      ws.current.onmessage = (event) => {
        if (!isPaused) {
          try {
            const message = JSON.parse(event.data);
            setLogs((prevLogs) => {
              const updatedLogs = { ...prevLogs };
              const serviceLogs = updatedLogs[message.service] || [];

              // Add timestamp if not present
              const logWithTimestamp = {
                ...message,
                timestamp: message.timestamp || new Date().toISOString(),
              };

              // Limit log size per service for performance
              const newLogs = [...serviceLogs, logWithTimestamp];
              if (newLogs.length > MAX_LOGS_PER_SERVICE) {
                newLogs.splice(0, newLogs.length - MAX_LOGS_PER_SERVICE);
              }

              updatedLogs[message.service] = newLogs;
              return updatedLogs;
            });
          } catch (error) {
            console.error("Failed to parse WebSocket message:", error);
          }
        }
      };

      ws.current.onclose = (event) => {
        setConnectionStatus({
          connected: false,
          reconnecting: false,
          error: null,
        });

        // Attempt to reconnect if not a normal closure
        if (event.code !== 1000 && !reconnectTimeoutRef.current) {
          reconnectTimeoutRef.current = setTimeout(() => {
            connectWebSocket();
          }, RECONNECT_DELAY);
        }
      };

      ws.current.onerror = () => {
        setConnectionStatus({
          connected: false,
          reconnecting: false,
          error: "Connection failed",
        });
      };
    } catch (err) {
      console.error("Failed to create WebSocket connection:", err);
      setConnectionStatus({
        connected: false,
        reconnecting: false,
        error: "Failed to create WebSocket connection",
      });
    }
  }, [isPaused]);

  // Initial setup and service fetching
  useEffect(() => {
    fetch("/api/config/services")
      .then((response) => {
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        return response.json();
      })
      .then((data) => {
        const serviceNames = Object.keys(data);
        setServices(serviceNames);

        // Check for service parameter in URL and set as active tab if valid
        const serviceParam = searchParams.get("service");
        if (serviceParam && serviceNames.includes(serviceParam)) {
          setActiveTab(serviceParam);
        } else if (serviceNames.length > 0 && !activeTab) {
          setActiveTab(serviceNames[0]);
        }
        const initialLogs: Record<string, LogMessage[]> = {};
        serviceNames.forEach((service) => (initialLogs[service] = []));
        setLogs(initialLogs);

        // Initial WebSocket connection
        if (ws.current?.readyState !== WebSocket.OPEN) {
          setConnectionStatus({
            connected: false,
            reconnecting: true,
            error: null,
          });

          try {
            ws.current = new WebSocket("ws://localhost:8080/ws/logs");

            ws.current.onopen = () => {
              setConnectionStatus({
                connected: true,
                reconnecting: false,
                error: null,
              });
            };

            ws.current.onmessage = (event) => {
              if (!isPaused) {
                try {
                  const message = JSON.parse(event.data);
                  setLogs((prevLogs) => {
                    const updatedLogs = { ...prevLogs };
                    const serviceLogs = updatedLogs[message.service] || [];

                    const logWithTimestamp = {
                      ...message,
                      timestamp: message.timestamp || new Date().toISOString(),
                    };

                    const newLogs = [...serviceLogs, logWithTimestamp];
                    if (newLogs.length > MAX_LOGS_PER_SERVICE) {
                      newLogs.splice(0, newLogs.length - MAX_LOGS_PER_SERVICE);
                    }

                    updatedLogs[message.service] = newLogs;
                    return updatedLogs;
                  });
                } catch (error) {
                  console.error("Failed to parse WebSocket message:", error);
                }
              }
            };

            ws.current.onclose = (event) => {
              setConnectionStatus({
                connected: false,
                reconnecting: false,
                error: null,
              });

              if (event.code !== 1000 && !reconnectTimeoutRef.current) {
                reconnectTimeoutRef.current = window.setTimeout(() => {
                  connectWebSocket();
                }, RECONNECT_DELAY);
              }
            };

            ws.current.onerror = () => {
              setConnectionStatus({
                connected: false,
                reconnecting: false,
                error: "Connection failed",
              });
            };
          } catch (err) {
            console.error("Failed to create WebSocket connection:", err);
            setConnectionStatus({
              connected: false,
              reconnecting: false,
              error: "Failed to create WebSocket connection",
            });
          }
        }
      })
      .catch((error) => {
        console.error("Error fetching services:", error);
        setConnectionStatus({
          connected: false,
          reconnecting: false,
          error: "Failed to fetch services",
        });
      });

    return () => {
      if (ws.current) {
        ws.current.close(1000);
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Handle pause/resume functionality
  useEffect(() => {
    if (ws.current?.readyState === WebSocket.OPEN) {
      // WebSocket is already connected, pause/resume is handled in onmessage
      return;
    }
  }, [isPaused]);

  // Auto scroll management
  useEffect(() => {
    if (shouldAutoScrollRef.current && logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [logs, activeTab]);

  // Check if user has scrolled up (disable auto-scroll)
  const handleLogScroll = useCallback(() => {
    if (logContainerRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = logContainerRef.current;
      shouldAutoScrollRef.current =
        scrollTop + clientHeight >= scrollHeight - 10;
    }
  }, []);

  // Filtered logs with search and level filtering
  const filteredLogs = useMemo(() => {
    if (!activeTab || !logs[activeTab]) return [];

    return logs[activeTab].filter((log) => {
      const levelMatch = filterLevels[log.level as LogLevel] ?? true;
      const searchMatch = searchTerm
        ? log.message.toLowerCase().includes(searchTerm.toLowerCase())
        : true;
      return levelMatch && searchMatch;
    });
  }, [logs, activeTab, filterLevels, searchTerm]);

  const handleTabClick = (serviceName: string) => {
    setActiveTab(serviceName);
    shouldAutoScrollRef.current = true;
  };

  const handlePauseResumeClick = () => {
    setIsPaused(!isPaused);
  };

  const handleClearLogsClick = () => {
    if (!activeTab) return;
    setLogs((prevLogs) => ({
      ...prevLogs,
      [activeTab]: [],
    }));
  };

  const handleClearAllLogsClick = () => {
    const clearedLogs: Record<string, LogMessage[]> = {};
    services.forEach((service) => (clearedLogs[service] = []));
    setLogs(clearedLogs);
  };

  const handleFilterChange = (level: LogLevel) => {
    setFilterLevels((prevLevels) => ({
      ...prevLevels,
      [level]: !prevLevels[level],
    }));
  };

  const handleReconnect = () => {
    if (ws.current) {
      ws.current.close(1000);
    }
    connectWebSocket();
  };

  const getLogLevelColor = (level: string): string => {
    switch (level.toLowerCase()) {
      case "debug":
        return "text-gray-400";
      case "info":
        return "text-blue-400";
      case "warn":
        return "text-yellow-400";
      case "error":
        return "text-red-400";
      case "fatal":
        return "text-red-600";
      default:
        return "text-gray-300";
    }
  };

  const formatTimestamp = (timestamp?: string): string => {
    if (!timestamp) return "";
    return new Date(timestamp).toLocaleTimeString();
  };

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl/7 font-bold text-gray-900 sm:truncate sm:text-3xl sm:tracking-tight">
            Logs
          </h2>
        </div>

        {/* Connection Status */}
        <div className="flex items-center space-x-2">
          {connectionStatus.connected && (
            <div className="flex items-center text-green-600">
              <WifiIcon className="h-5 w-5 mr-1" />
              <span className="text-sm font-medium">Connected</span>
            </div>
          )}
          {connectionStatus.reconnecting && (
            <div className="flex items-center text-yellow-600">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-yellow-600 mr-2"></div>
              <span className="text-sm font-medium">Reconnecting...</span>
            </div>
          )}
          {connectionStatus.error && (
            <div className="flex items-center text-red-600">
              <NoSymbolIcon className="h-5 w-5 mr-1" />
              <span className="text-sm font-medium">Disconnected</span>
              <button
                onClick={handleReconnect}
                className="ml-2 text-xs bg-red-600 hover:bg-red-700 text-white px-2 py-1 rounded"
              >
                Retry
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Controls Bar */}
      <div className="bg-white border border-gray-200 rounded-lg p-4 mb-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-4">
          {/* Search */}
          <div className="flex-1 min-w-0 max-w-md">
            <div className="relative">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Search logs..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>

          {/* Control Buttons */}
          <div className="flex items-center space-x-2">
            <button
              onClick={handlePauseResumeClick}
              className={`flex items-center px-3 py-2 rounded-md text-sm font-medium ${
                isPaused
                  ? "bg-green-600 hover:bg-green-700 text-white"
                  : "bg-yellow-600 hover:bg-yellow-700 text-white"
              }`}
            >
              {isPaused ? (
                <>
                  <PlayIcon className="h-4 w-4 mr-1" />
                  Resume
                </>
              ) : (
                <>
                  <PauseIcon className="h-4 w-4 mr-1" />
                  Pause
                </>
              )}
            </button>

            {activeTab && (
              <button
                onClick={handleClearLogsClick}
                className="flex items-center px-3 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-md text-sm font-medium"
              >
                <TrashIcon className="h-4 w-4 mr-1" />
                Clear
              </button>
            )}

            <button
              onClick={handleClearAllLogsClick}
              className="flex items-center px-3 py-2 bg-red-600 hover:bg-red-700 text-white rounded-md text-sm font-medium"
            >
              <TrashIcon className="h-4 w-4 mr-1" />
              Clear All
            </button>
          </div>
        </div>

        {/* Log Level Filters */}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <span className="text-sm font-medium text-gray-700">
            Filter by level:
          </span>
          {(Object.keys(filterLevels) as LogLevel[]).map((level) => (
            <label key={level} className="flex items-center">
              <input
                type="checkbox"
                checked={filterLevels[level]}
                onChange={() => handleFilterChange(level)}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <span
                className={`ml-2 text-sm font-medium capitalize ${getLogLevelColor(
                  level
                )}`}
              >
                {level}
              </span>
            </label>
          ))}
        </div>
      </div>

      {/* Service Tabs */}
      <div className="bg-white border-b border-gray-200 mb-4">
        <nav
          className="-mb-px flex space-x-8 overflow-x-auto"
          aria-label="Tabs"
        >
          {services.map((serviceName) => {
            const logCount = logs[serviceName]?.length || 0;
            return (
              <button
                key={serviceName}
                onClick={() => handleTabClick(serviceName)}
                className={`whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm ${
                  activeTab === serviceName
                    ? "border-blue-500 text-blue-600"
                    : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                }`}
              >
                <span>{serviceName}</span>
                {logCount > 0 && (
                  <span
                    className={`ml-2 py-0.5 px-2 rounded-full text-xs ${
                      activeTab === serviceName
                        ? "bg-blue-100 text-blue-800"
                        : "bg-gray-100 text-gray-800"
                    }`}
                  >
                    {logCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Log Content */}
      <div className="flex-1 bg-gray-900 rounded-lg overflow-hidden shadow-lg">
        {activeTab ? (
          <div className="h-full flex flex-col">
            {/* Log Header */}
            <div className="bg-gray-800 px-4 py-2 border-b border-gray-700">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-semibold text-white">
                  {activeTab}
                  <span className="ml-2 text-sm text-gray-400">
                    ({filteredLogs.length} log
                    {filteredLogs.length !== 1 ? "s" : ""})
                  </span>
                </h3>
                {searchTerm && (
                  <div className="text-sm text-gray-400">
                    Search: "{searchTerm}"
                  </div>
                )}
              </div>
            </div>

            {/* Log Container */}
            <div
              ref={logContainerRef}
              onScroll={handleLogScroll}
              className="flex-1 overflow-y-auto p-4 font-mono text-sm"
            >
              {filteredLogs.length > 0 ? (
                <div className="space-y-1">
                  {filteredLogs.map((log, index) => (
                    <div
                      key={index}
                      className="flex items-start space-x-3 py-1 px-2 hover:bg-gray-800 rounded"
                    >
                      <span className="text-gray-500 text-xs whitespace-nowrap mt-0.5">
                        {formatTimestamp(log.timestamp)}
                      </span>
                      <span
                        className={`font-semibold text-xs uppercase tracking-wide whitespace-nowrap mt-0.5 ${getLogLevelColor(
                          log.level
                        )}`}
                      >
                        {log.level}
                      </span>
                      <span className="text-gray-300 break-all">
                        {log.message}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex items-center justify-center h-full">
                  <div className="text-center">
                    <div className="text-gray-500 text-lg mb-2">
                      {logs[activeTab]?.length === 0
                        ? `No logs yet for ${activeTab}`
                        : "No logs match your filters"}
                    </div>
                    {searchTerm && (
                      <button
                        onClick={() => setSearchTerm("")}
                        className="text-blue-400 hover:text-blue-300 text-sm"
                      >
                        Clear search
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="h-full flex items-center justify-center">
            <div className="text-center">
              <div className="text-gray-500 text-lg mb-4">
                Select a service to view logs
              </div>
              {services.length === 0 && (
                <div className="text-gray-400 text-sm">
                  No services available
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default LogView;
