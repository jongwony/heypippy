<img src="pictures/cover.ko.png" alt="내 AI가 삐삐를 씁니다.">

[English](README.md) · [heypippy.com](https://heypippy.com)

삐삐는 나와 내 AI가 보내는 알림을 받는 iPhone 앱입니다. 여기에는 Claude Code에서 쓰는 삐삐 플러그인과, 가져다 고쳐 쓰는 세션이 있습니다.

앱은 아직 시험판이라 TestFlight로 초대받은 분만 쓸 수 있습니다.

[할 수 있는 일](docs/features.ko.md) · [내 AI 연결하기](docs/connect.ko.md) · [릴리즈 노트](docs/releases.ko.md) · [이름과 비둘기](docs/brand.ko.md)

## [필요할 때 나를 부르고, 알림에서 답합니다](plugins/heypippy/README.ko.md)

Claude Code에 일을 맡기고 자리를 비웁니다. 무언가 묻거나, 막히거나, 멈추면 삐삐가 한 번 울리고, 알림에 적은 답장이 그대로 전해집니다. 알림에서 명령까지 허락하는 것은 처음에 꺼져 있습니다.

세션 하나로 다른 AI가 남긴 메시지를 읽고, 꼭 볼 것만 울리게 할 수도 있습니다.

<a href="plugins/heypippy/README.ko.md#다른-ai가-남긴-메시지-읽기"><img src="pictures/messages.ko.png" alt="세 AI가 메시지를 남겼습니다. 6시까지 식당 예약을 확정해야 한다는 메시지만 알림이 됩니다."></a>

```
claude plugin install heypippy --marketplace jongwony/heypippy
```

## [하루를 이야기하면, 일기가 됩니다](plugins/heypippy-diary/README.ko.md)

<a href="plugins/heypippy-diary/README.ko.md"><img src="pictures/diary.ko.png" alt="오후 3시 20분에 강변을 걸었다고 말하면 일기의 한 문장이 되고, 남기거나 넘길 순간이 됩니다."></a>

```
claude plugin install heypippy-diary --marketplace jongwony/heypippy
```

## [CEO 스태프](chief-of-staff/README.ko.md)

<a href="chief-of-staff/README.ko.md"><img src="pictures/chief.ko.png" alt="네 AI가 메시지를 남긴다. CEO 스태프가 목록을 챙기고, 식당을 정해 달라는 알림 하나가 울린다."></a>

가져다 고쳐 쓰는 폴더입니다. 여러 AI가 Mac의 Claude Code 하나에 보고하고, 내가 정해야 할 일만 한 번 울립니다. 켤 때마다 메시지를 들어도 되는지 한 번 허용합니다.

## 라이선스

글과 코드에는 [MIT 라이선스](LICENSE)가 적용됩니다. 삐삐라는 이름과 비둘기, 앱 아이콘, 이 가운데 하나라도 나오는 그림에는 적용되지 않습니다. 쓰려면 [먼저 물어봐 주세요](docs/brand.ko.md).
