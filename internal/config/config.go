package config

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"gopkg.in/yaml.v3"
)

// ServiceConfig defines the configuration for a single microservice.
type ServiceConfig struct {
	Image       string            `yaml:"image" json:"image"`
	Port        string            `yaml:"port" json:"port"`
	Environment map[string]string `yaml:"environment" json:"environment"`
}

// Config defines the overall structure of the configuration file.
type Config struct {
	Services map[string]ServiceConfig `yaml:"services" json:"services"`
}

// LoadConfig reads and parses the configuration file from the given path.
func LoadConfig(path string) (*Config, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}

	var config Config
	ext := filepath.Ext(path)

	switch ext {
	case ".yaml", ".yml":
		err = yaml.Unmarshal(data, &config)
		if err != nil {
			return nil, err
		}
	case ".json":
		err = json.Unmarshal(data, &config)
		if err != nil {
			return nil, err
		}
	default:
		return nil, fmt.Errorf("unsupported configuration file format: %s", ext)
	}

	return &config, nil
}

// GenerateDockerComposeYAML generates the content for a docker-compose.yml file.
func (c *Config) GenerateDockerComposeYAML() (string, error) {
	var sb strings.Builder
	sb.WriteString("version: '3.8'\n")
	sb.WriteString("services:\n")

	for name, service := range c.Services {
		sb.WriteString(fmt.Sprintf("  %s:\n", name))
		sb.WriteString(fmt.Sprintf("    image: %s\n", service.Image))

		if service.Port != "" {
			sb.WriteString(fmt.Sprintf("    ports:\n      - \"%s:%s\"\n", service.Port, service.Port))
		}

		if len(service.Environment) > 0 {
			sb.WriteString("    environment:\n")
			for key, value := range service.Environment {
				sb.WriteString(fmt.Sprintf("      %s: \"%s\"\n", key, value))
			}
		}
	}

	return sb.String(), nil
}
