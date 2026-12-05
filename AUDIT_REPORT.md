# ServiceDesk 2.0: raport audytu

**Data:** 2026-12-05
**Zakres:** folder projektu, dysk lokalny, GitHub, Vercel, Supabase, narzędzia. Odczyt bez zmian w zewnętrznych usługach.

## Aktualizacja po decyzjach właściciela (2026-12-05)

Reszta raportu opisuje stan sprzed tych decyzji.

- G1–G5 poprawione w roadmapie 1.1 (kod nadal nie istnieje). Pola kontroli jakości i wydania (D6, D7) do potwierdzenia.
- Oryginał roadmapy, którego dotyczy skrót SHA poniżej, leży w `docs/SERVICEDESK_ROADMAP_v1.0.md`.
- Supabase: osobne konto, które założy właściciel. Status chmury: BLOCKED do czasu założenia konta. Limit organizacji YoFit przestaje dotyczyć projektu, o ile konto YoFit nie będzie właścicielem ani administratorem nowej organizacji.
- Vercel: użytek prywatny i nieodpłatny, więc plan Hobby.
- TypeScript przypięty do 6.0.3 i osobne porty lokalnej bazy: zaakceptowane.

## Wynik w skrócie

**Projekt nie został rozpoczęty.** Nie ma kodu, repozytorium, bazy ani wdrożenia. Prompt zakłada istniejące repozytorium, ale takiego nie znalazłem. Rzeczywisty etap: **przed P0.1**.

## Jak sprawdzono

| Miejsce | Sposób | Wynik |
|---|---|---|
| `/Users/juri/Mamy-Serwis` | listing, `git rev-parse` | pusty, nie jest repozytorium git |
| Katalog domowy (do 5 poziomów, bez `Library`) | wyszukiwanie po nazwach `*serwis*`, `*servicedesk*`, `*helpdesk*` | brak innego projektu |
| GitHub, konto `JuriByQ` | lista 7 repozytoriów, wyszukiwanie kodu `serwis234628` | brak repozytorium ServiceDesk, zero trafień (wyszukiwanie obejmuje tylko to, co GitHub zindeksował) |
| Vercel, zespół `pytadinozaura-4242` | lista projektów | 0 projektów |
| Supabase, organizacja `YoFit` (plan Free) | lista projektów | tylko `YoFit` (aktywny) i `YoFit Migration Audit` (nieaktywny) |
| Docker | działające kontenery i porty | działa lokalny Supabase projektu YoFit |

Nie sprawdzono: dysków zewnętrznych, innych komputerów, innych kont GitHub, Vercel i Supabase. Nie otwierano projektów YoFit ani ich danych, bo to osobny produkt. Nie czytano plików `.env` ani wartości sekretów.

## 1. Co rzeczywiście istnieje

- `SERVICEDESK_ROADMAP.md`: nie było go w folderze. Zapisałem go 2026-12-05 słowo w słowo z treści wklejonej w czacie (933 linie, SHA-256 `ef3fff4f…f440c92`).
- `AUDIT_REPORT.md`, `IMPLEMENTATION_PLAN.md`, `IMPLEMENTATION_LOG.md`: powstały w tym audycie.

Nic więcej. `README.md`, inne dokumenty, `package.json`, konfiguracje Next.js, TypeScript i Tailwind, migracje, testy i CI/CD nie istnieją.

## 2. Co działa i zostało przetestowane

Żadna funkcja aplikacji. Potwierdzone są tylko narzędzia na komputerze:

| Narzędzie | Wersja |
|---|---|
| Node.js | 22.23.4 |
| npm | 10.9.9 (`pnpm` brak) |
| git | 2.54.0 |
| GitHub CLI | 2.102.1, zalogowany (zakresy: `gist`, `read:org`, `repo`, `workflow`) |
| Docker | 29.9.2, silnik działa |
| Supabase CLI | 2.121.0 |
| Vercel CLI | 65.0.0, zalogowany |
| `psql` | brak (można użyć `psql` z kontenera bazy) |
| Wolne miejsce | 205 GB |

## 3. Co istnieje, ale nie zostało zweryfikowane

