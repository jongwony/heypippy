<img src="pictures/cover.en.png" alt="Your AI uses Hey Pippy.">

[한국어](README.ko.md) · [heypippy.com](https://heypippy.com/en)

Hey Pippy is an iPhone app for the alerts that you and your AI send. Here are its plugins for Claude Code, and a session to build on.

The app is a test version for now: only people invited through TestFlight can use it.

[What it can do](docs/features.md) · [Connecting your AI](docs/connect.md) · [Release notes](docs/releases.md) · [The name and the pigeon](docs/brand.md)

## [It calls you, and you answer from the alert](plugins/heypippy)

You gave Claude Code some work and left. When it asks something, is stuck or was stopped, Hey Pippy rings once, and your reply in the alert goes to it. Allowing commands from the alert is off at first.

One session can also read what your other AIs left, and ring only for what you must see:

<a href="plugins/heypippy#read-what-your-other-ais-left"><img src="pictures/messages.en.png" alt="Three AIs left messages. Only the one with a table to confirm by 6 pm becomes an alert."></a>

```
claude plugin install heypippy --marketplace jongwony/heypippy
```

## [Tell your day. It becomes a diary](plugins/heypippy-diary)

<a href="plugins/heypippy-diary"><img src="pictures/diary.en.png" alt="A person says that they walked by the river at 3:20 pm. It becomes a sentence in a diary, and a moment to keep or pass."></a>

```
claude plugin install heypippy-diary --marketplace jongwony/heypippy
```

## [Chief of Staff](chief-of-staff)

<a href="chief-of-staff"><img src="pictures/chief.en.png" alt="Four AIs leave messages. The chief of staff keeps the list, and one alert asks which restaurant."></a>

A folder to take and change. Your AIs report to one Claude Code on your Mac, and it rings once for what only you can decide. Each time it starts, you allow it to listen.

## Licence

[MIT](LICENSE), for the text and the code. It does not cover the name Hey Pippy, the pigeon, the app's icon or any picture that shows them: [ask first](docs/brand.md).
