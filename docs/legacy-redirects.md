# Propozycje przekierowań starych adresów

Poniższe cele wskazują aktualne, indeksowalne strony lub artykuły. Gdy nie ma ścieżki o tym samym temacie, wybrano najbliższy dostępny adres. CSV na końcu można wykorzystać do utworzenia reguł przekierowań w Cloudflare; GitHub Pages nie obsługuje odpowiedzi 301 ani plików `_redirects`.

| Stary adres | Docelowy adres | Uzasadnienie |
| --- | --- | --- |
| `/mapa/` | `/mapa-strony/` | Aktualna mapa stron |
| `/mapa/dzieci/index.html` | `/rodzina-i-dzieci/` | Aktualna strona o wsparciu dla rodziny i dzieci |
| `/mapa/seniorzy/index.html` | `/artykuly/jak-rozmawiac-o-potrzebach-osoby-starszej/` | Aktualny artykuł o potrzebach osób starszych |
| `/mapa/onkologia/index.html` | `/wsparcie-onkologiczne/` | Aktualna strona o wsparciu w chorobie nowotworowej |
| `/mapa/rejestry/index.html` | `/sosnowiec/` | Najbliższy obecny katalog instytucji i miejsc pomocy |
| `/mapa/rodzina/index.html` | `/rodzina-i-dzieci/` | Aktualna strona o wsparciu dla rodziny i dzieci |
| `/mapa/zdrowie/index.html` | `/zdrowie-psychiczne/` | Aktualna strona o zdrowiu psychicznym |
| `/mapa/uzaleznienia/index.html` | `/artykuly/uzaleznienie-kiedy-warto-poszukac-pomocy/` | Aktualny artykuł o szukaniu pomocy przy uzależnieniu |
| `/mapa/przemoc/` | `/artykuly/przemoc-to-nie-tylko-bicie/` | Aktualny artykuł o rozpoznawaniu przemocy |
| `/index.html` | `/` | Strona główna |
| `/bez-stygmy/` | `/sosnowiec-bez-stygmy/` | Aktualna strona projektu |
| `/sws/index.html` | `/studenci-wns/` | Aktualna strona spraw studenckich WNS |
| `/kontakt/index.html` | `/o-projekcie/` | Strona projektu zawiera kontakt |
| `/mapa/sytuacja-materialna/` | `/pieniadze-i-codzienne-potrzeby/` | Strona o pieniądzach i codziennych potrzebach |
| `/artykuly/iii-gala-pieczy-zastepczej-w-sosnowcu/` | `/artykuly/iii-gala-rodzin-zastepczych-w-sosnowcu/` | Alias starego adresu artykułu; przekieruj bezpośrednio na canonical |

`/mapa/sytuacja-materialna/` obecnie zwraca 404, ale ma tematyczny odpowiednik: `/pieniadze-i-codzienne-potrzeby/` („Brakuje pieniędzy na codzienne potrzeby”). Ta dodatkowa para jest ujęta w CSV.

## CSV dla Cloudflare Bulk Redirects

Zaimportuj poniższe wiersze jako listę Bulk Redirects. Format Cloudflare nie wymaga wiersza nagłówkowego; domyślny kod odpowiedzi to 301. Nie używaj Single Redirects: zestaw 15 par przekracza limit 10 reguł w planie Free.

```csv
https://mostpomocy.pl/mapa/,https://mostpomocy.pl/mapa-strony/
https://mostpomocy.pl/mapa/dzieci/index.html,https://mostpomocy.pl/rodzina-i-dzieci/
https://mostpomocy.pl/mapa/seniorzy/index.html,https://mostpomocy.pl/artykuly/jak-rozmawiac-o-potrzebach-osoby-starszej/
https://mostpomocy.pl/mapa/onkologia/index.html,https://mostpomocy.pl/wsparcie-onkologiczne/
https://mostpomocy.pl/mapa/rejestry/index.html,https://mostpomocy.pl/sosnowiec/
https://mostpomocy.pl/mapa/rodzina/index.html,https://mostpomocy.pl/rodzina-i-dzieci/
https://mostpomocy.pl/mapa/zdrowie/index.html,https://mostpomocy.pl/zdrowie-psychiczne/
https://mostpomocy.pl/mapa/uzaleznienia/index.html,https://mostpomocy.pl/artykuly/uzaleznienie-kiedy-warto-poszukac-pomocy/
https://mostpomocy.pl/mapa/przemoc/,https://mostpomocy.pl/artykuly/przemoc-to-nie-tylko-bicie/
https://mostpomocy.pl/index.html,https://mostpomocy.pl/
https://mostpomocy.pl/bez-stygmy/,https://mostpomocy.pl/sosnowiec-bez-stygmy/
https://mostpomocy.pl/sws/index.html,https://mostpomocy.pl/studenci-wns/
https://mostpomocy.pl/kontakt/index.html,https://mostpomocy.pl/o-projekcie/
https://mostpomocy.pl/mapa/sytuacja-materialna/,https://mostpomocy.pl/pieniadze-i-codzienne-potrzeby/
https://mostpomocy.pl/artykuly/iii-gala-pieczy-zastepczej-w-sosnowcu/,https://mostpomocy.pl/artykuly/iii-gala-rodzin-zastepczych-w-sosnowcu/
```

W Cloudflare należy zaimportować powyższe pary przez Bulk Redirects i sprawdzić, czy każde źródło daje pojedynczą odpowiedź 301 bez łańcuchów. Nie dodano przekierowań meta refresh ani plików `_redirects`/`_headers`. Feedów nie obejmuje sitemap; robots.txt blokuje ich crawlowanie regułą `Disallow: /*feed.xml$`, więc nie dodawaj osobnej reguły Transform Rules dla `X-Robots-Tag`.

Po wdrożeniu należy w Google Search Console ponownie przesłać `https://mostpomocy.pl/sitemap.xml`, sprawdzić raport sitemapy oraz poprosić o ponowne sprawdzenie naprawionych adresów i ważnych stron.
