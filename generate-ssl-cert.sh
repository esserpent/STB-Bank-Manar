#!/bin/bash
# Wrapper to generate Angular dev SSL certificates from repository root

set -e

cd frontend
bash generate-ssl-cert.sh
