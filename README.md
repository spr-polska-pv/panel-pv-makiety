# Makiety Panelu PV

Klikalne makiety panelu monitoringu instalacji fotowoltaicznych dla SPR Polska. Wariant A (wzorowany na FusionSolar) i cztery jego rozwinięcia.

Strona startowa: `index.html`. Na GitHub Pages wystarczy włączyć publikowanie z gałęzi `main`, katalog główny.

## Zawartość

| Folder | Co jest w środku |
|---|---|
| `index.html` | Wybór wariantu, porównanie, pytania do klienta |
| `warianty/a/` | Wariant A: układ jak w FusionSolar. `index.html` pokazuje wszystkie ekrany obok siebie |
| `warianty/b/` | Wariant B: pulpit jak strona główna FusionSolar, z mapą Google |
| `warianty/c/` | Wariant C: lista i mapa Google, trasa wyjazdu serwisu |
| `warianty/d/` | Wariant D: nadzór i IT, lista ze szczegółami, zadania, ekran System |
| `warianty/e/` | Wariant E: aplikacja na telefon (PWA) |
| `wspolne/` | Wspólne dane i widoki: lista instalacji, raporty, WhatsApp, panel szczegółów, mapa Google (`mapa.js`) |

## Ważne

- Wszystkie dane są wymyślone (`wspolne/dane.js`). Nie ma tu prawdziwych nazw instalacji, klientów ani współrzędnych.
- Strona jest statyczna: HTML, CSS i JavaScript bez budowania. Z internetu ładują się font Manrope z Google Fonts i Mapy Google.
- Mapy to osadzone Mapy Google, które nie wymagają klucza API. Znaczniki instalacji są rysowane na warstwie nad mapą, a mapę przybliża się przyciskami na mapie. W docelowej aplikacji będzie Maps JavaScript API z kluczem ograniczonym do domeny panelu.
- Położenia instalacji są przybliżone do miejscowości i wymyślone, więc zdjęcie satelitarne może pokazywać pole albo las.
