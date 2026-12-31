#!/bin/bash
# Checks plugins/heypippy-diary/skills/evening-diary/evening.sh in a temporary folder, on days of its own.
set -u
script="$(cd "$(dirname "$0")/.." && pwd)/plugins/heypippy-diary/skills/evening-diary/evening.sh"
t="$(mktemp -d)" || exit 1; trap 'rm -rf "$t"' EXIT
mkdir "$t/bin" && printf '#!/bin/sh\ncase "$1" in +%%F) echo "$DAY" ;; +%%H%%M%%z) echo "${NOW:-0700}${ZONE:-+0900}" ;; +%%z) echo "${ZONE:-+0900}" ;; esac\n' > "$t/bin/date" && chmod +x "$t/bin/date" || exit 1
bad=0; ok() { if eval "$2"; then echo "✔ $1"; else echo "✘ $1"; bad=1; fi; }
e() { PATH="$t/bin:$PATH" DAY="${DAY:-2027-01-01}" "$script" "$t/diary" "$@"; }
evening() { DAY="$1" e tonight 21:00; } # what one morning gives, and the question set where there is one
ask() { evening "$1"; }
fresh() { rm -rf "$t/diary"; }

ok "nobody asked for it: no question, and no file" '[ "$(evening 2027-01-01)" = "none: the user has not asked for the evening question" ] && [ ! -e "$t/diary" ]'
e begin en; first="$(ask 2027-01-01)"
ok "the first says how to stop, at the hour in the computer's zone, with the day as its note" '[ "$(jq -r "[.at,.ask_reply]|join(\" \")" <<<"$first")" = "2027-01-01T21:00+09:00 diary 2027-01-01" ] && [[ "$first" == *"reply “stop”"* ]]'
ok "a second run of the day gives the very same alert, and the day stands once, with that alert" '[ "$(evening 2027-01-01)" = "$first" ] && [ "$(grep 2027-01-01 "$t/diary/evening.txt")" = "2027-01-01 asked $first" ]'
second="$(ask 2027-01-02)"; third="$(ask 2027-01-03)"; fourth="$(ask 2027-01-04)"; fifth="$(ask 2027-01-05)"
ok "without a reply: a second, a third that says it is the last, and no fourth" '[[ "$second" == *"One line is enough.\""* && "$third" == *"will not ask again"* && "$fourth" == "none: three evenings"* && "$fifth" == "none: it is stopped"* ]]'
e begin en; again="$(ask 2027-01-06)"; ok "asked for again, it begins as the first time" '[[ "$again" == *"reply “stop”"* ]]'
ask 2027-01-07 >/dev/null; e answered 2027-01-07; next="$(ask 2027-01-08)"; ask 2027-01-09 >/dev/null; last="$(ask 2027-01-10)"
ok "a reply begins the count anew" '[[ "$next" == *"One line is enough.\""* && "$last" == *"will not ask again"* ]]'
ok "only today's line keeps its alert, so the days before read plainly" '[ "$(sed -n "/2027-01-07/,/2027-01-09/p" "$t/diary/evening.txt" | tr "\n" ,)" = "2027-01-07 answered,2027-01-08 asked,2027-01-09 asked," ]'
ok "a late reply to an older evening leaves the evenings after it unanswered" 'fresh; e begin en; ask 2027-02-01 >/dev/null; ask 2027-02-02 >/dev/null; e answered 2027-02-01; [[ "$(ask 2027-02-03)" == *"One line is enough.\""* ]] && [[ "$(ask 2027-02-04)" == *"will not ask again"* ]]'
ok "stopped by a word it stays so, the days before stand, and it names its questions" '[ "$(e stop)" = "Today'"'"'s diary" ]; [[ "$(evening 2027-02-05)" == "none: it is stopped"* ]] && grep -qx "2027-02-01 answered" "$t/diary/evening.txt"'
ok "a reply noted after the stop leaves it stopped, in a folder that knows nothing of that day too" 'e answered 2027-01-20; [[ "$(evening 2027-02-06)" == "none: it is stopped"* ]] && fresh && e stop >/dev/null && e answered 2027-02-05 && [[ "$(evening 2027-02-06)" == "none: it is stopped"* ]]'
ok "the last of three gives its own words again too" 'fresh; e begin en; ask 2027-02-10 >/dev/null; ask 2027-02-11 >/dev/null; a="$(ask 2027-02-12)"; [[ "$a" == *"will not ask again"* ]] && [ "$a" = "$(NOW=2059 evening 2027-02-12)" ]'
ok "one that was not set gives the same alert again that day, and is asked once more" 'e unasked 2027-02-12; grep -q "^2027-02-12 unasked {" "$t/diary/evening.txt" && [ "$a" = "$(evening 2027-02-12)" ] && grep -q "^2027-02-12 asked {" "$t/diary/evening.txt"'
ok "left unset it does not count as an evening without a reply" 'e unasked 2027-02-12; [[ "$(ask 2027-02-13)" == *"will not ask again"* ]] && grep -qx "2027-02-12 unasked" "$t/diary/evening.txt"'
ok "the last one's words stay the same that day after a late reply, at another hour and in another zone" 'b="$(evening 2027-02-13)"; e answered 2027-02-10; [ "$b" = "$(DAY=2027-02-13 ZONE=+0800 e tonight 22:30)" ] && [ "$(grep -c 2027-02-13 "$t/diary/evening.txt")" = 1 ]'
ok "its hour is past by the zone it was set in" '[[ "$(NOW=1930 ZONE=+0800 evening 2027-02-13)" == *"will not ask again"* && "$(NOW=2000 ZONE=+0800 evening 2027-02-13)" == "none: 21:00+09:00 is past today" ]]'
ok "three that were not set do not stop it, and the first to be set still says how to stop" 'fresh; e begin en; for d in 01 02 03; do ask 2027-04-$d >/dev/null; e unasked 2027-04-$d; done; [[ "$(ask 2027-04-04)" == *"reply “stop”"* ]]'
ok "asked for while it is on changes nothing" 'a="$(cat "$t/diary/evening.txt")"; e begin en; [ "$a" = "$(cat "$t/diary/evening.txt")" ]'
ok "a day whose reply is in is not asked again" 'e answered 2027-02-13; [ "$(evening 2027-02-13)" = "none: today'"'"'s has its reply" ]'
fresh; e begin en
ok "once the hour is past there is none that day" '[[ "$(NOW=2100 evening 2027-03-01)" == "none: 21:00 is past today" ]]'
ok "another zone" '[ "$(ZONE=-0330 evening 2027-03-01 | jq -r .at)" = "2027-03-01T21:00-03:30" ]'
ok "in the language it was begun in, also once it has begun again" 'fresh; e begin ko; k="$(DAY=2027-03-01 e tonight 20:30)"; e stop >/dev/null; e begin en; [ "$(jq -r .title <<<"$k")" = "오늘 일기" ] && [ "$(evening 2027-03-02 | jq -r .title)" = "Today'"'"'s diary" ]'
ok "an hour or a day written otherwise is refused, and nothing is noted" 'a="$(cat "$t/diary/evening.txt")"; ! e tonight 9pm 2>/dev/null && ! e answered yesterday 2>/dev/null && ! e begin 2>/dev/null && [ "$(cat "$t/diary/evening.txt")" = "$a" ]'
ok "a folder under the home folder" 'HOME="$t/house" PATH="$t/bin:$PATH" "$script" "~/my diary" begin ko && [ -f "$t/house/my diary/evening.txt" ]'
ok "the zone of another day, summer and winter" '[ "$(TZ=America/New_York "$script" "$t/diary" offset 2027-07-01) $(TZ=America/New_York "$script" "$t/diary" offset 2027-01-15)" = "-04:00 -05:00" ]'
exit "$bad"
