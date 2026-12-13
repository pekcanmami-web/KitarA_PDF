# KİTARA PDF Reader

Bu proje, `HTML + CSS + Vanilla JavaScript` ile yazılmış, APK'ye dönüştürmeye uygun (PWA/Capacitor tabanına hazır) bir PDF okuyucu temelidir.

## Özellikler

- Hızlı PDF açma ve sayfa render (PDF.js)
- Sürekli kaydırma / tek sayfa modu
- Yakınlaştırma, sayfa geçişi, yatay/dikey görünüm
- Koyu mod
- Metin arama
- Yer imi ekleme (localStorage)
- Vurgulama / altını çizme / üstünü çizme
- Yapışkan not (sticky note)
- Serbest çizim katmanı
- Klasör içi PDF listeleme (destekleyen tarayıcılarda)
- Dışa aktarma:
  - PDF -> Görsel (PNG)
  - PDF -> Metin (TXT)
  - Görsel -> PDF
- Basit parola korumalı çıktı üretimi (`.secure` uzantılı)
- PWA dosyaları (`manifest.json`, `sw.js`)

## Çalıştırma

Statik sunucu ile aç:

```bash
# örnek
npx serve .
```

veya VS Code Live Server kullan.

> Not: Bazı özellikler (dizin tarama gibi) HTTPS veya destekleyen tarayıcı ister.

## APK'ye Dönüştürme (Öneri)

Bu uygulamayı Android APK'ye çevirmek için:

1. Capacitor kur:
   - `npm init -y`
   - `npm i @capacitor/core @capacitor/cli`
   - `npx cap init`
2. Web kaynaklarını bu klasörde tut, sonra:
   - `npm i @capacitor/android`
   - `npx cap add android`
   - `npx cap copy`
   - `npx cap open android`
3. Android Studio içinde APK üret.

## Önemli Notlar

- Gerçek PDF şifreleme / form doldurma kaydı / Word-Excel dönüştürme / bulut senkronizasyonu üretim seviyesinde ek backend veya native katman gerektirir.
- Bu proje, bu başlıkların çoğu için çalışır ön yüz altyapısını ve kullanıcı akışını içerir.
