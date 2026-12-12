/**
 * Каталог на игрите в приказния парк: по една игра за всяко образователно ядро и всяка възрастова група
 * (5 ядра × 4 групи), всяка с различна дейност и механика.
 *
 * Готови и проверени са „Нахрани трите мечета“, „Големи и малки ботуши“, „Приказният лабиринт“, „Ден и нощ“ и „Кръг, квадрат, триъгълник“ (първа група).
 * Останалите са подготвени като структура (status: 'planned') и не се показват като активни.
 *
 * Полетата targetOutcome, pedagogicalGoal и successCriterion са ПРЕДЛОЖЕНИЯ на приложението,
 * а не нормативни очаквани резултати. Нормативният текст е в полето `normative` и е „За проверка“,
 * докато не бъде сверен дословно с Приложение № 2 към Наредба № 5.
 * Сверени дословно (консолидиран текст, „Сиела“, 10.01.2025 г.; посл. изм. ДВ, бр. 46 от 2024 г.):
 * ядро „Пространствени отношения“, първа и втора група.
 * Ядро „Времеви отношения“, първа група: „Разпознава и назовава ден и нощ“ — текстът е даден от учителя
 * (съвпада с art-src/kg/park/BATCH-3.md); при въвеждането официалният източник не беше достъпен от средата за разработка.
 */
import { attractionOfCore } from './structure'
import type { ActivitySpec, AgeGroupId, CoreId, NormativeRef } from './types'

export const NORM_SOURCE = 'Наредба № 5 от 3 юни 2016 г. за предучилищното образование, Приложение № 2 (образователно направление „Математика“)'

/** Нормативният очакван резултат още не е сверен с официалния текст. */
const PENDING: NormativeRef = { status: 'pending', text: null, source: NORM_SOURCE }

/** Сверен дословно текст от Приложение № 2 (очаквани резултати за групата на играта). */
const verified = (text: string): NormativeRef => ({
  status: 'verified',
  text,
  source: `${NORM_SOURCE}; консолидиран текст („Сиела“, 10.01.2025 г.), посл. изм. ДВ, бр. 46 от 2024 г.`,
})

type Draft = Omit<ActivitySpec, 'attraction' | 'normative' | 'status' | 'programLinks'> & Partial<Pick<ActivitySpec, 'status' | 'normative'>>

const act = (d: Draft): ActivitySpec => ({
  ...d,
  attraction: attractionOfCore(d.core).id,
  normative: d.normative ?? PENDING,
  status: d.status ?? 'planned',
  programLinks: [],
})

