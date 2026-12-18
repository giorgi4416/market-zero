/** Balance and game rules. World content (lots, products, furniture…) comes from MongoDB via /api/world. */

export const START_CASH = 50000;
export const START_REPUTATION = 30;
export const START_AWARENESS = 0.2;
export const SEAT_TURNOVER = 8;
export const OUTSIDE_OPTION = 0.4;
export const RIVAL_WEIGHT = 0.5;
export const LEVEL_MULT = [1, 1.5, 2];
export const MAX_LEVEL = 3;
export const UPGRADE_COST_FACTOR = 0.6;
export const SELL_REFUND = 0.5;
export const BANKRUPTCY_LIMIT = -3000;
export const UTILITY_PER_M2 = 0.5;
export const RESTOCK_DAYS = 3;
export const CANDIDATE_REFRESH_DAYS = 3;
export const REPORT_HISTORY = 60;

export const WEEKDAYS = ['ორშაბათი', 'სამშაბათი', 'ოთხშაბათი', 'ხუთშაბათი', 'პარასკევი', 'შაბათი', 'კვირა'];

/** Staff roles. `specialist` roles are the business-specific craft (barista, cook…). */
export const ROLES = {
  cashier: { name: 'მოლარე', throughput: 95, wage: [55, 75], about: 'ემსახურება მომხმარებლებს სალაროსთან.' },
  barista: { name: 'ბარისტა', throughput: 80, wage: [70, 95], specialist: true, about: 'ამზადებს ყავას. ოსტატობა = გემო.' },
  cook: { name: 'მზარეული', throughput: 85, wage: [70, 95], specialist: true, about: 'ამზადებს შაურმას. ოსტატობა = გემო.' },
  baker: { name: 'მცხობელი', throughput: 85, wage: [70, 100], specialist: true, about: 'აცხობს. ოსტატობა = ხარისხი.' },
  stocker: { name: 'თაროების მენეჯერი', throughput: 70, wage: [55, 80], specialist: true, about: 'ავსებს თაროებს და ეხმარება მყიდველებს.' },
  stylist: { name: 'სტილისტ-კონსულტანტი', throughput: 45, wage: [70, 100], specialist: true, about: 'ურჩევს მყიდველებს. ოსტატობა = მეტი გაყიდვა.' },
  cleaner: { name: 'დამლაგებელი', throughput: 0, wage: [40, 52], about: 'სისუფთავე ზრდის კმაყოფილებას.' },
  manager: { name: 'მენეჯერი', throughput: 30, wage: [110, 140], about: '+12% გუნდის ეფექტურობა და მარაგის ავტომატური შევსება.' },
};

/** Specialists without whom food businesses cook slowly and badly. */
export const FOOD_TYPES = ['shawarma', 'cafe', 'bakery'];

export const CAMPAIGNS = {
  flyers: { name: 'ფლაერები უბანში', cost: 250, days: 4, awareness: 0.05, about: 'იაფი და ლოკალური.' },
  social: { name: 'სოციალური მედია', cost: 700, days: 7, awareness: 0.06, about: 'ერთი კვირა სტაბილური ზრდა.' },
  billboard: { name: 'ბილბორდი', cost: 1800, days: 10, awareness: 0.07, visibility: 0.15, about: 'ცნობადობა + მეტი გამვლელი შემოდის.' },
  influencer: { name: 'ინფლუენსერის ვიზიტი', cost: 1200, days: 1, awareness: 0.25, reputation: 4, about: 'ერთი დღე, დიდი ხმაური და +რეპუტაცია.' },
};

/** Daily weather: demand multiplier per business type. */
export const WEATHER = [
  { key: 'sunny', name: 'მზიანი', icon: 'sun', weight: 4, effect: { shawarma: 1.05, cafe: 1, grocery: 1, bakery: 1, clothing: 1.08 } },
  { key: 'cloudy', name: 'მოღრუბლული', icon: 'cloud', weight: 3, effect: { shawarma: 1, cafe: 1.05, grocery: 1, bakery: 1, clothing: 1 } },
  { key: 'rain', name: 'წვიმა', icon: 'rain', weight: 2, effect: { shawarma: 0.85, cafe: 1.08, grocery: 0.95, bakery: 0.95, clothing: 0.75 } },
  { key: 'heat', name: 'სიცხე', icon: 'heat', weight: 1, effect: { shawarma: 0.9, cafe: 0.85, grocery: 1.1, bakery: 0.9, clothing: 0.9 } },
];

export const RIVAL_NAMES = {
  shawarma: ['გრილ ბარი', 'შაურმა ექსპრესი', 'დონერ სითი', 'ლავაში და კო'],
  cafe: ['ყავის წერტილი', 'ესპრესო ბარი', 'ლატე და კო', 'დილის ყავა'],
  grocery: ['მინი მარკეტი', 'ახლო მარკეტი', 'უბნის მაღაზია', 'სწრაფი კალათა'],
  bakery: ['ცხელი თონე', 'ფუნთუშა', 'ოქროს ცომი', 'პურის სახლი'],
  clothing: ['სტილ ბუტიკი', 'ურბან ვეარ', 'მოდა პლიუსი', 'ტრენდი'],
};

export const FIRST_NAMES = ['ნინო', 'გიორგი', 'ანა', 'ლუკა', 'მარიამ', 'დავით', 'ელენე', 'ნიკა', 'სალომე', 'ლევან', 'თამარ', 'საბა', 'ქეთი', 'ირაკლი', 'ეკა', 'ბექა', 'ნათია', 'ზურა'];
export const LAST_NAMES = ['ბერიძე', 'კაპანაძე', 'ლომიძე', 'გელაშვილი', 'მაისურაძე', 'ჩხეიძე', 'აბაშიძე', 'ქავთარაძე', 'ხარაიშვილი', 'დოლიძე', 'სურმანიძე', 'გოგოლაძე'];

export const FURNITURE_CATEGORIES = {
  equipment: 'ტექნიკა',
  counter: 'დახლები',
  seating: 'მაგიდები და სკამები',
  shelving: 'თაროები',
  lighting: 'განათება',
  decor: 'დეკორი',
};

export const EFFECT_LABELS = {
  capacity: ['გამტარუნარიანობა', '/დღე'],
  seats: ['ადგილები', ''],
  storage: ['საწყობი', ''],
  appeal: ['მიმზიდველობა', ''],
  comfort: ['კომფორტი', ''],
  quality: ['ხარისხი', ''],
  speed: ['სისწრაფე', '%'],
  visibility: ['ხილვადობა', '%'],
  conversion: ['გაყიდვის შანსი', '%'],
  freshness: ['სიახლე (ნაკლები გაფუჭება)', '%'],
  hygiene: ['სისუფთავე', '%'],
};
