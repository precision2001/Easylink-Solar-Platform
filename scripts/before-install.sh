#!/bin/bash
set -euo pipefail
# Runs as root (no runas). The running site's build (.next) is left in place
# so it keeps serving through the file copy. Only a previous attempt's
# side directories are removed, before CodeDeploy writes the new .next-new.
TARGET="/home/ubuntu/easylink-solar/web"
rm -rf "$TARGET/.next-new" "$TARGET/.next-old"
