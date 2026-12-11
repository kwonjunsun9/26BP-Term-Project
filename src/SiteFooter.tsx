import { useEffect, useId, useRef, useState } from 'react'
import { X } from 'lucide-react'

type Section = { title: string; body: string[] }
type LegalDocument = { title: string; effective: string; intro: string; sections: Section[] }

const effective = '2026년 12월 11일'
/** 문의·보호책임자 연락처입니다. 이용약관 7조와 처리방침 12조에 함께 쓰입니다. 주소가 정해지면 이 한 줄만 바꾸면 됩니다. */
const contact = 'kwonjunsun9@gmail.com'

/** 이용약관 초안입니다. 서비스 내용이 바뀌면 함께 고쳐 주세요. */
const terms: LegalDocument = {
  title: '이용약관',
  effective,
  intro: 'WOW(이하 "서비스")를 이용해 주셔서 감사합니다. 이 약관은 서비스를 이용할 때 필요한 기본 사항을 정합니다.',
  sections: [
    { title: '제1조 (서비스 내용)', body: [
      '서비스는 현재 날씨와 예보, 날씨에 맞는 옷차림 추천, 주요 언론사 뉴스 모아보기를 제공합니다.',
      '뉴스 모아보기는 각 언론사의 RSS, Google 뉴스, Google 트렌드(실시간 검색어), 네이버 검색 API(검색어 관심도) 자료를 가져와 보여 줍니다.',
      'Google 계정으로 로그인하면 내 코디를 저장하고 날짜별로 옷차림을 기록할 수 있습니다.',
    ] },
    { title: '제2조 (회원가입과 탈퇴)', body: [
      '회원가입은 Google 계정 로그인으로 이루어집니다.',
      '이용자는 언제든지 계정 메뉴의 "회원탈퇴"로 탈퇴할 수 있으며, 탈퇴하면 저장한 코디와 옷차림 기록이 삭제됩니다.',
    ] },
    { title: '제3조 (정보의 정확성)', body: [
      '날씨 정보는 기상청·에어코리아 등 공공 데이터를, 뉴스는 제1조에 적은 언론사와 Google·네이버 자료를 가져와 보여 줍니다.',
      '서비스는 이 정보를 가능한 한 정확하게 전달하려고 노력하지만, 원본 자료의 오류나 지연까지 보증하지는 않습니다.',
      '옷차림 추천은 참고용이며, 실제 옷차림은 이용자가 판단해 주세요.',
    ] },
    { title: '제4조 (이용자의 의무)', body: [
      '이용자는 다른 사람의 권리를 침해하는 사진이나 내용을 올려서는 안 됩니다.',
      '서비스를 비정상적으로 이용하거나 운영을 방해해서는 안 됩니다.',
    ] },
    { title: '제5조 (저작권)', body: [
      '서비스의 화면 디자인과 코드에 대한 권리는 운영자에게 있습니다.',
      '뉴스 제목·내용의 저작권은 각 언론사에 있으며, 서비스는 원문으로 연결하는 링크를 제공합니다.',
      '이용자가 올린 코디 사진의 권리는 이용자에게 있습니다.',
    ] },
    { title: '제6조 (서비스의 변경과 중단)', body: [
      '서비스는 현재 운영 중이며, 앞으로 운영자의 사정에 따라 내용이 바뀌거나 중단될 수 있습니다.',
      '약관이 바뀌면 이 화면에 시행일과 함께 알립니다.',
    ] },
    { title: '제7조 (문의)', body: [
      '서비스 이용에 관한 문의는 운영자 권준성(' + contact + ')에게 해 주세요.',
    ] },
    { title: '제8조 (약관에서 정하지 않은 사항)', body: [
      '이 약관에서 정하지 않은 사항은 관련 법령과 일반적인 상관례에 따릅니다.',
    ] },
  ],
}

/** 개인정보 처리방침 초안입니다. 개인정보 보호법 제30조의 항목 중 이 서비스에 해당하는 것만, 앱이 실제로 다루는 정보 기준으로 썼습니다.
 *  기능(수집 항목, 외부 서비스)이 바뀌면 이 내용과 시행일·변경 이력도 함께 고쳐 주세요. */
