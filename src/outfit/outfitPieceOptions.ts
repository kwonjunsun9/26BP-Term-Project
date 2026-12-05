import type { PieceKind } from './recommendation'

/** 내 옷차림 편집 화면의 의상 선택 목록. 추천 카탈로그 이름보다 넓게 묶은 이름이고, 모두 8자 이하입니다. */
export type PieceOptionGroup = { readonly label: string; readonly items: readonly string[] }

export const pieceOptionGroups: Record<PieceKind, readonly PieceOptionGroup[]> = {
  outer: [
    { label: '패딩류', items: ['롱패딩', '숏패딩', '경량 패딩', '패딩 조끼'] },
    { label: '코트류', items: ['롱코트', '하프코트', '트렌치코트', '무스탕', '퍼 재킷'] },
    { label: '재킷류', items: ['블레이저', '트위드 재킷', '레더 재킷', '데님 재킷', '워크 재킷', '점퍼', '바람막이', '야상'] },
    { label: '가볍게 걸치는 것', items: ['가디건', '플리스', '후드 집업', '셔츠'] },
  ],
  top: [
    { label: '니트류', items: ['니트', '터틀넥 니트', '폴로 니트', '반팔 니트'] },
    { label: '티셔츠류', items: ['반팔 티셔츠', '긴팔 티셔츠', '맨투맨', '후드티', '반집업', '폴로 피케', '민소매'] },
    { label: '셔츠·블라우스', items: ['셔츠', '반팔 셔츠', '린넨 셔츠', '블라우스', '반팔 블라우스'] },
    { label: '원피스', items: ['원피스', '니트 원피스'] },
    { label: '운동복', items: ['기능성 긴팔', '기능성 반팔'] },
  ],
  bottom: [
    { label: '데님', items: ['스트레이트 데님', '와이드 데님', '부츠컷 데님'] },
    { label: '슬랙스', items: ['슬랙스', '와이드 슬랙스', '린넨 슬랙스'] },
    { label: '면바지', items: ['치노 팬츠', '와이드 팬츠', '린넨 팬츠', '카고 팬츠', '코듀로이 팬츠'] },
    { label: '편한 바지', items: ['트레이닝 팬츠', '조거 팬츠', '레깅스', '나일론 팬츠'] },
    { label: '반바지', items: ['반바지', '트레이닝 쇼츠'] },
    { label: '스커트', items: ['미디 스커트', '롱스커트', '데님 스커트'] },
  ],
  shoes: [
    { label: '운동화', items: ['스니커즈', '운동화'] },
    { label: '단화·구두', items: ['로퍼', '구두'] },
    { label: '부츠', items: ['첼시 부츠', '앵클 부츠', '롱부츠', '양털 부츠'] },
    { label: '여름 신발', items: ['샌들', '슬리퍼'] },
  ],
}

/** select에서 "직접 입력"을 뜻하는 값. 실제 옷 이름과 겹치지 않습니다. */
export const customPieceValue = '__custom__'

export function isListedPiece(kind: PieceKind, name: string) {
  return pieceOptionGroups[kind].some(({ items }) => items.includes(name))
}
