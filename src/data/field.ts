const source = {
  "pickup": {
    "author": "Auge=mit",
    "lic": "by-sa/3.0",
    "height": 1635,
    "alt": "Электрогитара Peavey с тремя звукоснимателями, переключателем и двумя ручками.",
    "desc": "Проследите путь струн от грифа к подставке. Под ними помещаются три звукоснимателя. Сравните ширину их корпусов.",
    "file": "Peavey_Generation_EXP_Tonabnehmer.jpg"
  },
  "jack": {
    "author": "Shixart1985",
    "lic": "by/2.0",
    "height": 854,
    "alt": "Два штекера гитарного шнура. Один прямой, второй угловой.",
    "desc": "У прямого и углового штекеров по одной чёрной изолирующей полоске. Сравнивайте металлические контакты и надписи возле гнезда.",
    "file": "Close-up_of_a_person_holding_jack_plugs_of_a_guitar_cord.jpg"
  },
  "tie": {
    "author": "Cassie Powlison",
    "lic": "by-sa/4.0",
    "height": 939,
    "alt": "Узлы на подставке классической гитары. Струны огибают блок крепления.",
    "desc": "Рассмотрите, где проходит конец каждой струны. Сравните крепление обмотанных и гладких струн, затем сверьтесь с инструкцией к своей модели.",
    "file": "Classical_guitar_bridge,_showing_tied_strings.jpg"
  },
  "board": {
    "author": "Shixart1985",
    "lic": "by/2.0",
    "height": 854,
    "alt": "Педалборд с компактными педалями, блоком переключения и педалью качания.",
    "desc": "Посмотрите, где хватает места для обуви. Направление сигнала проверяют по разъёмам IN и OUT, ведь расположение педалей не всегда совпадает с порядком включения.",
    "file": "Guitar_effects_pedals_arranged_on_a_pedalboard_in_a_music_studio.jpg"
  },
  "bass": {
    "author": "Dejan Krsmanovic",
    "lic": "by/2.0",
    "height": 1920,
    "alt": "Пять струн бас-гитары проходят над двумя звукоснимателями к отдельным сёдлам бриджа.",
    "desc": "На фото пятиструнный бас. Посчитайте сёдла на подставке и проследите путь самой толстой струны.",
    "file": "Bridge_and_Pickups_of_Five_Strings_Bass_Guitar_(51875534710).jpg"
  },
  "peg": {
    "author": "Alvesgaspar",
    "lic": "by/3.0",
    "height": 1840,
    "alt": "Головка классической гитары с двумя прорезями и шестью колками.",
    "desc": "Проследите каждую струну от светлого порожка до валика. Так можно найти нужный колок, ничего не поворачивая.",
    "file": "Guitar_May_2009-1.jpg"
  },
  "interface": {
    "author": "Matt Vanacoro",
    "lic": "by/2.0",
    "height": 853,
    "alt": "Передние панели аудиоинтерфейсов Focusrite Scarlett разных моделей.",
    "desc": "Сравните гнёзда на верхнем и среднем устройствах. У верхнего два комбинированных входа. Рядом с каждым свой регулятор усиления.",
    "file": "Focusrite_Scarlett_2i2,_2i4,_6i6_USB2.0_Audio_Interfaces_with_Focusrite_Mic_Preamps_-_2014_NAMM_Show_(by_Matt_Vanacoro).jpg"
  },
  "twelve": {
    "author": "Tony 1212",
    "lic": "by-sa/4.0",
    "height": 1812,
    "alt": "На длинной головке двенадцатиструнной гитары по шесть колков с каждой стороны.",
    "desc": "У каждого колка своя струна. Возле верхнего порожка заметны шесть пар. Колки для двух струн одной пары настраивают по отдельности.",
    "file": "Headstock_of_a_12-string_guitar_by_Steve_Phillips,_U.K.jpg"
  },
  "coil": {
    "author": "B. E. Merrill",
    "lic": "by/3.0",
    "height": 1920,
    "alt": "Крупный план звукоснимателя под шестью металлическими струнами.",
    "desc": "Найдите два ряда магнитопроводов под струнами. Между поверхностью датчика и струнами остаётся зазор для колебаний.",
    "file": "Guitar_pickup.jpg"
  },
  "guitar": {
    "author": "Lee Haywood",
    "lic": "by-sa/2.0",
    "height": 960,
    "alt": "Чёрная электрогитара с тремя белыми звукоснимателями, грифом и головкой на красном фоне.",
    "desc": "Сравните корпус с акустической гитарой. Найдите бридж, гнездо выходного кабеля и головку, на которой все колки стоят в ряд.",
    "file": "Guitar_(4141490377).jpg"
  }
};
export type Photo=keyof typeof source;
export const fieldLesson:Record<string,Photo>={
 'sound-09':'peg','guitars-04':'tie','guitars-05':'coil','guitars-06':'pickup','guitars-08':'bass','guitars-09':'twelve','guitars-10':'guitar','notes-02':'peg','cables-01':'jack','cables-05':'board','cables-07':'interface','pedals-10':'board','processors-04':'interface'};
export const calendarPhoto:Record<number,Photo>={4:'guitar',5:'peg',15:'tie',16:'peg',17:'guitar',28:'interface'};
export const bookPhoto:Record<string,Photo>={
'p01.1':'peg','p24.2':'peg','p25.1':'guitar','p25.2':'pickup','p26.1':'tie','p39.1':'peg','p40.1':'bass','p41.1':'twelve','p44.4':'board','p45.5':'interface','p45.14':'jack','p46.7':'interface','p47.1':'peg','p48.1':'pickup',
'p49.1':'coil','p50.1':'guitar','p79.1':'pickup','p79.2':'coil','p85.1':'board','p88.1':'interface','p97.1':'bass','p98.1':'jack'
};
export function photoInfo(id:Photo){const raw=source[id];return {...raw,src:'/assets/field/'+id+'.jpg',href:'https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(raw.file),license:'CC '+raw.lic.toUpperCase().replace('/',' '),terms:'https://creativecommons.org/licenses/'+raw.lic+'/'}}
