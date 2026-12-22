#!/bin/bash
# Starts the guide on a virtual screen, with a virtual sound card, and the stream server that
# captures both. If any of them stops, the container stops, so Docker's restart policy applies.
set -eu
cd "$(dirname "$0")/.."

# Start as root only to make a mounted data folder writable, then drop to the guide user.
if [ "$(id -u)" = 0 ]; then
  chown -R guide:guide "$GUIDE_DATA"
  mkdir -p -m 1777 /tmp/.X11-unix
  export HOME=/home/guide
  exec setpriv --reuid guide --regid guide --init-groups -- "$PWD/docker/entrypoint.sh" "$@"
fi

mkdir -p "$GUIDE_DATA/custom"
if [ ! -e "$GUIDE_DATA/config.json" ]; then
  # 127.0.0.1 would only accept video from inside the container
  sed 's#udp://127\.0\.0\.1:#udp://0.0.0.0:#' config.json > "$GUIDE_DATA/config.json"
fi
[ -e "$GUIDE_DATA/messages.json" ] || cp messages.json "$GUIDE_DATA/messages.json"

# fixed names: /tmp survives a restart of the container, so new ones each time would pile up
XDG_RUNTIME_DIR=/tmp/guide-run
rm -rf "$XDG_RUNTIME_DIR"
mkdir -m 700 "$XDG_RUNTIME_DIR"
export XDG_RUNTIME_DIR
export DISPLAY=:99 PULSE_SINK=guide
# the window is 640 wide with "aspect": "tv", otherwise 720
SCREEN_WIDTH=$(node -p "try { JSON.parse(fs.readFileSync(process.argv[1], 'utf8')).aspect === 'tv' ? 640 : 720 } catch { 720 }" "$GUIDE_DATA/config.json")
export SCREEN_WIDTH

trap 'trap - TERM INT; kill $(jobs -p) 2>/dev/null; wait; exit 0' TERM INT

# both print harmless warnings, so their output is only shown if they don't start
LOG=/tmp/guide-start.log
: > "$LOG"
rm -f /tmp/.X99-lock
Xvfb "$DISPLAY" -screen 0 "${SCREEN_WIDTH}x480x24" -nolisten tcp >>"$LOG" 2>&1 &
pulseaudio -n --daemonize=no --exit-idle-time=-1 --log-level=error \
  -L "module-null-sink sink_name=guide rate=48000" -L module-native-protocol-unix >>"$LOG" 2>&1 &

ready() { [ -e /tmp/.X11-unix/X99 ] && pactl info >/dev/null 2>&1; }
for _ in $(seq 50); do ready && break; sleep 0.2; done
ready || { cat "$LOG" >&2; echo 'the virtual screen or sound card did not start' >&2; exit 1; }

node docker/stream.js &
# Chromium's own sandbox needs privileges a container doesn't have; the guide only loads its own files.
# --log-level=3 hides its complaints about the desktop services (D-Bus) that a container lacks.
node_modules/electron/dist/electron --no-sandbox --log-level=3 --disable-gpu --disable-dev-shm-usage . &

status=0
wait -n || status=$?
echo "a part of the guide stopped (exit $status); stopping the container" >&2
kill $(jobs -p) 2>/dev/null || true
exit 1
