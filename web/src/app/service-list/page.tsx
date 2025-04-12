import { useEffect, useState } from "react";

function ServiceList() {
  const [services, setServices] = useState<Record<string, unknown>>({});
  const [statuses, setStatuses] = useState<Record<string, string>>({});

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const [statusLoading, setStatusLoading] = useState(true);
  const [statusError, setStatusError] = useState<Error | null>(null);

  useEffect(() => {
    fetch("/api/config/services")
      .then((response) => {
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        return response.json();
      })
      .then((data) => {
        setServices(data);
        setLoading(false);
      })
      .catch((error) => {
        setError(error);
        setLoading(false);
      });

    const intervalId = setInterval(() => {
      fetch("/api/services/status")
        .then((response) => {
          if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
          }
          return response.json();
        })
        .then((data) => {
          setStatuses(data);
          setStatusLoading(false);
        })
        .catch((error) => {
          setStatusError(error);
          setStatusLoading(false);
        });
    }, 1000); // Poll status every 1 second

    return () => clearInterval(intervalId); // Cleanup on unmount
  }, []);

  const handleStartService = (serviceName: string) => {
    fetch(`/api/services/start?name=${serviceName}`, { method: "POST" })
      .then((response) => {
        if (!response.ok) {
          return response.text().then((text) => Promise.reject(text));
        }
        // Optionally, update the status immediately in the UI
        setStatuses((prevStatuses) => ({
          ...prevStatuses,
          [serviceName]: "running",
        }));
      })
      .catch((error) => {
        alert(`Error starting ${serviceName}: ${error}`);
      });
  };

  const handleStopService = (serviceName: string) => {
    fetch(`/api/services/stop?name=${serviceName}`, { method: "POST" })
      .then((response) => {
        if (!response.ok) {
          return response.text().then((text) => Promise.reject(text));
        }
        // Optionally, update the status immediately in the UI
        setStatuses((prevStatuses) => ({
          ...prevStatuses,
          [serviceName]: "exited",
        }));
      })
      .catch((error) => {
        alert(`Error stopping ${serviceName}: ${error}`);
      });
  };

  const handleStartAllServices = () => {
    fetch("/api/services/startall", { method: "POST" })
      .then((response) => {
        if (!response.ok) {
          return response.text().then((text) => Promise.reject(text));
        }
        // Optimistically update all statuses to 'running'
        const newStatuses: Record<string, string> = {};
        Object.keys(services).forEach(
          (name) => (newStatuses[name] = "running")
        );
        setStatuses(newStatuses);
      })
      .catch((error) => {
        alert(`Error starting all services: ${error}`);
      });
  };

  const handleStopAllServices = () => {
    fetch("/api/services/stopall", { method: "POST" })
      .then((response) => {
        if (!response.ok) {
          return response.text().then((text) => Promise.reject(text));
        }
        // Optimistically update all statuses to 'exited'
        const newStatuses: Record<string, string> = {};
        Object.keys(services).forEach((name) => (newStatuses[name] = "exited"));
        setStatuses(newStatuses);
      })
      .catch((error) => {
        alert(`Error stopping all services: ${error}`);
      });
  };

  if (loading || statusLoading) {
    return <div>Loading service information...</div>;
  }

  if (error || statusError) {
    return (
      <div>
        Error loading service information:{" "}
        {error?.message || statusError?.message}
      </div>
    );
  }

  return (
    <div>
      <h2>Services</h2>
      <button
        onClick={handleStartAllServices}
        disabled={Object.values(statuses).every(
          (status) => status === "running"
        )}
      >
        Start All
      </button>
      <button
        onClick={handleStopAllServices}
        disabled={Object.values(statuses).every(
          (status) =>
            status !== "running" &&
            status !== undefined &&
            status !== "Not Found"
        )}
      >
        Stop All
      </button>
      <ul>
        {Object.keys(services).map((serviceName) => (
          <li key={serviceName}>
            {serviceName} - Status:{" "}
            <span style={{ color: getStatusColor(statuses[serviceName]) }}>
              {statuses[serviceName] || "Unknown"}
            </span>
            <button
              onClick={() => handleStartService(serviceName)}
              disabled={statuses[serviceName] === "running"}
            >
              Start
            </button>
            <button
              onClick={() => handleStopService(serviceName)}
              disabled={
                statuses[serviceName] !== "running" &&
                statuses[serviceName] !== undefined &&
                statuses[serviceName] !== "Not Found"
              }
            >
              Stop
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function getStatusColor(status: string) {
  switch (status) {
    case "running":
      return "green";
    case "exited":
      return "red";
    default:
      return "gray";
  }
}

export default ServiceList;
