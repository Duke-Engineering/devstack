import { useState, useEffect, useRef } from "react";

interface LogMessage {
  service: string;
  level: string;
  message: string;
}

function LogView() {
  const [logs, setLogs] = useState<Record<string, LogMessage[]>>({});
  const [services, setServices] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const ws = useRef<WebSocket | null>(null); // Ref to the WebSocket object
  const [filterLevels, setFilterLevels] = useState({
    info: true,
    error: true,
  });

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
        if (serviceNames.length > 0) {
          setActiveTab(serviceNames[0]);
        }
        const initialLogs: Record<string, LogMessage[]> = {};
        serviceNames.forEach((service) => (initialLogs[service] = []));
        setLogs(initialLogs);

        ws.current = new WebSocket("ws://localhost:8080/ws/logs");

        ws.current.onmessage = (event) => {
          if (!isPaused) {
            try {
              const message = JSON.parse(event.data);
              setLogs((prevLogs) => {
                const updatedLogs = { ...prevLogs };
                if (updatedLogs[message.service]) {
                  updatedLogs[message.service] = [
                    ...updatedLogs[message.service],
                    message,
                  ];
                } else {
                  updatedLogs[message.service] = [message];
                }
                return updatedLogs;
              });
            } catch (error) {
              console.error("Failed to parse WebSocket message:", error);
            }
          }
        };

        ws.current.onclose = () => {
          console.log("WebSocket connection closed");
        };

        ws.current.onerror = (error) => {
          console.error("WebSocket error:", error);
        };

        return () => {
          if (ws.current) {
            ws.current.close();
          }
        };
      })
      .catch((error) => {
        console.error("Error fetching services:", error);
      });
  }, [isPaused]);

  const handleTabClick = (serviceName: string) => {
    setActiveTab(serviceName);
  };

  const handlePauseResumeClick = () => {
    setIsPaused(!isPaused);
  };

  const handleClearLogsClick = () => {
    setLogs((prevLogs) => {
      const clearedLogs = { ...prevLogs };
      if (activeTab) {
        clearedLogs[activeTab] = [];
      }
      return clearedLogs;
    });
  };

  const handleFilterChange = (level: string) => {
    setFilterLevels((prevLevels) => ({
      ...prevLevels,
      [level]: !prevLevels[level as keyof typeof prevLevels],
    }));
  };

  return (
    <div>
      <div className="md:flex md:items-center md:justify-between mb-6">
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl/7 font-bold text-gray-900 sm:truncate sm:text-3xl sm:tracking-tight">
            Logs
          </h2>
        </div>
      </div>

      <div className="log-controls">
        <button onClick={handlePauseResumeClick}>
          {isPaused ? "Resume" : "Pause"}
        </button>
        {activeTab && (
          <button onClick={handleClearLogsClick}>Clear Logs</button>
        )}
        <div className="log-filter">
          <span>Filter:</span>
          <label>
            <input
              type="checkbox"
              checked={filterLevels.info}
              onChange={() => handleFilterChange("info")}
            />
            Info
          </label>
          <label>
            <input
              type="checkbox"
              checked={filterLevels.error}
              onChange={() => handleFilterChange("error")}
            />
            Error
          </label>
        </div>
      </div>
      <div className="log-tab-headers">
        {services.map((serviceName) => (
          <button
            key={serviceName}
            className={`tab-button ${
              activeTab === serviceName ? "active" : ""
            }`}
            onClick={() => handleTabClick(serviceName)}
          >
            {serviceName}
          </button>
        ))}
      </div>
      <div className="log-tab-content">
        {activeTab && (
          <div className="log-container">
            {logs[activeTab] &&
              logs[activeTab]
                .filter(
                  (log) => filterLevels[log.level as keyof typeof filterLevels]
                )
                .map((log, index) => (
                  <p key={index} className={`log-line log-level-${log.level}`}>
                    [{log.level.toUpperCase()}] {log.message}
                  </p>
                ))}
            {!logs[activeTab] && <p>No logs yet for {activeTab}.</p>}
          </div>
        )}
        {!activeTab && <p>Select a service to view logs.</p>}
      </div>
    </div>
  );
}

export default LogView;
