import type { Copy, MissionId } from '../missions/core'

const copy = (ru: string, en: string): Copy => [ru, en]

type Reward = 'supply' | 'contact' | 'evidence' | 'tool'
interface Discovery {
  title: Copy
  text: Copy
  reward: Reward
  hours?: number
}
interface Place {
  title: Copy
  detail: Copy
  point: [number, number]
  zones: Discovery[]
}

export interface Campaign {
  setting: Copy
  opening: Copy
  threat: Copy
  radio: Copy
  crisis: Copy
  handoff: Copy
  bonus: Copy
  pact: Copy
  cache: Copy
  contact: Copy
  role: Copy
  portrait?: number
  places: Place[]
  roads: [from: number, to: number, distance: number, risk: number][]
}

const site = (
  title: Copy,
  detail: Copy,
  point: Place['point'],
  ...zones: Discovery[]
): Place => ({ title, detail, point, zones })
const find = (
  title: Copy,
  text: Copy,
  reward: Reward,
  hours = 1,
): Discovery => ({ title, text, reward, hours })

export const campaigns: Record<MissionId, Campaign> = {
  christmas: {
    setting: copy(
      'Двор и подъезд жилого квартала',
      'Apartment courtyard and stairwell',
    ),
    opening: copy(
      '24 декабря. На горке остались санки, но детей уже позвали домой. Соседка Вера стучит в дверь: на третьем этаже всё ещё ждут, что батареи сами прогреются.',
      'December 24. A sled still lies on the hill, though the children have been called inside. Your neighbour Vera knocks. On the third floor they still expect the radiators to come back on.',
    ),
    threat: copy(
      'Переохлаждение, дефицит топлива и метель',
      'Hypothermia, fuel shortages and a blizzard',
    ),
    radio: copy(
      'Вера видела запас у технического входа. За ёлкой ещё можно пройти по двору.',
      'Vera saw a reserve by the service entrance. You can still cross the courtyard behind the tree.',
    ),
    crisis: copy(
      'Ветер занёс прямой проход через двор. Вера обходит квартиры через боковой подъезд.',
      'Wind has buried the direct path across the courtyard. Vera is checking flats via the side entrance.',
    ),
    handoff: copy('Подготовка квартиры', 'Prepare the apartment'),
    bonus: copy(
      'Запас даёт семье топливо, договорённость с Верой повышает начальный настрой.',
      'The reserve provides fuel. Your agreement with Vera boosts starting morale.',
    ),
    pact: copy(
      'Вера сохранила список квартир и после оттепели передала его бригаде.',
      'Vera kept the list of flats and handed it to the relief crew after the thaw.',
    ),
    cache: copy(
      'Баллоны из тамбура пополнили запас на первую ночь.',
      'The vestibule canisters topped up the supply for the first night.',
    ),
    contact: copy('Вера', 'Vera'),
    role: copy(
      'Соседка с третьего. Хочет собрать людей в одной тёплой квартире.',
      'Third-floor neighbour. She wants to gather people in one warm flat.',
    ),
    places: [
      site(
        copy('Квартира', 'Apartment'),
        copy(
          'За входной дверью теплее, чем у окон. Здесь можно отогреться.',
          'The entrance is warmer than the windows. You can warm up here.',
        ),
        [16, 68],
        find(
          copy('Взять моток провода', 'Take the coil of wire'),
          copy(
            'Проволока пригодится у заевшей защёлки во дворе.',
            'The wire will help with the stuck latch in the courtyard.',
          ),
          'tool',
        ),
      ),
      site(
        copy('Боковой подъезд', 'Side stairwell'),
        copy(
          'На перилах висит детская варежка. Слышен голос Веры.',
          'A child’s mitten hangs from the rail. You can hear Vera.',
        ),
        [34, 25],
        find(
          copy('Обойти квартиры вместе', 'Check the flats together'),
          copy(
            'Вера переписала номера квартир, откуда ей ответили. Она просит сохранить листок.',
            'Vera wrote down the flats that answered. She asks you to keep the list.',
          ),
          'contact',
          2,
        ),
        find(
          copy('Прочитать объявление УК', 'Read the building notice'),
          copy(
            'Под объявлением о празднике карандашом выведено: котельную чинят со вчерашнего вечера.',
            'Someone pencilled beneath the holiday notice: the boiler has been under repair since last night.',
          ),
          'evidence',
        ),
      ),
      site(
        copy('Двор у ёлки', 'Courtyard tree'),
        copy(
          'Под снегом виден провод от погасшей гирлянды.',
          'A wire from the dead string of lights is visible under the snow.',
        ),
        [62, 70],
        find(
          copy('Снять ленту с ограды', 'Unwind the fence tape'),
          copy(
            'Лентой отмечен обход сугроба, а за ней лежит записка семьи с первого этажа.',
            'The tape marks a way around the drift. A note from a first-floor family lies beyond it.',
          ),
          'evidence',
        ),
      ),
      site(
        copy('Хозяйственный тамбур', 'Service vestibule'),
        copy(
          'Защёлка примерзла. За дверью сухая упаковка.',
          'The latch has frozen. Dry packaging is visible behind the door.',
        ),
        [83, 31],
        find(
          copy('Открыть шкаф с запасом', 'Open the reserve locker'),
          copy(
            'В шкафу запас топлива. Уносим то, что помещается в сумку.',
            'The locker contains fuel. Take what fits in the bag.',
          ),
          'supply',
          2,
        ),
      ),
    ],
    roads: [
      [0, 1, 120, 0],
      [0, 2, 260, 2],
      [1, 2, 180, 0],
      [1, 3, 340, 1],
      [2, 3, 120, 1],
    ],
  },
  power: {
    setting: copy(
      'Оперативный узел резервной сети',
      'Backup grid operations site',
    ),
    opening: copy(
      'Внешний ввод просел дважды. Во второй раз на щите остались только часы. Техник Ким ждёт указаний: ему поручили выяснить, сколько резерва реально доступно городу.',
      'The intertie sagged twice. The second time, only the panel clock stayed on. Technician Kim is waiting for instructions on how much backup the city can actually draw.',
    ),
    threat: copy(
      'Износ линий, перебои поставок и перегрузки',
      'Line wear, disrupted supplies and overloads',
    ),
    radio: copy(
      'Ким подтвердил проход к резервной группе через кабельный двор.',
      'Kim confirmed access to the backup bank through the cable yard.',
    ),
    crisis: copy(
      'Охрана перекрыла короткий проезд к резерву: над дорогой провисла линия.',
      'Security closed the short approach to the reserve bank. A line is sagging over the road.',
    ),
    handoff: copy('Принять диспетчерскую смену', 'Take the dispatch shift'),
    bonus: copy(
      'Резерв даёт запчасти. Согласованный с Кимом доклад добавляет оперативного резерва.',
      'The cache provides spares. Kim’s verified briefing adds operating reserve.',
    ),
    pact: copy(
      'Ким передал дефектную ведомость следующей смене и помог ей принять резерв.',
      'Kim handed the defect register to the next shift and helped them take over the backup bank.',
    ),
    cache: copy(
      'Коробку со склада приняли как оперативный запас запчастей.',
      'The store’s crate went into the operating stock of spares.',
    ),
    contact: copy('Ким', 'Kim'),
    role: copy(
      'Техник резерва. Хочет передать смене точные данные о линиях.',
      'Backup technician. He wants the next shift to receive accurate line readings.',
    ),
    places: [
      site(
        copy('Диспетчерская', 'Control room'),
        copy(
          'Щит показывает напряжение только на внутренних линиях.',
          'The panel shows voltage on the internal lines alone.',
        ),
        [15, 44],
        find(
          copy('Взять ключ шкафа', 'Take the cabinet key'),
          copy(
            'Дежурный ключ на крюке под щитом.',
            'The duty key is on the hook beneath the panel.',
          ),
          'tool',
        ),
      ),
      site(
        copy('Кабельный двор', 'Cable yard'),
        copy(
          'На снегу отпечатки сапог ведут от ворот к будке.',
          'Boot prints in the snow run from the gate to the hut.',
        ),
        [39, 77],
        find(
          copy(
            'Сверить список дефектов с Кимом',
            'Check the defect list with Kim',
          ),
          copy(
            'Ким расписался под данными и передаёт их дежурному.',
            'Kim signs the readings and passes them to the dispatcher.',
          ),
          'contact',
          2,
        ),
        find(
          copy('Снять показания регистратора', 'Read the recorder'),
          copy(
            'Часы на регистраторе продолжают ход. Пик нагрузки пришёл до обрыва связи.',
            'The recorder clock is still running. Demand peaked before communications went down.',
          ),
          'evidence',
        ),
      ),
      site(
        copy('Служебный проезд', 'Service road'),
        copy(
          'За сугробом начинается выезд к городскому кольцу.',
          'The exit to the city ring road begins beyond the drift.',
        ),
        [54, 25],
        find(
          copy('Проверить наряд бригады', 'Check the crew’s work order'),
          copy(
            'Бригаду направили на аварийное питание насосной ещё до общего отключения.',
            'The crew had been sent to put the pumps on backup before the general outage.',
          ),
          'evidence',
        ),
      ),
      site(
        copy('Резервный склад', 'Reserve store'),
        copy(
          'Пломба на железном шкафу цела.',
          'The seal on the steel cabinet is intact.',
        ),
        [85, 50],
        find(
          copy('Получить коробку запчастей', 'Collect the crate of spares'),
          copy(
            'Инженер отметил выдачу и оставил второй ящик на утро.',
            'The engineer logs the issue and leaves a second crate for the morning.',
          ),
          'supply',
          2,
        ),
      ),
    ],
    roads: [
      [0, 1, 180, 0],
      [0, 2, 290, 1],
      [1, 3, 340, 0],
      [2, 3, 130, 2],
    ],
  },
  whiteout: {
    setting: copy('Подъезды к поисковой базе', 'Approaches to the rescue base'),
    opening: copy(
      'База принимала звонки всю ночь. Утром один из позывных повторился с другого канала. Марина просит проверить подходы, пока ещё видны дорожные вешки.',
      'Base took calls all night. In the morning one call sign returned on another channel. Marina wants the approaches checked while the road markers are still visible.',
    ),
    threat: copy(
      'Закрытие дорог, истощение команды и потеря видимости',
      'Road closures, crew exhaustion and poor visibility',
    ),
    radio: copy(
      'У снегоочистителя оставили груз для поисковой группы. Подход от путевой будки ещё открыт.',
      'A load for the rescue team was left by the snowplough. The approach from the road hut is still open.',
    ),
    crisis: copy(
      'Фары больше не пробивают снег на короткой дороге. Патруль закрыл её до расчистки.',
      'Headlights can no longer cut through the snow on the short road. The patrol has closed it until it can be cleared.',
    ),
    handoff: copy('Выпустить поисковую группу', 'Deploy the rescue team'),
    bonus: copy(
      'Груз добавляет топливо. Если Марина успела сверить списки, группа получает медикаменты для выезда.',
      'The cargo adds fuel. If Marina had time to check the lists, the team deploys with extra medical supplies.',
    ),
    pact: copy(
      'Марина оставила у базы ведомость тех, кого ещё предстоит искать.',
      'Marina left a list at base of the people still unaccounted for.',
    ),
    cache: copy(
      'Канистры со стоянки пополнили запас поисковой группы перед выездом.',
      'The canisters from the pullout topped up the crew’s fuel before deployment.',
    ),
    contact: copy('Марина', 'Marina'),
    role: copy(
      'Фельдшер. Собирает список вызовов перед выездом.',
      'Paramedic. She is compiling the call list before deployment.',
    ),
    places: [
      site(
        copy('Поисковая база', 'Rescue base'),
        copy(
          'Машины стоят носом к выезду. Моторы пока берегут.',
          'The vehicles face the exit. The engines are still off to save fuel.',
        ),
        [21, 76],
        find(
          copy('Взять буксировочный строп', 'Take the tow strap'),
          copy(
            'Строп хранят под аккумулятором. Его можно пристегнуть к грузовым салазкам.',
            'The strap is stowed under the battery. It can be clipped to the cargo sled.',
          ),
          'tool',
        ),
      ),
      site(
        copy('Путевая будка', 'Road hut'),
        copy(
          'В окне мелькает налобный фонарь Марины.',
          'Marina’s head torch flickers in the window.',
        ),
        [27, 24],
        find(
          copy('Сверить карточки вызовов', 'Cross-check the call cards'),
          copy(
            'Марина вычеркнула повтор и оставила карточку без отметки до проверки.',
            'Marina crosses out the duplicate and leaves the unconfirmed card for follow-up.',
          ),
          'contact',
          2,
        ),
        find(
          copy('Переписать журнал патруля', 'Copy the patrol log'),
          copy(
            'По записи видно, что вторая машина вернулась ещё до перекрытия.',
            'The log shows the second vehicle returned before the closure.',
          ),
          'evidence',
        ),
      ),
      site(
        copy('Поворот с вешками', 'Marked bend'),
        copy(
          'Дальнюю вешку видно только между порывами ветра.',
          'The far marker is visible only between gusts.',
        ),
        [58, 52],
        find(
          copy('Найти дорожный указатель', 'Recover the road sign'),
          copy(
            'Надпись под снегом указывает на объезд мимо путевой будки.',
            'The lettering beneath the snow points to the detour past the road hut.',
          ),
          'evidence',
        ),
      ),
      site(
        copy('Стоянка снегоочистителя', 'Snowplough pullout'),
        copy(
          'Ящик с грузом примерз к салазкам.',
          'The cargo crate has frozen to its sled.',
        ),
        [84, 34],
        find(
          copy('Оттащить салазки', 'Pull the sled free'),
          copy(
            'В ящике канистры с отметкой поисковой базы.',
            'The crate contains canisters marked for the rescue base.',
          ),
          'supply',
          2,
        ),
      ),
    ],
    roads: [
      [0, 1, 230, 0],
      [0, 2, 300, 2],
      [1, 2, 280, 0],
      [2, 3, 160, 1],
      [1, 3, 430, 1],
    ],
  },
  signal: {
    setting: copy(
      'Узел связи и подсобные помещения',
      'Communications hub and service rooms',
    ),
    opening: copy(
      'Дежурная Лада оставила микрофон включённым и слышала, как оператор трижды повторил неправильное время. Следующая передача уйдёт уже с вашим докладом.',
      'Lada left the microphone on and heard the operator repeat the wrong time three times. The next transmission will carry your report.',
    ),
    threat: copy(
      'Остаточный заряд, ложные отметки времени и один эфир',
      'Limited charge, misleading timestamps and one broadcast',
    ),
    radio: copy(
      'Лада оставила запасной аккумулятор в монтажном шкафу. К нему ведёт проход через архив.',
      'Lada left a spare battery in the patch cabinet. The approach runs through the archive.',
    ),
    crisis: copy(
      'Лада закрыла прямой проход к монтажному шкафу, чтобы обесточенный кабель случайно не включили.',
      'Lada closed the direct approach to the patch cabinet so nobody accidentally energizes the dead cable.',
    ),
    handoff: copy('Войти в радиоузел', 'Enter the radio room'),
    bonus: copy(
      'Запасной аккумулятор даёт больше действий при разборе дела. Проверенные отметки Лады возвращают ещё одну единицу заряда за счёт выключенных часов.',
      'The spare battery buys extra investigation actions. Lada’s verified readings save one more unit of charge by switching off the clock.',
    ),
    pact: copy(
      'Лада оставила исходные записи в архиве и сохранила вашу копию эфира.',
      'Lada put the source records in the archive and kept your copy of the broadcast.',
    ),
    cache: copy(
      'Запасной аккумулятор дал больше времени на работу с архивом.',
      'The spare battery bought more time with the archive.',
    ),
    contact: copy('Лада', 'Lada'),
    role: copy(
      'Дежурная связистка. Не хочет, чтобы первичные журналы переписали под отчёт.',
      'Duty radio operator. She wants the original logs to survive the official report.',
    ),
    places: [
      site(
        copy('Приёмная узла', 'Hub reception'),
        copy(
          'На тумбе карманный фонарь и журнал входа.',
          'A pocket lamp and entry log lie on the cabinet.',
        ),
        [15, 62],
        find(
          copy('Взять фонарь', 'Take the pocket lamp'),
          copy(
            'Он светит с перебоями, но хватит, чтобы открыть монтажный шкаф.',
            'It flickers, but will do for opening the patch cabinet.',
          ),
          'tool',
        ),
      ),
      site(
        copy('Архив', 'Archive'),
        copy(
          'На холодном этаже слышно, как Лада перекладывает папки.',
          'On the cold floor you can hear Lada sorting folders.',
        ),
        [34, 27],
        find(
          copy('Записать показания Лады', 'Record Lada’s account'),
          copy(
            'Лада соглашается подтвердить источник записей, если оригиналы останутся у неё.',
            'Lada agrees to confirm the source of the records if she keeps the originals.',
          ),
          'contact',
          2,
        ),
        find(
          copy('Прочитать испорченный бюллетень', 'Read the spoiled bulletin'),
          copy(
            'Бюллетень забраковали из-за времени, но оставили само сообщение о перебоях.',
            'The bulletin was rejected over the timestamp, though the outage warning remained on file.',
          ),
          'evidence',
        ),
      ),
      site(
        copy('Эфирное окно', 'Broadcast booth'),
        copy(
          'Стекло потемнело от копоти вокруг настольной лампы.',
          'The glass has darkened with soot around the desk lamp.',
        ),
        [62, 75],
        find(
          copy('Поднять квитанцию передачи', 'Retrieve the transmission slip'),
          copy(
            'Квитанция подтверждает повтор отправки. Само время по ней не восстановить.',
            'The slip confirms the transmission was repeated. It cannot establish the time.',
          ),
          'evidence',
        ),
      ),
      site(
        copy('Монтажный шкаф', 'Patch cabinet'),
        copy(
          'Внизу лежит запасной аккумулятор, у разъёмов темно.',
          'A spare battery sits below the connectors in the dark.',
        ),
        [85, 31],
        find(
          copy('Отсоединить запасную батарею', 'Disconnect the spare battery'),
          copy(
            'Разъём цел. Маркировка совпадает с оборудованием радиоузла.',
            'The connector is intact and the markings match the radio room equipment.',
          ),
          'supply',
          2,
        ),
      ),
    ],
    roads: [
      [0, 1, 90, 0],
      [0, 2, 170, 1],
      [1, 3, 220, 0],
      [2, 3, 130, 2],
    ],
  },
  shelter: {
    setting: copy(
      'Школьный спортзал и служебное крыло',
      'School gym and service wing',
    ),
    opening: copy(
      'Нина перенесла койки подальше от окон. У двери уже спорят, кому выдавать горячее первым. До общего собрания нужно узнать, что ещё осталось в школе.',
      'Nina moved the cots away from the windows. An argument has started at the door over who gets a hot meal first. Find out what the school still has before the meeting.',
    ),
    threat: copy(
      'Холод, усталость дежурных и споры из-за пайков',
      'Cold, exhausted volunteers and ration disputes',
    ),
    radio: copy(
      'В кладовой ещё есть сухие продукты. Нина просит показать их ведомость на собрании.',
      'The storeroom still has dry rations. Nina wants its inventory shown at the meeting.',
    ),
    crisis: copy(
      'Сквозной вход закрыли из-за дыма и ветра. В кладовую пускают через медпункт.',
      'The through entrance has been shut against wind and smoke. Access to the storeroom runs through the sick bay.',
    ),
    handoff: copy('Открыть собрание в спортзале', 'Open the gym meeting'),
    bonus: copy(
      'Выданные продукты пополняют склад. Разговор с Ниной улучшает доверие и состояние медпункта.',
      'Issued rations replenish the stockroom. Speaking to Nina improves trust and medical care.',
    ),
    pact: copy(
      'Нина передала медикам список жильцов, которым нужно наблюдение после открытия дороги.',
      'Nina gave the medics a list of residents needing follow-up after the road opened.',
    ),
    cache: copy(
      'Продукты из кладовой внесли в общий запас спортзала.',
      'The dry rations went into the gym’s common stock.',
    ),
    contact: copy('Нина', 'Nina'),
    role: copy(
      'Медсестра. Хочет отстоять паёк для тех, кому нельзя вставать с койки.',
      'Nurse. She wants to protect rations for the people who cannot get out of bed.',
    ),
    portrait: 0,
    places: [
      site(
        copy('Спортзал', 'Gym'),
        copy(
          'Койки стоят по разметке баскетбольной площадки.',
          'Cots follow the lines of the basketball court.',
        ),
        [18, 68],
        find(
          copy('Взять дежурные ключи', 'Take the duty keys'),
          copy(
            'Комплект под журналом дежурств открывает кладовую.',
            'The set beneath the duty roster opens the storeroom.',
          ),
          'tool',
        ),
      ),
      site(
        copy('Медпункт', 'Sick bay'),
        copy(
          'Нина считает ложки и кружки у коек.',
          'Nina counts the spoons and cups by the cots.',
        ),
        [36, 27],
        find(
          copy('Помочь с обходом', 'Help with the rounds'),
          copy(
            'Нина даёт вам список больных и просит вынести нормы питания на обсуждение.',
            'Nina gives you the patient list and asks for feeding allowances to be discussed.',
          ),
          'contact',
          2,
        ),
        find(
          copy('Забрать ведомость поступлений', 'Collect the admissions list'),
          copy(
            'В нижней строке добавлены имена людей, ночевавших у двери.',
            'The last line lists the people who slept by the door.',
          ),
          'evidence',
        ),
      ),
      site(
        copy('Боковой тамбур', 'Side lobby'),
        copy(
          'Половик у двери уже промок. С улицы тянет дымом.',
          'The mat is soaked through. Smoke drifts in from outside.',
        ),
        [58, 76],
        find(
          copy('Прочитать объявление об объезде', 'Read the detour notice'),
          copy(
            'На объявлении красным помечена дорога, по которой должны прийти автобусы.',
            'The bus approach is marked in red on the notice.',
          ),
          'evidence',
        ),
      ),
      site(
        copy('Кухонная кладовая', 'Kitchen storeroom'),
        copy(
          'На замке мелом записаны остатки сухих продуктов.',
          'The remaining dry goods are chalked onto the lock.',
        ),
        [81, 39],
        find(
          copy('Оформить выдачу запасов', 'Issue the reserve rations'),
          copy(
            'Выдачу записали по пакетам. Остаток оставили следующей смене.',
            'The issue is logged bag by bag. The rest stays for the next shift.',
          ),
          'supply',
          2,
        ),
      ),
    ],
    roads: [
      [0, 1, 40, 0],
      [0, 2, 70, 1],
      [1, 2, 80, 0],
      [1, 3, 100, 0],
      [2, 3, 40, 2],
    ],
  },
}

