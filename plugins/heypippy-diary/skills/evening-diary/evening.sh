#!/bin/sh
# The evening question's record, one line a question in <folder>/evening.txt, and what follows from it.
#   evening.sh <folder> begin <ko|en>      the user wants to be asked from now on, in that language
#   evening.sh <folder> stop               and no more; gives the title its questions have
#   evening.sh <folder> answered <day>     its reply is dealt with
#   evening.sh <folder> tonight <hour>     notes that this evening is asked and gives the alert's arguments, which stand
#                                          in today's line and are given again as they are until the day is over; or none and why
#   evening.sh <folder> unasked <day>      that day's question was not set: it counts as no evening without a reply
#   evening.sh <folder> offset <day>       the computer's zone on that day, as +09:00
set -eu
usage() { echo "evening.sh: $1" >&2; exit 2; }
[ $# -ge 2 ] || usage "needs a folder and a command"
folder="$1" command="$2"; shift 2
case "$folder" in "~") folder="$HOME" ;; "~/"*) folder="$HOME/${folder#??}" ;; esac
record="$folder/evening.txt"
isday() { case "${1:-}" in [0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]) ;; *) usage "a day is written 2026-12-30" ;; esac; }
none() { echo "none: $1"; exit 0; }
add() { mkdir -p "$folder"; echo "$1" >> "$record"; }
rewrite() { [ ! -f "$record" ] || { awk "$@" "$record" > "$record.new" && mv "$record.new" "$record"; }; }
# Whether it is on: what the last "begun" or "stopped" says, whatever was noted after it.
state() { [ ! -f "$record" ] || awk '$1 == "begun" { s = "on" } $1 == "stopped" { s = "off" } END { print s }' "$record"; }
language() { [ ! -f "$record" ] || awk '$1 == "begun" { l = $2 } END { print l }' "$record"; }
# Whether the minute $1, as 21:00+09:00, has come.
come() { awk -v at="$1" -v now="$(date +%H%M%z)" 'BEGIN {
  utc = substr(now, 1, 2) * 60 + substr(now, 3, 2) - (substr(now, 5, 1) "1") * (substr(now, 6, 2) * 60 + substr(now, 8, 2))
  due = substr(at, 1, 2) * 60 + substr(at, 4, 2) - (substr(at, 6, 1) "1") * (substr(at, 7, 2) * 60 + substr(at, 10, 2))
  exit !(utc >= due) }'; }

case "$command" in
  begin) case "${1:-}" in ko | en) ;; *) usage "the language is ko or en" ;; esac
    [ "$(state)" = on ] || add "begun $1" ;;
  stop) [ "$(state)" = off ] || add "stopped"
    case "$(language)" in ko) echo "오늘 일기" ;; *) echo "Today's diary" ;; esac ;;
  unasked) isday "${1:-}"; rewrite -v d="$1" '$1 == d && $2 == "asked" { sub(/ asked/, " unasked") } { print }' ;;
  answered) isday "${1:-}"
    if [ -f "$record" ] && grep -q "^$1 " "$record"; then rewrite -v d="$1" '$1 == d { print d, "answered"; next } { print }'; else add "$1 answered"; fi ;;
  offset) isday "${1:-}"
    zone="$(date -j -f "%Y-%m-%d %H:%M" "$1 12:00" +%z 2>/dev/null || date -d "$1 12:00" +%z)"
    echo "${zone%??}:${zone#???}" ;;
  tonight)
    hour="${1:-}" today="$(date +%F)"
    case "$hour" in [0-1][0-9]:[0-5][0-9] | 2[0-3]:[0-5][0-9]) ;; *) usage "the hour is written 21:00, not '$hour'" ;; esac
    case "$(state)" in
      "") none "the user has not asked for the evening question" ;;
      off) none "it is stopped until the user asks for it again" ;;
    esac
    line="$(awk -v d="$today" '$1 == d { l = $0 } END { print l }' "$record")"
    case "$line" in
      "$today answered"*) none "today's has its reply" ;;
      "$today "*asked" {"*)
        alert="{${line#*\{}" at="${line#*\"at\":\"}"; at="${at%%\"*}"
        ! come "${at#*T}" || none "${at#*T} is past today"
        rewrite -v d="$today" '$1 == d { sub(/ unasked/, " asked") } { print }'
        echo "$alert"; exit 0 ;;
    esac
    zone="$(date +%z)"; zone="${zone%??}:${zone#???}"
    ! come "$hour$zone" || none "$hour is past today"
    # The days before today: how many in a row had a question and no reply, and whether one was asked at all since it began.
    silent="$(awk -v d="$today" '$1 == d || $2 == "unasked" { next } $2 == "asked" { n++; next } { n = 0 } END { print n + 0 }' "$record")"
    first="$(awk -v d="$today" '$1 == d { next } $1 == "begun" { f = 1 } $2 == "asked" || $2 == "answered" { f = 0 } END { print f + 0 }' "$record")"
    if [ "$silent" -ge 3 ]; then add "stopped"; none "three evenings had no reply, so it has stopped until the user asks for it again"; fi
    case "$(language)" in
      ko) title="오늘 일기" question="오늘 어땠어요?" plain=" 한 줄만 적어 주세요." begun=" 한 줄만 적어 주세요. 그만 물으려면 ‘그만’이라고 적으면 됩니다." final=" 오늘도 답이 없으면 이제 묻지 않을게요." background="오늘 일기: 저녁에 한 번 묻고, 적은 답으로 일기를 씁니다." ;;
      *) title="Today's diary" question="How was your day?" plain=" One line is enough." begun=" One line is enough. To be asked no more, reply “stop”." final=" If there is no reply today either, I will not ask again." background="Today's diary: asks once in the evening and writes the diary from the reply." ;;
    esac
    if [ "$first" = 1 ]; then question="$question$begun"; elif [ "$silent" = 2 ]; then question="$question$final"; else question="$question$plain"; fi
    alert="$(printf '{"title":"%s","message":"%s","at":"%sT%s%s","ask_reply":"diary %s","background":"%s","importance":0}' "$title" "$question" "$today" "$hour" "$zone" "$today" "$background")"
    # Only today's line keeps its alert: a day that is over is never asked again.
    rewrite -v d="$today" '$1 == d { next } $2 == "asked" || $2 == "unasked" { print $1, $2; next } { print }'
    add "$today asked $alert"
    echo "$alert" ;;
  *) usage "does not know '$command'" ;;
esac
