-- ============================================================
-- Restaurant Voice AI - Database Schema
-- ============================================================

CREATE DATABASE IF NOT EXISTS `restaurant_voice_ai`
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE `restaurant_voice_ai`;

-- ============================================================
-- جدول الفئات
-- ============================================================
DROP TABLE IF EXISTS `categories`;
CREATE TABLE `categories` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(100) NOT NULL UNIQUE,
  `image` VARCHAR(500) DEFAULT '',
  `bg_color` VARCHAR(20) DEFAULT '#fdfaf3',
  `bg_image` VARCHAR(500) DEFAULT '',
  `description` TEXT,
  `sort_order` INT DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_sort` (`sort_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- جدول الأصناف
-- ============================================================
DROP TABLE IF EXISTS `menu`;
CREATE TABLE `menu` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(255) NOT NULL,
  `price` DECIMAL(10,2) NOT NULL,
  `category` VARCHAR(100) NOT NULL,
  `description` TEXT,
  `available` TINYINT(1) DEFAULT 1,
  `image` VARCHAR(500) DEFAULT '',
  `variants` JSON,
  `modifiers` JSON,
  `allergens` TEXT,
  `is_spicy` TINYINT(1) DEFAULT 0,
  `is_vegetarian` TINYINT(1) DEFAULT 0,
  `sort_order` INT DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_category` (`category`),
  INDEX `idx_available` (`available`),
  INDEX `idx_sort` (`sort_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- جدول الطلبات
