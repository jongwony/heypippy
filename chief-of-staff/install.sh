#!/bin/bash
# Has macOS start your chief of staff when you sign in, and again whenever it ends.
#   ./install.sh          put it in place and start it
#   ./install.sh remove   stop it and take it away
set -eu
here="$(cd "$(dirname "$0")" && pwd)"
name=com.heypippy.chief-of-staff
file="$HOME/Library/LaunchAgents/$name.plist"
stop() { launchctl bootout "gui/$(id -u)/$name" 2>/dev/null || true; }
case "${1:-}" in
  remove) stop; rm -f "$file"; echo "removed"; exit ;;
  "") ;;
  *) echo "./install.sh, or ./install.sh remove" >&2; exit 1 ;;
esac
[ -f "$here/state/session" ] || { echo "Run ./chief-of-staff.sh once first: you sign in there." >&2; exit 1; }

mkdir -p "$(dirname "$file")"
rm -f "$file"
put() { plutil -insert "$@" "$file"; }
plutil -create xml1 "$file"
put Label -string "$name"
put ProgramArguments -array
put ProgramArguments.0 -string "$here/chief-of-staff.sh"
put ProgramArguments.1 -string service
put EnvironmentVariables -dictionary
put EnvironmentVariables.PATH -string "$PATH"
[ -z "${CLAUDE_CONFIG_DIR:-}" ] || put EnvironmentVariables.CLAUDE_CONFIG_DIR -string "$CLAUDE_CONFIG_DIR"
put RunAtLoad -bool true
put KeepAlive -bool true
put ThrottleInterval -integer 60
put StandardOutPath -string "$here/state/log"
put StandardErrorPath -string "$here/state/log"
stop
rm -f "$here/state/called" # so that this start calls you
for try in 1 2 3; do launchctl bootstrap "gui/$(id -u)" "$file" 2>/dev/null && { echo "installed"; exit; }; sleep 2; done
echo "macOS did not start it: launchctl bootstrap gui/$(id -u) $file" >&2; exit 1
