# 행정동 경계 데이터

원자료는 [통계청 통계지리정보서비스(SGIS)](https://sgis.kostat.go.kr)가 [공공누리 제1유형](https://www.kogl.or.kr/info/licenseType1.do)으로 공개한 행정동 경계입니다. 가공 데이터는 [vuski/admdongkor](https://github.com/vuski/admdongkor)가 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)으로 배포합니다. [데이터 라이선스 안내](https://github.com/vuski/admdongkor/blob/master/LICENSE-DATA)

앱은 [2026년 10월 1일판 GeoJSON](https://github.com/vuski/admdongkor/blob/master/ver20261001/HangJeongDong_ver20261001.geojson)을 사용합니다. 표시 이름은 해당하는 시·군·구·읍·면·동 순으로 구성하고, 붙어 있는 시·구 이름을 띄어 썼습니다. 위경도는 10만 배 한 정수로 반올림했습니다. 폴리곤별 경계 상자를 추가하고, 경계 링은 첫 점의 좌표와 이후 점 사이의 차이로 저장한 뒤 gzip으로 압축했습니다.

`administrative-district-codes.bin`은 같은 자료의 `adm_cd2` 10자리 코드를 앱의 행정동 표시 이름과 경계 상자에 맞춰 색인한 gzip JSON입니다. 기상청 자외선지수의 행정동 조회에 사용합니다. [가공에 사용한 GeoJSON 리비전](https://github.com/vuski/admdongkor/blob/078ef4ac13b8bfeb215d2eabace49f4fdea71d5e/ver20261001/HangJeongDong_ver20261001.geojson)