export const installations: Record<MissionId, Copy> = {
  christmas: copy('Уложить слой теплоизоляции', 'Fit a layer of insulation'),
  power: copy(
    'Обменять запчасти на резерв дизеля',
    'Trade spares for diesel reserve',
  ),
  whiteout: copy(
    'Заранее расчистить выезд к сектору 1',
    'Clear the approach to sector 1',
  ),
  signal: copy(
    'Подключить батарею к архивному считывателю',
    'Fit the battery to the archive reader',
  ),
  shelter: copy(
    'Выдать продукты кухне на горячие пайки',
    'Issue rations to the kitchen for hot meals',
  ),
}

export function fieldArt(id: MissionId, file: string) {
  return `${import.meta.env.BASE_URL}media/campaigns/${id}/${file}.webp`
}

export const equipment: Record<MissionId, { tool: Copy; reserve: Copy }> = {
  christmas: {
    tool: copy('Моток проволоки', 'Coil of wire'),
    reserve: copy('Топливо для обогревателя', 'Heater fuel'),
  },
  power: {
    tool: copy('Ключ шкафа', 'Cabinet key'),
    reserve: copy('Коробка запчастей', 'Crate of spares'),
  },
  whiteout: {
    tool: copy('Буксировочный строп', 'Tow strap'),
    reserve: copy('Канистры для поисковой группы', 'Rescue team fuel cans'),
  },
  signal: {
    tool: copy('Карманный фонарь', 'Pocket lamp'),
    reserve: copy('Запасной аккумулятор', 'Spare battery'),
  },
  shelter: {
    tool: copy('Комплект дежурных ключей', 'Set of duty keys'),
    reserve: copy('Пакеты сухих продуктов', 'Dry ration packs'),
  },
}

export const inspectionPoints: Record<MissionId, [number, number][][]> = {
  christmas: [
    [[57, 69]],
    [
      [71, 50],
      [24, 55],
    ],
    [[45, 50]],
    [[74, 65]],
  ],
  power: [
    [[65, 75]],
    [
      [29, 48],
      [55, 60],
    ],
    [[61, 58]],
    [[62, 53]],
  ],
  whiteout: [
    [[63, 54]],
    [
      [47, 42],
      [64, 62],
    ],
    [[75, 58]],
    [[31, 65]],
  ],
  signal: [
    [[38, 63]],
    [
      [52, 48],
      [27, 38],
    ],
    [[53, 65]],
    [[54, 75]],
  ],
  shelter: [
    [[48, 72]],
    [
      [58, 60],
      [28, 57],
    ],
    [[55, 37]],
    [[41, 58]],
  ],
}
