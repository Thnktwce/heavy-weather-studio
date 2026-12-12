import content from '../data/content.json';

export const LANGS = ['ru', 'en'] as const;
export type Lang = (typeof LANGS)[number];

/** Language-neutral path ("/games/how-high/") → URL path for a language. */
export const localePath = (lang: Lang, path = '/') => {
  const clean = path.startsWith('/') ? path : `/${path}`;
  return lang === 'ru' ? clean : `/en${clean}`;
};

export const otherLang = (lang: Lang): Lang => (lang === 'ru' ? 'en' : 'ru');

export const isLang = (value: unknown): value is Lang => value === 'ru' || value === 'en';

/** Interface strings that are part of the code, not of the CMS-edited copy. */
const ui = {
  ru: {
    navHome: 'Главная',
    navJournal: 'Journal',
    mainNav: 'Основная навигация',
    langSwitch: 'Язык / Language',
    homeLabel: 'POLYUS — на главную',
    platePause: 'Остановить анимацию',
    platePlay: 'Запустить анимацию',
    openCase: 'Читать кейс',
    status: 'Статус',
    result: 'Результат',
    resultSource: 'Страница результатов на itch.io',
    nextCase: 'Следующий кейс',
    task: 'Задача',
    solution: 'Решение',
    checked: 'Что проверили',
    outcome: 'Результат и статус',
    allGames: 'Все проекты',
    caseLabel: 'Кейс',
    about: 'О проекте',
    myRole: 'Мой вклад',
    collaborators: 'Участники и инструменты',
    concept: 'Игровая концепция',
    challenges: 'Дизайнерские задачи',
    constraints: 'Ограничения',
    systems: 'Механики и системы',
    decisions: 'Ключевые решения',
    implementation: 'Техническая реализация',
    testing: 'Тестирование',
    results: 'Результаты и выводы',
    currentState: 'Текущее состояние',
    stills: 'Кадры из игры',
    openStill: 'Открыть оригинал',
    frame: 'кадр',
    stores: 'Играть / страницы игры',
    watchGameplay: 'Смотреть геймплей',
    watchVideo: 'Смотреть ролик',
    readMore: 'Подробнее ↗',
    breadcrumbs: 'Навигационная цепочка',
    draftNote: 'Черновик: текст ждёт согласования владельца.',
    copyEmail: 'Скопировать',
    copied: 'Скопировано',
    writeEmail: 'Написать письмо',
    careerCta: 'Работа и сотрудничество',
    businessCta: 'Коммерческий запрос',
    journalEmpty: 'Первые публикации готовятся. Здесь появятся статьи о геймдизайне, инженерии и производстве креативов.',
    allRubrics: 'Все рубрики',
    readingTime: 'мин чтения',
    related: 'Связанные материалы',
    translation: 'Эта статья на английском',
    notFoundTitle: 'Страница не найдена',
    notFoundText: 'Такого адреса нет. Возможно, материал переехал после обновления сайта.',
    toHome: 'На главную',
    privacy: 'Конфиденциальность',
    asOf: 'Состояние на',
  },
  en: {
    navHome: 'Home',
    navJournal: 'Journal',
    mainNav: 'Main navigation',
    langSwitch: 'Language / Язык',
    homeLabel: 'POLYUS — home',
    platePause: 'Pause the animation',
    platePlay: 'Play the animation',
    openCase: 'Read the case',
    status: 'Status',
    result: 'Result',
    resultSource: 'Results page on itch.io',
    nextCase: 'Next case',
    task: 'Challenge',
    solution: 'Solution',
    checked: 'What was tested',
    outcome: 'Result and status',
    allGames: 'All projects',
    caseLabel: 'Case study',
    about: 'About the game',
    myRole: 'My contribution',
    collaborators: 'People and tools',
    concept: 'Game concept',
    challenges: 'Design challenges',
    constraints: 'Constraints',
    systems: 'Mechanics and systems',
    decisions: 'Key design decisions',
    implementation: 'Technical implementation',
    testing: 'Testing',
    results: 'Results and lessons',
    currentState: 'Current state',
    stills: 'In-game stills',
    openStill: 'Open full image',
    frame: 'frame',
    stores: 'Play / game pages',
    watchGameplay: 'Watch gameplay',
    watchVideo: 'Watch video',
    readMore: 'Read more ↗',
    breadcrumbs: 'Breadcrumbs',
    draftNote: 'Draft: this copy awaits the owner’s approval.',
    copyEmail: 'Copy',
    copied: 'Copied',
    writeEmail: 'Write an email',
    careerCta: 'Work and collaboration',
    businessCta: 'Business enquiry',
    journalEmpty: 'The first articles are in preparation. This is where notes on game design, engineering and creative production will appear.',
    allRubrics: 'All sections',
    readingTime: 'min read',
    related: 'Related',
    translation: 'Read this article in Russian',
    notFoundTitle: 'Page not found',
    notFoundText: 'This address does not exist. The material may have moved during the site update.',
    toHome: 'Go to the home page',
    privacy: 'Privacy',
    asOf: 'Status as of',
  },
} as const;

type ContentCopy = (typeof content)['ru'];
export type Copy = ContentCopy & (typeof ui)['ru'];

export const t = (lang: Lang): Copy => ({ ...content[lang], ...ui[lang] }) as Copy;

/** Call to action for a store or a game page. */
export const storeCta = (platform: string, lang: Lang) => {
  if (/itch/i.test(platform)) return lang === 'ru' ? 'Играть на itch.io' : 'Play on itch.io';
  if (/google play/i.test(platform)) return lang === 'ru' ? 'Установить из Google Play' : 'Get it on Google Play';
  return platform;
};

export const RUBRICS = ['game-design', 'engineering', 'creative-development', 'developers-notes'] as const;
export type Rubric = (typeof RUBRICS)[number];
export const rubricName = (rubric: Rubric, _lang: Lang) =>
  ({
    'game-design': 'Game Design',
    engineering: 'Engineering',
    'creative-development': 'Creative Development',
    'developers-notes': "Developer's Notes",
  })[rubric];

export const formatDate = (date: Date, lang: Lang) =>
  new Intl.DateTimeFormat(lang === 'ru' ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
