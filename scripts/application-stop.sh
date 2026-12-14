#!/bin/bash
# Do not stop the site here. CodeDeploy copies the new source and a finished
# .next-new while this process keeps serving the current .next. start.sh
# swaps the directories only after that build is complete, then reloads.
exit 0