const privacy: LegalDocument = {
  title: '개인정보 처리방침',
  effective,
  intro: 'WOW(이하 "서비스")는 개인정보 보호법에 따라 이용자의 개인정보를 보호하고, 어떤 정보를 어떻게 처리하는지 아래와 같이 알려 드립니다.',
  sections: [
    { title: '1. 처리 목적', body: [
      'Google 계정 로그인과 로그인 상태 유지, 계정 메뉴에 이름·사진 표시',
      '이용자가 저장한 코디와 날짜별 옷차림 기록을 보관하고 다른 기기에서도 불러오기',
      '회원탈퇴 요청 처리',
    ] },
    { title: '2. 처리하는 개인정보 항목과 수집 방법', body: [
      'Google 로그인 시 Google로부터 받는 정보: 이름, 이메일 주소, 프로필 사진 주소, 계정 고유번호(UID)',
      '로그인 후 이용자가 직접 입력·저장하는 정보: 코디(옷 종류·색·제목·상황(데일리·출근·데이트 등)·직접 올린 사진), 날짜별 옷차림 기록, 즐겨찾기',
      '로그인하지 않은 이용자의 정보는 서버에 저장하지 않습니다.',
    ] },
    { title: '3. 처리 및 보유 기간', body: [
      '계정 정보와 저장한 코디·기록은 회원탈퇴하거나 이용자가 직접 지울 때까지 보유합니다.',
      '관련 법령에 따라 따로 보관해야 하는 정보는 없습니다.',
    ] },
    { title: '4. 파기 절차와 방법', body: [
      '회원탈퇴하면 저장한 코디·옷차림 기록을 데이터베이스에서 바로 삭제하고, 이어서 로그인 계정을 삭제합니다.',
      '이용자가 코디나 기록을 지우면 그 항목은 바로 삭제됩니다(삭제 직후 화면의 "되돌리기"로만 복원할 수 있습니다).',
      '전자 파일 형태의 정보는 복구할 수 없는 방법으로 삭제합니다.',
    ] },
    { title: '5. 제3자 제공', body: [
      '서비스는 이용자의 개인정보를 제3자에게 제공하지 않습니다.',
    ] },
    { title: '6. 처리 위탁', body: [
      '서비스는 아래 업체에 개인정보 처리를 맡기고 있습니다.',
      'Google LLC — Firebase Authentication(로그인 처리), Cloud Firestore(코디·기록 저장). 정보는 Google의 클라우드 서버에 저장되며, 해외(국외) 서버에 보관될 수 있습니다.',
    ] },
    { title: '7. 위치 정보', body: [
      '"현재 위치" 날씨를 볼 때만 브라우저의 위치 권한을 요청합니다.',
      '위치(위도·경도)는 이용자 기기 안에서 기상청 격자 번호와 행정구역으로 바꾼 뒤, 그 번호만 날씨 조회에 사용합니다.',
      '정확한 위치는 서버로 보내거나 저장하지 않습니다. 위치 권한을 거부해도 지역을 직접 골라 날씨를 볼 수 있습니다.',
    ] },
    { title: '8. 뉴스 검색어', body: [
      '뉴스 화면에서 입력한 검색어는 검색 결과와 관심도 그래프를 가져오는 데만 쓰며, 이를 위해 Google 뉴스와 네이버 검색 API에 보냅니다.',
      '검색어는 로그인 정보와 연결하지 않으며, 같은 검색을 빠르게 보여 주려고 서버 메모리에 몇 분 동안 잠시 두는 것 말고는 파일이나 데이터베이스에 저장하지 않습니다.',
    ] },
    { title: '9. 자동 수집 장치(쿠키·브라우저 저장소)', body: [
      '광고·분석용 쿠키나 추적 도구를 사용하지 않습니다.',
      '로그인 상태 유지를 위해 Firebase가 브라우저 저장소를 사용합니다.',
      '선택한 지역, 추천 코디 성별, 추천 코디 새로고침 회차, 언론사 순서, 검색 포털 같은 화면 설정은 이 기기의 브라우저 저장소(localStorage)에만 저장되고 서버로 보내지 않습니다.',
      '브라우저 설정에서 이 사이트의 데이터를 지우면 위 정보는 모두 삭제됩니다.',
    ] },
    { title: '10. 이용자의 권리와 행사 방법', body: [
      '이용자는 언제든지 저장한 코디와 기록을 직접 확인·수정·삭제할 수 있습니다.',
      '계정 메뉴의 "회원탈퇴"로 모든 정보의 삭제를 요청할 수 있으며, 그 밖의 열람·정정·삭제·처리정지 요청은 아래 보호책임자에게 하면 지체 없이 처리합니다.',
    ] },
    { title: '11. 안전성 확보 조치', body: [
      '저장된 정보는 본인만 읽고 쓸 수 있도록 데이터베이스 접근 규칙(Firestore Security Rules)으로 막아 두었습니다.',
      '모든 통신은 암호화된 연결(HTTPS)로 이루어집니다.',
    ] },
    { title: '12. 개인정보 보호책임자', body: [
      '성명: 권준성',
      '연락처: ' + contact,
      '개인정보 침해에 대한 상담은 개인정보침해신고센터(국번 없이 118, privacy.kisa.or.kr)에도 할 수 있습니다.',
    ] },
    { title: '13. 처리방침의 변경', body: [
      '이 처리방침은 ' + effective + '부터 시행합니다.',
      '내용이 바뀌면 시행일과 함께 이 화면에 알립니다.',
    ] },
  ],
}

