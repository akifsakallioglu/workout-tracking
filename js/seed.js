// Başlangıç programı: ilk açılışta veritabanına yazılır. Hareketler makinesiz başlar; her hareketin
// makinelerini (adı ve birimiyle) kullanıcı kendisi ekler. SEED_VERSION artınca kayıtlı program
// yükseltilir: günler yeni programdan gelir, kullanıcının eklediği makineler korunur; kullanıcı programı
// düzenlediyse günleri onun hâlinde kalır. PROGRAM_VERSION, programın tamamen değiştiği (yeni programa
// geçilen) sürümdür: kayıtlı program bundan eskiyse günleri, düzenlenmiş olsa da yeni programla
// değiştirilir (upgradeProgram).
//
// Program: 12 haftalık kas gelişimi programı (başlangıç 9 Kasım 2026; 4. sürüm). Haftada iki üst ve iki
// alt vücut günü: Üst A (pazartesi), Alt A (salı), Üst B (perşembe), Alt B (cuma). Pazar kardiyosu
// (yürüyüş ve koşu) uygulamada tutulmaz. 5. sürüm: Alt A'da Cable Crunch yerine Machine Seated Crunch,
// Alt B'de Supported Split Squat yerine Dumbbell Split Squat (tekrarlar her bacak için). 6. sürüm: her
// günün sonunda yürüyüş (WALKS).
export const SEED_VERSION = 6;
export const PROGRAM_VERSION = 4;

// Başlangıç programında bir hareketin yerine başka hareket kondu (kullanıcının isteği): [sürüm, gün, eski
// hareket, yeni hareket]. Kullanıcı programı düzenlediyse de uygulanır: eski hareket o günün bir
// satırındaysa yenisiyle değişir; satırın hedefi ve diğer düzenlemeler kalır (upgradeProgram).
export const REPLACEMENTS = [
  [5, 'lower-a', 'cable-crunch', 'machine-seated-crunch'],
  [5, 'lower-b', 'supported-split-squat', 'dumbbell-split-squat'],
];

// Önceki programda (Push, Pull, Legs, Upper, Lower) aynı adla bulunan hareketlerin kimlikleri korunur:
// kullanıcının onlara eklediği makineler yeni programda da görünür.
const EXERCISES = {
  'machine-chest-press': 'Machine Chest Press',
  'chest-supported-row': 'Chest-Supported Row',
  'incline-dumbbell-press': 'Incline Dumbbell Press',
  'neutral-grip-lat-pulldown': 'Neutral-Grip Lat Pulldown',
  'cable-lateral-raise': 'Cable Lateral Raise',
  'rope-pushdown': 'Rope Pushdown',
  'dumbbell-curl': 'Dumbbell Curl',
  'leg-press': 'Leg Press',
  'romanian-deadlift': 'Romanian Deadlift',
  'leg-extension': 'Leg Extension',
  'seated-hamstring-curl': 'Seated Hamstring Curl',
  'standing-calf-raise': 'Standing Calf Raise',
  'machine-seated-crunch': 'Machine Seated Crunch',
  'machine-shoulder-press': 'Machine Shoulder Press',
  'seated-cable-row': 'Seated Cable Row',
  'pec-deck': 'Pec Deck',
  'overhead-cable-triceps-extension': 'Overhead Cable Triceps Extension',
  'dumbbell-hammer-curl': 'Dumbbell Hammer Curl',
  'barbell-back-squat': 'Barbell Back Squat',
  'hip-thrust': 'Hip Thrust',
  'dumbbell-split-squat': 'Dumbbell Split Squat',
  'cable-pallof-press': 'Cable Pallof Press',
  // Ekipman doluysa yerine yapılanlar: Chest-Supported Row → Chest-Supported Dumbbell Row, Barbell Back
  // Squat → Hack Squat, Seated Hamstring Curl → Lying Leg Curl. Programda satırları yoktur; o gün
  // "+ Hareket ekle" ile eklenir ve kendi adıyla kaydedilir.
  'chest-supported-dumbbell-row': 'Chest-Supported Dumbbell Row',
  'hack-squat': 'Hack Squat',
  'lying-leg-curl': 'Lying Leg Curl',
};

// Günün sonundaki yürüyüş (kullanıcının isteği): süre (dk), hız (km/sa), eğim (%). Salt okunurdur:
// antrenman ekranında yalnızca gösterilir; kutusu, kaydı ve ilerlemesi yoktur.
const UPPER_WALK = { minutes: 20, speed: 5, incline: 3 };
const LOWER_WALK = { minutes: 15, speed: 4.8, incline: 1 };

// [hareket (dönüşümlü satırda birden çok hareket), set, en az tekrar, en çok tekrar (yoksa en azla aynı)]
// Hareketler yapılış sırasıyla. Tekrar aralığının üst sınırı her setin tavanıdır; uygulamada yalnızca o
// görünür ("3 × 5–8" → "3 × 8").
const DAYS = [
  ['upper-a', 'Üst A', [
    ['machine-chest-press', 3, 5, 8],
    ['chest-supported-row', 3, 6, 10],
    ['incline-dumbbell-press', 2, 8, 12],
    ['neutral-grip-lat-pulldown', 3, 8, 12],
    ['cable-lateral-raise', 3, 10, 15],
    ['rope-pushdown', 2, 8, 12],
    ['dumbbell-curl', 2, 8, 12],
  ], UPPER_WALK],
  ['lower-a', 'Alt A', [
    ['leg-press', 3, 6, 10],
    ['romanian-deadlift', 3, 6, 10],
    ['leg-extension', 2, 10, 15],
    ['seated-hamstring-curl', 2, 8, 12],
    ['standing-calf-raise', 3, 8, 15],
    ['machine-seated-crunch', 2, 10, 15],
  ], LOWER_WALK],
  ['upper-b', 'Üst B', [
    ['incline-dumbbell-press', 3, 8, 12],
    ['neutral-grip-lat-pulldown', 3, 8, 12],
    ['machine-shoulder-press', 2, 6, 10],
    ['seated-cable-row', 3, 8, 12],
    ['pec-deck', 2, 10, 15],
    ['cable-lateral-raise', 2, 10, 15],
    ['overhead-cable-triceps-extension', 2, 10, 15],
    ['dumbbell-hammer-curl', 2, 8, 12],
  ], UPPER_WALK],
  ['lower-b', 'Alt B', [
    ['barbell-back-squat', 3, 6, 10],
    ['hip-thrust', 3, 8, 12],
    ['dumbbell-split-squat', 2, 8, 12], // tekrarlar her bacak için
    ['seated-hamstring-curl', 3, 8, 12],
    ['standing-calf-raise', 3, 8, 15],
    ['cable-pallof-press', 2, 10, 12],
  ], LOWER_WALK],
];

export const program = {
  seedVersion: SEED_VERSION,
  exercises: Object.fromEntries(Object.entries(EXERCISES).map(([id, name]) => [id, { name, equipment: [] }])),
  days: DAYS.map(([id, name, items, walk]) => ({
    id,
    name,
    items: items.map(([exercises, sets, repMin, repMax = repMin]) => {
      const options = [exercises].flat();
      return { id: `${id}-${options.join('-')}`, options, sets, repMin, repMax };
    }),
    ...(walk ? { walk: { ...walk } } : {}),
  })),
};
