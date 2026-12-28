"""Build the city names of the airports in the other languages of the site from Wikidata (CC0).

A name is the title of the Wikipedia article about the place, as Wikidata lists it. The place must
have the English name our data shows and lie near the airport; of several, a city goes before an
island, then the one with the most articles counts. Cities without an article in a language, or
with the same name, keep the English name, as do those whose title is hardly used (ENGLISH_NAMES);
an airport with only such cities is left out.
Brazilian Portuguese has no own Wikipedia: it takes the Brazilian name in Wikidata, else the title
in the Portuguese one.
Input: places.json by fetch_places.py.
Run: python build_cities.py places.json YYYY-MM-DD(retrieved) web/public/data/<data-version>
"""

import json
import math
import re
import sys
import unicodedata
from pathlib import Path

from build_airports import record_source, write

URL = 'https://query.wikidata.org/sparql'
WIKIS = ('cs', 'de', 'es', 'fr', 'pt')
LOCALES = ('cs', 'de', 'es', 'fr', 'pt-br')
# Frankfurt-Hahn is about 100 km from Frankfurt.
MAX_KM = 120
# For a city that another airport has too; there are two towns called Deer Lake in Canada.
MAX_KM_SHARED = 300
# Reviewed names, by language and airport: the title is outdated or not the usual name, or the place
# is not found.
CORRECTIONS = {
    'cs': {
        'ADB': 'Izmir',
        'AJF': 'Sakáka',
        'CHT': 'Chathamské ostrovy',
        'GJL': 'Džidžel',
        'HIA': 'Chuaj-an',
        'HID': 'Ostrov Horn',
        'HLD': 'Chajlar',
        'ICC': 'Coche',
        'ILP': 'Île des Pins',
        'IOM': 'Ostrov Man',
        'JAF': 'Jaffna',
        'JEJ': 'Ailinglaplap',
        'JTR': 'Santorini',
        'KCZ': 'Kóči',
        'KTD': 'Kitadaitōjima',
        'LZG': 'Lang-čung',
        'MAH': 'Mahón',
        'MEX': 'Mexico City',
        'MSZ': 'Moçâmedes',
        'NIU': 'Niau',
        'NLK': 'Ostrov Norfolk',
        'NLU': 'Mexico City',
        'ONJ': 'Ódate / Noširo',
        'PLZ': 'Gqeberha',
        'RKI': 'Sipora',
        'SNP': 'Ostrov svatého Pavla',
        'TLM': 'Tilimsán',
        'YGR': 'Îles de la Madeleine',
        'YIN': 'I-ning',
        'YNJ': 'Jen-ťi',
        'YNY': 'Jangjang',
    },
    'de': {
        'AKF': 'Kufra',
        'AKX': 'Aktobe',
        'ASB': 'Aschgabat',
        'AZN': 'Andischan',
        'BHK': 'Buchara',
        'BMV': 'Buon Ma Thuot',
        'BPL': 'Bole',
        'BRU': 'Brüssel',
        'BSA': 'Bosaso',
        'CAH': 'Ca Mau',
        'CHT': 'Chathaminseln',
        'CJU': 'Jeju',
        'CRK': 'Angeles',
        'CSH': 'Solowezki-Inseln',
        'CTC': 'Catamarca',
        'CZM': 'Cozumel',
        'DAD': 'Da Nang',
        'DGO': 'Durango',
        'DIN': 'Dien Bien Phu',
        'DLI': 'Da Lat',
        'DOG': 'Dongola',
        'DRP': 'Legazpi',
        'DVO': 'Davao',
        'EAS': 'San Sebastián',
        'EBD': 'El Obeid',
        'ELF': 'El Fascher',
        'ELS': 'East London',
        'GGR': 'Garowe',
        'GLK': 'Galkayo',
        'GNJ': 'Gandscha',
        'HER': 'Heraklion',
        'HGA': 'Hargeisa',
        'HMI': 'Hami',
        'HND': 'Tokio',
        'HPH': 'Haiphong',
        'HUX': 'Huatulco',
        'HXD': 'Delingha',
        'INB': 'Independence',
        'JFK': 'New York',
        'JRA': 'New York',
        'KGF': 'Karaganda',
        'KGI': 'Kalgoorlie',
        'KLG': 'Kalskag',
        'KLU': 'Klagenfurt',
        'KPW': 'Keperwejem',
        'KSN': 'Kostanai',
        'KTW': 'Kattowitz',
        'KUH': 'Kushiro',
        'KZO': 'Kysylorda',
        'LAU': 'Lamu',
        'LGA': 'New York',
        'LHL': 'Latschin',
        'LLK': 'Lankaran',
        'MAH': 'Mahón',
        'MAM': 'Matamoros',
        'MBT': 'Masbate',
        'MQX': 'Mekelle',
        'NAJ': 'Nachitschewan',
        'NGQ': 'Shiquanhe',
        'NLK': 'Norfolkinsel',
        'NYS': 'New York',
        'NZH': 'Manzhouli',
        'OAX': 'Oaxaca',
        'OCC': 'Coca',
        'OGU': 'Ordu',
        'PAZ': 'Poza Rica',
        'PBC': 'Puebla',
        'PKG': 'Pangkor',
        'PMI': 'Palma de Mallorca',
        'PQC': 'Phu Quoc',
        'PZU': 'Port Sudan',
        'QRO': 'Querétaro',
        'SCO': 'Aktau',
        'SFS': 'Olongapo',
        'SKD': 'Samarkand',
        'SSH': 'Scharm El-Scheich',
        'TBB': 'Tuy Hoa',
        'TDK': 'Taldykorgan',
        'TIF': 'Taif',
        'TIN': 'Tindouf',
        'TLC': 'Toluca',
        'TLV': 'Tel Aviv',
        'TMJ': 'Termez',
        'TOD': 'Tioman',
        'TQR': 'Tremiti-Inseln',
        'TSS': 'New York',
        'UBN': 'Ulan Bator',
        'UGC': 'Urgentsch',
        'UIH': 'Quy Nhon',
        'UKB': 'Kobe',
        'VDH': 'Dong Hoi',
        'VEO': 'Sewero-Jenisseiski',
        'VKG': 'Rach Gia',
        'WLS': 'Wallis',
        'WNP': 'Naga',
        'XPL': 'Comayagua',
        'YIN': 'Yining',
        'YSB': 'Sudbury',
        'ZAM': 'Zamboanga',
    },
    'es': {
        'ACA': 'Acapulco',
        'AKU': 'Aksu',
        'AKX': 'Aktobe',
        'ANU': "Saint John's",
        'AOK': 'Kárpatos',
        'AZN': 'Andiján',
        'BBI': 'Bhubaneswar',
        'BJX': 'León / Guanajuato',
        'BMV': 'Buon Ma Thuot',
        'BUF': 'Buffalo',
        'CAH': 'Ca Mau',
        'CDV': 'Cordova',
        'CEB': 'Cebú / Lapu-Lapu',
        'CHT': 'Islas Chatham',
        'CIF': 'Chifeng',
        'CLP': 'Clarks Point',
        'COL': 'Coll',
        'CPE': 'Campeche',
        'CSH': 'Islas Solovetski',
        'CTC': 'Catamarca',
        'CVU': 'Corvo',
        'CWS': 'Center Island',
        'CZM': 'Cozumel',
        'DAD': 'Da Nang',
        'DAR': 'Dar es Salam',
        'DGO': 'Durango',
        'DIG': 'Shangri-La',
        'DIN': 'Dien Bien Phu',
        'DJG': 'Djanet',
        'DLI': 'Da Lat',
        'DLU': 'Dali',
        'DSE': 'Dessie',
        'DSN': 'Ordos',
        'DVO': 'Davao',
        'DZN': 'Zhezkazgan',
        'ERH': 'Errachidia',
        'ERL': 'Erenhot',
        'EUA': 'Eua',
        'FBD': 'Faizabad',
        'FKQ': 'Fakfak',
        'FYU': 'Fort Yukon',
        'GHA': 'Ghardaia',
        'GLK': 'Galkayo',
        'GND': "Saint George's",
        'GYM': 'Guaymas',
        'HID': 'Isla Horn',
        'HMI': 'Hami',
        'HPH': 'Haiphong',
        'HTI': 'Isla Hamilton',
        'HUI': 'Hue',
        'HUO': 'Holingol',
        'HUX': 'Huatulco',
        'HWR': 'Ludhiana',
        'ILP': 'Isla de los Pinos',
        'INB': 'Independence',
        'INU': 'Yaren',
        'IOM': 'Isla de Man',
        'IZT': 'Ixtepec',
        'JIM': 'Jimma',
        'JKH': 'Quíos',
        'JSI': 'Skiathos',
        'KBU': 'Kotabaru',
        'KLG': 'Kalskag',
        'KLO': 'Kalibo',
        'KOA': 'Kailua-Kona',
        'KTD': 'Kitadaitōjima',
        'LKB': 'Lakeba',
        'LSW': 'Lhokseumawe',
        'MAM': 'Matamoros',
        'MHT': 'Manchester',
        'MLO': 'Milos',
        'MNF': 'Isla Mana',
        'MNU': 'Mawlamyine',
        'MRA': 'Misrata',
        'MRX': 'Mahshahr',
        'MRY': 'Monterey',
        'MZR': 'Mazar-i-Sharif',
        'MZW': 'Mécheria',
        'NCL': 'Newcastle',
        'NDC': 'Nanded',
        'NLK': 'Isla Norfolk',
        'NNB': 'Santa Ana',
        'NPL': 'New Plymouth',
        'OAX': 'Oaxaca',
        'OCS': 'Corisco',
        'OZC': 'Ozamiz',
        'PAG': 'Pagadian',
        'PAZ': 'Poza Rica',
        'PBC': 'Puebla',
        'PCP': 'Príncipe',
        'PEN': 'Penang',
        'PIE': 'St. Petersburg',
        'PLZ': 'Gqeberha',
        'PPK': 'Petropavl',
        'PQC': 'Phu Quoc',
        'PVA': 'Providencia',
        'PZB': 'Pietermaritzburg',
        'QRO': 'Querétaro',
        'RGO': 'Chongjin',
        'RKI': 'Sipora',
        'RKT': 'Ras al-Jaima',
        'RNI': 'Islas del Maíz',
        'SAI': 'Siem Reap',
        'SAQ': 'Isla de Andros',
        'SCZ': 'Santa Cruz / Graciosa Bay / Luova',
        'SFS': 'Olongapo',
        'SJT': 'San Angelo',
        'SKU': 'Skyros',
        'SMW': 'Smara',
        'SNN': 'Shannon',
        'STI': 'Santiago de los Caballeros',
        'TAP': 'Tapachula',
        'TBB': 'Tuy Hoa',
        'TEN': 'Tongren',
        'TLC': 'Toluca',
        'TLE': 'Toliara',
        'TQR': 'Islas Tremiti',
        'TWC': 'Tumxuk',
        'UIH': 'Quy Nhon',
        'UKB': 'Kobe',
        'UKK': 'Oskemen',
        'ULG': 'Ölgii',
        'UNI': 'Isla Unión',
        'UPN': 'Uruapan',
        'USU': 'Coron',
        'VAV': "Vava'u",
        'VDH': 'Dong Hoi',
        'VIL': 'Dajla',
        'VKG': 'Rach Gia',
        'VQS': 'Vieques',
        'VSE': 'Viseu',
        'WNI': 'Wangi-wangi',
        'WOS': 'Wonsan',
        'YAP': 'Yap',
        'YGR': 'Islas de la Magdalena',
        'YSB': 'Sudbury',
        'YTE': 'Kinngait',
        'ZIH': 'Ixtapa / Zihuatanejo',
    },
    'fr': {
        'AAC': 'El-Arich',
        'ABT': 'Al Baha',
        'AKX': 'Aktobe',
        'AOK': 'Karpathos',
        'AXD': 'Alexandroupoli',
        'AZS': 'Samaná',
        'BEK': 'Bareilly',
        'BFJ': 'Bijie',
        'BHH': 'Bisha',
        'BHR': 'Bharatpur',
        'BJR': 'Bahir Dar',
        'BMV': 'Buon Ma Thuot',
        'BRU': 'Bruxelles',
        'BWX': 'Banyuwangi',
        'BYN': 'Bayankhongor',
        'CAH': 'Ca Mau',
        'CGI': 'Cape Girardeau',
        'CGY': 'Cagayan de Oro',
        'CHT': 'Îles Chatham',
        'CLP': 'Clarks Point',
        'CRK': 'Angeles',
        'CSH': 'Îles Solovetski',
        'CTC': 'Catamarca',
        'CXI': 'Kiritimati',
        'CXP': 'Cilacap',
        'CZH': 'Corozal',
        'CZM': 'Cozumel',
        'DDR': 'Shigatsé',
        'DIN': 'Diên Biên Phu',
        'DIO': 'Diomede',
        'DLI': 'Dalat',
        'DWD': 'Dawadmi',
        'DZN': 'Jezkazgan',
        'ENE': 'Ende',
        'ERI': 'Erie',
        'EUA': 'Eua',
        'FBD': 'Faizabad',
        'FKQ': 'Fakfak',
        'FRA': 'Francfort',
        'FYJ': 'Fuyuan',
        'GDN': 'Gdansk',
        'GLK': 'Galkayo',
        'GME': 'Gomel',
        'GXF': 'Seiyun',
        'HAC': 'Hachijōjima',
        'HHH': 'Hilton Head Island',
        'HHN': 'Francfort',
        'HIL': 'Shilavo',
        'HJR': 'Khajuraho',
        'HLH': 'Ulanhot',
        'HMI': 'Hami',
        'HOF': 'Hofuf',
        'HTT': 'Mangnai',
        'HUI': 'Hué',
        'HUO': 'Holingol',
        'HUX': 'Huatulco',
        'ICC': 'Île de Coche',
        'IIA': 'Inishmaan',
        'ILO': 'Iloilo',
        'ILR': 'Ilorin / Ogbomosho',
        'IMF': 'Imphal',
        'INB': 'Independence',
        'INQ': 'Inisheer',
        'IOA': 'Ioannina',
        'IOM': 'Île de Man',
        'IOR': 'Inishmore',
        'IXG': 'Belgaum',
        'IZT': 'Ixtepec',
        'JBB': 'Jember',
        'JIJ': 'Jijiga',
        'JIK': 'Ikaria',
        'JMO': 'Jomsom',
        'JNX': 'Naxos',
        'JSH': 'Sitia',
        'JSI': 'Skiathos',
        'KEP': 'Nepalgunj',
        'KGT': 'Kangding',
        'KIH': 'Kish',
        'KKJ': 'Kitakyushu',
        'KLG': 'Kalskag',
        'KLX': 'Kalamata',
        'KNG': 'Kaimana',
        'KRW': 'Turkmenbachi',
        'KSF': 'Kassel',
        'KSM': "St. Mary's",
        'KSO': 'Kastoria',
        'KTD': 'Kitadaitōjima',
        'KVA': 'Kavala',
        'KXB': 'Kolaka',
        'KYD': 'Île des Orchidées',
        'KZI': 'Kozani',
        'KZS': 'Kastellorizo',
        'LCJ': 'Lodz',
        'LGZ': 'Shannan',
        'LIO': 'Limón',
        'LRS': 'Leros',
        'LTI': 'Altaï',
        'LZY': 'Nyingchi',
        'MBT': 'Masbate',
        'MGZ': 'Myeik',
        'MNF': 'Île Mana',
        'MNU': 'Mawlamyine',
        'MPC': 'Mukomuko',
        'MRX': 'Mahchahr',
        'MRU': 'Île Maurice',
        'MVQ': 'Moguilev',
        'MWQ': 'Magway',
        'MYE': 'Miyakejima',
        'MYI': 'Île Murray',
        'MZR': 'Mazar-e-Charif',
        'NCL': 'Newcastle',
        'NLK': 'Île Norfolk',
        'NNR': 'Inverin',
        'OAX': 'Oaxaca',
        'OCC': 'Coca',
        'OGU': 'Ordu',
        'OHE': 'Mohe',
        'OIM': 'Izu Ōshima',
        'OIR': 'Okushiri',
        'PEN': 'Penang',
        'PGK': 'Pangkalpinang',
        'PLZ': 'Gqeberha',
        'PMI': 'Palma de Majorque',
        'PMV': 'Île de Margarita',
        'POZ': 'Poznan',
        'PQC': 'Phu Quoc',
        'PSO': 'Pasto',
        'PUS': 'Busan',
        'PVA': 'Providencia',
        'PVK': 'Preveza',
        'QRO': 'Querétaro',
        'RGO': 'Chongjin',
        'RJH': 'Rajshahi',
        'RKI': 'Sipora',
        'RKT': 'Ras Al-Khaïmah',
        'RKZ': 'Shigatsé',
        'RLK': 'Bayannur',
        'RMO': 'Chisinau',
        'SAQ': "Île d'Andros",
        'SBR': 'Île Saibai',
        'SCZ': 'Santa Cruz / Graciosa Bay / Luova',
        'SGU': 'St. George',
        'SKU': 'Skyros',
        'SMI': 'Samos',
        'SMW': 'Smara',
        'SPD': 'Saidpur',
        'SQG': 'Sintang',
        'STC': 'St. Cloud',
        'STG': 'St. George',
        'STV': 'Surat',
        'TAI': 'Taïz',
        'TAP': 'Tapachula',
        'TBB': 'Tuy Hoa',
        'TCZ': 'Tengchong',
        'TEN': 'Tongren',
        'TKD': 'Sekondi-Takoradi',
        'TLV': 'Tel Aviv',
        'TMS': 'Sao Tomé',
        'TNE': 'Tanegashima',
        'TQR': 'Îles Tremiti',
        'TVY': 'Dawei',
        'TWC': 'Tumxuk',
        'UCB': 'Ulanqab',
        'UIH': 'Quy Nhon',
        'UII': 'Utila',
        'UKK': 'Oskemen',
        'ULZ': 'Uliastai',
        'UNI': 'Île Union',
        'URA': 'Ouralsk',
        'URC': 'Urumqi',
        'UST': 'St. Augustine',
        'VAV': "Vava'u",
        'VDH': 'Dong Hoi',
        'VKG': 'Rach Gia',
        'VOL': 'Volos',
        'VRY': 'Værøy',
        'VSV': 'Shravasti',
        'WAG': 'Whanganui',
        'WNH': 'Wenshan',
        'WNI': 'Wangi-wangi',
        'WRO': 'Wroclaw',
        'YBK': 'Baker Lake',
        'YDA': 'Dawson',
        'YGR': 'Îles-de-la-Madeleine',
        'YSB': 'Sudbury',
        'YSG': "Lutselk'e",
        'YSJ': 'Saint John',
        'YWJ': 'Déline',
        'ZAH': 'Zahedan',
        'ZFN': 'Tulita',
    },
    'pt-br': {
        'AHE': 'Ahe',
        'AIU': 'Atiu',
        'AOK': 'Karpathos',
        'ASW': 'Assuã',
        'AUQ': 'Hiva Oa',
        'BCD': 'Bacolod',
        'BDD': 'Ilha Badu',
        'BKK': 'Bangcoc',
        'BRU': 'Bruxelas',
        'BTI': 'Ilha Barter',
        'BUA': 'Buka',
        'BYW': 'Ilha Blakely',
        'CAH': 'Ca Mau',
        'CBO': 'Cotabato',
        'CHT': 'Ilhas Chatham',
        'COL': 'Coll',
        'CSH': 'Ilhas Solovetsky',
        'DEL': 'Nova Délhi',
        'DMK': 'Bangcoc',
        'EBD': 'El Obeid',
        'EIS': 'Ilha Beef',
        'EUA': 'Eua',
        'FBD': 'Faizabad',
        'FRA': 'Frankfurt',
        'FRE': 'Ilha Fera',
        'GHA': 'Ghardaia',
        'GIC': 'Ilha Boigu',
        'GKK': 'Atol Huvadhu',
        'GMI': 'Gasmata',
        'HHN': 'Frankfurt',
        'HIS': 'Ilha Hayman',
        'HTI': 'Ilha Hamilton',
        'HUI': 'Hue',
        'ICC': 'Ilha de Coche',
        'ILO': 'Iloilo',
        'ILP': 'Ilha dos Pinheiros',
        'IOM': 'Ilha de Man',
        'IXE': 'Mangalore',
        'JFK': 'Nova York',
        'JKL': 'Kalymnos',
        'JRA': 'Nova York',
        'JSY': 'Syros',
        'JTY': 'Astypalea',
        'KAT': 'Kaitaia',
        'KDM': 'Atol Huvadhu',
        'KEF': 'Reykjavik',
        'KGS': 'Kos',
        'KIH': 'Kish',
        'KIO': 'Kili',
        'KRW': 'Turkmenbashi',
        'KTM': 'Katmandu',
        'KWI': 'Cidade do Kuwait',
        'KXF': 'Koro',
        'LCJ': 'Lodz',
        'LGA': 'Nova York',
        'LIK': 'Likiep',
        'LPA': 'Gran Canaria',
        'MHX': 'Manihiki',
        'MIS': 'Ilha Misima',
        'MNF': 'Ilha Mana',
        'MOI': 'Mitiaro',
        'MRU': 'Ilhas Maurício',
        'MSY': 'Nova Orleans',
        'MUK': 'Mauke',
        'MYI': 'Ilha Murray',
        'NDJ': "N'Djamena",
        'NLI': 'Nikolayevsk do Amur',
        'NLK': 'Ilha Norfolk',
        'NNB': 'Santa Ana',
        'NYS': 'Nova York',
        'OIR': 'Okushiri',
        'OST': 'Ostende',
        'OTD': 'Ilha Contadora',
        'PDA': 'Inírida',
        'PKG': 'Ilha Pangkor',
        'POS': 'Porto de Espanha',
        'POZ': 'Poznan',
        'PQC': 'Phu Quoc',
        'RAK': 'Marrakech',
        'RKI': 'Sipora',
        'RKV': 'Reykjavik',
        'RMO': 'Chisinau',
        'RNI': 'Ilhas do Milho',
        'RNP': 'Rongelap',
        'RUH': 'Riad',
        'SAQ': 'Ilha de Andros',
        'SBR': 'Ilha Saibai',
        'SKG': 'Tessalônica',
        'SNP': 'Ilha Saint Paul',
        'SSR': 'Ilha de Pentecostes',
        'SUG': 'Surigao',
        'SYF': 'Ilha Gabriola',
        'TAH': 'Tanna',
        'TBH': 'Ilha Tablas',
        'TIQ': 'Tinian',
        'TOD': 'Ilha Tioman',
        'TQR': 'Ilhas Tremiti',
        'TRA': 'Ilha Tarama',
        'TRW': 'Tarawa do Sul',
        'TSS': 'Nova York',
        'TTT': 'Taitung',
        'TUO': 'Taupo',
        'UIT': 'Jaluit',
        'UJE': 'Ujae',
        'UNI': 'Ilha Union',
        'URC': 'Urumqi',
        'VAV': "Vava'u",
        'WHK': 'Whakatane',
        'WKA': 'Wanaka',
        'WNI': 'Wangi-wangi',
        'WRO': 'Wroclaw',
        'XMY': 'Ilha Yam',
        'XSC': 'Caicos do Sul',
        'YAJ': 'Ilha Saturna',
        'YAP': 'Yap',
        'YAS': 'Yasawa',
        'YBQ': 'Ilha Thetis',
        'YGR': 'Ilhas da Madalena',
        'YKS': 'Iakutsk',
        'YMF': 'Ilha Galiano',
    },
}
# Cities that keep the English name, by language: the title is a form that hardly anybody uses there,
# "Esquixequir" for Eskişehir in Portuguese.
ENGLISH_NAMES = {
    'pt-br': set('''
        AAN ABD ABJ ACH ADF AHB AHU AJF AJL AKF AKR AKU AKX ANU AOE ARH ASB ASR AVN AWZ AXD
        AXM AXU AYJ AYP AYT AZD AZN BAL BBA BDT BEK BEM BEN BFV BGG BHK BHO BHV BIO BJA BKO
        BLZ BNI BOD BOM BOY BSR BSZ BTC BUS BWA BYN BZI BZV CAE CBH CCJ CCK CDT CFG CGP CKZ
        CLO CLP CNN COK COO COR COV CPC CSY CTC CVU CXI CYO DED DGO DIR DIY DKA DLA DLU DMM
        DPS DQM DVO DWO DYU DZN EAM EAS EBL ELF ELU ERC ERS ESU EVN EZS FDF FIE FIH FJR FKI
        FOC FTU GAY GEA GGR GID GIL GIZ GLK GND GNY GOU GPA GPI GRQ GUM GXF GYE GZT HAC HDD
        HDM HEA HER HGH HMI HOF HPH HSA HTN IAM IBA IFJ IGD ILR INB INU IOA IRJ ISE ISU IXC
        IXD IXG IXL IXU JAF JED JHB JIJ JSH JSI KAB KAC KAN KCM KDZ KER KFS KGF KGI KGP KHG
        KHI KHS KIK KKS KKW KLG KLH KLU KLX KMN KND KOA KQT KRR KSH KSL KSN KSO KSQ KSY KTD
        KUU KVA KWZ KYA KYS KZI KZN KZO KZR KZS LAQ LBD LCG LEB LEI LEN LGZ LHE LJG LKA LLW
        LTD LUN LWN LXA LYP MAH MAK MAM MBI MBT MCX MDK MHD MJM MLG MLX MNC MNU MQC MQM MQP
        MQX MRV MSR MUH MUX MVQ MWQ MYD MYE MYQ MZH MZS NAJ NAL NAV NBN NCL NCU NDB NGO NIM
        NJF NKM NKT NLD NMA NMI NOS NOU NSI NYK NYM NYT NYU OAX ODB OGX OHD OHO OHS OMH ONQ
        OUD OZZ PAT PBC PEN PES PEW PGF PGK PHC PHG PIE PIU PLM PLX PLZ PNL POG PPS PYK QSF
        RAS REG REN RES RGA RGN RIY RJH RJL RLK RUN RVY SAH SCT SCZ SEB SEZ SGY SHJ SHL SJC
        SKO SKT SKU SKX SKZ SLL SNX SPC SSY STG STV STW SUB SUI SVI SWL SXM SXP SXR SYZ SZF
        SZZ TAI TBJ TBS TBU TCR TEQ TGR TIF TJK TKQ TLM TLQ TOM TPE TPS TRR TRV TSA TUU TZX
        UGC UKB UKK ULG ULH UPG UST UTH UYL VBS VLI VOL VPE VTE VTZ WDH WUU XIY YIN YNB YSG
        YTE YTW YUT YUX YWH YYJ ZAH ZTH ZYL
    '''.split()),
}


