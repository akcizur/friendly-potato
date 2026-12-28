# Friendly Potato: 100 bodů k použitelné hře

Stav: návrhový kontrolní seznam. P0 blokuje důvěryhodné spuštění a základní hraní, P1 uzavírá hlavní herní smyčku, P2 přidává hloubku a polish. Bod je hotový po ověření v běžícím buildu, ne pouze po vykreslení.

## P0 — Spuštění a základní ovládání

1. Načítání vždy skončí v menu nebo jasné chybové obrazovce.
2. Selhání WebGL nesmí zablokovat menu ani klávesnicové ovládání.
3. První spuštění ukáže stručné ovládání pohybu, interakce a kamery.
4. Hra má jednoznačný stav menu, hraní, pauzy a návratu.
5. Esc a tlačítko pauzy fungují stejně na klávesnici i ovladači.
6. Reset vrátí hráče, vozidla, NPC a úkoly do konzistentního stavu.
7. Hra bezpečně obnoví uložené nastavení po neplatných datech.
8. Všechny akce mají viditelný stav fokus/aktivní/zakázáno.
9. Ovládání lze použít bez přesnosti myši.
10. Menu lze projít celé na krátkém mobilním displeji.

## P0 — HUD, menu a modální okna

11. HUD má tři ověřené profily: kompaktní, standardní a přístupný.
12. Profily mění rozložení, nikoli význam nebo dostupnost údajů.
13. Život, žízeň, hlad, únava, nuda, zdraví a nálada jsou vlevo nahoře.
14. Hodnoty potřeb mají čitelný popisek i měřítko.
15. Kritický stav používá text i barvu.
16. HUD nepřekrývá interakční výzvu ani cíle úkolů.
17. Mobilní HUD respektuje bezpečné okraje a výřez obrazovky.
18. Tablet používá střední hustotu a nepřerůstá herní plochu.
19. Desktop drží stabilní kotvy HUD při změně poměru stran.
20. Sloty mají čitelné číslo, ikonu, počet a stav použití.
21. Dialogy se vejdou na obrazovku a dají se zavřít klávesnicí.
22. Modální okna zamykají vstup do hry a po zavření ho vrací.
23. Seznamy menu mají velký responzivní text a dostatečné řádkování.
24. Dlouhé názvy se zalamují nebo zkracují bez posunu ovládacích prvků.
25. Zvětšení písma nerozbije layout menu, HUD ani inventáře.

## P0 — Pohyb, dveře a fyzika

26. Hráč projde každým typem vstupních dveří z obou stran.
27. NPC dojdou přes práh do cílových interiérů a zase vyjdou.
28. Kolize a vizuální animace dveří používají stejný stav a dosah senzoru.
29. NPC se u dveří nezaseknou ve smyčce bočního obcházení.
30. Dveřní otvor odpovídá šířce kolizního těla postavy.
31. Zavřené dveře blokují pohyb a otevřené dovolí průchod.
32. Hráč ani NPC se nepropadnou do podlahy při přechodu interiér/exteriér.
33. Schody, obrubníky a chodníky mají čitelný a stabilní přechod výšky.
34. Ragdoll se po nárazu vrátí do ovladatelného stavu.
35. Srážky postav a aut mají cooldown a neřetězí nekonečné zásahy.

## P0 — Čtvrť a stavby

36. Hlavní panelák má jasně čitelný vstup, číslo domu, zvonky a poštovní schránky.
37. Každý panelák má navazující chodník a volný přístup ke vchodu.
38. Fasády mají patra, okna, balkony, římsy a střechu ve stejné měřítkové logice.
39. U vchodů nejsou lavičky, kontejnery, lampy ani stromy v průchozí trase.
40. Obchody mají odlišené výlohy, vchod, ceduli a funkční interiér.
41. Vnitřní pulty a police odpovídají kolizím a průchozímu prostoru.
42. Silnice, přechody, obrubníky a chodníky tvoří souvislou síť.
43. Křižovatky mají správně navazující pruhy a přechody.
44. Rozšířená mapa má čitelné bloky, dvory a pěší zkratky.
45. Každá dekorace buď sedí na povrchu, nebo je záměrně zavěšená.

## P1 — Obyvatelé a každodenní chování

