import { useEffect, useState } from "react";
import ServiceItem from "../../components/service-item";

function ServiceList() {
  const [services, setServices] = useState<
    Record<string, { [key: string]: string }>
  >({});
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

  // const handleStartService = (serviceName: string) => {
  //   fetch(`/api/services/start?name=${serviceName}`, { method: "POST" })
  //     .then((response) => {
  //       if (!response.ok) {
  //         return response.text().then((text) => Promise.reject(text));
  //       }
  //       // Optionally, update the status immediately in the UI
  //       setStatuses((prevStatuses) => ({
  //         ...prevStatuses,
  //         [serviceName]: "running",
  //       }));
  //     })
  //     .catch((error) => {
  //       alert(`Error starting ${serviceName}: ${error}`);
  //     });
  // };

  // const handleStopService = (serviceName: string) => {
  //   fetch(`/api/services/stop?name=${serviceName}`, { method: "POST" })
  //     .then((response) => {
  //       if (!response.ok) {
  //         return response.text().then((text) => Promise.reject(text));
  //       }
  //       // Optionally, update the status immediately in the UI
  //       setStatuses((prevStatuses) => ({
  //         ...prevStatuses,
  //         [serviceName]: "exited",
  //       }));
  //     })
  //     .catch((error) => {
  //       alert(`Error stopping ${serviceName}: ${error}`);
  //     });
  // };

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
      <div className="md:flex md:items-center md:justify-between mb-6">
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl/7 font-bold text-gray-900 sm:truncate sm:text-3xl sm:tracking-tight">
            Services
          </h2>
        </div>
        <div className="mt-4 flex md:mt-0 md:ml-4">
          <button
            type="button"
            className="inline-flex items-center rounded-md disabled:bg-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-900 shadow-xs hover:bg-gray-50"
            onClick={handleStartAllServices}
            disabled={Object.values(statuses).every(
              (status) => status === "running"
            )}
          >
            Start All
          </button>
          <button
            type="button"
            className="ml-3 inline-flex items-center rounded-md disabled:bg-gray-200 bg-red-500 px-3 py-2 text-sm font-semibold text-white shadow-xs hover:bg-red-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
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
        </div>
      </div>

      <ul role="list" className="divide-y divide-gray-100">
        {Object.keys(services).map((serviceName) => (
          <ServiceItem
            name={serviceName}
            status={statuses[serviceName]}
            port={services[serviceName]?.port}
            image={services[serviceName]?.image}
          />
        ))}
      </ul>
    </div>
  );
}

export default ServiceList;
