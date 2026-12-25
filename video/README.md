# 근육 움직임 영상 만들기 (시험판)

이 저장소의 모형(`engine.js`, `chain.js`, `model.json`, `regions/`)으로 자세와 길이를 계산해 1080×1080 영상을 만듭니다. 근육마다 달라지는 값은 `config/`의 설정 파일에만 둡니다.

```
pip install numpy scipy pillow python-fcl     # node, gcc, ffmpeg도 필요. Blender는 쓰지 않음
FONTS=<Pretendard ttf 폴더> python video/render.py video/config/serratus-upward-rotation.json video/out/serratus-upward-rotation
```

글꼴은 Muscle-Action-Atlas의 `engine/` 폴더에 있습니다. 라틴어 이름에는 Liberation Serif를 씁니다. `--still`을 붙이면 정지 화면 3장만 빠르게 만듭니다.

| 파일 | 하는 일 |
|---|---|
| `config/*.json` | 근육, 뼈, 움직임 범위, 시점, 확대, 각도 기준점, 추적점, 가닥 이름, 문구, 검사 한계 |
| `pose.js` | 모형으로 자세 61개, 가닥 길이, 실제 각도를 계산 |
| `render.py`, `shade.c` | 살을 가닥에 붙여 움직이고, 재질과 자막을 입혀 영상으로 묶음 |
| `check.py` | 모든 자세의 관절 간격, 뼈 겹침, 근육이 뼈를 뚫는 곳, 주름, 가닥 길이를 검사 |

## 알아 둘 점

- **각도**는 입력값이 아니라 뼈 기준점으로 잰 값입니다. 전거근 영상은 입력 24에서 상방회전 18.9°이고, 후방경사 12.9°가 함께 일어납니다. 견갑골이 3차원에서 돈 총량은 23.5°입니다.
- **색**은 모형의 길이 변화입니다. 근활성도가 아닙니다. 빨강은 짧아짐, 보라는 길어짐입니다.
- 전거근은 계산 가닥이 8개이고 근육 모형의 갈래는 9개입니다. 맨 아래 갈래는 8번 가닥의 값과 움직임을 빌려 그립니다.
- `avoid`에 적은 뼈 속으로 살이 들어가면 그림에서만 비켜 줍니다. 길이는 바뀌지 않습니다.
- 견갑골 상방회전 16°쯤부터 견갑골 앞면이 갈비뼈에 닿고, 정점에서 최대 3.5mm 겹칩니다. 모형의 움직임에서 온 것이라 영상에서 고치지 않았고 검사에 "어긋남"으로 남겨 두었습니다. 화면에서는 가려져 보이지 않습니다.

색, 음영, 시점, 화면 구성은 ChatGPT가 만든 전거근 v2를 옮긴 것이고, 섬유 결과 살의 움직임은 새로 짰습니다. 영상은 CC BY-SA 4.0이며 출처는 [ATTRIBUTION.md](../ATTRIBUTION.md)에 있습니다.
