import { useEffect, useState, useCallback, useMemo } from "react";
import ServiceItem from "../../components/service-item";
import { PlayIcon, StopIcon } from "@heroicons/react/24/outline";

function ServiceList() {
  const [services, setServices] = useState<
    Record<string, { [key: string]: string }>
  >({});
  const [statuses, setStatuses] = useState<Record<string, string>>({});

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const [statusError, setStatusError] = useState<Error | null>(null);

  const fetchServices = useCallback(async () => {
    try {
      const response = await fetch("/api/config/services");
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const data = await response.json();
      setServices(data);
      setLoading(false);
    } catch (error) {
      setError(error as Error);
      setLoading(false);
    }
  }, []);

  const fetchStatuses = useCallback(async () => {
    try {
      const response = await fetch("/api/services/status");
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const data = await response.json();
      setStatuses(data);
      setStatusError(null);
    } catch (error) {
      setStatusError(error as Error);
    }
  }, []);

  useEffect(() => {
    fetchServices();
    fetchStatuses();

    // Optimized polling - use 2 seconds instead of 1 second for efficiency
    const intervalId = setInterval(fetchStatuses, 2000);
    return () => clearInterval(intervalId);
  }, [fetchServices, fetchStatuses]);

  const handleStartService = useCallback(async (serviceName: string) => {
    try {
      const response = await fetch(`/api/services/start?name=${serviceName}`, {
        method: "POST",
      });
      if (!response.ok) {
        const text = await response.text();
        throw new Error(text);
      }
      // Optimistically update the status
      setStatuses((prevStatuses) => ({
        ...prevStatuses,
        [serviceName]: "running",
      }));
    } catch (error) {
      alert(`Error starting ${serviceName}: ${error}`);
    }
  }, []);

  const handleStopService = useCallback(async (serviceName: string) => {
    try {
      const response = await fetch(`/api/services/stop?name=${serviceName}`, {
        method: "POST",
      });
      if (!response.ok) {
        const text = await response.text();
        throw new Error(text);
      }
      // Optimistically update the status
      setStatuses((prevStatuses) => ({
        ...prevStatuses,
        [serviceName]: "exited",
      }));
    } catch (error) {
      alert(`Error stopping ${serviceName}: ${error}`);
    }
  }, []);

  const handleRestartService = useCallback(async (serviceName: string) => {
    try {
      // Stop first
      const stopResponse = await fetch(
        `/api/services/stop?name=${serviceName}`,
        {
          method: "POST",
        }
      );
      if (!stopResponse.ok) {
        const text = await stopResponse.text();
        throw new Error(`Error stopping service: ${text}`);
      }

      // Wait a moment then start
      await new Promise((resolve) => setTimeout(resolve, 1000));

      const startResponse = await fetch(
        `/api/services/start?name=${serviceName}`,
        {
          method: "POST",
        }
      );
      if (!startResponse.ok) {
        const text = await startResponse.text();
        throw new Error(`Error starting service: ${text}`);
      }

      // Optimistically update the status
      setStatuses((prevStatuses) => ({
        ...prevStatuses,
        [serviceName]: "running",
      }));
    } catch (error) {
      alert(`Error restarting ${serviceName}: ${error}`);
    }
  }, []);

  const handleStartAllServices = useCallback(async () => {
    try {
      const response = await fetch("/api/services/startall", {
        method: "POST",
      });
      if (!response.ok) {
        const text = await response.text();
        throw new Error(text);
      }
      // Optimistically update all statuses to 'running'
      const newStatuses: Record<string, string> = {};
      Object.keys(services).forEach((name) => (newStatuses[name] = "running"));
      setStatuses(newStatuses);
    } catch (error) {
      alert(`Error starting all services: ${error}`);
    }
  }, [services]);

  const handleStopAllServices = useCallback(async () => {
    try {
      const response = await fetch("/api/services/stopall", { method: "POST" });
      if (!response.ok) {
        const text = await response.text();
        throw new Error(text);
      }
      // Optimistically update all statuses to 'exited'
      const newStatuses: Record<string, string> = {};
      Object.keys(services).forEach((name) => (newStatuses[name] = "exited"));
      setStatuses(newStatuses);
    } catch (error) {
      alert(`Error stopping all services: ${error}`);
    }
  }, [services]);

  // Memoized computed values
  const serviceStats = useMemo(() => {
    const serviceNames = Object.keys(services);
    const runningCount = serviceNames.filter(
      (name) => statuses[name] === "running"
    ).length;
    const stoppedCount = serviceNames.filter(
      (name) => statuses[name] === "stopped" || statuses[name] === "exited"
    ).length;
    const unknownCount = serviceNames.length - runningCount - stoppedCount;

    return {
      total: serviceNames.length,
      running: runningCount,
      stopped: stoppedCount,
      unknown: unknownCount,
      allRunning:
        runningCount === serviceNames.length && serviceNames.length > 0,
      allStopped:
        stoppedCount === serviceNames.length && serviceNames.length > 0,
    };
  }, [services, statuses]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading services...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-md p-4">
        <div className="flex">
          <div className="flex-shrink-0">
            <svg
              className="h-5 w-5 text-red-400"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                clipRule="evenodd"
              />
            </svg>
          </div>
          <div className="ml-3">
            <h3 className="text-sm font-medium text-red-800">
              Error loading services
            </h3>
            <div className="mt-2 text-sm text-red-700">{error.message}</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with Stats */}
      <div className="md:flex md:items-center md:justify-between">
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl/7 font-bold text-gray-900 sm:truncate sm:text-3xl sm:tracking-tight">
            Services
          </h2>
          <div className="mt-2 flex items-center gap-4 text-sm text-gray-500">
            <span className="flex items-center gap-1">
              <div className="w-2 h-2 bg-emerald-500 rounded-full"></div>
              {serviceStats.running} Running
            </span>
            <span className="flex items-center gap-1">
              <div className="w-2 h-2 bg-red-500 rounded-full"></div>
              {serviceStats.stopped} Stopped
            </span>
            {serviceStats.unknown > 0 && (
              <span className="flex items-center gap-1">
                <div className="w-2 h-2 bg-gray-400 rounded-full"></div>
                {serviceStats.unknown} Unknown
              </span>
            )}
            <span>Total: {serviceStats.total}</span>
          </div>
        </div>
        <div className="mt-4 flex gap-2 md:mt-0 md:ml-4">
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-md bg-emerald-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-500 disabled:bg-gray-300 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
            onClick={handleStartAllServices}
            disabled={serviceStats.allRunning}
          >
            <PlayIcon className="h-4 w-4" />
            Start All
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-md bg-red-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-red-500 disabled:bg-gray-300 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
            onClick={handleStopAllServices}
            disabled={serviceStats.allStopped}
          >
            <StopIcon className="h-4 w-4" />
            Stop All
          </button>
        </div>
      </div>

      {/* Status Loading Indicator */}
      {statusError && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-md p-3">
          <div className="flex items-center">
            <svg
              className="h-4 w-4 text-yellow-400 mr-2"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fillRule="evenodd"
                d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                clipRule="evenodd"
              />
            </svg>
            <span className="text-sm text-yellow-800">
              Unable to fetch latest status: {statusError.message}
            </span>
          </div>
        </div>
      )}

      {/* Services Grid */}
      {serviceStats.total === 0 ? (
        <div className="text-center py-12">
          <svg
            className="mx-auto h-12 w-12 text-gray-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
            />
          </svg>
          <h3 className="mt-2 text-sm font-medium text-gray-900">
            No services configured
          </h3>
          <p className="mt-1 text-sm text-gray-500">
            Get started by adding services to your configuration.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
          {Object.keys(services).map((serviceName) => (
            <ServiceItem
              key={serviceName}
              name={serviceName}
              status={statuses[serviceName]}
              port={services[serviceName]?.port}
              image={services[serviceName]?.image}
              onStart={handleStartService}
              onStop={handleStopService}
              onRestart={handleRestartService}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default ServiceList;