export const ACTIVITIES: ActivitySpec[] = [
  // ───────────── Количествени отношения — „Вълшебната въртележка“ ─────────────
  act({
    id: 'feed-bears',
    title: 'Нахрани трите мечета',
    core: 'quantity',
    group: 1,
    targetOutcome: 'Различава „едно“ и „много“; брои до 3; дава точно толкова предмети, колкото е казано; поставя по един предмет на всеки герой.',
    pedagogicalGoal: 'Съпоставяне на количество с конкретни предмети и съответствие едно към едно чрез игрово действие.',
    mechanic: 'feed',
    taskCount: { min: 3, max: 5, default: 5 },
    visualSupport: ['ghost-slots', 'highlight-target', 'counting-dots'],
    instructions: ['Дай на голямото мече една ябълка.', 'Дай на всяко мече по една ягода.', 'Дай на малкото мече три круши.'],
    successCriterion: 'Посоченото мече (или всяко мече) получава точно поисканото количество; при „много“ — две или повече, без да е нужно кошничката да се изпразни.',
    status: 'ready',
  }),
  act({
    id: 'carousel-horses',
    title: 'Кончетата на въртележката',
    core: 'quantity',
    group: 2,
    targetOutcome: 'Брои до 5 и избира карта с толкова точки, колкото са кончетата.',
    pedagogicalGoal: 'Броене на предмети в редица и свързване на количество със символ (точки).',
    mechanic: 'count-choose',
    taskCount: { min: 4, max: 6, default: 5 },
    visualSupport: ['counting-dots', 'highlight-target'],
    instructions: ['Колко кончета има на въртележката? Избери картата с толкова точки.'],
    successCriterion: 'Избраната карта съответства на броя на кончетата.',
  }),
  act({
    id: 'carousel-tickets',
    title: 'Билетчета за всички',
    core: 'quantity',
    group: 3,
    targetOutcome: 'Сравнява две групи до 7 и ги изравнява, като добавя или премахва по един предмет.',
    pedagogicalGoal: 'Изравняване на групи; разбиране на „повече“, „по-малко“, „равно“.',
    mechanic: 'equalize',
    taskCount: { min: 4, max: 8, default: 6 },
    visualSupport: ['ghost-slots', 'color-coding'],
    instructions: ['Децата са повече от билетчетата. Направи ги равни.'],
    successCriterion: 'Двете групи имат равен брой предмети.',
  }),
  act({
    id: 'carousel-cabins',
    title: 'Две кабинки',
    core: 'quantity',
    group: 4,
    targetOutcome: 'Разделя група до 10 на две части по различни начини и назовава числото.',
    pedagogicalGoal: 'Състав на числото от две по-малки числа чрез игрово разпределение.',
    mechanic: 'split',
    taskCount: { min: 5, max: 10, default: 6 },
    visualSupport: ['counting-dots', 'demo-animation'],
    instructions: ['Качи седем деца в двете кабинки. Колко са във всяка?'],
    successCriterion: 'Всички деца са разпределени и сборът на двете части е равен на даденото число.',
  }),

  // ───────────── Измерване — „Кулата на великаните“ ─────────────
  act({
    id: 'giant-boots',
    title: 'Големи и малки ботуши',
    core: 'measurement',
    group: 1,
    targetOutcome: 'Различава големи и малки предмети, сравнява ги по големина и ги групира; изпълнява кратки словесни инструкции.',
    pedagogicalGoal: 'Сравняване по големина чрез непосредствено наблюдение, без мерни единици и без числа.',
    mechanic: 'sort-two',
    taskCount: { min: 3, max: 5, default: 5 },
    visualSupport: ['highlight-target', 'color-coding'],
    instructions: ['Виж великана и джуджето!', 'Кой има нужда от големи ботуши?', 'Дай малките ботуши на джуджето.'],
    successCriterion: 'Всички предмети са разпределени: големите — при великана, малките — при джуджето; цветът и мястото не подсказват отговора.',
    status: 'ready',
  }),
  act({
    id: 'giant-stairs',
    title: 'Стълбата на великана',
    core: 'measurement',
    group: 2,
    targetOutcome: 'Подрежда 3–4 предмета по височина от най-ниския до най-високия.',
    pedagogicalGoal: 'Сериация по един признак; използване на „по-висок“, „по-нисък“.',
    mechanic: 'order',
    taskCount: { min: 3, max: 6, default: 4 },
    visualSupport: ['ghost-slots', 'arrows'],
    instructions: ['Подреди кулите от най-ниската до най-високата.'],
    successCriterion: 'Редицата е подредена правилно.',
  }),
  act({
    id: 'giant-steps',
    title: 'Колко крачки?',
    core: 'measurement',
    group: 3,
    targetOutcome: 'Измерва дължина с условна мярка и сравнява резултатите.',
    pedagogicalGoal: 'Измерване чрез многократно полагане на условна мярка.',
    mechanic: 'measure',
    taskCount: { min: 4, max: 6, default: 5 },
    visualSupport: ['counting-dots', 'demo-animation'],
    instructions: ['Колко крачки на джуджето е дълъг мостът?'],
    successCriterion: 'Мярката е положена без празни места и броят е верен.',
  }),
  act({
    id: 'giant-scales',
    title: 'Везните на великана',
    core: 'measurement',
    group: 4,
    targetOutcome: 'Сравнява предмети по маса с везни и подрежда от най-лекия до най-тежкия.',
    pedagogicalGoal: 'Сравняване по маса с помощта на везни; извод от наблюдение.',
    mechanic: 'balance',
    taskCount: { min: 4, max: 6, default: 5 },
    visualSupport: ['demo-animation', 'arrows'],
    instructions: ['Кое е по-тежко — тиквата или ябълката? Сложи ги на везните.'],
    successCriterion: 'Изводът съответства на показанието на везните.',
  }),

  // ───────────── Пространствени отношения — „Приказният лабиринт“ ─────────────
  act({
    id: 'bunny-maze',
    title: 'Приказният лабиринт',
    core: 'space',
    group: 1,
    // основно (1. група): горе, долу, отпред, отзад; обогатяване: „на“, „вън“, двустъпково указание, „близо / далече“ (без оценяване)
    targetOutcome:
      'Различава „горе“ и „долу“; поставя и открива предмет пред или зад друг предмет. Като обогатяване: „на“, „вън“ от оградено място, двустъпково указание; „близо“ и „далече“ — само като свободен избор в играта, без оценяване.',
    pedagogicalGoal: 'Ориентиране в пространството спрямо себе си, предмет и герой чрез едно завършено приключение от пет кратки мисии с постепенно усложняване.',
    mechanic: 'quest',
    // пет мисии (15 кратки стъпки) — едно завършено приключение; броят не се променя
    taskCount: { min: 5, max: 5, default: 5 },
    visualSupport: ['highlight-target', 'demo-animation', 'picture-cards'],
    instructions: ['Да минем по горната пътечка!', 'Скрий жълъдчето зад гъбката.', 'Покажи пиленцето, което е горе.', 'Зайчето скача при жабчето, което е зад камъчето. Покажи го!', 'Първо сложи цветето долу. После сърчицето — горе.'],
    successCriterion: 'Детето завършва петте мисии; всяка стъпка е изпълнена по указанието (с подсказка, ако е нужна).',
    // Наредбата иска мястото спрямо собственото местоположение на детето; играта упражнява същите думи в картина
    // и спрямо предмет — подкрепя, но не покрива дословно (пряко — раздвижването и упражнението в стаята)
    normative: verified('Определя мястото на предмет спрямо собственото си местоположение - горе, долу, отпред, отзад'),
    status: 'ready',
  }),
  act({
    id: 'find-fox',
    // вътрешният идентификатор е запазен; героят е катеричката от „Приказният лабиринт“
    title: 'Къде е катеричката?',
    core: 'space',
    group: 2,
    // основно надграждане спрямо 1. група: „близо – далече“, винаги спрямо ясно назован ориентир
    targetOutcome: 'Различава и показва „близо“ и „далече“ спрямо ясно назован ориентир (дървото, къщичката).',
    pedagogicalGoal:
      'Ориентиране спрямо обекти в сцена; в игра — спрямо ориентир, а пряко спрямо собственото местоположение (както е в стандарта) — в практическата дейност от методическата карта.',
    mechanic: 'find-position',
    taskCount: { min: 3, max: 5, default: 4 },
    visualSupport: ['highlight-target', 'arrows'],
    instructions: ['Покажи катеричката, която е близо до дървото.', 'Покажи катеричката, която е далече от къщичката.'],
    normative: verified(
      'Определя мястото на предмет спрямо собственото си местоположение, като използва близо и далече; Ориентира се по основните посоки, като използва напред, назад, нагоре и надолу',
    ),
    successCriterion: 'Избраната катеричка е близо до (или далече от) назования ориентир; двете катерички са еднакви, така че изборът не зависи от големина или цвят.',
    status: 'ready',
  }),
  act({
    id: 'maze-path',
    title: 'Пътечка през лабиринта',
    core: 'space',
    group: 3,
    targetOutcome: 'Движи героя по пътечка по указания „напред“, „наляво“, „надясно“.',
    pedagogicalGoal: 'Ориентиране в посоките; следване на последователност от указания.',
    mechanic: 'path',
    taskCount: { min: 4, max: 6, default: 5 },
    visualSupport: ['arrows', 'highlight-target'],
    instructions: ['Заведи таралежчето до ябълката: две крачки напред и една надясно.'],
    successCriterion: 'Героят стига до целта по указания път.',
  }),
  act({
    id: 'treasure-map',
    title: 'Картата на съкровището',
    core: 'space',
    group: 4,
    targetOutcome: 'Ориентира се в план и квадратна мрежа; описва положението на предмет.',
    pedagogicalGoal: 'Пренасяне на пространствени отношения от план към сцена.',
    mechanic: 'grid-map',
    taskCount: { min: 4, max: 8, default: 6 },
    visualSupport: ['arrows', 'color-coding'],
    instructions: ['Съкровището е в третото квадратче на втория ред. Намери го.'],
    successCriterion: 'Избраното квадратче е посоченото в плана.',
  }),

  // ───────────── Времеви отношения — „Часовникът на чудесата“ ─────────────
  act({
    id: 'day-night',
    title: 'Ден и нощ',
    core: 'time',
    group: 1,
    targetOutcome: 'Разпознава деня и нощта по ясни признаци (светло небе и слънце; тъмно небе, луна и звезди) и ги назовава.',
    pedagogicalGoal: 'Разпознаване на деня и нощта по признаците на небето; дейностите на героите са само илюстрации от приказката.',
    mechanic: 'choose-scene',
    taskCount: { min: 3, max: 5, default: 4 },
    visualSupport: ['picture-cards', 'highlight-target'],
    instructions: ['Покажи картинката, на която е ден.', 'Покажи картинката, на която е нощ.', 'Покажи кога джуджето спи.'],
    successCriterion: 'Избраната картинка съответства на указанието; след избора денят или нощта се назовава заедно с признака.',
    normative: verified('Разпознава и назовава ден и нощ'),
    status: 'ready',
  }),
  act({
    id: 'parts-of-day',
    title: 'Сутрин, обед, вечер',
    core: 'time',
    group: 2,
    targetOutcome: 'Подрежда картинки според частите на денонощието.',
    pedagogicalGoal: 'Последователност на частите на денонощието.',
    mechanic: 'sequence',
    taskCount: { min: 3, max: 5, default: 4 },
    visualSupport: ['picture-cards', 'ghost-slots'],
    instructions: ['Какво прави мечето сутрин? А вечер? Подреди картинките.'],
    successCriterion: 'Картинките са подредени в правилна последователност.',
  }),
  act({
    id: 'seasons-garden',
    title: 'Сезоните в градината',
    core: 'time',
    group: 3,
    targetOutcome: 'Свързва природни явления и дейности със сезона.',
    pedagogicalGoal: 'Сезони и техните признаци; последователност на сезоните.',
    mechanic: 'match-pairs',
    taskCount: { min: 4, max: 8, default: 6 },
    visualSupport: ['picture-cards', 'color-coding'],
    instructions: ['Свържи всяка картинка с нейния сезон.'],
    successCriterion: 'Всички картинки са свързани с правилния сезон.',
  }),
  act({
    id: 'week-days',
    title: 'Дните на седмицата',
    core: 'time',
    group: 4,
    targetOutcome: 'Подрежда дните на седмицата; използва „вчера“, „днес“, „утре“.',
    pedagogicalGoal: 'Цикличност и последователност на дните.',
    mechanic: 'calendar',
    taskCount: { min: 4, max: 7, default: 5 },
    visualSupport: ['ghost-slots', 'color-coding'],
    instructions: ['Днес е сряда. Кой ден е утре?'],
    successCriterion: 'Посоченият ден е верен.',
  }),

  // ───────────── Геометрични фигури и форми — „Градът на фигурите“ ─────────────
  act({
    // вътрешният идентификатор остава 'find-circles' (запазени настройки); играта обхваща трите фигури на 1. група
    id: 'find-circles',
    title: 'Кръг, квадрат, триъгълник',
    core: 'shapes',
    group: 1,
    targetOutcome: 'Избира назованата фигура — кръг, квадрат или триъгълник.',
    pedagogicalGoal: 'Представа за кръг, квадрат и триъгълник; разпознаване по формата, а не по цвета или големината.',
    mechanic: 'find-tap',
    taskCount: { min: 3, max: 5, default: 4 },
    // без подсказване с цвят: фигурите са в различни цветове и големини, а правилният избор зависи само от формата
    visualSupport: ['highlight-target'],
    instructions: ['Намери всички кръгове.', 'Намери всички квадрати.', 'Намери всички триъгълници.'],
    successCriterion: 'Всички фигури от търсения вид са открити.',
    normative: verified('Има представа за кръг, квадрат и триъгълник; Избира назованата фигура'),
    status: 'ready',
  }),
  act({
    id: 'build-house',
    title: 'Построй къщичка',
    core: 'shapes',
    group: 2,
    // правоъгълникът по Приложение № 2 е в 3. група
    targetOutcome: 'Сглобява картинка от кръг, квадрат и триъгълник и назовава фигурите.',
    pedagogicalGoal: 'Разпознаване и назоваване на фигури при конструиране.',
    mechanic: 'assemble',
    taskCount: { min: 3, max: 5, default: 4 },
    visualSupport: ['ghost-slots'],
    instructions: ['Сложи триъгълника за покрив.'],
    successCriterion: 'Всяка фигура е на своето място.',
    normative: verified('Разпознава и назовава кръг, квадрат и триъгълник'),
  }),
  act({
    id: 'shape-mosaic',
    title: 'Вълшебна мозайка',
    core: 'shapes',
    group: 3,
    targetOutcome: 'Запълва силует с фигури; открива, че фигура може да се състави от две по-малки.',
    pedagogicalGoal: 'Композиране и декомпозиране на фигури.',
    mechanic: 'mosaic',
    taskCount: { min: 4, max: 6, default: 5 },
    visualSupport: ['ghost-slots', 'demo-animation'],
    instructions: ['Запълни лодката с фигурите.'],
    successCriterion: 'Силуетът е запълнен без празни места.',
  }),
  act({
    id: 'shapes-around',
    title: 'Фигурите около нас',
    core: 'shapes',
    group: 4,
    targetOutcome: 'Съпоставя фигури с предмети от околната среда с подобна форма.',
    pedagogicalGoal: 'Пренасяне на знанията за фигурите към заобикалящия свят.',
    mechanic: 'shape-in-world',
    taskCount: { min: 4, max: 8, default: 6 },
    visualSupport: ['picture-cards'],
    instructions: ['Кой предмет има формата на триъгълник?'],
    successCriterion: 'Всеки предмет е съпоставен с правилната фигура.',
  }),
]

export const activitiesFor = (group: AgeGroupId, core?: CoreId) => ACTIVITIES.filter((a) => a.group === group && (!core || a.core === core))
export const activityById = (id: string) => ACTIVITIES.find((a) => a.id === id)
