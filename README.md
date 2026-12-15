# VitalStage — 메디컬 드라마 고증 바이탈 모니터 시뮬레이터

메디컬 드라마 · 영화 촬영을 위한 **100% 프론트엔드 SPA** 의학 고증 환자 감시 모니터 시뮬레이터입니다.

- **라이브 데모 (GitHub Pages)**: https://poorgrammera.github.io/VitalMonitorSimulator/
- **사용 설명서**: [docs/VitalStage_사용설명서.md](docs/VitalStage_사용설명서.md) · [docs/VitalStage_사용설명서.pptx](docs/VitalStage_사용설명서.pptx)

## 주요 기능

- **실제 장비 스크린샷 기반 6종 모니터 + 스마트워치 2종**: Philips IntelliVue MP70(`MediVue MX`), Nihon Kohden LifeScope TS(`PulseScope TS`), Siemens SC 7000(`SireVue SC7000`), GE CARESCAPE B850(`CareView B8`), Mindray BeneVision N12(`VitalWave N12`), ZOLL X Series(`RescuePulse X`, Real CPR Help 대시보드 포함), 원형/사각 스마트워치
- **240Hz 생리 파형 합성 & 60fps Canvas 2D 렌더링**: 심전도(11종 리듬), 침습 동맥압(ABP), 광용적맥파(SpO₂ Pleth), 호기말 이산화탄소(EtCO₂), 흉부 임피던스 호흡(RESP), 제세동 직후 약 2초 전기적 기절 정지 및 수동 CPR 아티팩트
- **실측 주파수 기반 Web Audio 사운드 엔진**: Philips / Siemens / Nihon Kohden / GE / ZOLL / IEC 60601-1-8 10종 사운드 프로필, SpO₂ 음정 변조 맥박음, 4채널 개별 믹서
- **AI 의학 자문 인터뷰 & 기존 시나리오 검수**: Google Gemini API(BYOK) 및 로컬 Ollama(`medgemma2:26b` 등) / OpenAI 호환 서버 연동
- **촬영 현장 전체화면 송출 & 60fps 영상 녹화**: 16:9(1920×1080) · 4:3(1280×960) · 1:1(1080×1080) 자동/수동 녹화, 연출 큐시트 인쇄(PDF), JSON 내보내기/불러오기

## 로컬 실행

```bash
npm install
npm run dev
```

프로덕션 빌드:

```bash
npm run build
```
