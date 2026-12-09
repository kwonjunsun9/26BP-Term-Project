export const CATEGORY_NAMES = {
  "politics": "정치",
  "economy": "경제",
  "society": "사회",
  "world": "국제",
  "culture": "문화",
  "entertainment": "연예",
  "sports": "스포츠",
  "tech": "IT·과학"
}

export const SOURCES = {
  "kbs": [
    [
      "최신 기사",
      "sitemap",
      "https://news.kbs.co.kr/sitemap/recentNewsList.xml"
    ]
  ],
  "jtbc": [
    [
      "최신 기사",
      "sitemap",
      "https://news.jtbc.co.kr/sitemaps/latest-articles"
    ]
  ],
  "joongang": [
    [
      "많이 본 기사",
      "ranking",
      "https://www.joongang.co.kr/trend/daily?sort=clickcount"
    ],
    [
      "최신 기사",
      "sitemap",
      "https://www.joongang.co.kr/sitemap/latest-articles"
    ]
  ],
  "yna": [
    [
      "최신 기사",
      "rss",
      "https://www.yna.co.kr/rss/news.xml"
    ]
  ],
  "chosun": [
    [
      "최신 기사",
      "rss",
      "https://www.chosun.com/arc/outboundfeeds/rss/?outputType=xml"
    ]
  ],
  "donga": [
    [
      "최신 기사",
      "rss",
      "https://rss.donga.com/total.xml"
    ]
  ],
  "hani": [
    [
      "최신 기사",
      "sitemap",
      "https://www.hani.co.kr/sitemap/latest-articles"
    ],
    [
      "최신 기사",
      "rss",
      "https://www.hani.co.kr/rss/"
    ]
  ],
  "khan": [
    [
      "최신 기사",
      "rss",
      "https://www.khan.co.kr/rss/rssdata/total_news.xml"
    ]
  ],
  "hankyung": [
    [
      "최신 기사",
      "rss",
      "https://www.hankyung.com/feed/all-news"
    ]
  ],
  "mk": [
    [
      "헤드라인",
      "rss",
      "https://www.mk.co.kr/rss/30000001/"
    ],
    [
      "최신 기사",
      "rss",
      "https://www.mk.co.kr/rss/40300001/"
    ]
  ],
  "sbs": [
    [
      "주요 뉴스",
      "rss",
      "https://news.sbs.co.kr/news/MainRssFeed.do?for=RSSREADER"
    ]
  ],
  "nocut": [
    [
      "최신 기사",
      "rss",
      "https://rss.nocutnews.co.kr/news/news.xml"
    ]
  ],
  "newsis": [
    [
      "최신 속보",
      "rss",
      "https://www.newsis.com/RSS/sokbo.xml"
    ]
  ]
}

export const SECTION_FEEDS = {
  "yna": {
    "politics": "https://www.yna.co.kr/rss/politics.xml",
    "economy": "https://www.yna.co.kr/rss/economy.xml",
    "society": "https://www.yna.co.kr/rss/society.xml",
    "world": "https://www.yna.co.kr/rss/international.xml",
    "culture": "https://www.yna.co.kr/rss/culture.xml",
    "entertainment": "https://www.yna.co.kr/rss/entertainment.xml",
    "sports": "https://www.yna.co.kr/rss/sports.xml"
  },
  "donga": {
    "politics": "https://rss.donga.com/politics.xml",
    "economy": "https://rss.donga.com/economy.xml",
    "society": "https://rss.donga.com/national.xml",
    "world": "https://rss.donga.com/international.xml",
    "culture": "https://rss.donga.com/culture.xml",
    "sports": "https://rss.donga.com/sports.xml",
    "tech": "https://rss.donga.com/science.xml"
  },
  "khan": {
    "politics": "https://www.khan.co.kr/rss/rssdata/politic_news.xml",
    "economy": "https://www.khan.co.kr/rss/rssdata/economy_news.xml",
    "society": "https://www.khan.co.kr/rss/rssdata/society_news.xml",
    "world": "https://www.khan.co.kr/rss/rssdata/kh_world.xml",
    "culture": "https://www.khan.co.kr/rss/rssdata/culture_news.xml",
    "sports": "https://www.khan.co.kr/rss/rssdata/kh_sports.xml",
    "tech": "https://www.khan.co.kr/rss/rssdata/science_news.xml"
  },
  "hankyung": {
    "politics": "https://www.hankyung.com/feed/politics",
    "economy": "https://www.hankyung.com/feed/economy",
    "society": "https://www.hankyung.com/feed/society",
    "world": "https://www.hankyung.com/feed/international",
    "entertainment": "https://www.hankyung.com/feed/entertainment",
    "sports": "https://www.hankyung.com/feed/sports",
    "tech": "https://www.hankyung.com/feed/it"
  },
  "mk": {
    "politics": "https://www.mk.co.kr/rss/30200030/",
    "economy": "https://www.mk.co.kr/rss/30100041/",
    "society": "https://www.mk.co.kr/rss/50400012/",
    "world": "https://www.mk.co.kr/rss/30300018/",
    "sports": "https://www.mk.co.kr/rss/71000001/"
  },
  "sbs": {
    "politics": "https://news.sbs.co.kr/news/SectionRssFeed.do?sectionId=01&for=RSSREADER",
    "economy": "https://news.sbs.co.kr/news/SectionRssFeed.do?sectionId=02&for=RSSREADER",
    "society": "https://news.sbs.co.kr/news/SectionRssFeed.do?sectionId=03&for=RSSREADER",
    "world": "https://news.sbs.co.kr/news/SectionRssFeed.do?sectionId=07&for=RSSREADER",
    "entertainment": "https://news.sbs.co.kr/news/SectionRssFeed.do?sectionId=14&for=RSSREADER",
    "sports": "https://news.sbs.co.kr/news/SectionRssFeed.do?sectionId=09&for=RSSREADER"
  },
  "nocut": {
    "politics": "https://rss.nocutnews.co.kr/category/politics.xml",
    "economy": "https://rss.nocutnews.co.kr/category/economy.xml",
    "society": "https://rss.nocutnews.co.kr/category/society.xml",
    "world": "https://rss.nocutnews.co.kr/category/world.xml",
    "culture": "https://rss.nocutnews.co.kr/category/culture.xml",
    "entertainment": "https://rss.nocutnews.co.kr/category/entertainment.xml",
    "sports": "https://rss.nocutnews.co.kr/category/sports.xml"
  },
  "newsis": {
    "politics": "https://nwww.newsis.com/RSS/politics.xml",
    "economy": "https://nwww.newsis.com/RSS/economy.xml",
    "society": "https://nwww.newsis.com/RSS/society.xml",
    "world": "https://nwww.newsis.com/RSS/international.xml",
    "culture": "https://nwww.newsis.com/RSS/culture.xml",
    "entertainment": "https://nwww.newsis.com/RSS/entertain.xml",
    "sports": "https://nwww.newsis.com/RSS/sports.xml"
  }
}