def names_of_city(city: str) -> list[list[str]]:
    """The names to look for, best first, of each city in "Raleigh/Durham"."""
    return [list(dict.fromkeys(
        [name, re.sub(r'\s+(?:City|Island|Atoll)$', '', name), f'{name} City']))
        for name in re.split(r'\s*/\s*', city)]


def distance_km(a: list[float], b: list[float]) -> float:
    lat_a, lon_a, lat_b, lon_b = map(math.radians, [*a, *b])
    h = (math.sin((lat_b - lat_a) / 2) ** 2
         + math.cos(lat_a) * math.cos(lat_b) * math.sin((lon_b - lon_a) / 2) ** 2)
    return 2 * 6371 * math.asin(math.sqrt(h))


def find_place(names: list[str], at: list[float], by_name: dict[str, list[dict]]) -> dict | None:
    for name in map(str.casefold, names):
        near = [place for place in by_name.get(name, []) if distance_km(at, place['at']) <= MAX_KM]
        if near:
            # Another name counts less: "Donegal" is also the short name of its county.
            return max(near, key=lambda place: (
                place['isCity'], place['articles'] * (1 if name in place['label'] else 0.3)))
    return None


def local_name(place: dict, locale: str) -> str | None:
    titles = place['titles']
    title = titles.get(locale) or titles.get(locale.split('-')[0], '')
    # "Halifax (Nova Scotia)", "Washington, D.C."
    name = re.sub(r'\s*\(.*\)$', '', title).split(',')[0].strip()
    is_latin = all('LATIN' in unicodedata.name(letter, '') for letter in name if letter.isalpha())
    return name if name and is_latin else None


