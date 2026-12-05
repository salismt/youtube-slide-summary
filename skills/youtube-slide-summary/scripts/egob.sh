#!/bin/sh
# Run one browser action from actions.mjs through ego-browser.
# usage: egob.sh '<json args with "action">'
#   egob.sh '{"action":"open","url":"https://www.youtube.com/watch?v=ID"}'
#   egob.sh '{"action":"scan","space":12,"page":"p1","out":"/abs/scan","step":2}'
# ego-browser scripts don't see env vars or argv, so the args are written into the script text.
set -e
here=$(cd "$(dirname "$0")" && pwd)
{ printf 'const ARGS = %s;\n' "$1"; cat "$here/actions.mjs"; } | ego-browser nodejs