-- ============================================================
DROP TABLE IF EXISTS `orders`;
CREATE TABLE `orders` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `items` JSON NOT NULL,
  `total` DECIMAL(10,2) NOT NULL,
  `status` VARCHAR(50) DEFAULT 'جديد',
  `customer_name` VARCHAR(255) DEFAULT '',
  `customer_phone` VARCHAR(50) DEFAULT '',
  `customer_address` TEXT,
  `notes` TEXT,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_status` (`status`),
  INDEX `idx_created` (`created_at` DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- جدول الإعدادات
-- ============================================================
DROP TABLE IF EXISTS `settings`;
CREATE TABLE `settings` (
  `key` VARCHAR(100) PRIMARY KEY,
  `value` TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- جدول الأدمن
-- ============================================================
DROP TABLE IF EXISTS `admin`;
CREATE TABLE `admin` (
  `id` INT PRIMARY KEY,
  `email` VARCHAR(255) NOT NULL,
  `password` VARCHAR(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- جدول قاعدة المعرفة (FAQ)
-- ============================================================
DROP TABLE IF EXISTS `knowledge`;
CREATE TABLE `knowledge` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `question` VARCHAR(500) DEFAULT '',
  `answer` TEXT NOT NULL,
  `category` VARCHAR(100) DEFAULT 'عام',
  `sort_order` INT DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_category` (`category`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- البيانات الأولية: الفئات
-- ============================================================
INSERT INTO `categories` (`name`, `description`, `bg_color`, `sort_order`) VALUES
('برغر', 'برغر طازج بأيدي طهاة خبراء', '#fff4e6', 1),
('بيتزا', 'بيتزا إيطالية أصيلة', '#fff0f0', 2),
('شاورما', 'شاورما شرقية محضّرة يومياً', '#f0f7ff', 3),
('مقبلات', 'مقبلات شرقية تقليدية', '#f5f0e6', 4),
('سلطات', 'سلطات طازجة يومياً', '#f0fff4', 5),
('مشروبات', 'مشروبات ساخنة وباردة', '#f5f0ff', 6),
('حلويات', 'حلويات شرقية وغربية', '#fff5f5', 7);

-- ============================================================
-- البيانات الأولية: الأصناف
-- ============================================================
INSERT INTO `menu` (`name`, `price`, `category`, `description`, `variants`, `modifiers`, `allergens`, `is_spicy`, `is_vegetarian`, `sort_order`) VALUES
('برغر لحم', 25.00, 'برغر', 'لحم بقري طازج مع جبنة شيدر وخضار',
  '[{"name":"عادي","priceDelta":0},{"name":"دبل","priceDelta":12},{"name":"مع بطاطا","priceDelta":8}]',
  '[{"name":"جبنة إضافية","price":3},{"name":"بصل","price":0},{"name":"مخلل","price":0}]',
  'جلوتين، حليب', 0, 0, 1),
('برغر دجاج', 22.00, 'برغر', 'صدر دجاج مشوي مع صوص الثوم',
  '[{"name":"عادي","priceDelta":0},{"name":"حار","priceDelta":0},{"name":"مع بطاطا","priceDelta":8}]',
  '[{"name":"جبنة إضافية","price":3},{"name":"بصل","price":0},{"name":"مخلل","price":0}]',
  'جلوتين', 1, 0, 2),
('برغر نباتي', 20.00, 'برغر', 'قرص نباتي مع خضار طازجة',
  '[]', '[]', 'جلوتين', 0, 1, 3),
('بيتزا مارغريتا', 30.00, 'بيتزا', 'صلصة طماطم وموزاريلا',
  '[{"name":"صغير","priceDelta":-8},{"name":"وسط","priceDelta":0},{"name":"كبير","priceDelta":12}]',
  '[{"name":"جبنة إضافية","price":5},{"name":"زيتون","price":3},{"name":"فلفل حار","price":2}]',
  'جلوتين، حليب', 0, 1, 1),
('بيتزا خضار', 35.00, 'بيتزا', 'خضار مشكلة وجبنة',
  '[{"name":"صغير","priceDelta":-8},{"name":"وسط","priceDelta":0},{"name":"كبير","priceDelta":12}]',
  '[{"name":"جبنة إضافية","price":5},{"name":"زيتون","price":3}]',
  'جلوتين، حليب', 0, 1, 2),
('شاورما دجاج', 18.00, 'شاورما', 'شاورما دجاج مع ثومية ومخلل',
  '[{"name":"صاج","priceDelta":0},{"name":"عربي","priceDelta":2},{"name":"صحن","priceDelta":10}]',
  '[{"name":"جبنة","price":3},{"name":"بطاطا مقلية","price":5},{"name":"مخلل","price":0}]',
  'جلوتين', 0, 0, 1),
('شاورما لحم', 22.00, 'شاورما', 'شاورما لحم مع طحينة',
  '[{"name":"صاج","priceDelta":0},{"name":"عربي","priceDelta":2},{"name":"صحن","priceDelta":10}]',
  '[{"name":"جبنة","price":3},{"name":"بطاطا مقلية","price":5}]',
  'جلوتين', 0, 0, 2),
('فلافل', 10.00, 'مقبلات', 'فلافل مقلية طازجة مع طحينة', '[]', '[]', 'جلوتين', 0, 1, 1),
('حمص', 12.00, 'مقبلات', 'حمص بالطحينة وزيت الزيتون', '[]', '[]', 'سمسم', 0, 1, 2),
('تبولة', 15.00, 'سلطات', 'بقدونس وبرغل وليمون', '[]', '[]', 'جلوتين', 0, 1, 1),
('فتوش', 18.00, 'سلطات', 'خضار مشكلة مع خبز محمص', '[]', '[]', 'جلوتين', 0, 1, 2),
('كولا', 5.00, 'مشروبات', 'كولا مثلجة',
  '[{"name":"علبة","priceDelta":0},{"name":"قنينة","priceDelta":3}]', '[]', '', 0, 1, 1),
('عصير برتقال', 8.00, 'مشروبات', 'عصير برتقال طازج', '[]', '[]', '', 0, 1, 2),
('ماء', 3.00, 'مشروبات', 'مياه معدنية', '[]', '[]', '', 0, 1, 3),
('كنافة', 15.00, 'حلويات', 'كنافة نابلسية بالجبنة', '[]', '[]', 'حليب، جلوتين', 0, 1, 1),
('بقلاوة', 12.00, 'حلويات', 'بقلاوة بالفستق الحلبي', '[]', '[]', 'مكسرات، جلوتين', 0, 1, 2);

-- ============================================================
-- الإعدادات
-- ============================================================
INSERT INTO `settings` (`key`, `value`) VALUES
('restaurantName', 'مطعم الشام'),
('tagline', 'أصالة المطبخ الشامي في كل لقمة'),
('phone', '0599-123-456'),
('address', 'شارع الجامعة، رام الله، فلسطين'),
('hours', 'يومياً من 10 صباحاً حتى 12 منتصف الليل'),
('about', 'مطعم الشام يقدم أشهى الأطباق الشرقية والمشاوي الطازجة بأيدي طهاة خبراء.'),
('currency', 'شيكل'),
('logo', ''),
('deliveryTime', '30-45 دقيقة'),
('deliveryFee', '10'),
('minOrder', '30'),
('deliveryAreas', 'رام الله، البيرة، بيتونيا'),
('paymentMethods', 'نقداً عند التسليم، بطاقة عند الاستلام'),
('branches', 'فرع رئيسي - رام الله');

-- ============================================================
-- الأدمن
-- ============================================================
INSERT INTO `admin` (`id`, `email`, `password`) VALUES
(1, 'admin@alsham.com', 'Dania123');

-- ============================================================
-- قاعدة المعرفة الأولية
-- ============================================================
INSERT INTO `knowledge` (`question`, `answer`, `category`, `sort_order`) VALUES
('مدة التوصيل', 'التوصيل عادة من 30 إلى 45 دقيقة حسب المنطقة.', 'توصيل', 1),
('مناطق التوصيل', 'نوصّل لرام الله والبيرة وبيتونيا والمناطق المجاورة.', 'توصيل', 2),
('رسوم التوصيل', 'رسوم التوصيل 10 شيكل لجميع المناطق.', 'توصيل', 3),
('الحد الأدنى للطلب', 'الحد الأدنى للطلب 30 شيكل.', 'توصيل', 4),
('طرق الدفع', 'بنقبل نقداً عند التسليم، أو بطاقة عند الاستلام.', 'دفع', 5),
('أوقات العمل', 'نفتح يومياً من الساعة 10 صباحاً حتى 12 منتصف الليل.', 'عام', 6),
('الأكل الحلال', 'كل مكوناتنا حلال 100%.', 'عام', 7),
('العروض الحالية', 'عرض العائلة: 4 برغر + بطاطا كبيرة + 4 مشروبات بـ 90 شيكل.', 'عروض', 8),
('الأصناف النباتية', 'عندنا برغر نباتي، بيتزا مارغريتا، بيتزا خضار، فلافل، حمص، تبولة، فتوش.', 'عام', 9),
('الأصناف الحارة', 'عندنا برغر دجاج حار، وبيتزا مع فلفل حار (إضافة اختيارية).', 'عام', 10);