def main(source: str, retrieved: str, out: str) -> None:
    raw = Path(source).read_bytes()
    by_name: dict[str, list[dict]] = {}
    for place in json.loads(raw).values():
        place['label'] = [name.casefold() for name in place['label']]
        for name in {*place['label'], *(name.casefold() for name in place['alias'])}:
            by_name.setdefault(name, []).append(place)

    folder = Path(out)
    airports = json.loads((folder / 'airports.json').read_text(encoding='utf-8'))
    coords = json.loads((folder / 'coords.json').read_text(encoding='utf-8'))
    found = {}
    for code, _, city, *_ in airports:
        places = [find_place(names, coords[code], by_name) for names in names_of_city(city) if city]
        if any(places):
            found[code] = places
    # An airport too far from its city gets the place from another airport of the city.
    by_city = {(city, country): found[code] for code, _, city, country, *_ in airports
               if code in found}
    for code, _, city, country, *_ in airports:
        shared = by_city.get((city, country), [])
        if code not in found and shared and all(
                place and distance_km(coords[code], place['at']) <= MAX_KM_SHARED
                for place in shared):
            found[code] = shared
            print(f'{code}: {city} as for another airport')
    if len(found) < 3000:
        raise SystemExit(f'{len(found)} airports have a place: check the input')
    print(f'{len(found)} of {len(airports)} airports have a place')

    (folder / 'cities').mkdir(exist_ok=True)
    for locale in LOCALES:
        rows = []
        for code, _, city, *_ in airports:
            correction = CORRECTIONS.get(locale, {}).get(code)
            if not correction and code in ENGLISH_NAMES.get(locale, ()):
                continue
            english = re.split(r'\s*/\s*', city)
            names = re.split(r'\s*/\s*', correction) if correction else [
                place and local_name(place, locale) or name
                for place, name in zip(found.get(code, []), english)]
            if names and names != english:
                name = ' / '.join(names)
                if locale == 'fr':
                    name = name.replace("'", '’')
                rows.append(f'"{code}":{json.dumps(name, ensure_ascii=False)}')
        write(folder / 'cities' / f'{locale}.json', rows, '{}')
        print(f'{locale}: {len(rows)} names')

    record_source(folder, 'cities', 'Wikidata', URL, retrieved, raw)


if __name__ == '__main__':
    main(*sys.argv[1:])
