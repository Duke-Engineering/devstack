import { useEffect, useState } from "react";
import { highlight, languages } from "prismjs";
import Editor from "react-simple-code-editor";
import "prismjs/components/prism-yaml"; // Import YAML language
import "prismjs/components/prism-json"; // Import JSON language
import "prismjs/themes/prism.css"; // Basic PrismJS theme

function ConfigEditor() {
  const [configContent, setConfigContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [saveStatus, setSaveStatus] = useState("");
  const [isYaml, setIsYaml] = useState(false); // To determine content type for highlighting
  const [validationError, setValidationError] = useState(""); // For frontend validation errors

  useEffect(() => {
    fetch("/api/config/get")
      .then((response) => {
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        // Check content type from headers if available, or infer from filename
        const contentType = response.headers.get("Content-Type");
        if (contentType && contentType.includes("yaml")) {
          setIsYaml(true);
        } else if (contentType && contentType.includes("json")) {
          setIsYaml(false);
        } else {
          // Fallback: infer from filename if not explicitly set by backend (which it currently isn't)
          // For now, we'll assume it's YAML based on our current setup, adjust if needed
          setIsYaml(true); // Default to YAML for now, based on config.yaml setup
        }
        return response.text();
      })
      .then((data) => {
        setConfigContent(data);
        setLoading(false);
      })
      .catch((error) => {
        setError(error);
        setLoading(false);
      });
  }, []);

  const highlightCode = (code: string) => {
    if (isYaml) {
      return highlight(code, languages.yaml, "yaml");
    }
    return highlight(code, languages.json, "json");
  };

  const handleConfigChange = (code: string) => {
    setConfigContent(code);
    setValidationError(""); // Clear validation error on change
  };

  const validateConfig = (content: string, isYamlFormat: boolean) => {
    if (isYamlFormat) {
      try {
        // Simple YAML validation: try to parse it
        // Note: This is a basic client-side check. Full validation is done on backend.
        // We can't use YAML.parse directly in browser without a YAML parser library.
        // For a more robust client-side YAML validation, you'd integrate a library like 'js-yaml'.
        // For now, let's just do a length check to avoid sending empty/trivial content.
        if (content.trim().length === 0) {
          return "Configuration cannot be empty.";
        }
        // We'll rely on the backend for true YAML structural validation.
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

  const handleSaveConfig = () => {
    const validationMessage = validateConfig(configContent, isYaml);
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
        setValidationError(""); // Clear any previous validation errors
        // Optionally, re-fetch services to update the ServiceList if config changed
        // window.location.reload(); // Simple reload, or trigger an event
        setTimeout(() => setSaveStatus(""), 3000); // Clear status after 3 seconds
      })
      .catch((error) => {
        setSaveStatus(`Error saving configuration: ${error}`);
      });
  };

  if (loading) {
    return <div>Loading configuration...</div>;
  }

  if (error && typeof error === "object" && "message" in error) {
    return <div>Error loading configuration: {(error as Error).message}</div>;
  }

  return (
    <div>
      <h2>Configuration Editor</h2>
      {validationError && <p style={{ color: "red" }}>{validationError}</p>}
      <Editor
        value={configContent}
        onValueChange={handleConfigChange}
        highlight={highlightCode}
        padding={10}
        style={{
          fontFamily: '"Fira code", "Fira Mono", monospace',
          fontSize: 14,
          background: "#f4f4f4",
          border: "1px solid #ccc",
          borderRadius: "5px",
          minHeight: "300px",
          overflow: "auto",
          lineHeight: "1.5",
          marginBottom: "1rem",
        }}
      />
      <button onClick={handleSaveConfig}>Save</button>
      {saveStatus && <p>{saveStatus}</p>}
    </div>
  );
}

export default ConfigEditor;
