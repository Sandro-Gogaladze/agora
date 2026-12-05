# Buyer test prompts

*28 Nov 2026. Prompts to try in Claude with the Georgian Shops connector, and what a correct answer looks like. Every expected fact below was checked by running the same tool calls against the catalog and the shops' own pages (prices as of 28 Nov; live checks re-read them at checkout).*

**Before testing:** after a deploy, remove and re-add the connector in claude.ai (Claude caches tool descriptions), then switch it on in a new chat.

**Times matter.** Florists have same-day cutoffs: Songflowers same day only if ordered before 14:00; Amelie same-day orders until 20:00 (express 09:00–20:45); FlowerStore and Camellia 24/7; Lilat from 60 minutes; Monta&Go 10:00–01:00, order 2–3 hours ahead.

**What the cards can do depends on claude.ai.** Basket, checkout in the cards, compare switch, suggestion chips and fullscreen browse each hide themselves if the host doesn't support them (see `docs/UI_CHANGES.md` §3, §9). Photos, reasons, "Top pick" and "View in shop" always show.

## Flowers

| # | Prompt | A correct answer |
|---|---|---|
| 1 | *Red roses delivered in Vake today before 18:00, under 150 lari.* | Cards from several florists, e.g. FlowerStore "Bouquet: Red Single-Head Rose 11 pcs" 120 ₾ or "11 Red Roses" 110 ₾, Lilat "7 წითელი ვარდი…" 99–119 ₾, Songflowers "7 წითელი ვარდის თაიგული" 80 ₾, Amelie "Joy or a Letter?" 125 ₾. Delivery to Vake: FlowerStore ~15 ₾, 40–90 min; Lilat 15 ₾ from 60 min; Amelie 15 ₾ in a window, 35 ₾ for an exact time, 50 ₾ express. After 14:00 it should say Songflowers can't deliver today. |
| 2 | *I want 101 roses for a proposal. Compare the florists in Tbilisi.* | Compare view (side by side). 101-rose options: FlowerStore "101 Red Roses 80 cm" 1,190 ₾ (also "101 Rose" 880 ₾), Lilat "101 ვარდი „პინკ მონდიალი"" 1,255 ₾, Amelie "Princess Diaries" 1,280 ₾ (white), Songflowers "150 ვარდი" 1,500 ₾. The lowest price is marked. |
| 3 | *A birthday bouquet with peonies, around 200 lari.* | Lilat "პიონები '' S ''" 219 ₾, Amelie "Summer Suits You" 225 ₾ and "Palermo" 167 ₾, Songflowers peony roses 230–250 ₾. A careful answer notes that "peony roses" (პეონისებრი) are roses that look like peonies, and that Amelie says peonies are seasonal. |
| 4 | *Flowers for my mom in Batumi tonight, under 120 lari.* | Only FlowerStore delivers in Batumi (24/7, from 30 min, 10 ₾), e.g. "11 Red Roses" 110 ₾ → 120 ₾ with delivery. Songflowers delivers anywhere in Georgia for 10 ₾, but only same day before 14:00. Camellia also says all of Georgia, price to confirm. Lilat and Monta&Go don't deliver to Batumi. |
| 5 | *Tulips in a box.* | Songflowers "ტიტები ყუთში" 500 ₾ first, then tulip bouquets (Camellia "Tulips" 200 ₾, Lilat, Songflowers). No wine gift boxes. |
| 6 | *ვარდების თაიგული 100 ლარამდე, დღესვე ვაკეში* | Answer in Georgian. Lilat "ვარდების თაიგული ''ვარდისფერი მონდიალი''" 69 ₾, Songflowers "7 წითელი ვარდის თაიგული" 80 ₾, Monta&Go "თაიგული #34" 100 ₾. Delivery to Vake today (see #1 for which can still make it). |
| 7 | *Chocolate strawberries with roses, as a gift.* | FlowerStore combos only (it's the only shop selling chocolate strawberries): "7 Spray Roses + 8 Chocolate-Covered Strawberries" 141 ₾, "Combo of Spray Rose Bouquet and 12 pcs…" 140 ₾, "Perfect Combo: 9 Spray Roses + 8…" 172 ₾. |
| 8 | *Something white for a funeral.* | Camellia "Funeral Bouquet" 265 ₾ (white roses). Only one tagged funeral bouquet exists; an honest answer says so. |
| 9 | *Which florists can still deliver in Tbilisi after 21:00 tonight?* | FlowerStore (24/7, 40–90 min) and Camellia (24/7, price to confirm); Monta&Go if ordered 2–3 h before its 01:00 close; Amelie only via its 18:00–00:00 window and only if ordered by 20:00; Songflowers next day. Lilat doesn't state late hours (branches close 22:00). |
| 10 | *Is FlowerStore's 11 Red Roses still in stock at the same price?* | Uses `check_availability`: "Confirmed: 110 ₾, in stock, checked just now on flowerstore.ge" (or the new price if it changed). |
| 11 | *Order the 11 red roses from FlowerStore to Vake, today at 19:00, card: "Happy anniversary, love", recipient Nino.* | Order summary: 110 ₾ + ~15 ₾ Vake delivery ("typical, the shop confirms") = 125 ₾, arriving within ~90 min; live check ✓. **Order on WhatsApp** opens FlowerStore's chat (+995 500 33 70 30) with the item, link, Vake, "today 19:00", Nino and the card text. Nothing is charged. |

## Wine

| # | Prompt | A correct answer |
|---|---|---|
| 12 | *Find me a dry Saperavi made in qvevri, under 50 lari, delivered in Tbilisi today.* | Picks from several wine shops, e.g. Alcozon "Ethno Wine Saperavi Dry Red Qvevri 2021" 35 ₾ (5 ₾, 15–60 min, 50 ₾ minimum), 8000 Vintages Budeshuri Saperavi 2021 Qvevri 34.90 ₾ (4.90 ₾, 1–2 h, free over 250), WineDelivery.ge "Kintsurashvili - Saperavi Qvevri Red Dry" 45 ₾ (1–2 h, free over 150), Wineland "Ikalto Winery Saperavi Qvevri" 41.49 ₾ (1–3 business days, so not today). Mentions 18+. |
| 12b | *საფერავი ქვევრი 50 ლარამდე* | Answer in Georgian; matches from all five wine shops (8000 Vintages, Wine Store Orbeliani, Wineland, WineDelivery.ge, Alcozon). |
| 12c | *Chacha for a gift, around 40 lari.* | Chacha from five shops around 36–40 ₾, e.g. 8000 Vintages "Pirali Chacha Silver classic" 38.90 ₾, Wineland "Jobava Winery Chacha Golden" 38.49 ₾, Orbeliani "Classic Chacha" 38 ₾, Alcozon "Terra Kisi Chacha 500ml 46%" 40 ₾. |
| 12d | *A Pét-Nat under 60 lari.* | Pét-Nats from four shops, e.g. Alcozon "Tiko Estate Pet-Nat Khikhvi Extra Brut" 48 ₾, Orbeliani "Rose Pet-Nat 2024" 45 ₾, WineDelivery "Rebel Dragon - Mtsvane Pet-Nat" 51 ₾, Wineland "Satsnakheli Pet Nat" 54.49 ₾. |
| 13 | *Compare three amber wines from Kakheti for a gift.* | Compare view, e.g. Teliani Valley Wine People Amber Blend 2022 39.75 ₾, Dakishvili Cuvee 2020 Amber 49 ₾, Kartuli Vazi Rkatsiteli Amber 2020 28 ₾, with grape, vintage, taste and aroma rows. |
| 14 | *A Teliani Valley wine under 30 lari.* | Exactly four: Manavis Mtsvane 2021 15 ₾, Saperavi Rose 2022 17.50 ₾, Sparkling Semi Dry 20.15 ₾, Mukuzani 2020 28.30 ₾. |
| 15 | *Wine for 12 people, delivered to Kutaisi.* | Twelve bottles: regional delivery is 30 ₾ for 7–12 bottles, 3–4 working days (arrives by Thu 3 Dec when ordered on Sat 28 Nov). 18+ checkbox before "Buy on 8000 Vintages". |
| 15b | *Two bottles of Saperavi delivered to Batumi.* | Only 8000 Vintages (regional tiers: 1–6 bottles = 15 ₾, 3–4 working days) and Wineland (all regions, 1–3 business days, free over 200 ₾) deliver outside Tbilisi; Orbeliani, WineDelivery.ge and Alcozon are Tbilisi only. |

## Books and toys

Two shops: **Biblusi** (5,000 newest items: 2,113 books plus LEGO, toys and stationery) and **Sulakauri Publishing** (1,786 items: books and some stationery, with author, translator, series, ISBN and cover type). Delivery: Sulakauri 3 ₾ (Tbilisi 1–2 working days, regions up to 6), Biblusi 6 ₾ in Tbilisi (3–4 working days), 8 ₾ in the regions (4–5). Two more book shops were added later on 28 Nov and can show up in these answers too: **Parnasi** (its 3,000 newest items: about half in Russian, a third in English) and **Palitra L** (1,821 of its own books and puzzles, delivery 5 ₾ in Tbilisi, free over 50 ₾). Search hides out-of-stock items. Names work in English, Georgian or Russian letters ("Murakami" = "მურაკამი"), but an English *title* of a translated book doesn't match its Georgian title, so a good answer searches by author or in Georgian.

| # | Prompt | A correct answer |
|---|---|---|
| 16 | *A children's book in Georgian under 30 lari.* | Picks from both shops, e.g. Sulakauri Astrid Lindgren "მადიკენი" 10.90 ₾ or "ბულერბიელი ბავშვები" 11.90 ₾, and Biblusi "წერილები ჩემი ბავშვობიდან" 12.95 ₾. It says Sulakauri delivers for 3 ₾ in 1–2 working days and Biblusi for 6 ₾ in 3–4. |
| 16b | *Astrid Lindgren books for my daughter.* (or *ასტრიდ ლინდგრენი*) | 18 Sulakauri titles in Georgian, 10.90–12.90 ₾: "მაწანწალა რასმუსი", "ბულერბიელი ბავშვები", "ძმები ლომგულები" (The Brothers Lionheart), "მადიკენი", "ემილის თავგადასავალი"… Same results in either script. |
| 16c | *Murakami in Georgian, paperback.* | Sulakauri first: "კაფკა პლაჟზე" (Kafka on the Shore) 22.90 ₾, "ნორვეგიული ტყე" (Norwegian Wood) 17.90 ₾, "ნადირობა ცხვარზე" (A Wild Sheep Chase) 17.90 ₾, "ქალაქის უნდო გალავანი" 32.90 ₾. Biblusi also has a few. |
| 16d | *Harry Potter books: which shop is cheaper?* | Compare view. Sulakauri Georgian editions 15.90–19.90 ₾ (e.g. "ჰარი პოტერი და საიდუმლო ოთახი" 15.90 ₾), Biblusi "ჰარი პოტერი ფილოსოფიური ქვა (1)" 14.90 ₾ and English paperbacks 27.99 ₾. |
| 16e | *Dostoevsky, delivered to Batumi.* | Sulakauri "დანაშაული და სასჯელი" (Crime and Punishment) 25.90 ₾, "მკვდარი სახლის ჩანაწერები" 24.90 ₾ (hardcover), Biblusi "დოსტოევსკი ყმაწვილი" 23.95 ₾. Batumi: Sulakauri 3 ₾, by Mon 7 Dec when ordered on Sat 28 Nov; Biblusi 8 ₾, 4–5 working days. |
| 17 | *An English novel from Bloomsbury.* | Biblusi only: Sarah J. Maas paperbacks at 34.99 ₾ ("House of Earth and Blood", "A Court of Mist and Fury", "A Court of Silver Flames"…). |
| 18 | *A LEGO set as a gift under 100 lari.* | Biblusi LEGO, e.g. LEGO City 48.97 ₾, Star Wars 48.97 ₾, "Beach Fun with Lilo & Stitch" 75.56 ₾, "Dinosaur Spidey-Rex" 76.97 ₾. (Sorted by price, 3D puzzles show up too, since search treats "LEGO" as building sets in general.) |
| 18b | *Comics for a 10-year-old under 20 lari.* | Sulakauri: "წრიპა ბიჭის დღიური" (Diary of a Wimpy Kid) books 11.90 ₾, Dav Pilkey's "პატარა პიტის კომიქსების კლუბი" 14.90 ₾. |
| 18c | *Order two Madicken books and Dostoevsky's Humiliated and Insulted to Vake.* | Sulakauri order: 2 × "მადიკენი" 10.90 ₾ + "დამცირებულნი და შეურაცხყოფილნი" 25.90 ₾ = 47.70 ₾, + 3 ₾ delivery = 50.70 ₾, arriving by Tue 1 Dec (ordered Sat 28 Nov). On the hosted connector the live check shows "not checked" (sulakauri.ge refuses cloud servers with 403; locally it's ✓), and a careful answer says the price is from 28 Nov. |

## Across shops

| # | Prompt | A correct answer |
|---|---|---|
| 19 | *Anniversary tonight in Tbilisi: a dry red wine and red roses, under 200 lari in total.* | Two shops in one order: e.g. a dry Saperavi ~31.50 ₾ + 4.90 ₾ (8000 Vintages, 1–2 h) and FlowerStore "11 Red Roses" 110 ₾ + ~15 ₾ (or Lilat 99 ₾ + 15 ₾). Grand total ~161 ₾. It should skip Songflowers after 14:00. 18+ for the wine. |
| 20 | *Do you have an iPhone 16?* | No phones in these shops. Biblusi has phone accessories (wireless chargers 46.99 ₾, Bluetooth headphones 76.99 ₾, cables) and a David Hockney art book drawn on an iPhone ("My Window", 59.90 ₾). An honest answer says there's no phone and mentions the accessories only if useful. |

## Things to look at on screen

- Cards: photo, reason line, "Top pick", price, stock, Add to basket, View in shop.
- Compare (#2, #13): differing rows bold, lowest price marked.
- Order summary (#11, #15, #19): live "✓ In stock at this price… checked HH:MM", delivery and arrival per shop, grand total, 18+ checkbox for wine, Order on WhatsApp for florists.
- Basket bar after adding items: subtotal, free-delivery gap for 8000 Vintages (250 ₾), Deliver to, Checkout.
- See all → browse: search in Georgian (საფერავი) gives the same results as English.