- Plan konta Vercel (Hobby czy Pro): odczyt zespołu go nie zwraca.
- Czy `gh` i `vercel` mają uprawnienia do utworzenia nowych projektów: nie próbowano, bo to byłaby zmiana.

## 4–5. Czego brakuje i co jest niekompletne

| Funkcjonalność | Status | Uwaga |
|---|---|---|
| Repozytorium git i GitHub | NOT DONE | |
| Aplikacja Next.js (P0.1) | NOT DONE | |
| CI, Preview, Production (P0.2) | NOT DONE | |
| Supabase Development i Production | BLOCKED | limit darmowych projektów, decyzja D16 |
| Logowanie administratora, ochrona tras (P0.3) | NOT DONE | |
| 13 tabel, migracje, RLS (P0.4) | NOT DONE | |
| Klienci i pracownicy (P0.5) | NOT DONE | D3 |
| Urządzenia i usługi (P0.6) | NOT DONE | D1, D14, D15 |
| Numeracja, transakcja, idempotency (P0.7) | NOT DONE | D4 |
| Formularz przyjęcia (P0.8) | NOT DONE | D5, D13 |
| Kolejki, statusy, wyszukiwarka (P0.9) | NOT DONE | D2, D6, D12 |
| Dashboard | NOT DONE | brak etapu w roadmapie, D13 |
| Dokumenty A4 (P0.10) | NOT DONE | D7, D8, D9, D11 |
| Diagnostyka (P0.11) | NOT DONE | |
| Work Logs (P0.12) | NOT DONE | |
| Audyt i historia (P0.13) | NOT DONE | |
| Testy T01–T30 (P0.14) | NOT DONE | żaden nie był uruchomiony |
| Backup i test odtworzenia | NOT DONE | |
| `ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `SECURITY.md`, `TEST_REPORT.md`, `README.md` | NOT DONE | powstaną razem z implementacją, żeby opisywały stan faktyczny |

Żadna pozycja nie ma statusu DONE ani PARTIAL.

## 6. Niezgodności i luki

### Stan faktyczny a prompt

- Prompt mówi o istniejącym repozytorium. Folder był pusty.
- Prompt wymaga roadmapy w repozytorium. Była tylko w czacie.

### Luki w roadmapie

| # | Luka | Skutek | Decyzja |
|---|---|---|---|
| G1 | `cancelled` i `uneconomical` nie mają dalszych przejść | nie da się zapisać zwrotu urządzenia ani wystawić wydania | D11 |
| G2 | anulowanie tylko z `waiting_customer` | brak obsługi rezygnacji na innych etapach | D12 |
| G3 | brak `in_progress → waiting_parts` i `in_progress → waiting_customer` | brak części w trakcie naprawy blokuje proces | D12 |
| G4 | brak `waiting_customer → uneconomical`, brak ścieżki dla wyniku `no_fault_found` | statusy nie odpowiadają temu, co się stało | D12 |
| G5 | 13 tabel nie ma miejsca na kontrolę jakości i wydanie | dokument wydania nie ma źródła danych | D6, D7 |
| G6 | komputer stacjonarny bez producenta, modelu, numeru seryjnego | słabsze wyszukiwanie i niepełne przyjęcie | D15 |
| G7 | priorytet, termin i „przeterminowane” niezdefiniowane | nie da się zbudować formularza i dashboardu | D13 |
| G8 | checklista uszkodzeń i akcesoria bez listy pozycji | nie da się zbudować formularza urządzenia | D14 |
| G9 | dashboard nie należy do żadnego etapu | łatwo go pominąć | plan: P0.9 |
| G10 | audyt w P0.13, wymagany już w P0.7 | historia pierwszych operacji by przepadła | plan: tabela i zapis od P0.4 |
| G11 | `completed` (P0.9) wymaga dokumentu wydania (P0.10) | w P0.9 przejście musi być zablokowane | plan |
| G12 | brak zasad retencji danych osobowych przy niezmiennych snapshotach | ryzyko konfliktu z RODO | D17 |
| G13 | „Ustawienia” w nawigacji bez zawartości | ekran bez wymagań | plan: tylko pracownicy i katalog usług |

## 7. Błędy

Brak kodu, więc brak błędów w kodzie. Dwa potwierdzone problemy środowiskowe, które ujawniłyby się przy starcie:

- **TypeScript:** najnowsza wersja w npm to 7.0.2, a `typescript-eslint` i `eslint-config-next` deklarują `<6.1.0`. Instalacja „latest” dałaby niezgodny zestaw. Należy przypiąć `typescript@~6.0.3`.
- **Porty:** lokalny Supabase YoFit zajmuje `54321`, `54322`, `54324`. ServiceDesk potrzebuje własnego zakresu portów, a istniejących kontenerów nie wolno zatrzymywać ani resetować.

Aktualne wersje stosu w npm (2026-12-05): next 16.5.0, react 19.3.1, tailwindcss 4.3.5, shadcn 4.24.1, @supabase/supabase-js 2.120.0, @supabase/ssr 0.12.7, zod 4.6.7, react-hook-form 7.92.0, vitest 5.1.2, @playwright/test 1.65.2, eslint 10.16.0. Ich wzajemna zgodność zostanie potwierdzona dopiero buildem w P0.1.

## 8. Zagrożenia bezpieczeństwa

Dziś nie ma czego atakować: brak aplikacji i danych. Ryzyka, które plan musi zamknąć:

| Ryzyko | Zabezpieczenie | Etap |
|---|---|---|
| Supabase może domyślnie nadawać `anon` i `authenticated` uprawnienia do nowych tabel i funkcji w `public` | jawne `REVOKE`, `GRANT` tylko potrzebne, testy bezpośrednich wywołań | P0.4 |
| Publiczna rejestracja włączona domyślnie | wyłączenie lokalnie i w chmurze, test T03 | P0.3 |
| Obejście reguł przez bezpośredni zapis do tabel | zapisy przez funkcje PostgreSQL, historia bez `UPDATE` i `DELETE` | P0.4 |
| Jedno hasło współdzielone przez zespół | długie unikalne hasło, MFA do rozważenia, brak udawania tożsamości pracownika | P0.3 |
| Sekrety w repozytorium | `.gitignore` przed pierwszym commitem, skan w CI | P0.1, P0.2 |
| Kody blokad wpisywane w pola uwag | ostrzeżenie przy polu, brak pola na kod | P0.6 |
| Utrata danych: Supabase Free nie ma automatycznych kopii dostępnych jak w Pro | własny `supabase db dump` poza usługą i test odtworzenia | P0.14, przed produkcją |

## 9. Zależności

```
P0.1 → P0.2
P0.1 → P0.3 → P0.4 → P0.5 → P0.6 → P0.7 → P0.8 → P0.9 → P0.10 → P0.13 → P0.14
                                              P0.7 → P0.11, P0.12
