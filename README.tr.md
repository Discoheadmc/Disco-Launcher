<div align="center">

<img src="docs/images/logo.png" alt="Disco Launcher" width="96">

# Disco Launcher

X Minecraft Launcher (XMCL) üzerine kurulmuş hızlı ve sade bir Minecraft başlatıcısı.

Sürüm 0.1.0

[![Sürüm](https://img.shields.io/badge/version-0.1.0-71717a?style=flat-square)](https://github.com/Discoheadmc/Disco-Launcher/releases)
[![Lisans](https://img.shields.io/badge/license-MIT-71717a?style=flat-square)](LICENSE)
[![Discord](https://img.shields.io/badge/Discord-katıl-71717a?style=flat-square)](https://discord.gg/xU9rNDxNQf)

</div>

[English](README.md) | Türkçe

**Hızlı bağlantılar:** [İndir](#kurulum), [Özellikler](#özellikler), [Kurulum](#kurulum), [SSS](#sık-sorulan-sorular), [Katkı](#katkı), [Lisans](#lisans)

## İçindekiler

- [Ekran Görüntüleri](#ekran-görüntüleri)
- [Özellikler](#özellikler)
- [Klavye kısayolları](#klavye-kısayolları)
- [Kurulum](#kurulum)
- [Kaynaktan Derleme](#kaynaktan-derleme)
- [Sık Sorulan Sorular](#sık-sorulan-sorular)
- [Katkı](#katkı)
- [Yasal Not](#yasal-not)
- [Lisans](#lisans)
- [Özel Teşekkür](#özel-teşekkür)
- [Kullanılan Bileşenler](#kullanılan-bileşenler)

## Ekran Görüntüleri

İlk açılışta dört adımlı kurulum sihirbazı çalışır: dil, görünüm, veri klasörü ve oyun hesabı.

![Kurulum sihirbazı: dil adımı](docs/images/setup-wizard.png)

Sihirbazı hesap eklemeden bitirebilir, hesabı sonra ekleyebilirsiniz.

<table>
 <tr>
    <td><img src="docs/images/home.png" alt="Ana ekran"></td>
    <td><img src="docs/images/add-account.png" alt="Hesap ekleme penceresi"></td>
 </tr>
 <tr>
    <td>Instance listesi ve seçili oyunun ana ekranı.</td>
    <td>Hesap ekleme: Microsoft, Ely.by veya çevrimdışı hesap.</td>
 </tr>
</table>

<table>
 <tr>
    <td><img src="docs/images/store.png" alt="Mağaza"></td>
    <td><img src="docs/images/store-texture-install.png" alt="Kurulum penceresi"></td>
 </tr>
 <tr>
    <td>Mağaza: Modrinth, CurseForge ve FTB tek ızgarada.</td>
    <td>İçeriğin kurulacağı instance'ı seçin.</td>
 </tr>
</table>

<table>
 <tr>
    <td><img src="docs/images/servers.png" alt="Sunucu listesi"></td>
    <td><img src="docs/images/appearance.png" alt="Görünüm ayarları"></td>
 </tr>
 <tr>
    <td>Canlı oyuncu sayısı ve ping gösteren sunucu listesi.</td>
    <td>Görünüm ayarları: tema, yüzey renkleri ve video arka planı.</td>
 </tr>
</table>

## Özellikler

### Hesaplar
- Microsoft hesabı, Ely.by hesabı ve çevrimdışı hesaplarla giriş.
- Ely.by hesapları kullanıcı adı veya e-posta ile çalışır.
- Yerel skin yükleme, skin kütüphanesi ve hesap başına skin seçimi.
- Makinenizde saklanan özel pelerin. Fabric instance'lar kurulum sırasında onay verirseniz pelerin kendi oyununuzda da görünür.

### Oyunlar
- Instance yönetimi: oluşturma, kopyalama, silme, dışa aktarma ve başlatma.
- Mod loader desteği: Fabric, Forge, NeoForge ve Quilt.
- Oynama istatistikleri: son oynanan, toplam süre ve en son oynama zamanı.
- Minecraft Ayarları düzenleyici: options.txt düzenleme, favori ayar setlerini kaydetme, uygulama ve silme.
- Instance başına sunucu listesi: servers.dat okunur, canlı oyuncu sayısı ve ping gösterilir.
- Ayrı GPU belleği atama, native kütüphane değiştirme ve instance başına Java belirleme.

### Mağaza
- Modrinth, CurseForge ve FTB mağazaları tek yerde.
- Mod, mod paketi ve texture paketi arama ve kurulum.
- Kurulum sırasında hedef instance'ı seçme.
- Kategori, oyun sürümü ve mod loader ile arama filtreleri.

### Özelleştirme
- Envanter Teması (Beta) ve Yeni Ana Ekran (Beta), ikisi de Beta Modu ile açılır.
- Tema ve yüzey renkleri, başlat butonu rengi dahil.
- Video veya resim arka planı; video için ses seviyesi kontrolü.
- Discord Rich Presence.
- Düzen seçenekleri: kenar çubuğu konumu ve yalnızca sabitlenmiş instance'ları gösterme.

### Deneyim
- İlk açılışta dört adımlı kurulum sihirbazı.
- Tüm başlatıcı eylemleri için komut paleti.
- Minecraft tuşları açıkken sayı tuşlarıyla instance seçme.
- Telemetri varsayılan olarak kapalıdır ve otomatik güncelleme yoktur.
- Oyun çalışırken başlatıcı penceresini kapatma: pencere tamamen kapanır, oyun bitince geri açılır; indirmeler ve Discord durumu arka planda çalışmaya devam eder.

## Klavye kısayolları

| Kısayol | Eylem |
| --- | --- |
| Ctrl+Shift+C | Komut paletini açar |
| 1-9 | Hotbar yuvası seçer (Envanter Teması) |
| Enter | Minecraft tuşlarını açar |
| Esc | Açık menüyü kapatır veya Minecraft tuşlarını kapatır |

## Kurulum

İndiricileri Releases sayfasından indirin:
<https://github.com/Discoheadmc/Disco-Launcher/releases>

Windows için dosya adı `DiscoLauncher-Setup-0.1.0.exe` şeklindedir. Yanında yayınlanan `.sha256` dosyasıyla indirmeyi çalıştırmadan önce doğrulayabilirsiniz.

> Windows, SmartScreen uyarısı ("Windows PC'nizi korudu" / "Bilinmeyen yayımcı") gösterir çünkü bu yükleyici imzasızdır ve dosya yenidir, henüz indirme itibarı yoktur. Bu beklenen bir durumdur, dosyanın zararlı olduğu anlamına gelmez. `Ek bilgi`'ye tıklayıp `Yine de çalıştır`'ı seçin. Edge/Chrome indirmeyi engellerse indirme çubuğunda `Tut` / `Yine de tut`'u seçin.
>
> Önce indirmeyi doğrulayın (PowerShell):
>
> ```powershell
> (Get-FileHash .\DiscoLauncher-Setup-0.1.0.exe -Algorithm SHA256).Hash -eq (Get-Content -Raw .\DiscoLauncher-Setup-0.1.0.exe.sha256).Split()[0]
> ```
>
> Sonuç `True` olmalıdır. Hash doğrulaması temiz çıktığı halde SmartScreen uyarmaya devam ederse dosyayı Microsoft'a yanlış pozitif olarak bildirebilirsiniz: <https://aka.ms/wdsu>. Böylece dosyanın itibarı daha hızlı oluşur.

Desteklenen platformlar:
- Windows (NSIS yükleyici, x64)
- macOS (dmg, arm64 ve x64)
- Linux (deb, rpm, AppImage, tar.xz, pacman, x64 ve arm64)

## Kaynaktan Derleme

Ön koşullar:
- Node.js 22.16 veya daha yeni
- pnpm 11 (bu depo pnpm@11.10.0 kullanır)

Bağımlılıkları kur ve geliştirme sürümünü başlat:

```bash
pnpm install
pnpm dev:main
```

Paketlenmiş uygulamayı derle:

```bash
pnpm build:renderer
pnpm build
```

Testleri ve tip kontrollerini çalıştır:

```bash
pnpm test
pnpm check
pnpm lint
```

## Sık Sorulan Sorular

<details>
<summary>Hangi hesaplarla giriş yapabilirim?</summary>

Microsoft, Ely.by ve çevrimdışı hesaplar. Microsoft hesabı resmi sunucular, Realms ve skin yükleme için gereklidir. Ely.by üçüncü taraf bir skin ve kimlik doğrulama servisidir. Çevrimdışı hesaplar tek oyunculu, LAN ve online mode kapalı sunucularda çalışır.
</details>

<details>
<summary>Çevrimdışı hesaplar her sunucuda çalışır mı?</summary>

Hayır. Online mode açık sunuculara, Realms'e ve resmi çok oyunculuya çevrimdışı hesaplarla girilemez. Bunlar tek oyunculu, LAN ve online mode kapalı sunucular içindir.
</details>

<details>
<summary>Oyun klasörü neden .minecraft değil de .minecraftx?</summary>

Başlatıcı kendi oyun dizinini ev klasörünüzde .minecraftx adıyla tutar. Mevcut .minecraft klasörünüze dokunulmaz, böylece iki başlatıcı yan yana kurulabilir.
</details>

<details>
<summary>CurseForge API anahtarını nasıl alırım?</summary>

CurseForge içeriği kendi anahtarınızı ister. CurseForge geliştirici konsolundan (console.curseforge.com) ücretsiz anahtar oluşturun, ardından Global Ayar, Ağ Ayarları, API Anahtarları bölümüne yapıştırın. Anahtar yalnızca bu makinede saklanır.
</details>

<details>
<summary>Video arka planı çok RAM kullanır mı?</summary>

Video arka planı oynarken RAM kullanır, bu nedenle kısa ve 720p bir video önerilir. Başlatıcı görünür olmadığında (küçültülünce, gizlenince, odağı kaybedince veya oyun çalışırken) video yalnızca duraklatılmaz, tamamen boşaltılır; geri döndüğünüzde yeniden yüklenir.
</details>

<details>
<summary>Envanter Teması ve Yeni Ana Ekran nasıl açılır?</summary>

İkisi de beta düzen özelliğidir. Global Ayar, Genel bölümünden Beta Modu'nu açın. Beta Modu kapatıldığında klasik düzene dönülür.
</details>

<details>
<summary>Ely.by girişi nasıl çalışır?</summary>

Ely.by kartını seçin ve Ely.by kullanıcı adınız veya e-postanızla giriş yapın. Hesapta iki aşamalı doğrulama açıksa geçerli kodu şifrenizin sonuna `sifre:kod` biçiminde ekleyin. Oyun kısa `ely.by` authlib-injector takma adını alır, böylece Ely.by skinleri ve pelerinleri oyunda yüklenir.
</details>

## Katkı

Hata ve özellik talepleri için GitHub issue takip sayfasını kullanın:
<https://github.com/Discoheadmc/Disco-Launcher/issues>

Bir hata raporuna başlatıcı sürümü, işletim sistemi ve son başlatıcı günlüğü eklenmesi raporu çok daha yararlı yapar. Pull request'lere açığız: kapsamı dar tutun, açmadan önce `pnpm check`, `pnpm lint` ve `pnpm test` komutlarını çalıştırın ve mevcut kod stiline uyun.

## Yasal Not

Disco Launcher, Mojang Studios veya Microsoft ile bağlantılı değildir. Minecraft, Mojang Studios'un ticari markasıdır.

## Lisans

Disco Launcher MIT Lisansı ile yayınlanmaktadır. Bkz. [LICENSE](LICENSE).

Copyright (c) 2023 ci010 (cijhn@hotmail.com)

XMCL MIT lisanslıdır; orijinal telif hakkı bildirimi LICENSE dosyasında korunmaktadır.

Disco Launcher, [Discoheadmc](https://github.com/Discoheadmc) tarafından sürdürülmektedir.

## Özel Teşekkür

Disco Launcher, [Voxelum](https://github.com/Voxelum/x-minecraft-launcher) ekibinin X Minecraft Launcher (XMCL) projesi üzerine kurulmuştur; bu projenin sağladığı instance yönetimi ve indirme çekirdeğini kullanır. Bu projenin doğduğu launcher için ci010'a ve tüm XMCL katkıcılarına içten teşekkürler.

## Kullanılan Bileşenler

- Vue 3 ve Vuetify (MIT)
- Electron (MIT)
- skinview3d (MIT), 3D skin önizlemesini ve Minecraft tarzı piksel yazı tipini sağlar
- Material Symbols ikonlar (Apache License 2.0)
- Modrinth, CurseForge ve FTB API'leri, kendi koşulları altında kullanılır