type LegalKind = 'terms' | 'privacy'
const legalEvent = 'wow:open-legal'

/** 다른 곳(모바일 계정 창)에서 약관 창을 열 때 씁니다. */
export function openLegalDocument(kind: LegalKind) {
  window.dispatchEvent(new CustomEvent<LegalKind>(legalEvent, { detail: kind }))
}

/** 로그인 버튼 바로 아래 한 줄 안내: 두 문서 이름을 누르면 문서 창이 열립니다. */
export function LoginConsent() {
  return (
    <p className="login-consent">
      로그인 시 <button type="button" onClick={() => openLegalDocument('terms')}>이용약관</button>과{' '}
      <button type="button" onClick={() => openLegalDocument('privacy')}>개인정보 처리방침</button>에 동의합니다.
    </p>
  )
}

/** 모든 화면 맨 아래: 이용약관·개인정보 처리방침 링크와 만든 사람 표시입니다(모바일에서는 계정 창에 둡니다). */
export default function SiteFooter() {
  const [open, setOpen] = useState<LegalDocument | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useId()

  function show(document: LegalDocument) {
    setOpen(document)
    requestAnimationFrame(() => {
      if (dialog.current && !dialog.current.open) dialog.current.showModal()
    })
  }

  useEffect(() => {
    const listener = (event: Event) => show((event as CustomEvent<LegalKind>).detail === 'terms' ? terms : privacy)
    window.addEventListener(legalEvent, listener)
    return () => window.removeEventListener(legalEvent, listener)
  }, [])

  return (
    <footer className="site-footer">
      <div className="site-footer-inner container">
        <button type="button" onClick={() => show(terms)}>이용약관</button>
        <button type="button" onClick={() => show(privacy)}>개인정보 처리방침</button>
        <p className="site-footer-copy">© 권준성 (kwonjunsun9)</p>
      </div>
      <dialog ref={dialog} className="legal-dialog" aria-labelledby={heading} onClose={() => setOpen(null)}
        onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close() }}>
        {open && (
          <>
            <header className="legal-dialog-heading">
              <h2 id={heading}>{open.title}</h2>
              <button type="button" className="legal-dialog-close" aria-label="닫기" onClick={() => dialog.current?.close()}>
                <X size={20} aria-hidden="true" />
              </button>
            </header>
            {/* 제목 줄은 고정하고, 본문에만 스크롤바가 생깁니다(뉴스 기사 창과 같은 방식). */}
            <div className="legal-dialog-body" key={open.title} tabIndex={0}>
            <p className="legal-effective">시행일 {open.effective}</p>
            <p>{open.intro}</p>
            {open.sections.map(({ title, body }) => (
              <section key={title}>
                <h3>{title}</h3>
                <ul>{body.map((line) => <li key={line}>{line}</li>)}</ul>
              </section>
            ))}
            </div>
          </>
        )}
      </dialog>
    </footer>
  )
}