```

P0.3 i P0.4 można w całości budować i testować na lokalnym Supabase. Chmura jest potrzebna dla P0.2 (Preview, Production), T28 i produkcyjnej części T29.

### Koszty i konta

- **Supabase:** plan Free pozwala na dwa darmowe projekty łącznie we wszystkich organizacjach, których jesteś właścicielem lub administratorem. Wstrzymane się nie liczą ([billing](https://supabase.com/docs/guides/platform/billing-on-supabase)). `YoFit` jest aktywny, więc w widocznej organizacji zostaje najwyżej jedno miejsce, a ServiceDesk wymaga Development i Production.
- **Supabase Free** wstrzymuje projekty o małej aktywności w ciągu 7 dni ([pausing](https://supabase.com/docs/guides/platform/free-project-pausing)). Codzienne kopie opisane są dla planów płatnych ([backups](https://supabase.com/docs/guides/platform/backups)).
- **Vercel Hobby** jest tylko do użytku niekomercyjnego ([fair use](https://vercel.com/docs/limits/fair-use-guidelines)). Aplikacja płatnego serwisu najpewniej wymaga planu Pro.

## 10. Rzeczywisty etap projektu

**Etap 0: jest tylko specyfikacja.** Następny krok to P0.1, który nie zależy od żadnej decyzji biznesowej ani od usług płatnych.
