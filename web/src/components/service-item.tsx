import { useNavigate } from "react-router-dom";
import {
  PlayIcon,
  StopIcon,
  DocumentTextIcon,
  CommandLineIcon,
  ArrowPathIcon,
  CpuChipIcon,
} from "@heroicons/react/24/outline";
import {
  CheckCircleIcon,
  ExclamationCircleIcon,
  ClockIcon,
} from "@heroicons/react/20/solid";

interface ServiceItemProps {
  name: string;
  status: string;
  port: string;
  image: string;
  onStart?: (serviceName: string) => void;
  onStop?: (serviceName: string) => void;
  onRestart?: (serviceName: string) => void;
}

export default function ServiceItem({
  name,
  status,
  port,
  image,
  onStart,
  onStop,
  onRestart,
}: ServiceItemProps) {
  const navigate = useNavigate();

  const getStatusIcon = () => {
    switch (status) {
      case "running":
        return <CheckCircleIcon className="h-5 w-5 text-emerald-500" />;
      case "stopped":
      case "exited":
        return <ExclamationCircleIcon className="h-5 w-5 text-red-500" />;
      default:
        return <ClockIcon className="h-5 w-5 text-gray-400" />;
    }
  };

  const getStatusColor = () => {
    switch (status) {
      case "running":
        return "text-emerald-700 bg-emerald-50 ring-emerald-600/20";
      case "stopped":
      case "exited":
        return "text-red-700 bg-red-50 ring-red-600/20";
      default:
        return "text-gray-700 bg-gray-50 ring-gray-600/20";
    }
  };

  const handleViewLogs = () => {
    navigate(`/logs?service=${encodeURIComponent(name)}`);
  };

  const handleViewConfig = () => {
    navigate("/config");
  };

  const isRunning = status === "running";
  const isStopped = status === "stopped" || status === "exited";

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 mb-3">
            <CpuChipIcon className="h-6 w-6 text-gray-400 flex-shrink-0" />
            <h3 className="text-lg font-semibold text-gray-900 truncate">
              {name.charAt(0).toUpperCase() + name.slice(1)}
            </h3>
            <div className="flex items-center gap-2">
              {getStatusIcon()}
              <span
                className={`inline-flex items-center rounded-md px-2 py-1 text-xs font-medium ring-1 ring-inset ${getStatusColor()}`}
              >
                {status?.charAt(0).toUpperCase() + status?.slice(1) ||
                  "Unknown"}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
            <div>
              <p className="text-sm font-medium text-gray-500">Image</p>
              <p className="text-sm text-gray-900 font-mono truncate">
                {image}
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">Port</p>
              <p className="text-sm text-gray-900 font-mono">{port}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {/* Primary Actions */}
            {isStopped && (
              <button
                onClick={() => onStart?.(name)}
                className="inline-flex items-center gap-2 rounded-md bg-emerald-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
              >
                <PlayIcon className="h-4 w-4" />
                Start
              </button>
            )}

            {isRunning && (
              <>
                <button
                  onClick={() => onStop?.(name)}
                  className="inline-flex items-center gap-2 rounded-md bg-red-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-red-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
                >
                  <StopIcon className="h-4 w-4" />
                  Stop
                </button>

                <button
                  onClick={() => onRestart?.(name)}
                  className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                >
                  <ArrowPathIcon className="h-4 w-4" />
                  Restart
                </button>
              </>
            )}

            {/* Quick Access Actions */}
            <button
              onClick={handleViewLogs}
              className="inline-flex items-center gap-2 rounded-md bg-gray-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-gray-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-600"
            >
              <CommandLineIcon className="h-4 w-4" />
              Logs
            </button>

            <button
              onClick={handleViewConfig}
              className="inline-flex items-center gap-2 rounded-md bg-gray-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-gray-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-600"
            >
              <DocumentTextIcon className="h-4 w-4" />
              Config
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
