import { useEffect, useState, useRef } from "react";
import { highlight, languages } from "prismjs";
import Editor from "react-simple-code-editor";
import yaml from "js-yaml";
import { saveAs } from "file-saver";
import "prismjs/components/prism-yaml"; // Import YAML language
import "prismjs/components/prism-json"; // Import JSON language
import "prismjs/themes/prism-tomorrow.css"; // Better theme
import {
  DocumentArrowUpIcon,
  DocumentArrowDownIcon,
  CodeBracketIcon,
  Cog6ToothIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
} from "@heroicons/react/24/outline";

type EditMode = "code" | "keyvalue";
type ConfigFormat = "yaml" | "json";

interface ConfigValue {
  [key: string]: unknown;
}

function ConfigEditor() {
  const [configContent, setConfigContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState("");
  const [configFormat, setConfigFormat] = useState<ConfigFormat>("yaml");
  const [validationError, setValidationError] = useState("");
  const [editMode, setEditMode] = useState<EditMode>("code");
  const [parsedConfig, setParsedConfig] = useState<ConfigValue>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/config/get")
      .then((response) => {
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        // Check content type from headers if available, or infer from filename
        const contentType = response.headers.get("Content-Type");
        if (contentType && contentType.includes("yaml")) {
          setConfigFormat("yaml");
        } else if (contentType && contentType.includes("json")) {
          setConfigFormat("json");
        } else {
          // Default to YAML for now, based on current setup
          setConfigFormat("yaml");
        }
        return response.text();
      })
      .then((data) => {
        setConfigContent(data);
        parseConfigContent(data, configFormat);
        setLoading(false);
      })
      .catch((error) => {
        setError(error.message);
        setLoading(false);
      });
  }, [configFormat]);

  // Parse config content based on format
  const parseConfigContent = (content: string, format: ConfigFormat) => {
    try {
      if (format === "yaml") {
        const parsed = yaml.load(content) as ConfigValue;
        setParsedConfig(parsed || {});
      } else {
        const parsed = JSON.parse(content);
        setParsedConfig(parsed || {});
      }
      setValidationError("");
    } catch (error) {
      setValidationError(
        `Invalid ${format.toUpperCase()}: ${(error as Error).message}`
      );
      setParsedConfig({});
    }
  };

  // Highlight code based on format
  const highlightCode = (code: string) => {
    if (configFormat === "yaml") {
      return highlight(code, languages.yaml, "yaml");
    }
    return highlight(code, languages.json, "json");
  };

  // Handle code editor changes
  const handleConfigChange = (code: string) => {
    setConfigContent(code);
    parseConfigContent(code, configFormat);
  };

  // Handle key-value editor changes
  const handleKeyValueChange = (key: string, value: string) => {
    const newConfig = { ...parsedConfig };

    // Handle nested keys (e.g., "database.host")
    const keys = key.split(".");
    let current: Record<string, unknown> = newConfig;

    for (let i = 0; i < keys.length - 1; i++) {
      if (!current[keys[i]]) {
        current[keys[i]] = {};
      }
      current = current[keys[i]] as Record<string, unknown>;
    }

    // Try to parse the value as JSON first, fallback to string
    try {
      current[keys[keys.length - 1]] = JSON.parse(value);
    } catch {
      current[keys[keys.length - 1]] = value;
    }

    setParsedConfig(newConfig);

    // Update the text content
    if (configFormat === "yaml") {
      setConfigContent(yaml.dump(newConfig));
    } else {
      setConfigContent(JSON.stringify(newConfig, null, 2));
    }
  };

  // Add new key-value pair
  const addKeyValue = () => {
    const newConfig = { ...parsedConfig };
    newConfig[`new_key_${Date.now()}`] = "";
    setParsedConfig(newConfig);

    if (configFormat === "yaml") {
      setConfigContent(yaml.dump(newConfig));
    } else {
      setConfigContent(JSON.stringify(newConfig, null, 2));
    }
  };

  // Remove key-value pair
  const removeKeyValue = (key: string) => {
    const newConfig = { ...parsedConfig };
    delete newConfig[key];
    setParsedConfig(newConfig);

    if (configFormat === "yaml") {
      setConfigContent(yaml.dump(newConfig));
    } else {
      setConfigContent(JSON.stringify(newConfig, null, 2));
    }
  };

  // Validate configuration
  const validateConfig = (content: string, format: ConfigFormat) => {
    if (format === "yaml") {
      try {
        yaml.load(content);
        return "";
      } catch (e: unknown) {
        return `YAML parsing error: ${(e as Error).message}`;
      }
    } else {
      try {
        JSON.parse(content);
        return "";
      } catch (e: unknown) {
        return `JSON parsing error: ${(e as Error).message}`;
      }
    }
  };

  // Save configuration
  const handleSaveConfig = () => {
    const validationMessage = validateConfig(configContent, configFormat);
    if (validationMessage) {
      setValidationError(validationMessage);
      setSaveStatus("Validation failed.");
      return;
    }

    setSaveStatus("Saving...");
    fetch("/api/config/save", {
      method: "POST",
      headers: {
        "Content-Type": "text/plain",
      },
      body: configContent,
    })
      .then((response) => {
        if (!response.ok) {
          return response.text().then((text) => Promise.reject(text));
        }
        setSaveStatus("Configuration saved successfully!");
        setValidationError("");
        setTimeout(() => setSaveStatus(""), 3000);
      })
      .catch((error) => {
        setSaveStatus(`Error saving configuration: ${error}`);
      });
  };

  // Import configuration file
  const handleImportConfig = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;

      // Detect format from file extension
      const fileName = file.name.toLowerCase();
      const newFormat: ConfigFormat =
        fileName.endsWith(".yaml") || fileName.endsWith(".yml")
          ? "yaml"
          : "json";

      setConfigFormat(newFormat);
      setConfigContent(content);
      parseConfigContent(content, newFormat);
    };

    reader.readAsText(file);

    // Reset the input
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // Export configuration file
  const handleExportConfig = () => {
    const fileName = `config.${configFormat}`;
    const blob = new Blob([configContent], {
      type: configFormat === "yaml" ? "application/x-yaml" : "application/json",
    });
    saveAs(blob, fileName);
  };

  // Flatten object for key-value display
  const flattenObject = (
    obj: Record<string, unknown>,
    prefix = ""
  ): Array<{ key: string; value: string }> => {
    const result: Array<{ key: string; value: string }> = [];

    for (const key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        const newKey = prefix ? `${prefix}.${key}` : key;

        if (
          typeof obj[key] === "object" &&
          obj[key] !== null &&
          !Array.isArray(obj[key])
        ) {
          result.push(
            ...flattenObject(obj[key] as Record<string, unknown>, newKey)
          );
        } else {
          result.push({
            key: newKey,
            value:
              typeof obj[key] === "string"
                ? (obj[key] as string)
                : JSON.stringify(obj[key]),
          });
        }
      }
    }

    return result;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-2 text-gray-600">Loading configuration...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-md p-4">
        <div className="flex">
          <ExclamationTriangleIcon className="h-5 w-5 text-red-400 mt-0.5" />
          <div className="ml-3">
            <h3 className="text-sm font-medium text-red-800">
              Error loading configuration
            </h3>
            <p className="mt-1 text-sm text-red-700">{error}</p>
          </div>
        </div>
      </div>
    );
  }

  const flattenedConfig = flattenObject(parsedConfig);

  return (
    <div className="max-w-6xl mx-auto p-6">
      {/* Header */}
      <div className="md:flex md:items-center md:justify-between mb-6">
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl/7 font-bold text-gray-900 sm:truncate sm:text-3xl sm:tracking-tight">
            Configuration Editor
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Edit your service configuration using code editor or key-value
            inputs
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="mb-6 flex flex-wrap items-center gap-4">
        {/* Edit Mode Toggle */}
        <div className="flex rounded-md shadow-sm">
          <button
            onClick={() => setEditMode("code")}
            className={`px-4 py-2 text-sm font-medium rounded-l-md border ${
              editMode === "code"
                ? "bg-blue-600 text-white border-blue-600"
                : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
            }`}
          >
            <CodeBracketIcon className="h-4 w-4 inline mr-2" />
            Code Editor
          </button>
          <button
            onClick={() => setEditMode("keyvalue")}
            className={`px-4 py-2 text-sm font-medium rounded-r-md border-t border-r border-b ${
              editMode === "keyvalue"
                ? "bg-blue-600 text-white border-blue-600"
                : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
            }`}
          >
            <Cog6ToothIcon className="h-4 w-4 inline mr-2" />
            Key-Value
          </button>
        </div>

        {/* Format Toggle */}
        <div className="flex rounded-md shadow-sm">
          <button
            onClick={() => {
              setConfigFormat("yaml");
              if (Object.keys(parsedConfig).length > 0) {
                setConfigContent(yaml.dump(parsedConfig));
              }
            }}
            className={`px-3 py-2 text-sm font-medium rounded-l-md border ${
              configFormat === "yaml"
                ? "bg-green-600 text-white border-green-600"
                : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
            }`}
          >
            YAML
          </button>
          <button
            onClick={() => {
              setConfigFormat("json");
              if (Object.keys(parsedConfig).length > 0) {
                setConfigContent(JSON.stringify(parsedConfig, null, 2));
              }
            }}
            className={`px-3 py-2 text-sm font-medium rounded-r-md border-t border-r border-b ${
              configFormat === "json"
                ? "bg-green-600 text-white border-green-600"
                : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
            }`}
          >
            JSON
          </button>
        </div>

        {/* Import/Export */}
        <div className="flex gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.yaml,.yml"
            onChange={handleImportConfig}
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <DocumentArrowUpIcon className="h-4 w-4 inline mr-2" />
            Import
          </button>
          <button
            onClick={handleExportConfig}
            className="px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <DocumentArrowDownIcon className="h-4 w-4 inline mr-2" />
            Export
          </button>
        </div>
      </div>

      {/* Validation Error */}
      {validationError && (
        <div className="mb-4 bg-red-50 border border-red-200 rounded-md p-4">
          <div className="flex">
            <ExclamationTriangleIcon className="h-5 w-5 text-red-400 mt-0.5" />
            <div className="ml-3">
              <p className="text-sm text-red-700">{validationError}</p>
            </div>
          </div>
        </div>
      )}

      {/* Editor Content */}
      <div className="bg-white shadow-sm rounded-lg border border-gray-200">
        {editMode === "code" ? (
          <div className="p-4">
            <div className="mb-3">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Configuration ({configFormat.toUpperCase()})
              </label>
            </div>
            <Editor
              value={configContent}
              onValueChange={handleConfigChange}
              highlight={highlightCode}
              padding={16}
              className="font-mono text-sm bg-gray-50 border border-gray-200 rounded-md min-h-96 focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500"
              style={{
                fontFamily:
                  '"Fira Code", "SF Mono", Monaco, Inconsolata, "Roboto Mono", monospace',
                fontSize: 14,
                lineHeight: 1.6,
              }}
            />
          </div>
        ) : (
          <div className="p-4">
            <div className="flex items-center justify-between mb-4">
              <label className="block text-sm font-medium text-gray-700">
                Key-Value Configuration
              </label>
              <button
                onClick={addKeyValue}
                className="px-3 py-1 text-sm font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100"
              >
                Add Field
              </button>
            </div>

            <div className="space-y-3 max-h-96 overflow-y-auto">
              {flattenedConfig.length > 0 ? (
                flattenedConfig.map(({ key, value }, index) => (
                  <div
                    key={index}
                    className="flex items-center gap-3 p-3 bg-gray-50 rounded-md"
                  >
                    <input
                      type="text"
                      value={key}
                      onChange={(e) => {
                        const oldKey = key;
                        const newKey = e.target.value;
                        if (newKey !== oldKey) {
                          removeKeyValue(oldKey);
                          handleKeyValueChange(newKey, value);
                        }
                      }}
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="Key"
                    />
                    <span className="text-gray-400">=</span>
                    <input
                      type="text"
                      value={value}
                      onChange={(e) =>
                        handleKeyValueChange(key, e.target.value)
                      }
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="Value"
                    />
                    <button
                      onClick={() => removeKeyValue(key)}
                      className="px-2 py-1 text-red-600 hover:bg-red-50 rounded-md"
                    >
                      ×
                    </button>
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <p>
                    No configuration fields. Click "Add Field" to get started.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="mt-6 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={handleSaveConfig}
            disabled={!!validationError}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Save Configuration
          </button>

          {saveStatus && (
            <div
              className={`flex items-center gap-2 text-sm ${
                saveStatus.includes("successfully")
                  ? "text-green-600"
                  : saveStatus.includes("Saving")
                  ? "text-blue-600"
                  : "text-red-600"
              }`}
            >
              {saveStatus.includes("successfully") && (
                <CheckCircleIcon className="h-4 w-4" />
              )}
              {saveStatus}
            </div>
          )}
        </div>

        <div className="text-sm text-gray-500">
          Format: {configFormat.toUpperCase()} • Mode:{" "}
          {editMode === "code" ? "Code Editor" : "Key-Value"}
        </div>
      </div>
    </div>
  );
}

export default ConfigEditor;
