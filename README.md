# Firma Takip Pro (Electron)

Modern, hızlı ve yerel çalışan masaüstü müşteri takip uygulaması.

## Özellikler
- JSON içe aktarma
- Aynı işletmeyi tekrar eklememe (`place_id`, yoksa `işletme adı + telefon`)
- Ayrı sekmeler: Tümü / Yeni / İlgileniyor / Reddedildi / Toplantı planlandı
- Hızlı filtreleme: arama, il, ilçe, website var/yok
- Satır içi durum değiştirme
- Sağ panelde detay, not, arama geçmişi, görüşme tarihi
- Website açma
- Yerel veri saklama
- Yedek alma

## Kurulum
```bash
npm install
npm start
```

## Windows .exe build
```bash
npm run build:win
```

## Portable build
```bash
npm run build:portable
```

## Notlar
- Windows `.exe` üretimini en sorunsuz şekilde Windows makinede alırsın.
- Electron, JavaScript/HTML/CSS ile masaüstü uygulama üretir. Electron resmi belgelerine göre tek bir JavaScript kod tabanı ile Windows, macOS ve Linux uygulamaları geliştirilebilir. citeturn571317search2turn571317search10
- `electron-builder` yapılandırması `package.json` içindeki `build` alanında tutulabilir ve Windows için NSIS hedefi desteklenir. citeturn571317search1turn571317search3turn571317search7
