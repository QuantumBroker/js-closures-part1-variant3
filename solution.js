/**
 * Створює інкапсульований модуль кешування за допомогою патерну замикання.
 * @param {number} maxSize - Максимальна кількість записів у кеші.
 * @param {number} defaultTTL - Час життя запису за замовчуванням у мілісекундах.
 * @returns {object} Об'єкт із публічними методами керування кешем.
 */
function createCache(maxSize, defaultTTL) {
    // Приватне сховище даних та статистика (абсолютно недоступні ззовні)
    const storage = new Map();
    const stats = {
        hits: 0,
        misses: 0
    };

    /**
     * Приватний метод для видалення застарілих записів (запобігає витоку пам'яті).
     */
    function cleanExpired() {
        const now = Date.now();
        for (const [key, record] of storage.entries()) {
            if (now > record.expiry) {
                storage.delete(key);
            }
        }
    }

    /**
     * Приватний метод для реалізації стратегії LRU (витіснення найстарішого запису).
     */
    function evictOldest() {
        if (storage.size > maxSize) {
            // Перший ключ в ітераторі Map є найменш нещодавно використаним (LRU)
            const oldestKey = storage.keys().next().value;
            storage.delete(oldestKey);
        }
    }

    // Повертаємо об'єкт із публічними методами (патерн модуль)
    return {
        /**
         * Збереження значення у кеші з опціональним TTL.
         */
        set(key, value, ttl = defaultTTL) {
            // Очищуємо застарілі дані перед перевіркою розміру
            cleanExpired();

            if (storage.has(key)) {
                storage.delete(key);
            }

            const expiry = Date.now() + ttl;
            storage.set(key, { value, expiry });

            // Перевіряємо ліміт та витісняємо найстаріший елемент за потреби
            evictOldest();
        },

        /**
         * Отримання значення за ключем з перевіркою терміну дії.
         */
        get(key) {
            cleanExpired();

            if (!storage.has(key)) {
                stats.misses++;
                return null;
            }

            const record = storage.get(key);

            // Оновлюємо позицію елемента у Map (робимо його найновішим)
            storage.delete(key);
            storage.set(key, record);

            stats.hits++;
            return record.value;
        },

        /**
         * Видалення конкретного ключа з кешу.
         */
        delete(key) {
            return storage.delete(key);
        },

        /**
         * Очищення всього кешу.
         */
        clear() {
            storage.clear();
        },

        /**
         * Отримання поточної статистики використання.
         */
        getStats() {
            return { ...stats, size: storage.size };
        }
    };
}


// Автоматична демонстрація роботи кешу
console.log("=== Результати роботи системи кешування ===");

// Ініціалізація кешу: максимум 3 елементи, час життя 1500 мс (1.5 секунди)
const cache = createCache(3, 1500);

console.log("\n1. Додавання елементів та перевірка ліміту розміру (maxSize):");
cache.set("item1", "дані першого об'єкта");
cache.set("item2", "дані другого об'єкта");
cache.set("item3", "дані третього об'єкта");

// Актуалізуємо першу позицію через читання
cache.get("item1"); 

// Додаємо четвертий елемент, що має викликати витіснення LRU (видалиться друга позиція)
cache.set("item4", "дані четвертого об'єкта");

console.log("Отримання 'item1' (успішно):", cache.get("item1"));
console.log("Отримання 'item2' (витіснений за лімітом):", cache.get("item2"));

console.log("\n2. Перевірка видалення та очищення:");
cache.delete("item3");
console.log("Отримання 'item3' після видалення:", cache.get("item3"));

console.log("\n3. Перевірка автоматичного завершення терміну дії (TTL):");
console.log("Поточний стан 'item4' (до завершення TTL):", cache.get("item4"));

// Симулюємо перевірку застарівання через таймаут
console.log("Очікування завершення часу життя запису...");
setTimeout(() => {
    console.log("\nОтримання 'item4' після паузи в 2 секунди:", cache.get("item4"));
    console.log("Підсумкова статистика модульного кешу:", cache.getStats());
}, 2000);