export const SECTION_NAMES = {
  "politics": [
    "politics",
    "정치",
    "정치일반",
    "국회정당",
    "정부청와대",
    "대통령실",
    "국방외교",
    "외교",
    "국방",
    "북한"
  ],
  "economy": [
    "economy",
    "economic",
    "finance",
    "market",
    "business",
    "industry",
    "realestate",
    "경제",
    "경제일반",
    "경제정책",
    "금융",
    "금융재테크",
    "산업",
    "산업일반",
    "기업",
    "증권",
    "증권금융",
    "글로벌경제",
    "부동산",
    "고용노동",
    "소비자"
  ],
  "society": [
    "society",
    "national",
    "local",
    "education",
    "사회",
    "사회일반",
    "사건사고",
    "법원",
    "법조",
    "교육입시",
    "교육",
    "복지",
    "의료건강",
    "보건의료",
    "노동",
    "지역",
    "경찰소방",
    "교통",
    "수도권",
    "전국",
    "환경",
    "인권복지",
    "사법행정"
  ],
  "world": [
    "world",
    "global",
    "international",
    "국제",
    "국제일반",
    "세계",
    "글로벌",
    "미국중남미",
    "미국아메리카",
    "유럽",
    "중국",
    "일본",
    "아시아",
    "아시아태평양",
    "중동아프리카",
    "전쟁분쟁"
  ],
  "culture": [
    "culture",
    "travel",
    "book",
    "art",
    "문화",
    "문화일반",
    "문학책",
    "책",
    "미술전시",
    "공연전시",
    "공연",
    "문화재",
    "여행여가",
    "여행",
    "음악공연"
  ],
  "entertainment": [
    "entertainment",
    "entertain",
    "연예",
    "연예일반",
    "방송연예",
    "방송",
    "가요",
    "스타"
  ],
  "sports": [
    "sports",
    "sport",
    "스포츠",
    "스포츠일반",
    "야구",
    "야구mlb",
    "축구",
    "해외축구",
    "국내축구",
    "농구",
    "농구배구",
    "배구",
    "골프",
    "종목일반"
  ],
  "tech": [
    "tech",
    "science",
    "it",
    "ittech",
    "it과학",
    "it바이오",
    "과학",
    "과학일반",
    "기술",
    "과학기술",
    "테크과학",
    "테크",
    "정보통신",
    "통신미디어",
    "ai",
    "인공지능"
  ]
}

export const EXCLUDED_SECTIONS = [
  "editorial",
  "opinion",
  "기고",
  "만평",
  "문화연예",
  "사설",
  "사설칼럼",
  "시론",
  "오피니언",
  "칼럼"
]

export const HEADLINE_CUES = {
  "politics": "대통령실|국회의원|원내대표|여야|본회의|정당|민주당|국민의힘|청와대|내각|장관\\s*후보|개헌|총선|지방선거",
  "economy": "기준금리|코스피|코스닥|환율|주가|증시|물가|영업이익|매출액|분기\\s*실적|기업가치|합병|부동산|아파트\\s*분양|무역수지",
  "society": "경찰|소방|도주|체포|구속|검찰|법원|재판|검거|성폭행|화재|가해자|대피령|저수지|교통사고|고용노동부|학교폭력|시내버스|심야버스",
  "world": "유엔|백악관|트럼프|네타냐후|푸틴|젤렌스키|우크라이나|가자지구|외신|공습|휴전|국제사회|유럽연합|유엔총회|미군|일본\\s*총리",
  "culture": "문학상|문학작품|미술관|국립박물관|사진전|전시회|전시관|전시\\s*개막|문화재|유네스코|공연장|음악제|문화축제|도서관",
  "entertainment": "골든글로브|아카데미상|여우주연상|남우주연상|배우|아이돌|가수|연예인|예능|드라마|뮤직비디오|빌보드|콘서트",
  "sports": "프로야구|프로농구|프로배구|축구|배구|농구|야구|골프|메이저리그|올림픽|월드컵|아시안게임|MVP|K리그|V리그|챔피언스리그|손흥민",
  "tech": "\\bAI\\b|\\bLLM\\b|인공지능|반도체|양자컴퓨터|사이버\\s*공격|정보보안|데이터센터|우주선|누리호|로봇|과학자|인공위성"
}
