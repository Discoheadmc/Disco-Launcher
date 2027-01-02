<div align="center">

# Disco Launcher

**Minecraft'a kendi temporda gir.**  
Türkçe, hızlı ve sana göre şekillenen masaüstü başlatıcı. **Rust**, **Tauri 2** ve **Vue 3** ile yeniden doğdu.

[![Rust](https://img.shields.io/badge/Rust-1.100.1-DEA584?style=for-the-badge&logo=rust&logoColor=white)](https://www.rust-lang.org)
[![Tauri 2](https://img.shields.io/badge/Tauri-2-24C8DB?style=for-the-badge&logo=tauri&logoColor=white)](https://tauri.app)
[![Vue 3](https://img.shields.io/badge/Vue.js-3-4FC08D?style=for-the-badge&logo=vue.js&logoColor=white)](https://vuejs.org)
[![Windows 10/11](https://img.shields.io/badge/Windows-10%2F11-0078D6?style=for-the-badge&logo=windows&logoColor=white)](#gereksinimler)
[![Lisans MIT](https://img.shields.io/badge/Lisans-MIT-22C55E?style=for-the-badge&logo=opensourceinitiative&logoColor=white)](LICENSE)

[![Windows için İndir - v0.5.5](https://img.shields.io/badge/Windows%20i%C3%A7in%20%C4%B0ndir-v0.5.5-7C8CF8?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/Discoheadmc/Disco-Launcher/releases/latest)

[Özellikler](#ozellikler) · [Ekran Görüntüleri](#ekran-goruntuleri) · [Hesaplar ve Giriş](#hesaplar-ve-giris) · [İndir](#indir) · [Güncellemeler](#guncellemeler) · [Derleme](#derleme) · [Lisans](#lisans)

</div>

---

## Disco Launcher nedir?

Disco Launcher, Minecraft'a girişi tek ekrana sığdıran **Türkçe, hızlı bir masaüstü başlatıcıdır**. Electron tabanlı eski sürümün ardından **Rust** çekirdeği, **Tauri 2** kabuğu ve **Vue 3** arayüzüyle baştan yazıldı. Oyun kurmak, mod ve mod paketi indirmek, yerel sunucu açmak, gardırobunu ve şematiklerini yönetmek ya da launcher'ı baştan aşağı kendine göre değiştirmek için tek pencere yeter.

Arayüz akıcı kalırken indirme, kurulum, başlatma, mağaza ve sunucu işlerinin tamamı Rust tarafında yürür.

> [!IMPORTANT]
> **Bu depo Rust/Tauri sürümlerinin indirme ve sürüm sayfasıdır.** `v0.2.0` ve sonrası yeni sürümler Rust tabanlıdır; eski Electron sürümleri Releases'ta **`(Electron Sürümü)`** etiketiyle korunur.

## <a id="ozellikler" name="ozellikler"></a>Öne Çıkan Özellikler

| Özellik | Ne sunar? |
| :--- | :--- |
| **Mağaza: Modrinth, CurseForge, FTB** | Üç kataloğu tek arayüzde arar; mod, texture paketi, shader, dünya ve mod paketlerini uygun oyuna kurar. Kartlardaki "Kurulu" göstergesi hangi oyunlarda kurulu olduğunu söyler; "Yeni Mod Ekle" mağazayı seçili oyunun sürümü ve yükleyicisiyle açar. Ek İçerikler'de Shaderlar (Modrinth/CurseForge), Dünyalar (CurseForge'dan otomatik kayıt kurulumu) ve Modeller (Minemev araması, Abfielder köprüsü ve dosyadan içe aktarma) bulunur. Mod paketleri seçili sürüme uygun Minecraft sürümü ve yükleyicisiyle kendi yeni oyununu otomatik oluşturur; texture paketi, shader ve dünyalarda uyumlu sürüm yoksa uyarıyla yine de kurulum yapılabilir (tek modlarda uyumluluk zorunludur). |
| **Otomatik Java** | Sistemde uygun Java varsa kullanılır; yoksa gerekli Java çalışma zamanı (Java 8/16/17/21/25) Mojang'ın resmi runtime sunucusundan ilk kurulumda otomatik indirilir. Yönetilen runtime'lar Ayarlar'dan görüntülenip silinebilir. |
| **Sistem Kontrolü** | Kurulum sihirbazında ve Ayarlar > Sistem'de ekran kartı/sürücü, RAM, disk, WebView2 ve Visual C++ bileşenleri kontrol edilir. Eksik Microsoft bileşenleri onayınızla kurulur; ekran kartı sürücüsü otomatik kurulmaz, resmi üretici sayfası açılır. |
| **Tüm loader'lar** | Vanilla, Fabric, Quilt, Forge ve NeoForge ile oyun kurar; aynı loader'larla yerel sunucu açar. |
| **Yerel sunucu** | Instance içinden Vanilla, Fabric, Quilt, Forge veya NeoForge sunucusu başlatıp durdurur; MOTD, port, dünya ve EULA ayarlarını yönetir. |
| **Mod paketi içe/dışa aktarma** | `.mrpack` ve CurseForge `.zip` paketlerini ana menüye sürükleyip bırakarak veya "Mod Paketi İçe Aktar" ile kurar; birden fazla paketi sırayla işler. Etkin modları bağımlılıklarıyla `.mrpack` olarak dışa aktarır. Oyun Oluştur penceresi genişletilmiş ve kaydırılabilir yapılmıştır. Kurulumda paketin kendi ayarları veya kaydedilen Minecraft ayarları seçilebilir. |
| **Eksik mod bulma** | Modlar sayfasındaki "Eksik Modları Bul" ile Modrinth/CurseForge üzerinden zorunlu bağımlılıkları tarar; eksikleri uygun sürümleriyle kurar, devre dışı bağımlılıkları etkinleştirmeyi önerir. |
| **Envanter Teması (Beta)** | `E` ile Minecraft envanterini açar; oyunları sürükle-bırak yuvalara dizer, yanında 3B gardırop karakterini gösterir. |
| **Gardırop 2.0** | Favoriler, kombinler, rastgele seçim, yan yana karşılaştırma ve 3B skin önizlemesi. |
| **AI mimari yapılar** | AI Asistanı ev, malikane ve Tudor yapılarını `tudor_house` ile taş kaide, ahşap karkas, çıkmalı katlar, merdivenli beşik çatılar, alınlık pencereleri, bacalar ve fenerlerle üretir; `roof` ve `timber_frame` işlemleriyle çok kanatlı malikâneler, avlu duvarları ve yollar kurulabilir. |
| **Cape yenileme** | Microsoft hesabının profili açılışta ve Eşyalarım sayfasına girildiğinde otomatik yenilenir; sonradan eklenen capeler listede görünür. Eşyalarım sayfasındaki Yenile düğmesiyle profil ve capeler istenildiği zaman güncellenebilir. |
| **Şematik Stüdyosu 2.0** | Yüklenen yapıları Minecraft dokularıyla 3B inceler, malzeme listesini çıkarır; Litematica (`.litematic`) ve WorldEdit (`.schem`) olarak dışa aktarır. Sandık, shulker, banner, kafatası gibi blok varlıkları, sıvılar, eski blok adları ve yüzlerce dokulu büyük yapılar desteklenir. |
| **Başlatma ayarları** | Her instance için ayrı RAM, Java, hesap, JVM ve oyun argümanları; global değerleri yalnızca istediğinizde ezer. |
| **Minecraft Ayarları** | Ayarlar > Minecraft Ayarları bölümünde hazır ayar profilleri kaydedilir, biri yeni oyunlarda kullanılmak üzere işaretlenir ve seçilen profiller mevcut bir oyunun options.txt dosyasına birleştirilerek uygulanır. Yeni oyun ve mod paketi kurulumlarında kaydedilen ayarlar veya mod paketinin kendi ayarları seçilebilir. |
| **Okunabilir oyun klasörleri** | Oyunlar instances altında UUID yerine oyun adıyla saklanır; eski klasörler otomatik taşınır, yeniden adlandırma klasörü de günceller. |
| **İndirme motoru v2** | Kesilen indirmeleri kaldığı yerden sürdürür (`resume`), akıllıca yeniden dener (`retry`), hash doğrular ve içerik önbelleği (`cache`) sayesinde tekrar indirmeyi azaltır. |
| **Yapay zeka asistanı** | İsteğe bağlıdır; yerel (Ollama / LM Studio), bulut (OpenAI uyumlu) veya OpenCode ile çalışır. "FPS mod paketi yap" gibi isteklerle uygun modları ve bağımlılıkları çözüp yeni oyun kurar; mevcut oyunda eksik modları bulup kurabilir; çökme kodunda günlükleri inceleyip onayınızla düzeltme uygulayabilir. Mod kurulumlarında "Tüm kurulumlara izin ver" ile kalan kurulumlar tek tek onay istenmeden tamamlanır. Hata bildirimlerindeki "Yapay Zekaya Sor" seçeneği launcher ve oyun günlüklerini otomatik gönderir. AI menüsünde yeni konuşma, sohbet geçmişi, yanıt kopyalama ve kategorili hızlı istemler bulunur. |
| **Arka plan optimizasyonu** | Odak kaybında veya küçültmede arka plan GIF/video oynatımı duraklatılır, WebView2 düşük bellek moduna alınır; seçilen süre sonunda derin uykuya geçer. Arka plan FPS sınırı (Kaynak, 5–60 FPS) video ve GIF'ler için uygulanır; 3B avatar yalnızca gerektiğinde çizilir. 3B arka plan avatarı Shift + sürükle veya sağ tıkla sürükleyerek döndürülebilir; 3B skin önizlemeleri sürüklemeyle döner, tekerlekle yakınlaşır. |
| **Arka plan avatarı** | Aktif hesabın cildini 2B veya 3B olarak arka planda gösterir; karakter sabit ve önden durur, slim ciltler ince modelle çizilir, aktif pelerin doğal ölçüsüyle görünür. Ctrl + tekerlek ile boyutlandırılır, sürüklenerek taşınır; arayüzün altında veya üstünde kullanılabilir. |
| **Tam özelleştirme** | Koyu/açık/sistem teması, ana renk, arka plan resmi veya videosu, arka plan avatarı, kenar çubuğu stilleri, kendi yazı tipini yükleme, tüm renk seçicilerde şeffaflık, özel CSS ve beta özellikleri. |
| **Electron verisi içe aktarma** | Eski Electron verilerini salt okunur tarar; oyunları, modları, kayıtları, yapılandırmaları ve oynama süresini içe aktarır. |
| **Güncelleme denetimi** | Açılışta arka planda kontrol; Ayarlar > Güncellemeler'de durum, sürüm notları, İndir/Kur ve varsayılan kapalı otomatik indirme. |

## <a id="ekran-goruntuleri" name="ekran-goruntuleri"></a>Ekran Görüntüleri

<table>
  <tr>
    <td width="50%" align="center"><img src="screenshots/home.png" alt="Disco Launcher ana ekran" width="100%"></td>
    <td width="50%" align="center"><img src="screenshots/inventory.png" alt="Envanter Teması: E ile açılan Minecraft envanteri" width="100%"></td>
  </tr>
  <tr>
    <td align="center"><b>Ana ekran</b><br><sub>Oyunlar, oynama istatistikleri ve hızlı başlatma tek yerde.</sub></td>
    <td align="center"><b>Envanter Teması (Beta)</b><br><sub><code>E</code> ile açılan Minecraft envanteri, sürükle-bırak yuvalar ve 3B gardırop karakteri.</sub></td>
  </tr>
  <tr>
    <td width="50%" align="center"><img src="screenshots/wardrobe.png" alt="Gardırop 2.0: kombinler ve 3B skin" width="100%"></td>
    <td width="50%" align="center"><img src="screenshots/schematic.png" alt="Şematik Stüdyosu 2.0: Minecraft dokularıyla 3B önizleme" width="100%"></td>
  </tr>
  <tr>
    <td align="center"><b>Gardırop 2.0</b><br><sub>Favoriler, kombinler, rastgele seçim, karşılaştırma ve 3B skin.</sub></td>
    <td align="center"><b>Şematik Stüdyosu 2.0</b><br><sub>Minecraft dokularıyla 3B model önizlemesi, malzeme listesi; Litematica ve WorldEdit dışa aktarma.</sub></td>
  </tr>
  <tr>
    <td width="50%" align="center"><img src="screenshots/accounts.png" alt="Hesap yönetimi ve hesap değiştirme" width="100%"></td>
    <td width="50%" align="center"><img src="screenshots/login.png" alt="Hesap Ekle: Microsoft, Ely.by ve Çevrimdışı giriş" width="100%"></td>
  </tr>
  <tr>
    <td align="center"><b>Hesap yönetimi</b><br><sub>Eşyalarım sayfasında hesapları görüntüle, değiştir veya yeni hesap ekle.</sub></td>
    <td align="center"><b>Hesap Ekle ve giriş</b><br><sub>Microsoft, Ely.by veya Çevrimdışı hesap ile giriş yap.</sub></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><img src="screenshots/updates.png" alt="Ayarlar > Güncellemeler ekranı" width="100%"></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><b>Güncellemeler</b><br><sub>Durum, sürüm notları, İndir/Kur ve otomatik indirme seçeneği Ayarlar > Güncellemeler'de.</sub></td>
  </tr>
</table>

## <a id="hesaplar-ve-giris" name="hesaplar-ve-giris"></a>Hesaplar ve Giriş

Disco Launcher'da hesap eklemek ve giriş yapmak için iki yer vardır:

- **Üst çubuktaki `Hesap Ekle` düğmesi:** Her sayfadan erişilebilir; tıklayınca giriş yöntemleri penceresi açılır.
- **Eşyalarım sayfası:** Sol raydaki hesap simgesiyle açılır. Üstteki profil kartından hesapları görüntüleyebilir, aktif hesabı değiştirebilir veya menüdeki `Hesap Ekle` seçeneğiyle yeni hesap ekleyebilirsin.

Giriş yöntemleri:

| Yöntem | Nasıl giriş yapılır? |
| :--- | :--- |
| **Microsoft** | `Microsoft ile Giriş Yap` düğmesine basılır ve Microsoft'un cihaz kodu akışı tamamlanır. Minecraft Java Edition sahibi bir Microsoft hesabı gerekir. |
| **Ely.by** | Ely.by kullanıcı adı veya e-posta adresi ile şifre girilir; hesabın yoksa Ely.by kayıt bağlantısı kullanılır. |
| **Çevrimdışı** | Yalnızca bir oyuncu adı girilir; internet hesabı olmadan tek oyunculu ve çevrimdışı sunucular için kullanılır. |

## <a id="indir" name="indir"></a>İndirme ve Kurulum

<div align="center">

[![Windows için İndir - v0.5.5](https://img.shields.io/badge/Windows%20i%C3%A7in%20%C4%B0ndir-v0.5.5-7C8CF8?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/Discoheadmc/Disco-Launcher/releases/latest)

**Güncel sürüm:** [Disco Launcher 0.5.5](https://github.com/Discoheadmc/Disco-Launcher/releases/tag/v0.5.5) · **Tüm sürümler:** [GitHub Releases](https://github.com/Discoheadmc/Disco-Launcher/releases)

</div>

| Dosya | Açıklama |
| :--- | :--- |
| **`DiscoLauncher-Setup-0.5.5.exe`** | **Önerilen.** NSIS kurulum sihirbazı; indir, çalıştır ve adımları takip et. |
| `DiscoLauncher-Portable-0.5.5.exe` | **İsteğe bağlı.** Kurulum gerektirmeden çalıştırmak isteyenler için taşınabilir paket. |
| `*.sha256` | İndirilen dosyanın SHA-256 özeti; çalıştırmadan önce doğrulamak için. |

> [!NOTE]
> Releases listesindeki **`(Electron Sürümü)`** etiketli yapılar eski Electron sürümleridir. Yeni sürümler (`v0.2.0` ve sonrası) **Rust/Tauri** tabanlıdır; güncelleme denetimi yalnızca bu yeni sürümleri dikkate alır.

### Hızlı kurulum

1. [Releases sayfasından](https://github.com/Discoheadmc/Disco-Launcher/releases/latest) `DiscoLauncher-Setup-0.5.5.exe` dosyasını indirin.
2. İndirdiğiniz dosyayı aşağıdaki **SHA-256 doğrulaması** komutuyla kontrol edin; sonuç `True` olmalı.
3. Kurulum dosyasını çalıştırın, sihirbazı tamamlayın ve Disco Launcher'ı açın.
4. İlk açılışta görünümünüzü seçin, hesabınızı ekleyin (Microsoft, Ely.by veya çevrimdışı) ve ilk oyununuzu oluşturun.

<details>
<summary><b>SHA-256 doğrulaması (PowerShell)</b></summary>

```powershell
$file = 'DiscoLauncher-Setup-0.5.5.exe'
(Get-FileHash ".\$file" -Algorithm SHA256).Hash -eq (Get-Content -Raw ".\$file.sha256").Split()[0]
```

`True` sonucu, indirdiğiniz dosyanın yayınlanan SHA-256 özetiyle birebir eşleştiğini doğrular. Portable paket için aynı komutu çalıştırmadan önce `$file` değerini `DiscoLauncher-Portable-0.5.5.exe` yapın.

</details>

### <a id="gereksinimler" name="gereksinimler"></a>Gereksinimler

| Gereksinim | Ayrıntı |
| :--- | :--- |
| **Windows 10/11 (x64)** | Desteklenen işletim sistemi. |
| **Microsoft Edge WebView2 Runtime** | Windows 11'de hazır gelir; Windows 10'da genellikle kuruludur. Eksikse [Microsoft'tan](https://developer.microsoft.com/microsoft-edge/webview2/) yükleyin. |
| **Java** | Sistemde uygun Java varsa kullanılır; yoksa gerekli Mojang Java çalışma zamanı otomatik indirilir (Java 8 / 16 / 17 / 21 / 25). |

## <a id="guncellemeler" name="guncellemeler"></a>Güncellemeler

Disco Launcher, her açılışta ilk ekran hazır olduktan sonra **yeni sürümleri arka planda ve arayüzü bloklamadan** kontrol eder. Durumu, sürüm notlarını ve indirme adımlarını **Ayarlar > Güncellemeler**'de bulursunuz.

| Adım | Ne olur? |
| :--- | :--- |
| **Kontrol** | Açılışta sessizce GitHub Releases taranır; **Kontrol Et** düğmesiyle istediğiniz zaman yeniden denetlenebilir. |
| **Durum ve notlar** | Yeni sürüm varsa sürüm numarası, yayın tarihi, boyut ve sürüm notları listelenir; mevcut sürümünüz de görünür. |
| **İndir** | **Güncellemeyi İndir** kurulum dosyasını indirir, SHA-256 ile doğrular ve ilerlemeyi gösterir. |
| **Kur** | İndirme tamamlanınca **Kur** düğmesi görünür; kurulum sihirbazını siz başlatırsınız. |
| **Otomatik indirme** | Varsayılan olarak **kapalıdır**. Açtığınızda yeni sürümün kurulum dosyası arka planda indirilir; kurulum yine sizin **Kur** onayınızla başlar. |
| **Nokta göstergesi** | Yeni sürüm varken kenar çubuğundaki **Ayarlar** simgesinde, üst çubuktaki **Global Ayarlar**'da ve **Ayarlar > Güncellemeler** sekmesinde kullanıcının ana rengiyle (`accent`) görünen bir nokta belirir. |

> [!TIP]
> Otomatik indirme kapalıyken haber verilir, kurulum dosyası kendiliğinden indirilmez. Açıkken bile kurulum kullanıcı **Kur**'a basmadan başlamaz. Güncelleme denetimi taslak, ön sürüm ve `(Electron Sürümü)` etiketli eski yayınları aday göstermez.

## <a id="derleme" name="derleme"></a>Kurulumdan Derlemeye

Bu depo herkese açık **sürüm ve indirme sayfasıdır**; uygulamanın kaynak kodu özeldir. Burada son kullanıcı için hazırlanan Windows paketleri, sürüm notları ve doğrulama dosyaları yayınlanır.

| Katman | Teknoloji |
| :--- | :--- |
| **Çekirdek** | Rust (`disco-core`): kurulum, başlatma, indirme motoru, hesaplar, mağaza, sunucu ve içerik yönetimi |
| **Masaüstü kabuğu** | Tauri 2: komutlar, olaylar, pencere ve dosya sistemi köprüsü |
| **Arayüz** | Vue 3 + Vite: Türkçe, tembel yüklenen görünümler ve erişilebilir bileşenler |
| **Paketleme** | NSIS kurulum exe'si, isteğe bağlı portable exe ve `.sha256` dosyaları |

Geliştiriciler için kaynak kod, derleme adımları ve testler ayrı ve özel **`Disco-Launcher-Rust`** deposunda yönetilir; bu depoya yalnızca yayına hazır çıktılar gelir. Her sürüm, kapsamlı Rust çekirdek testleri ve izole UI testleriyle doğrulanır.

## <a id="veri" name="veri"></a>Veri Klasörü

Varsayılan veri klasörü **`%APPDATA%\DiscoLauncherRust`**'dur. Ayarlar, hesaplar, oyunlar (instance), paylaşılan kütüphaneler, önbellek ve indirilen güncellemeler burada tutulur.

- **Electron verileriniz yerinde kalır:** Rust sürümü eski `%APPDATA%\Disco Launcher` klasörüne yazmaz. **Ayarlar > Genel > Diğer Başlatıcıdan İçe Aktar** ile eski veriler yalnızca salt okunur taranır; seçtiğiniz oyunlar, modlar, kayıtlar, yapılandırmalar ve oynama süresi yeni klasöre aktarılır.
- **Klasörü açmak için:** Ayarlar > Genel > Veri Klasörü bölümündeki **Göster** düğmesini kullanabilirsiniz.

## <a id="lisans" name="lisans"></a>Lisans ve Yasal Not

Bu proje **MIT Lisansı** ile lisanslanmıştır; ayrıntılar için [LICENSE](LICENSE) dosyasına bakın.

Disco Launcher; Mojang, Microsoft, Fabric, Quilt, Forge, NeoForge, Modrinth, CurseForge veya FTB ekipleriyle **ilişkili değildir**. "Minecraft", ilgili sahiplerinin ticari markasıdır. Oyun dosyaları yalnızca resmi Mojang dağıtım sunucularından indirilir; oynamak için kendi Minecraft hesabınıza sahip olmanız gerekir. Mod ve mod paketleri ilgili platformların API'leri üzerinden listelenir ve indirilir.

<div align="center">

**Disco Launcher** · Türkçe topluluk için Rust ile yazıldı.

</div>
