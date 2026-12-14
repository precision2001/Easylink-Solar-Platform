#!/bin/bash
# CodeDeploy ApplicationStart.
#
# CodeBuild has already compiled the app into .next-new. This script does not
# compile on the server when that directory is present. The previous start
# ran `npm run build` here with a 2.5 GB heap on a 2 GB instance, while the
# live process was still up, so the box spent the whole compile (about 10
# minutes) unable to answer requests. CodeDeploy was also copying a `.next`
# tree onto the directory the process was serving, which 500s on its own.
#
# The live `.next` stays until `.next-new` is complete. Then the directories
# are renamed and pm2 reloads. `next start` binds one port, so it runs as a
# single process: reload restarts that process, and the gap is the restart,
# not the compile.
set -uo pipefail

export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"

cd /home/ubuntu/easylink-solar/web

if [ ! -f .next-new/BUILD_ID ]; then
  # Hand install, or a bundle that skipped CodeBuild. Compile beside the
  # live directory. Heap is capped below the machine's RAM so this fallback
  # is less likely to kill the process that is still serving `.next`.
  echo "No prebuilt .next-new — building beside the live site."
  rm -rf .next-new
  build_ok=0
  if SKIP_TYPECHECK=1 NEXT_DIST_DIR=.next-new NODE_OPTIONS="--max-old-space-size=1024" npm run build \
    && [ -f .next-new/BUILD_ID ]; then
    build_ok=1
  fi
  if [ "$build_ok" -ne 1 ]; then
    rm -rf .next-new
    echo "Build FAILED — the existing .next is still what visitors get." >&2
    exit 1
  fi
fi

# Renames on one filesystem are atomic. The old process is reloaded on the
# next lines, so this window is the rename plus the restart.
rm -rf .next-old
if [ -d .next ]; then
  mv .next .next-old
fi
if ! mv .next-new .next; then
  echo "Could not move .next-new into place." >&2
  if [ -d .next-old ] && [ ! -d .next ]; then
    mv .next-old .next
  fi
  exit 1
fi

if [ ! -f .next/BUILD_ID ]; then
  echo "Swap did not leave a build in .next." >&2
  if [ -d .next-old ]; then
    rm -rf .next
    mv .next-old .next
  fi
  exit 1
fi

# reload restarts cluster workers one at a time. For the single fork-mode
# process `next start` uses, pm2 treats reload as a restart — and only now,
# with the new files already in place.
if pm2 describe easylink-solar > /dev/null 2>&1; then
  pm2 reload easylink-solar --update-env
else
  pm2 start npm --name "easylink-solar" -- start
fi
pm2 save

rm -rf .next-old
echo "Serving the new build."