46. Každé NPC má domov, cíl, časový plán a bezpečnou trasu.
47. NPC vyhodnotí dveře a vstoupí do cílové budovy.
48. NPC uvolní úzký průchod, dveře a přechod bez tlačenice.
49. NPC reaguje na auto, hráče, hluk a srážku.
50. NPC při čekání přirozeně mění postoj, pohled a animaci.
51. Obyvatelé obchodů mají role prodavače, zákazníka a dodavatele.
52. Pošťák obchází schránky a u každé provede krátkou interakci.
53. Popelář obsluhuje kontejnery a jede po servisní trase.
54. Uklízeč sbírá odpad z chodníku, ne z vozovky.
55. Servisní pracovník má čitelnou trasu k poruše a opravě.
56. Policie a hasiči mají jasnou trasu zásahu a respektují provoz.
57. Sanitka má přednost a bezpečně projede k nemocnici.
58. Žena s kočárkem používá bezbariérové cesty a širší oblouk zatáčení.
59. Psi zůstávají u majitele i při změně směru a průchodu dveřmi.
60. Dialog má náladu: vřelou, neutrální, zápornou, vyhýbavou či zmatenou.
61. Vyhýbavé NPC mění téma podle otázky a kontextu.
62. Dialogy se neopakují doslova v každém kontaktu.
63. Role postavy jsou čitelné z oděvu, pomůcek nebo vozidla.
64. Animace chůze, běhu, práce, telefonování a čekání navazují bez trhání.
65. NPC se po reloadu nerozmnoží a jejich plán zůstane validní.

## P1 — Doprava a služby

66. Každé auto drží svůj jízdní pruh a hranice trasy.
67. Auta zpomalí u chodce a zastaví před obsazeným přechodem.
68. Vozidla se před křižovatkou nesrazí ani nezablokují celý blok.
69. Parkování respektuje vjezdy, chodníky a nástupní prostor.
70. Hasičské, policejní a zdravotnické vozidlo má rozlišitelné světlo a zvuk.
71. Servisní auta mají viditelný úkol a návratovou trasu.
72. Zastávka má přístup od chodníku a prostor pro čekání.
73. Obchody mají otevřeno/zavřeno podle denní doby.
74. Nemocnice, policie, hasiči a servis mají funkční vstup a základní interakci.
75. Hráč dostane srozumitelnou zpětnou vazbu při použití služeb.

## P1 — Herní smyčka

76. Úkoly mají jasný cíl, polohu, stav a odměnu.
77. Hráč může nakoupit základní jídlo, vodu a zdravotní potřeby.
78. Inventář ukazuje kapacitu, hmotnost a důvod zakázané akce.
79. Potřeby klesají předvídatelně a lze je obnovit hratelným způsobem.
80. Zdravotní stav má srozumitelné důsledky a zotavení.
81. Interaktivní objekt má jednotnou výzvu, akci a potvrzení výsledku.
82. Výroba kontroluje suroviny a neodečítá je při neplatné akci.
83. Vozidlo lze bezpečně přivolat, řídit, zastavit a opustit.
84. Úspěch a neúspěch mají čitelný výsledek bez ztráty vstupu.
85. Nový hráč může prvních deset minut hrát bez hádání kláves.

## P2 — Vzhled, zvuk a výkon

86. Odstraněné debug koule a šipky se nevracejí žádným presetem.
87. Jemný fisheye je omezený na okraje a nedeformuje HUD.
88. Malé odlesky světel jsou jemné a nezakrývají text ani postavy.
89. Bloom, expozice a mlha drží čitelnost v noci i přes den.
90. Stíny a ambientní světlo zdůrazní vchody a chodníky.
91. Zvuky dveří, kroků, dopravy a interakcí mají rozumnou hlasitost.
92. Omezený režim vypne drahé efekty bez změny hratelnosti.
93. Scéna drží cílovou snímkovou frekvenci na běžném notebooku.
94. Vzdálené budovy používají levnější geometrii bez blikání.
95. Textury, geometrie a světla se při opakovaném resetu správně uvolní.

## P2 — Kvalita a vydání

96. Typy registrů, stavů a konfigurace jsou sdílené a bez duplicitních konstant.
97. Klíčové systémy mají malé testy průchodů, hranic a resetů.
98. Lint, testy a produkční build projdou z čistého checkoutu.
99. Preview je ověřeno na mobilní, tabletové i desktopové šířce.
100. Vydání obsahuje známé limity, ovládání a seznam skutečně funkčních služeb.
