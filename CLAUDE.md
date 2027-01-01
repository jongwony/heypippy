# heypippy

The plugins with which people's own AIs use Hey Pippy (삐삐 in Korean), the iPhone app for alerts from a person and their AI, and what one looks up about it. The website, heypippy.com, is not made here.

- `plugins/<name>/` is one plugin, listed in `.claude-plugin/marketplace.json`. `heypippy` alone holds the connector's address; every other plugin that calls Hey Pippy names `heypippy` in its `dependencies`, so that there is one server and one sign-in. A plain connection and one that receives messages both serve all of it but `send_to_agent`, which the second lacks.
- `chief-of-staff/` (Chief of Staff, in Korean CEO 스태프) is no plugin but a folder to take and change: one Claude Code that other AIs report to. It takes the address and the skill for messages from `plugins/heypippy`, and nothing else of it; the one plugin of its own, `replies/`, is loaded by its script and stands in no list. A power it gets is a tool in `chief-of-staff.sh`, never a sentence; one that lets a message reach further is off in `powers`.
- What stands here works for a stranger with the app and Claude Code: no key, no file of a certain computer, no name of a person. Every example is invented.
- A changed plugin gets a new `version`, and its README says the same in both languages.
- English says Hey Pippy, Korean says 삐삐; one sentence never holds both, but for a `description` (a skill's, a plugin's, the list's), which has to be found under either, and the line that says which language uses which.
- What lets a reply from the phone run something on the computer is off until its owner switches it on, by one switch.
- `scripts/check.sh` runs before a merge. A script that starts Claude Code gives it a home folder of its own: Claude in Chrome writes into the folder of every browser in the home it finds.
- `pictures/` holds what the pages here show, and a plugin holds its own icon. They are made elsewhere: their originals are not here. The pigeon and the app's icon are not drawn anew, recoloured or covered.
- `docs/` holds what people read about the app, each page in English and in Korean (`<name>.md`, `<name>.ko.md`). A line of `docs/features.md` ends in an id in a comment, the same in both languages: keep it with its line.
- `.github/watch/` asks the public addresses of Hey Pippy every ten minutes and tells its owner of a fault and of its end, each by one run that ends red: GitHub mails those to the account that last changed the workflow's `cron` line, so that line is changed by the owner's account alone. The mail's subject is the workflow's name. What it told last stands in the first comment of the pull request that `WATCH_THREAD` names, which stays locked and as it is. Issues are off here.
- A change comes by a pull request. Its commits and its merge carry the address that GitHub gives an account for private use (`…@users.noreply.github.com`): it is the clone's `user.email`, and the merge is made in the clone (`git merge --no-ff`) and pushed, for GitHub's button can write the account's own address.
- The reasoning of a change goes in its commit message. Neither a commit nor a pull request names a private repository, an internal issue or a session.
