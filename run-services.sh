#!/bin/bash
# check if docker is running
if ! docker info > /dev/null 2>&1; then
    echo "Docker is not running"
    exit 1
fi

# check if docker compose is installed
if ! docker compose version > /dev/null 2>&1; then
    echo "Docker compose is not installed"
    exit 1
fi

# check if docker compose version is less than 2.14.2
VERSION=$(docker compose version | grep -o 'version v[0-9.]*' | awk '{print $2}' | cut -d 'v' -f 2)
EXPECTED_VERSION="2.14.2"
if awk "BEGIN {exit !($VERSION < $EXPECTED_VERSION)}"; then
    echo "Docker compose version is $VERSION"
    echo "Please install latest version of docker compose"
    exit 1
fi

# Run the services
docker compose -f "`dirname $0`"/compose.services.yaml up -d


